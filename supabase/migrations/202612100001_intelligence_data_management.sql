-- Central Intelligence Database for the System Manager.
-- All reads and writes are performed through the authenticated Amineva Console System Manager Edge Function.
create table if not exists public.intelligence_sectors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  is_active boolean not null default true,
  display_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.intelligence_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  institution text,
  source_type text not null default 'other'
    check (source_type in ('fieldwork','official','company_submission','trade_data','api','publication','internal_research','other')),
  acquisition_mode text not null default 'manual'
    check (acquisition_mode in ('manual','field_collection','file_import','business_submission','api')),
  source_url text,
  access_status text not null default 'pending'
    check (access_status in ('pending','approved','restricted','inactive')),
  notes text,
  last_checked_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.intelligence_records (
  id uuid primary key default gen_random_uuid(),
  sector_id uuid not null references public.intelligence_sectors(id) on delete restrict,
  source_id uuid references public.intelligence_sources(id) on delete set null,
  title text not null,
  record_type text not null default 'industry_information'
    check (record_type in ('business_profile','supplier','manufacturer','producer','importer','exporter','buyer','market_information','trade_data','industry_information','commercial_opportunity','research_finding','other')),
  summary text,
  content jsonb not null default '{}'::jsonb,
  public_content jsonb not null default '{}'::jsonb,
  geography text,
  country text,
  source_reference text,
  evidence_url text,
  collected_at timestamptz not null default now(),
  last_verified_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','under_review','verified','contradicted','inconclusive','requires_further_confirmation')),
  publication_status text not null default 'draft'
    check (publication_status in ('draft','review','published','archived')),
  next_review_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.intelligence_records
  add constraint intelligence_verified_records_need_provenance
  check (verification_status <> 'verified' or (source_id is not null and (evidence_url is not null or source_reference is not null))),
  add constraint intelligence_published_records_must_be_verified
  check (publication_status <> 'published' or verification_status = 'verified');

create index if not exists intelligence_records_sector_idx on public.intelligence_records(sector_id, created_at desc);
create index if not exists intelligence_records_status_idx on public.intelligence_records(publication_status, verification_status);
create index if not exists intelligence_records_review_idx on public.intelligence_records(next_review_at) where publication_status = 'published';
create index if not exists intelligence_sources_active_idx on public.intelligence_sources(is_active, source_type);

create or replace function public.set_intelligence_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.enforce_intelligence_record_provenance()
returns trigger language plpgsql set search_path=public as $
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
  end if;
  if new.publication_status = 'published' and new.verification_status <> 'verified' then
    raise exception 'Only verified records can be published.';
  end if;
  return new;
end;
$;

drop trigger if exists intelligence_sectors_updated_at on public.intelligence_sectors;
create trigger intelligence_sectors_updated_at before update on public.intelligence_sectors
for each row execute function public.set_intelligence_updated_at();
drop trigger if exists intelligence_sources_updated_at on public.intelligence_sources;
create trigger intelligence_sources_updated_at before update on public.intelligence_sources
for each row execute function public.set_intelligence_updated_at();
drop trigger if exists intelligence_records_updated_at on public.intelligence_records;
create trigger intelligence_records_updated_at before update on public.intelligence_records
for each row execute function public.set_intelligence_updated_at();
drop trigger if exists intelligence_record_provenance_guard on public.intelligence_records;
create trigger intelligence_record_provenance_guard before insert or update of source_id, evidence_url, source_reference, verification_status, publication_status on public.intelligence_records
for each row execute function public.enforce_intelligence_record_provenance();

alter table public.intelligence_sectors enable row level security;
alter table public.intelligence_sources enable row level security;
alter table public.intelligence_records enable row level security;

revoke all on public.intelligence_sectors, public.intelligence_sources, public.intelligence_records from anon, authenticated;
grant all on public.intelligence_sectors, public.intelligence_sources, public.intelligence_records to service_role;

-- Public roles can read only the fields intended for the public directory.
-- Internal content, source names, evidence links and collection notes remain private.
grant select (id, name, slug, description, display_order, is_active)
  on public.intelligence_sectors to anon, authenticated;
grant select (id, is_active, access_status)
  on public.intelligence_sources to anon, authenticated;
grant select (id, sector_id, title, record_type, summary, public_content, geography, country, published_at, updated_at, publication_status, verification_status)
  on public.intelligence_records to anon, authenticated;

drop policy if exists public_read_active_intelligence_sectors on public.intelligence_sectors;
create policy public_read_active_intelligence_sectors
  on public.intelligence_sectors for select to anon, authenticated
  using (is_active = true);

drop policy if exists public_read_approved_intelligence_sources on public.intelligence_sources;
create policy public_read_approved_intelligence_sources
  on public.intelligence_sources for select to anon, authenticated
  using (is_active = true and access_status = 'approved');

drop policy if exists public_read_published_intelligence_records on public.intelligence_records;
create policy public_read_published_intelligence_records
  on public.intelligence_records for select to anon, authenticated
  using (
    publication_status = 'published'
    and verification_status = 'verified'
    and exists (
      select 1 from public.intelligence_sources src
      where src.id = intelligence_records.source_id
        and src.is_active = true
        and src.access_status = 'approved'
    )
  );

revoke all on function public.set_intelligence_updated_at() from public, anon, authenticated;
grant execute on function public.set_intelligence_updated_at() to service_role;
revoke all on function public.enforce_intelligence_record_provenance() from public, anon, authenticated;
grant execute on function public.enforce_intelligence_record_provenance() to service_role;

create or replace view public.published_intelligence_directory
with (security_invoker = true) as
select r.id, r.sector_id, s.name as sector_name, r.title, r.record_type,
       r.summary, r.public_content, r.geography, r.country, r.published_at, r.updated_at
from public.intelligence_records r
join public.intelligence_sectors s on s.id = r.sector_id
where r.publication_status = 'published'
  and r.verification_status = 'verified'
  and s.is_active = true;

create or replace view public.published_intelligence_sectors
with (security_invoker = true) as
select s.id, s.name, s.slug, s.description, s.display_order
from public.intelligence_sectors s
where s.is_active = true;

grant select on public.published_intelligence_directory, public.published_intelligence_sectors to anon, authenticated;
insert into public.intelligence_sectors(name,slug,description,display_order)
values
 ('Cold Chain & Refrigeration','cold-chain-refrigeration','Cold storage, refrigeration equipment, frozen-food handling, cold logistics and related commercial supply chains.',10),
 ('Construction & Building Materials','construction-building-materials','Construction inputs, building materials, manufacturers, importers, distributors and procurement markets.',20),
 ('Agriculture & Agribusiness Supply Chains','agriculture-agribusiness-supply-chains','Agricultural production, inputs, machinery, aggregation, processing, trade and distribution.',30)
on conflict (slug) do update set
  name=excluded.name,
  description=excluded.description,
  display_order=excluded.display_order;
