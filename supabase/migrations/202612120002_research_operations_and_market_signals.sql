-- Research operations: voluntary Market Signals, Dipa analysis workflow, evidence findings,
-- source health history and immutable report versions. Additive only; existing data is preserved.

create table if not exists public.market_signal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null default 'market_observation'
    check (signal_type in ('market_observation','buyer_demand','supplier_update','price_change','trade_update','opportunity','risk','other')),
  sector_id uuid references public.intelligence_sectors(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 4 and 180),
  details text not null check (char_length(btrim(details)) between 20 and 8000),
  geography text,
  observed_at timestamptz,
  source_url text,
  supporting_reference text,
  status text not null default 'submitted'
    check (status in ('submitted','under_review','accepted','rejected','requires_clarification')),
  reviewer_notes text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint market_signal_source_url_https check (source_url is null or source_url ~ '^https://')
);
create index if not exists market_signal_contributions_queue_idx
  on public.market_signal_contributions(status, created_at desc);
create index if not exists market_signal_contributions_sector_idx
  on public.market_signal_contributions(sector_id, created_at desc);
alter table public.market_signal_contributions enable row level security;
revoke all on public.market_signal_contributions from public, anon, authenticated;
grant insert (user_id, signal_type, sector_id, title, details, geography, observed_at, source_url, supporting_reference)
  on public.market_signal_contributions to authenticated;
grant all on public.market_signal_contributions to service_role;
drop policy if exists market_signals_submit_own on public.market_signal_contributions;
create policy market_signals_submit_own on public.market_signal_contributions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'submitted'
    and reviewed_by is null and reviewed_at is null and reviewer_notes is null);

create table if not exists public.research_analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  record_id uuid references public.intelligence_records(id) on delete set null,
  contribution_id uuid references public.market_signal_contributions(id) on delete set null,
  job_type text not null default 'evidence_analysis'
    check (job_type in ('evidence_analysis','trend_analysis','entity_resolution','risk_assessment','report_synthesis')),
  status text not null default 'queued'
    check (status in ('queued','running','succeeded','partial','failed','cancelled')),
  provider text,
  model_name text,
  prompt_version text,
  input_snapshot jsonb not null default '{}'::jsonb,
  result jsonb,
  error_message text,
  requested_by uuid references auth.users(id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (record_id is not null or contribution_id is not null)
);
create index if not exists research_analysis_jobs_queue_idx
  on public.research_analysis_jobs(status, created_at);
create index if not exists research_analysis_jobs_record_idx
  on public.research_analysis_jobs(record_id, created_at desc);

create table if not exists public.research_findings (
  id uuid primary key default gen_random_uuid(),
  analysis_job_id uuid references public.research_analysis_jobs(id) on delete set null,
  record_id uuid references public.intelligence_records(id) on delete set null,
  contribution_id uuid references public.market_signal_contributions(id) on delete set null,
  finding_type text not null default 'insight'
    check (finding_type in ('fact','trend','opportunity','risk','estimate','assumption','insight','data_gap')),
  title text not null,
  finding_text text not null,
  confidence numeric(5,4) check (confidence is null or confidence between 0 and 1),
  evidence_ids uuid[] not null default '{}',
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','source_confirmed','corroborated','disputed','rejected')),
  publication_status text not null default 'draft'
    check (publication_status in ('draft','review','approved','published','rejected','archived')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (record_id is not null or contribution_id is not null or analysis_job_id is not null)
);
create index if not exists research_findings_review_idx
  on public.research_findings(publication_status, verification_status, created_at desc);

create table if not exists public.research_source_health_checks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.intelligence_sources(id) on delete cascade,
  checked_at timestamptz not null default now(),
  status text not null check (status in ('healthy','degraded','unavailable','blocked','not_checked')),
  http_status integer,
  response_time_ms integer,
  items_seen integer not null default 0,
  error_code text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb
);
create index if not exists research_source_health_latest_idx
  on public.research_source_health_checks(source_id, checked_at desc);

create table if not exists public.research_report_versions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  version integer not null check (version > 0),
  snapshot jsonb not null,
  change_summary text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(report_id, version)
);
create index if not exists research_report_versions_history_idx
  on public.research_report_versions(report_id, version desc);

create or replace function public.capture_research_report_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
  next_version integer;
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'updated_at') is not distinct from (to_jsonb(old) - 'updated_at') then
    return new;
  end if;

  select coalesce(max(version), 0) + 1
    into next_version
    from public.research_report_versions
   where report_id = new.id;

  insert into public.research_report_versions(report_id, version, snapshot, change_summary, created_by)
  values (
    new.id,
    next_version,
    to_jsonb(new),
    case when tg_op = 'INSERT' then 'Report created' else 'Report updated' end,
    auth.uid()
  );

  return new;
end;
$;

revoke all on function public.capture_research_report_version() from public, anon, authenticated;
grant execute on function public.capture_research_report_version() to service_role;

drop trigger if exists reports_capture_research_version on public.reports;
create trigger reports_capture_research_version
  after insert or update on public.reports
  for each row execute function public.capture_research_report_version();

-- All research operations are accessed through the authenticated System Manager
-- admin-desk allowlist or privileged Edge Functions, never direct customer reads.
alter table public.research_analysis_jobs enable row level security;
alter table public.research_findings enable row level security;
alter table public.research_source_health_checks enable row level security;
alter table public.research_report_versions enable row level security;
revoke all on public.research_analysis_jobs, public.research_findings,
  public.research_source_health_checks, public.research_report_versions
  from public, anon, authenticated;
grant all on public.research_analysis_jobs, public.research_findings,
  public.research_source_health_checks, public.research_report_versions
  to service_role;

comment on table public.market_signal_contributions is
  'Voluntary customer-submitted market signals. Submissions are unverified and private until reviewed.';
comment on table public.research_analysis_jobs is
  'Auditable Dipa analysis queue with provider/model and immutable input/output snapshots.';
comment on table public.research_findings is
  'Evidence-linked findings; publication requires explicit human review and approval.';
comment on table public.research_source_health_checks is
  'Historical source availability and collection health observations; never synthetic metrics.';
comment on table public.research_report_versions is
  'Immutable snapshots of customer research reports at each approved version.';
