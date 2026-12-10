-- Amineva Info Solution Ecosystem Refinement
-- Adds subsectors, classification attributes, source reliability/connection tracking,
-- verification history, audit logs, customer saved items, customer notifications,
-- profile metadata, and Service Request invoice Stripe checkout fields.

-- 1. Customer profile extensions (with guard against client self-changing account_status)
alter table public.profiles
  add column if not exists organization text,
  add column if not exists phone text,
  add column if not exists country text,
  add column if not exists account_status text not null default 'active';

alter table public.profiles
  drop constraint if exists profiles_account_status_check;
alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status in ('active','suspended'));

create or replace function public.guard_profile_account_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.account_status is distinct from old.account_status
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Account status can only be changed by System Manager.';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_guard_account_status on public.profiles;
create trigger profiles_guard_account_status
  before update on public.profiles
  for each row execute function public.guard_profile_account_status();

revoke all on function public.guard_profile_account_status() from public, anon, authenticated;
grant execute on function public.guard_profile_account_status() to service_role;

-- 2. Expandable Subsectors under Intelligence Sectors
create table if not exists public.intelligence_subsectors (
  id uuid primary key default gen_random_uuid(),
  sector_id uuid not null references public.intelligence_sectors(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  is_active boolean not null default true,
  display_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(sector_id, slug)
);

create index if not exists intelligence_subsectors_sector_idx
  on public.intelligence_subsectors(sector_id, display_order, name);

drop trigger if exists intelligence_subsectors_updated_at on public.intelligence_subsectors;
create trigger intelligence_subsectors_updated_at
  before update on public.intelligence_subsectors
  for each row execute function public.set_intelligence_updated_at();

alter table public.intelligence_subsectors enable row level security;
revoke all on public.intelligence_subsectors from anon, authenticated;
grant all on public.intelligence_subsectors to service_role;
grant select (id, sector_id, name, slug, description, display_order, is_active)
  on public.intelligence_subsectors to anon, authenticated;

drop policy if exists public_read_active_intelligence_subsectors on public.intelligence_subsectors;
create policy public_read_active_intelligence_subsectors
  on public.intelligence_subsectors for select to anon, authenticated
  using (is_active = true);

create or replace view public.published_intelligence_subsectors
with (security_invoker = true) as
select sub.id, sub.sector_id, sub.name, sub.slug, sub.description, sub.display_order
from public.intelligence_subsectors sub
join public.intelligence_sectors sec on sec.id = sub.sector_id
where sub.is_active = true and sec.is_active = true;

grant select on public.published_intelligence_subsectors to anon, authenticated;

-- Seed taxonomy subsectors for the three initial industries (classifications only, never fake records)
insert into public.intelligence_subsectors(sector_id, name, slug, description, display_order)
select s.id, v.name, v.slug, v.description, v.display_order
from public.intelligence_sectors s
join (values
  ('cold-chain-refrigeration','Cold Storage & Warehousing','cold-storage-warehousing','Temperature-controlled storage facilities and cold hubs.',10),
  ('cold-chain-refrigeration','Refrigeration Equipment & Parts','refrigeration-equipment-parts','Industrial chillers, compressors, cold rooms and insulated panels.',20),
  ('cold-chain-refrigeration','Cold Logistics & Transport','cold-logistics-transport','Refrigerated transport, fleet operators and port cold-chain services.',30),
  ('construction-building-materials','Cement, Steel & Structural Materials','cement-steel-structural','Primary structural inputs, manufacturers and importers.',10),
  ('construction-building-materials','Finishing, MEP & Hardware','finishing-mep-hardware','Electrical, plumbing, tiles, roofing and hardware distributors.',20),
  ('construction-building-materials','Machinery & Contractors','machinery-contractors','Construction equipment suppliers and verified contractors.',30),
  ('agriculture-agribusiness-supply-chains','Inputs, Seeds & Fertilizers','inputs-seeds-fertilizers','Agro-input importers, blenders and wholesale distributors.',10),
  ('agriculture-agribusiness-supply-chains','Agro-Processing & Packaging','agro-processing-packaging','Processing plants, mills, packaging and value-addition facilities.',20),
  ('agriculture-agribusiness-supply-chains','Commodity Export & Aggregation','commodity-export-aggregation','Licensed aggregators, produce exporters and commodity buyers.',30)
) as v(sector_slug, name, slug, description, display_order)
  on s.slug = v.sector_slug
on conflict (sector_id, slug) do nothing;

-- 3. Source management enhancements (reliability, contact, integration connection status)
alter table public.intelligence_sources
  add column if not exists reliability_rating text not null default 'unassessed',
  add column if not exists contact_reference text,
  add column if not exists connection_status text not null default 'not_configured',
  add column if not exists last_successful_update_at timestamptz;

alter table public.intelligence_sources
  drop constraint if exists intelligence_sources_reliability_check,
  drop constraint if exists intelligence_sources_connection_check;
alter table public.intelligence_sources
  add constraint intelligence_sources_reliability_check
    check (reliability_rating in ('high','medium','low','unassessed')),
  add constraint intelligence_sources_connection_check
    check (connection_status in ('not_configured','configured','connected','error'));

-- 4. Central Intelligence Records enhancements (classifications, verification provenance, workflow states)
alter table public.intelligence_records
  add column if not exists subsector_id uuid references public.intelligence_subsectors(id) on delete set null,
  add column if not exists business_type text,
  add column if not exists product_category text,
  add column if not exists information_category text,
  add column if not exists verification_method text,
  add column if not exists verified_by text,
  add column if not exists reviewer_notes text,
  add column if not exists version integer not null default 1;

alter table public.intelligence_records
  drop constraint if exists intelligence_records_publication_status_check,
  drop constraint if exists intelligence_published_records_must_be_verified;

alter table public.intelligence_records
  add constraint intelligence_records_publication_status_check
    check (publication_status in ('draft','review','approved','published','rejected','archived')),
  add constraint intelligence_published_records_must_be_verified
    check (publication_status not in ('approved','published') or verification_status = 'verified');

create index if not exists intelligence_records_subsector_idx
  on public.intelligence_records(subsector_id) where subsector_id is not null;

create or replace function public.enforce_intelligence_record_provenance()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  source_is_approved boolean;
begin
  if new.verification_status = 'verified' then
    if new.source_id is null or (new.evidence_url is null and new.source_reference is null) then
      raise exception 'Verified records require a source and an evidence URL or source reference.';
    end if;
    select exists (
      select 1 from public.intelligence_sources src
      where src.id = new.source_id
        and src.is_active = true
        and src.access_status = 'approved'
    ) into source_is_approved;
    if not source_is_approved then
      raise exception 'The linked information source must be active and approved before verification.';
    end if;
    if new.last_verified_at is null then
      new.last_verified_at := now();
    end if;
  end if;
  if new.publication_status in ('approved','published') and new.verification_status <> 'verified' then
    raise exception 'Only verified records can be approved or published.';
  end if;
  if tg_op = 'UPDATE' and (
    new.title is distinct from old.title
    or new.summary is distinct from old.summary
    or new.content is distinct from old.content
    or new.public_content is distinct from old.public_content
    or new.verification_status is distinct from old.verification_status
    or new.publication_status is distinct from old.publication_status
  ) then
    new.version := coalesce(old.version, 1) + 1;
  end if;
  return new;
end;
$$;

drop trigger if exists intelligence_record_provenance_guard on public.intelligence_records;
create trigger intelligence_record_provenance_guard
  before insert or update on public.intelligence_records
  for each row execute function public.enforce_intelligence_record_provenance();

revoke all on function public.enforce_intelligence_record_provenance() from public, anon, authenticated;
grant execute on function public.enforce_intelligence_record_provenance() to service_role;

grant select (
  id, sector_id, subsector_id, source_id, title, record_type, business_type,
  product_category, information_category, summary, public_content, geography,
  country, last_verified_at, published_at, updated_at, publication_status, verification_status
) on public.intelligence_records to anon, authenticated;

-- Update published directory view to expose safe classification & verification date
drop view if exists public.published_intelligence_directory;
create view public.published_intelligence_directory
with (security_invoker = true) as
select
  r.id,
  r.sector_id,
  s.name as sector_name,
  r.subsector_id,
  sub.name as subsector_name,
  r.title,
  r.record_type,
  r.business_type,
  r.product_category,
  r.information_category,
  r.summary,
  r.public_content,
  r.geography,
  r.country,
  r.verification_status,
  r.last_verified_at,
  r.published_at,
  r.updated_at
from public.intelligence_records r
join public.intelligence_sectors s on s.id = r.sector_id
left join public.intelligence_subsectors sub on sub.id = r.subsector_id
where r.publication_status = 'published'
  and r.verification_status = 'verified'
  and s.is_active = true;

grant select on public.published_intelligence_directory to anon, authenticated;

-- 5. Commercial Information Products enhancements + DB-level verification guard
alter table public.information_products
  add column if not exists subsector_id uuid references public.intelligence_subsectors(id) on delete set null,
  add column if not exists information_category text,
  add column if not exists business_type text,
  add column if not exists product_category text,
  add column if not exists last_verified_at timestamptz;

create or replace function public.enforce_information_product_verification()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  rec_verified boolean;
begin
  if new.product_status = 'published' and new.intelligence_record_id is not null then
    select exists (
      select 1 from public.intelligence_records r
      where r.id = new.intelligence_record_id
        and r.verification_status = 'verified'
        and r.publication_status in ('approved','published')
    ) into rec_verified;
    if not rec_verified then
      raise exception 'A commercial product linked to a central record cannot be published until that record is verified and approved/published.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists information_products_verification_guard on public.information_products;
create trigger information_products_verification_guard
  before insert or update of product_status, intelligence_record_id on public.information_products
  for each row execute function public.enforce_information_product_verification();

revoke all on function public.enforce_information_product_verification() from public, anon, authenticated;
grant execute on function public.enforce_information_product_verification() to service_role;

revoke all on public.information_products from anon, authenticated;
grant all on public.information_products to service_role;
grant select (
  id, intelligence_record_id, title, slug, product_type, description, scope,
  sector_id, subsector_id, information_category, business_type, product_category,
  geography, currency, price, pricing_method, access_duration_days, delivery_format,
  product_status, preview_content, last_verified_at, published_at, updated_at
) on public.information_products to anon, authenticated;

-- 6. Verification History & Audit Logs (private, service_role only)
create table if not exists public.intelligence_verification_logs (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.intelligence_records(id) on delete cascade,
  previous_status text,
  new_status text not null,
  verification_method text,
  reviewer_name text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists intelligence_verification_logs_record_idx
  on public.intelligence_verification_logs(record_id, created_at desc);

alter table public.intelligence_verification_logs enable row level security;
revoke all on public.intelligence_verification_logs from anon, authenticated;
grant all on public.intelligence_verification_logs to service_role;

create or replace function public.log_intelligence_verification_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or (new.verification_status is distinct from old.verification_status) then
    insert into public.intelligence_verification_logs(
      record_id, previous_status, new_status, verification_method, reviewer_name, notes
    ) values (
      new.id,
      case when tg_op = 'INSERT' then null else old.verification_status end,
      new.verification_status,
      new.verification_method,
      new.verified_by,
      new.reviewer_notes
    );
  end if;
  return new;
end;
$$;

drop trigger if exists intelligence_record_verification_audit on public.intelligence_records;
create trigger intelligence_record_verification_audit
  after insert or update of verification_status on public.intelligence_records
  for each row execute function public.log_intelligence_verification_change();

revoke all on function public.log_intelligence_verification_change() from public, anon, authenticated;
grant execute on function public.log_intelligence_verification_change() to service_role;

create table if not exists public.platform_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null default 'system_manager',
  actor_id text,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists platform_audit_logs_created_idx
  on public.platform_audit_logs(created_at desc);

alter table public.platform_audit_logs enable row level security;
revoke all on public.platform_audit_logs from anon, authenticated;
grant all on public.platform_audit_logs to service_role;

-- 7. Service Request Management enhancements & customer communication
alter table public.infoservice_requests
  add column if not exists assigned_to text,
  add column if not exists internal_notes text,
  add column if not exists classification text,
  add column if not exists organization text;

alter table public.invoices
  add column if not exists stripe_checkout_session_id text unique,
  add column if not exists paid_at timestamptz;

drop policy if exists "Customers read messages for their own requests" on public.infoservice_messages;
create policy "Customers read messages for their own requests"
  on public.infoservice_messages for select to authenticated
  using (
    exists (
      select 1 from public.infoservice_requests r
      where r.id = infoservice_messages.request_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "Customers reply on their own requests" on public.request_activity;
create policy "Customers reply on their own requests"
  on public.request_activity for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and visible_to_customer = true
    and activity_type = 'customer_reply'
    and infoservice_request_id is not null
    and exists (
      select 1 from public.infoservice_requests r
      where r.id = infoservice_request_id
        and r.user_id = (select auth.uid())
    )
  );

-- 8. Customer Saved Information (bookmarks only — never grants paid access)
create table if not exists public.customer_saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('product','record','search')),
  product_id uuid references public.information_products(id) on delete cascade,
  record_id uuid references public.intelligence_records(id) on delete cascade,
  title text not null,
  search_query text,
  filters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists customer_saved_items_user_idx
  on public.customer_saved_items(user_id, created_at desc);

alter table public.customer_saved_items enable row level security;
revoke all on public.customer_saved_items from anon, authenticated;
grant select, insert, delete on public.customer_saved_items to authenticated;
grant all on public.customer_saved_items to service_role;

drop policy if exists "Customers manage own saved items" on public.customer_saved_items;
create policy "Customers manage own saved items"
  on public.customer_saved_items for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 9. Customer Notifications
create table if not exists public.customer_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  title text not null,
  message text not null,
  link_tab text,
  related_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists customer_notifications_user_idx
  on public.customer_notifications(user_id, is_read, created_at desc);

alter table public.customer_notifications enable row level security;
revoke all on public.customer_notifications from anon, authenticated;
grant select, update (is_read) on public.customer_notifications to authenticated;
grant all on public.customer_notifications to service_role;

drop policy if exists "Customers read own notifications" on public.customer_notifications;
create policy "Customers read own notifications"
  on public.customer_notifications for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Customers mark own notifications read" on public.customer_notifications;
create policy "Customers mark own notifications read"
  on public.customer_notifications for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Notification triggers for key lifecycle events
create or replace function public.notify_on_product_order_paid()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
begin
  if new.payment_status = 'paid' and (tg_op = 'INSERT' or old.payment_status is distinct from 'paid') then
    select title into v_title from public.information_products where id = new.product_id;
    insert into public.customer_notifications(user_id, event_type, title, message, link_tab, related_id)
    values (
      new.user_id,
      'purchase_confirmed',
      'Information product unlocked',
      coalesce(v_title, 'Your purchased information product') || ' is now available in My Information.',
      'my-information',
      new.product_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_product_order_paid on public.information_product_orders;
create trigger notify_product_order_paid
  after insert or update of payment_status on public.information_product_orders
  for each row execute function public.notify_on_product_order_paid();

create or replace function public.notify_on_report_released()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'released' and (tg_op = 'INSERT' or old.status is distinct from 'released') then
    insert into public.customer_notifications(user_id, event_type, title, message, link_tab, related_id)
    values (
      new.user_id,
      'report_released',
      'Report delivered',
      'Your report "' || new.title || '" has been released to My Reports.',
      'my-reports',
      new.id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_report_released on public.reports;
create trigger notify_report_released
  after insert or update of status on public.reports
  for each row execute function public.notify_on_report_released();

create or replace function public.notify_on_service_request_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.user_id is not null and tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.customer_notifications(user_id, event_type, title, message, link_tab, related_id)
    values (
      new.user_id,
      case when new.status = 'awaiting_customer' then 'info_requested' else 'request_updated' end,
      'Service request update (' || coalesce(new.request_reference, left(new.id::text, 8)) || ')',
      'Your service request status is now: ' || replace(new.status, '_', ' ') || '.',
      'service-requests',
      new.id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_service_request_update on public.infoservice_requests;
create trigger notify_service_request_update
  after update of status on public.infoservice_requests
  for each row execute function public.notify_on_service_request_update();

create or replace function public.notify_on_invoice_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.user_id is not null and (
    (new.status = 'issued' and (tg_op = 'INSERT' or old.status is distinct from 'issued'))
    or (new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid'))
  ) then
    insert into public.customer_notifications(user_id, event_type, title, message, link_tab, related_id)
    values (
      new.user_id,
      case when new.status = 'paid' then 'payment_confirmed' else 'invoice_issued' end,
      case when new.status = 'paid' then 'Payment confirmed' else 'Invoice ready for payment' end,
      case when new.status = 'paid'
        then 'Payment confirmed for ' || new.invoice_number || ' (' || new.currency || ' ' || new.amount::text || ').'
        else 'Invoice ' || new.invoice_number || ' (' || new.currency || ' ' || new.amount::text || ') has been issued.'
      end,
      'transactions',
      new.id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_invoice_status on public.invoices;
create trigger notify_invoice_status
  after insert or update of status on public.invoices
  for each row execute function public.notify_on_invoice_status();

revoke all on function public.notify_on_product_order_paid() from public, anon, authenticated;
revoke all on function public.notify_on_report_released() from public, anon, authenticated;
revoke all on function public.notify_on_service_request_update() from public, anon, authenticated;
revoke all on function public.notify_on_invoice_status() from public, anon, authenticated;
grant execute on function public.notify_on_product_order_paid() to service_role;
grant execute on function public.notify_on_report_released() to service_role;
grant execute on function public.notify_on_service_request_update() to service_role;
grant execute on function public.notify_on_invoice_status() to service_role;
