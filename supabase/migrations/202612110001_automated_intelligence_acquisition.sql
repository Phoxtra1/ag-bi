-- Automated, permission-aware acquisition for the Central Intelligence Database.
-- Collected material is always stored as an unverified draft. Publication remains human-controlled.

alter table public.intelligence_sources
  add column if not exists acquisition_enabled boolean not null default false,
  add column if not exists acquisition_connector text not null default 'rss',
  add column if not exists acquisition_interval_minutes integer not null default 360,
  add column if not exists acquisition_rules jsonb not null default '{"max_items":25,"include_keywords":[],"exclude_keywords":[]}'::jsonb,
  add column if not exists next_acquisition_at timestamptz,
  add column if not exists last_acquisition_attempt_at timestamptz,
  add column if not exists last_acquisition_at timestamptz,
  add column if not exists last_acquisition_status text not null default 'not_configured',
  add column if not exists last_acquisition_error text,
  add column if not exists last_acquisition_count integer not null default 0;

create index if not exists intelligence_sources_acquisition_due_idx
  on public.intelligence_sources(next_acquisition_at)
  where acquisition_enabled = true and is_active = true and access_status = 'approved' and acquisition_mode = 'api';

alter table public.intelligence_sources
  drop constraint if exists intelligence_sources_acquisition_connector_check,
  drop constraint if exists intelligence_sources_acquisition_interval_check,
  drop constraint if exists intelligence_sources_acquisition_rules_check,
  drop constraint if exists intelligence_sources_acquisition_status_check,
  drop constraint if exists intelligence_sources_acquisition_count_check;

alter table public.intelligence_sources
  add constraint intelligence_sources_acquisition_connector_check
    check (acquisition_connector in ('rss','atom','json_api')),
  add constraint intelligence_sources_acquisition_interval_check
    check (acquisition_interval_minutes between 15 and 10080),
  add constraint intelligence_sources_acquisition_rules_check
    check (jsonb_typeof(acquisition_rules) = 'object'),
  add constraint intelligence_sources_acquisition_status_check
    check (last_acquisition_status in ('not_configured','queued','running','succeeded','partial','retry_wait','failed','disabled')),
  add constraint intelligence_sources_acquisition_count_check
    check (last_acquisition_count >= 0);

alter table public.intelligence_records
  add column if not exists external_id text,
  add column if not exists acquisition_key text,
  add column if not exists source_published_at timestamptz,
  add column if not exists acquisition_metadata jsonb not null default '{}'::jsonb;

alter table public.intelligence_records
  drop constraint if exists intelligence_records_source_acquisition_key_unique;

alter table public.intelligence_records
  add constraint intelligence_records_source_acquisition_key_unique
    unique (source_id, acquisition_key);

create index if not exists intelligence_records_source_published_idx
  on public.intelligence_records(source_id, source_published_at desc)
  where source_published_at is not null;

create table if not exists public.intelligence_acquisition_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.intelligence_sources(id) on delete restrict,
  status text not null default 'queued'
    check (status in ('queued','running','retry_wait','succeeded','partial','failed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 3 check (max_attempts between 1 and 8),
  scheduled_for timestamptz not null default now(),
  next_retry_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  items_seen integer not null default 0 check (items_seen >= 0),
  items_inserted integer not null default 0 check (items_inserted >= 0),
  items_duplicates integer not null default 0 check (items_duplicates >= 0),
  items_skipped integer not null default 0 check (items_skipped >= 0),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists intelligence_acquisition_jobs_claim_idx
  on public.intelligence_acquisition_jobs(status, next_retry_at, scheduled_for)
  where status in ('queued','retry_wait');

create index if not exists intelligence_acquisition_jobs_source_idx
  on public.intelligence_acquisition_jobs(source_id, created_at desc);

alter table public.intelligence_acquisition_jobs enable row level security;
revoke all on public.intelligence_acquisition_jobs from anon, authenticated;
grant all on public.intelligence_acquisition_jobs to service_role;

create or replace function public.prepare_intelligence_source_schedule()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.acquisition_enabled then
    if tg_op = 'INSERT' then
      new.next_acquisition_at := pg_catalog.now();
    elsif old.acquisition_enabled is distinct from new.acquisition_enabled
       or old.source_url is distinct from new.source_url
       or old.acquisition_connector is distinct from new.acquisition_connector
       or old.acquisition_rules is distinct from new.acquisition_rules
       or old.acquisition_interval_minutes is distinct from new.acquisition_interval_minutes then
      new.next_acquisition_at := pg_catalog.now();
    end if;
  else
    new.next_acquisition_at := null;
    if tg_op = 'UPDATE' and old.acquisition_enabled
       and new.last_acquisition_status not in ('failed','partial') then
      new.last_acquisition_status := 'disabled';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists intelligence_sources_acquisition_schedule on public.intelligence_sources;
create trigger intelligence_sources_acquisition_schedule
  before insert or update of acquisition_enabled, source_url, acquisition_connector, acquisition_rules, acquisition_interval_minutes
  on public.intelligence_sources
  for each row execute function public.prepare_intelligence_source_schedule();

revoke all on function public.prepare_intelligence_source_schedule() from public, anon, authenticated;
grant execute on function public.prepare_intelligence_source_schedule() to service_role;

create or replace function public.enqueue_due_intelligence_acquisition_jobs(p_limit integer default 20)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due_sources as (
    select src.id
    from public.intelligence_sources src
    where src.is_active = true
      and src.access_status = 'approved'
      and src.acquisition_enabled = true
      and src.acquisition_mode = 'api'
      and src.source_url is not null
      and (src.next_acquisition_at is null or src.next_acquisition_at <= pg_catalog.now())
      and not exists (
        select 1
        from public.intelligence_acquisition_jobs pending
        where pending.source_id = src.id
          and pending.status in ('queued','running','retry_wait')
      )
    order by src.next_acquisition_at nulls first, src.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 20), 50))
  ),
  advanced_sources as (
    update public.intelligence_sources src
    set next_acquisition_at = pg_catalog.now() + (src.acquisition_interval_minutes * interval '1 minute'),
        last_acquisition_status = 'queued',
        last_acquisition_error = null
    from due_sources due
    where src.id = due.id
    returning src.id
  )
  insert into public.intelligence_acquisition_jobs(source_id, scheduled_for, next_retry_at)
  select id, pg_catalog.now(), pg_catalog.now()
  from advanced_sources;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.claim_intelligence_acquisition_jobs(p_limit integer default 3)
returns setof public.intelligence_acquisition_jobs
language sql
security definer
set search_path = ''
as $$
  with candidates as (
    select job.id
    from public.intelligence_acquisition_jobs job
    where job.status in ('queued','retry_wait')
      and job.next_retry_at <= pg_catalog.now()
    order by job.scheduled_for, job.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 3), 10))
  )
  update public.intelligence_acquisition_jobs job
  set status = 'running',
      attempt_count = job.attempt_count + 1,
      started_at = pg_catalog.now(),
      finished_at = null,
      error_message = null,
      updated_at = pg_catalog.now()
  from candidates
  where job.id = candidates.id
  returning job.*;
$$;

create or replace function public.recover_stale_intelligence_acquisition_jobs(p_stale_minutes integer default 20)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with recovered_jobs as (
    update public.intelligence_acquisition_jobs job
    set status = case when job.attempt_count >= job.max_attempts then 'failed' else 'retry_wait' end,
        next_retry_at = case
          when job.attempt_count >= job.max_attempts then job.next_retry_at
          else pg_catalog.now() + interval '2 minutes'
        end,
        finished_at = case when job.attempt_count >= job.max_attempts then pg_catalog.now() else null end,
        error_message = coalesce(job.error_message, 'Worker lease expired; job recovered by the scheduler.'),
        updated_at = pg_catalog.now()
    where job.status = 'running'
      and job.started_at < pg_catalog.now() - pg_catalog.make_interval(mins => greatest(5, least(coalesce(p_stale_minutes, 20), 240)))
    returning job.source_id, job.status, job.error_message
  )
  update public.intelligence_sources src
  set last_acquisition_status = recovered_jobs.status,
      last_acquisition_error = recovered_jobs.error_message,
      connection_status = case when recovered_jobs.status = 'failed' then 'error' else src.connection_status end,
      last_acquisition_attempt_at = pg_catalog.now()
  from recovered_jobs
  where src.id = recovered_jobs.source_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.enqueue_due_intelligence_acquisition_jobs(integer) from public, anon, authenticated;
revoke all on function public.claim_intelligence_acquisition_jobs(integer) from public, anon, authenticated;
revoke all on function public.recover_stale_intelligence_acquisition_jobs(integer) from public, anon, authenticated;
grant execute on function public.enqueue_due_intelligence_acquisition_jobs(integer) to service_role;
grant execute on function public.claim_intelligence_acquisition_jobs(integer) to service_role;
grant execute on function public.recover_stale_intelligence_acquisition_jobs(integer) to service_role;

-- The dispatcher reads both values from Supabase Vault. No credentials are committed to Git.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault with schema vault;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.invoke_intelligence_acquisition()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_url text;
  v_cron_secret text;
begin
  select decrypted_secret
    into v_project_url
  from vault.decrypted_secrets
  where name = 'project_url'
  limit 1;

  select decrypted_secret
    into v_cron_secret
  from vault.decrypted_secrets
  where name = 'lovable_cron_secret'
  limit 1;

  if v_project_url is null or v_cron_secret is null then
    raise log 'Intelligence acquisition scheduler is waiting for project_url and lovable_cron_secret in Supabase Vault.';
    return;
  end if;

  perform net.http_post(
    url := pg_catalog.rtrim(v_project_url, '/') || '/functions/v1/intelligence-acquisition',
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_cron_secret
    ),
    body := '{"trigger":"cron","background":true}'::jsonb,
    timeout_milliseconds := 120000
  );
end;
$$;

revoke all on function private.invoke_intelligence_acquisition() from public, anon, authenticated;

select cron.schedule(
  'agbi-intelligence-acquisition-dispatch',
  '*/5 * * * *',
  'select private.invoke_intelligence_acquisition();'
);

comment on table public.intelligence_acquisition_jobs is
  'Durable job history for permitted API/feed acquisition. Automatic retries never verify or publish records.';
comment on column public.intelligence_sources.acquisition_rules is
  'Per-source JSON collection rules: allowed hosts, field mapping, item path, keywords, classification defaults and maximum item count.';
comment on column public.intelligence_records.acquisition_key is
  'Stable per-source SHA-256 key used to prevent duplicate ingestion of the same source item.';
