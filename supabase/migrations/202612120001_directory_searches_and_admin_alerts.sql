-- Directory search activity and administrator-managed intelligence alerts.
-- Existing customer-owned alert records are intentionally preserved.

create table if not exists public.directory_search_events (
  id uuid primary key default gen_random_uuid(),
  search_term text not null,
  created_at timestamptz not null default now(),
  constraint directory_search_events_term_length check (char_length(btrim(search_term)) between 2 and 100)
);
create index if not exists directory_search_events_created_idx
  on public.directory_search_events(created_at desc);
create index if not exists directory_search_events_term_idx
  on public.directory_search_events(lower(btrim(search_term)), created_at desc);
alter table public.directory_search_events enable row level security;
revoke all on public.directory_search_events from public, anon, authenticated;
grant insert on public.directory_search_events to anon, authenticated;
grant select (id) on public.directory_search_events to anon, authenticated;
drop policy if exists directory_search_events_public_insert on public.directory_search_events;
create policy directory_search_events_public_insert
  on public.directory_search_events for insert to anon, authenticated
  with check (char_length(btrim(search_term)) between 2 and 100);
drop policy if exists directory_search_events_no_read on public.directory_search_events;
create policy directory_search_events_no_read
  on public.directory_search_events for select to anon, authenticated
  using (false);

create or replace view public.popular_directory_searches as
select lower(btrim(search_term)) as search_term, count(*)::integer as search_count
from public.directory_search_events
where created_at >= now() - interval '30 days'
group by lower(btrim(search_term))
having count(*) >= 1
order by count(*) desc, lower(btrim(search_term))
limit 8;
grant select on public.popular_directory_searches to anon, authenticated;

create table if not exists public.intelligence_alert_rules (
  id uuid primary key default gen_random_uuid(),
  alert_name text not null,
  keywords text[] not null default '{}',
  sector_id uuid references public.intelligence_sectors(id) on delete set null,
  record_types text[] not null default '{}',
  frequency text not null default 'daily'
    check (frequency in ('every_15_minutes','daily','weekly')),
  is_active boolean not null default true,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint intelligence_alert_rules_name_length check (char_length(btrim(alert_name)) between 1 and 100),
  constraint intelligence_alert_rules_criteria check (cardinality(keywords) > 0 or sector_id is not null or cardinality(record_types) > 0)
);
create index if not exists intelligence_alert_rules_due_idx
  on public.intelligence_alert_rules(is_active, frequency, last_checked_at)
  where is_active = true;
alter table public.intelligence_alert_rules enable row level security;
revoke all on public.intelligence_alert_rules from public, anon, authenticated;
grant all on public.intelligence_alert_rules to service_role;

create table if not exists public.intelligence_alert_deliveries (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid not null references public.intelligence_alert_rules(id) on delete cascade,
  record_id uuid not null references public.intelligence_records(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz not null default now(),
  unique(rule_id, record_id, user_id)
);
create index if not exists intelligence_alert_deliveries_user_idx
  on public.intelligence_alert_deliveries(user_id, delivered_at desc);
alter table public.intelligence_alert_deliveries enable row level security;
revoke all on public.intelligence_alert_deliveries from public, anon, authenticated;
grant all on public.intelligence_alert_deliveries to service_role;

create or replace function public.deliver_admin_intelligence_alert(
  p_rule_id uuid,
  p_record_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alert_name text;
  v_count integer;
begin
  select rule.alert_name into v_alert_name
  from public.intelligence_alert_rules rule
  where rule.id = p_rule_id and rule.is_active = true;

  if v_alert_name is null then
    return 0;
  end if;

  with recipients as (
    select profile.id as user_id
    from public.profiles profile
    where coalesce(profile.account_status, 'active') = 'active'
  ),
  new_deliveries as (
    insert into public.intelligence_alert_deliveries(rule_id, record_id, user_id)
    select p_rule_id, record.id, recipient.user_id
    from unnest(coalesce(p_record_ids, '{}'::uuid[])) as requested(record_id)
    join public.intelligence_records record on record.id = requested.record_id
    cross join recipients recipient
    where record.verification_status = 'verified'
      and record.publication_status = 'published'
    on conflict (rule_id, record_id, user_id) do nothing
    returning record_id, user_id
  ),
  created_notifications as (
    insert into public.customer_notifications(user_id, event_type, title, message, link_tab, related_id)
    select
      delivery.user_id,
      'intelligence_alert',
      'New intelligence update',
      record.title || ' — ' || v_alert_name,
      'notifications',
      record.id::text
    from new_deliveries delivery
    join public.intelligence_records record on record.id = delivery.record_id
    returning id
  )
  select count(*)::integer into v_count from created_notifications;

  return coalesce(v_count, 0);
end;
$$;
revoke all on function public.deliver_admin_intelligence_alert(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.deliver_admin_intelligence_alert(uuid, uuid[]) to service_role;

comment on table public.intelligence_alert_rules is
  'System Manager rules for distributing newly published, verified intelligence to active customer accounts.';
comment on table public.directory_search_events is
  'Anonymous search terms used to calculate real popular searches in the public Information Directory.';
