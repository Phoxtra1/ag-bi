-- Commercial marketplace: verified entity profiles, recurring product subscriptions,
-- customer intelligence alerts, and a safe public directory surface.

-- Keep this migration self-contained for installations where the earlier acquisition
-- worker migration has not yet installed these scheduler/Vault dependencies.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault with schema vault;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to postgres, service_role;

-- 1) Richer commercial product packaging and real recurring billing intervals.
alter table public.information_products
  add column if not exists subscription_interval text not null default 'month',
  add column if not exists subscription_interval_count integer not null default 3,
  add column if not exists coverage_start_date date,
  add column if not exists coverage_end_date date,
  add column if not exists record_count integer,
  add column if not exists refresh_frequency text,
  add column if not exists methodology text;

alter table public.information_products
  drop constraint if exists information_products_subscription_interval_check,
  drop constraint if exists information_products_subscription_interval_count_check,
  drop constraint if exists information_products_record_count_check,
  drop constraint if exists information_products_coverage_dates_check;

grant select (
  subscription_interval, subscription_interval_count, coverage_start_date, coverage_end_date,
  record_count, refresh_frequency, methodology
) on public.information_products to anon, authenticated;

alter table public.information_products
  add constraint information_products_subscription_interval_check
    check (subscription_interval in ('week','month','year')),
  add constraint information_products_subscription_interval_count_check
    check (subscription_interval_count between 1 and 12),
  add constraint information_products_record_count_check
    check (record_count is null or record_count >= 0),
  add constraint information_products_coverage_dates_check
    check (coverage_start_date is null or coverage_end_date is null or coverage_start_date <= coverage_end_date);

alter table public.information_product_orders
  add column if not exists stripe_subscription_id text;

-- Customer transaction history does not need Stripe Checkout or subscription IDs.
revoke all on public.information_product_orders from anon, authenticated;
grant select (
  id, user_id, product_id, stripe_payment_intent_id, amount, currency,
  payment_status, paid_at, created_at, updated_at
) on public.information_product_orders to authenticated;

create index if not exists information_product_orders_subscription_idx
  on public.information_product_orders(stripe_subscription_id)
  where stripe_subscription_id is not null;

create table if not exists public.information_product_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.information_products(id) on delete restrict,
  order_id uuid not null unique references public.information_product_orders(id) on delete restrict,
  stripe_subscription_id text not null unique,
  stripe_customer_id text,
  status text not null default 'incomplete'
    check (status in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
  billing_interval text not null default 'month'
    check (billing_interval in ('week','month','year')),
  billing_interval_count integer not null default 3
    check (billing_interval_count between 1 and 12),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists information_product_subscriptions_user_idx
  on public.information_product_subscriptions(user_id, status, current_period_end desc);
create index if not exists information_product_subscriptions_product_idx
  on public.information_product_subscriptions(product_id, status);

alter table public.information_product_subscriptions enable row level security;
revoke all on public.information_product_subscriptions from anon, authenticated;
grant select (
  id, user_id, product_id, status, billing_interval, billing_interval_count,
  current_period_start, current_period_end, cancel_at_period_end, canceled_at,
  created_at, updated_at
) on public.information_product_subscriptions to authenticated;
grant all on public.information_product_subscriptions to service_role;

drop policy if exists information_product_subscriptions_read_own on public.information_product_subscriptions;
create policy information_product_subscriptions_read_own
  on public.information_product_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

-- 2) Marketplace publication controls on canonical company and organization entities.
alter table public.intelligence_entities
  add column if not exists marketplace_role text not null default 'none',
  add column if not exists marketplace_visibility boolean not null default false,
  add column if not exists public_summary text,
  add column if not exists product_categories text[] not null default '{}';

alter table public.intelligence_entities
  drop constraint if exists intelligence_entities_marketplace_role_check,
  add constraint intelligence_entities_marketplace_role_check
    check (marketplace_role in ('none','company','buyer','seller','buyer_seller'));

create index if not exists intelligence_entities_marketplace_idx
  on public.intelligence_entities(marketplace_visibility, marketplace_role, entity_status)
  where marketplace_visibility = true;

-- Only active business/organization entities deliberately marked for publication,
-- and linked through confirmed relationships to verified, published records, are public.
-- Registration numbers, source IDs, raw attributes, internal evidence and contacts are not exposed.
create or replace view public.published_intelligence_entity_directory
with (security_barrier = true)
as
select
  entity.id,
  entity.display_name,
  entity.entity_type,
  entity.marketplace_role,
  entity.public_summary,
  entity.product_categories,
  entity.website_url,
  entity.sector_id,
  sector.name as sector_name,
  sector.slug as sector_slug,
  entity.country,
  entity.region,
  entity.city,
  max(record.last_verified_at) as last_verified_at,
  max(record.published_at) as published_at
from public.intelligence_entities entity
join public.intelligence_entity_records link
  on link.entity_id = entity.id
 and link.link_status = 'confirmed'
join public.intelligence_record_evidence accepted_profile_evidence
  on accepted_profile_evidence.id = link.evidence_id
 and accepted_profile_evidence.evidence_status = 'accepted'
join public.intelligence_records record
  on record.id = link.record_id
 and record.verification_status = 'verified'
 and record.publication_status = 'published'
left join public.intelligence_sectors sector on sector.id = entity.sector_id
where entity.entity_type in ('business','organization')
  and entity.entity_status = 'active'
  and entity.marketplace_visibility = true
  and entity.marketplace_role <> 'none'
group by
  entity.id, entity.display_name, entity.entity_type, entity.marketplace_role,
  entity.public_summary, entity.product_categories, entity.website_url,
  entity.sector_id, sector.name, sector.slug, entity.country, entity.region, entity.city;

grant select on public.published_intelligence_entity_directory to anon, authenticated;

-- Buyer/seller pairings appear only when both business profiles are public and the
-- underlying relationship has been explicitly confirmed by the System Manager.
create or replace view public.published_intelligence_buyer_seller_directory
with (security_barrier = true)
as
select
  relationship.id,
  buyer.id as buyer_entity_id,
  buyer.display_name as buyer_name,
  buyer.sector_name as buyer_sector,
  buyer.product_categories as buyer_product_categories,
  buyer.country as buyer_country,
  seller.id as seller_entity_id,
  seller.display_name as seller_name,
  seller.sector_name as seller_sector,
  seller.product_categories as seller_product_categories,
  seller.country as seller_country,
  relationship.relationship_type,
  relationship.rationale,
  relationship.confidence,
  relationship.created_at
from public.intelligence_entity_relationships relationship
join public.intelligence_record_evidence accepted_evidence
  on accepted_evidence.id = relationship.evidence_id
 and accepted_evidence.evidence_status = 'accepted'
join public.published_intelligence_entity_directory buyer
  on buyer.id = relationship.from_entity_id
 and buyer.marketplace_role in ('buyer','buyer_seller')
join public.published_intelligence_entity_directory seller
  on seller.id = relationship.to_entity_id
 and seller.marketplace_role in ('seller','buyer_seller')
where relationship.relationship_status = 'confirmed'
  and relationship.from_entity_id <> relationship.to_entity_id
union all
select
  relationship.id,
  buyer.id as buyer_entity_id,
  buyer.display_name as buyer_name,
  buyer.sector_name as buyer_sector,
  buyer.product_categories as buyer_product_categories,
  buyer.country as buyer_country,
  seller.id as seller_entity_id,
  seller.display_name as seller_name,
  seller.sector_name as seller_sector,
  seller.product_categories as seller_product_categories,
  seller.country as seller_country,
  relationship.relationship_type,
  relationship.rationale,
  relationship.confidence,
  relationship.created_at
from public.intelligence_entity_relationships relationship
join public.intelligence_record_evidence accepted_evidence
  on accepted_evidence.id = relationship.evidence_id
 and accepted_evidence.evidence_status = 'accepted'
join public.published_intelligence_entity_directory seller
  on seller.id = relationship.from_entity_id
 and seller.marketplace_role in ('seller','buyer_seller')
join public.published_intelligence_entity_directory buyer
  on buyer.id = relationship.to_entity_id
 and buyer.marketplace_role in ('buyer','buyer_seller')
where relationship.relationship_status = 'confirmed'
  and relationship.from_entity_id <> relationship.to_entity_id;

grant select on public.published_intelligence_buyer_seller_directory to anon, authenticated;

-- 3) Customer-specific intelligence alert rules.
create table if not exists public.customer_intelligence_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_name text not null,
  keywords text[] not null default '{}',
  sector_id uuid references public.intelligence_sectors(id) on delete cascade,
  record_types text[] not null default '{}',
  frequency text not null default 'daily'
    check (frequency in ('every_15_minutes','daily','weekly')),
  is_active boolean not null default true,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(btrim(alert_name)) between 1 and 100),
  check (cardinality(keywords) > 0 or sector_id is not null or cardinality(record_types) > 0)
);

create index if not exists customer_intelligence_alerts_due_idx
  on public.customer_intelligence_alerts(is_active, frequency, last_checked_at)
  where is_active = true;
create index if not exists customer_intelligence_alerts_user_idx
  on public.customer_intelligence_alerts(user_id, created_at desc);

alter table public.customer_intelligence_alerts enable row level security;
revoke all on public.customer_intelligence_alerts from anon, authenticated;
grant select, insert, update, delete on public.customer_intelligence_alerts to authenticated;
grant all on public.customer_intelligence_alerts to service_role;

drop policy if exists customer_intelligence_alerts_read_own on public.customer_intelligence_alerts;
create policy customer_intelligence_alerts_read_own
  on public.customer_intelligence_alerts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists customer_intelligence_alerts_insert_own on public.customer_intelligence_alerts;
create policy customer_intelligence_alerts_insert_own
  on public.customer_intelligence_alerts for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists customer_intelligence_alerts_update_own on public.customer_intelligence_alerts;
create policy customer_intelligence_alerts_update_own
  on public.customer_intelligence_alerts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists customer_intelligence_alerts_delete_own on public.customer_intelligence_alerts;
create policy customer_intelligence_alerts_delete_own
  on public.customer_intelligence_alerts for delete to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.customer_intelligence_alert_deliveries (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.customer_intelligence_alerts(id) on delete cascade,
  record_id uuid not null references public.intelligence_records(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz not null default now(),
  unique(alert_id, record_id)
);

create index if not exists customer_intelligence_alert_deliveries_user_idx
  on public.customer_intelligence_alert_deliveries(user_id, delivered_at desc);

-- Insert delivery receipts and their customer notifications in one transaction.
-- This prevents lost alerts or duplicate notifications if a worker is retried.
create or replace function public.deliver_customer_intelligence_alert(
  p_alert_id uuid,
  p_record_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $alert_fn$
declare
  v_user_id uuid;
  v_alert_name text;
  v_count integer;
begin
  select alert.user_id, alert.alert_name
    into v_user_id, v_alert_name
  from public.customer_intelligence_alerts alert
  where alert.id = p_alert_id and alert.is_active = true;

  if v_user_id is null then
    return 0;
  end if;

  with new_deliveries as (
    insert into public.customer_intelligence_alert_deliveries(alert_id, record_id, user_id)
    select p_alert_id, record.id, v_user_id
    from unnest(coalesce(p_record_ids, '{}'::uuid[])) as requested(record_id)
    join public.intelligence_records record on record.id = requested.record_id
    where record.verification_status = 'verified'
      and record.publication_status = 'published'
    on conflict (alert_id, record_id) do nothing
    returning record_id
  )
  insert into public.customer_notifications(user_id, event_type, title, message, link_tab, related_id)
  select
    v_user_id,
    'intelligence_alert',
    'New intelligence matches your alert',
    record.title || ' matches "' || v_alert_name || '".',
    'alerts',
    record.id::text
  from new_deliveries delivery
  join public.intelligence_records record on record.id = delivery.record_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$alert_fn$;

revoke all on function public.deliver_customer_intelligence_alert(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.deliver_customer_intelligence_alert(uuid, uuid[]) to service_role;

alter table public.customer_intelligence_alert_deliveries enable row level security;
revoke all on public.customer_intelligence_alert_deliveries from anon, authenticated;
grant all on public.customer_intelligence_alert_deliveries to service_role;

-- 4) Scheduled alert dispatch. The dispatcher uses the same protected Vault secret
-- already configured for the automated intelligence acquisition worker.
create or replace function private.invoke_marketplace_intelligence_alerts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_url text;
  v_cron_secret text;
begin
  select decrypted_secret into v_project_url
  from vault.decrypted_secrets where name = 'project_url' limit 1;

  select decrypted_secret into v_cron_secret
  from vault.decrypted_secrets where name = 'lovable_cron_secret' limit 1;

  if v_project_url is null or v_cron_secret is null then
    raise log 'Marketplace intelligence alerts are waiting for project_url and lovable_cron_secret in Supabase Vault.';
    return;
  end if;

  perform net.http_post(
    url := pg_catalog.rtrim(v_project_url, '/') || '/functions/v1/marketplace-intelligence-alerts',
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_cron_secret
    ),
    body := '{"trigger":"cron"}'::jsonb,
    timeout_milliseconds := 120000
  );
end;
$$;

revoke all on function private.invoke_marketplace_intelligence_alerts() from public, anon, authenticated;

-- Make the scheduler declaration safe to re-run during a controlled recovery.
select cron.unschedule(jobid)
from cron.job
where jobname = 'agbi-marketplace-intelligence-alerts';

select cron.schedule(
  'agbi-marketplace-intelligence-alerts',
  '*/15 * * * *',
  'select private.invoke_marketplace_intelligence_alerts();'
);

comment on table public.customer_intelligence_alerts is
  'Customer-owned rules for matching newly verified and published business intelligence records.';
comment on view public.published_intelligence_entity_directory is
  'Sanitized public business profiles; excludes registration numbers, contact records and internal evidence.';
comment on view public.published_intelligence_buyer_seller_directory is
  'Confirmed relationships between deliberately published buyer/seller entity profiles only.';
