-- Phase 3: structured entity intelligence, evidence provenance, verification and immutable versions.
-- Historical migrations remain untouched. New tables are private to the privileged System Manager backend.

create table if not exists public.intelligence_subsectors (
  id uuid primary key default gen_random_uuid(),
  sector_id uuid not null references public.intelligence_sectors(id) on delete restrict,
  name text not null,
  slug text not null,
  description text,
  is_active boolean not null default true,
  display_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sector_id, slug),
  unique (sector_id, name)
);

alter table public.intelligence_records
  drop constraint if exists intelligence_records_verification_status_check,
  drop constraint if exists intelligence_records_publication_status_check,
  add constraint intelligence_records_verification_status_phase3_check
    check (verification_status in ('unverified','under_review','corroborated','verified','disputed','outdated','rejected','contradicted','inconclusive','requires_further_confirmation')),
  add constraint intelligence_records_publication_status_phase3_check
    check (publication_status in ('draft','review','approved','published','rejected','archived'));

alter table public.intelligence_records
  add column if not exists subsector_id uuid references public.intelligence_subsectors(id) on delete set null,
  add column if not exists business_type text,
  add column if not exists product_category text,
  add column if not exists information_category text,
  add column if not exists verification_method text,
  add column if not exists verified_by text,
  add column if not exists reviewer_notes text,
  add column if not exists version integer not null default 1;

create table if not exists public.intelligence_entities (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null default 'business'
    check (entity_type in ('business','organization','person','product','location','other')),
  display_name text not null,
  normalized_name text not null,
  registration_number text,
  website_url text,
  sector_id uuid references public.intelligence_sectors(id) on delete set null,
  country text,
  region text,
  city text,
  address text,
  entity_status text not null default 'active'
    check (entity_status in ('active','inactive','merged','under_review')),
  source_id uuid references public.intelligence_sources(id) on delete set null,
  confidence numeric(5,4) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  attributes jsonb not null default '{}'::jsonb,
  next_review_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists intelligence_entities_identity_idx
  on public.intelligence_entities(entity_type, normalized_name, coalesce(country, ''));
create index if not exists intelligence_entities_sector_idx
  on public.intelligence_entities(sector_id, entity_type, entity_status);
create index if not exists intelligence_entities_name_search_idx
  on public.intelligence_entities using gin (to_tsvector('simple', display_name || ' ' || normalized_name));

create table if not exists public.intelligence_entity_aliases (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.intelligence_entities(id) on delete cascade,
  alias text not null,
  normalized_alias text not null,
  source_id uuid references public.intelligence_sources(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(entity_id, normalized_alias)
);
create index if not exists intelligence_entity_aliases_search_idx
  on public.intelligence_entity_aliases using gin (to_tsvector('simple', alias || ' ' || normalized_alias));

create table if not exists public.intelligence_record_evidence (
  id uuid primary key default gen_random_uuid(),
  record_id uuid references public.intelligence_records(id) on delete cascade,
  entity_id uuid references public.intelligence_entities(id) on delete cascade,
  source_id uuid references public.intelligence_sources(id) on delete set null,
  evidence_type text not null default 'source_reference',
  claim_text text not null,
  excerpt text,
  evidence_url text,
  source_reference text,
  stance text not null default 'supports' check (stance in ('supports','contradicts','neutral')),
  evidence_status text not null default 'unreviewed'
    check (evidence_status in ('unreviewed','accepted','rejected','superseded')),
  source_published_at timestamptz,
  observed_at timestamptz,
  captured_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (record_id is not null or entity_id is not null),
  check (evidence_url is not null or source_reference is not null or excerpt is not null)
);
create index if not exists intelligence_evidence_record_idx on public.intelligence_record_evidence(record_id, captured_at desc);
create index if not exists intelligence_evidence_entity_idx on public.intelligence_record_evidence(entity_id, captured_at desc);
create index if not exists intelligence_evidence_source_idx on public.intelligence_record_evidence(source_id, captured_at desc);

create table if not exists public.intelligence_entity_records (
  entity_id uuid not null references public.intelligence_entities(id) on delete cascade,
  record_id uuid not null references public.intelligence_records(id) on delete cascade,
  link_type text not null default 'describes',
  link_status text not null default 'confirmed' check (link_status in ('suggested','under_review','confirmed','rejected')),
  confidence numeric(5,4) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  evidence_id uuid references public.intelligence_record_evidence(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key(entity_id, record_id, link_type)
);

create table if not exists public.intelligence_entity_relationships (
  id uuid primary key default gen_random_uuid(),
  from_entity_id uuid not null references public.intelligence_entities(id) on delete cascade,
  to_entity_id uuid not null references public.intelligence_entities(id) on delete cascade,
  relationship_type text not null,
  relationship_status text not null default 'suggested'
    check (relationship_status in ('suggested','under_review','confirmed','rejected')),
  suggestion_method text not null default 'human'
    check (suggestion_method in ('human','rule_based','ai_assisted','source_import')),
  confidence numeric(5,4) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  rationale text,
  evidence_id uuid references public.intelligence_record_evidence(id) on delete set null,
  source_id uuid references public.intelligence_sources(id) on delete set null,
  model_name text,
  reviewed_by text,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_entity_id <> to_entity_id)
);
create index if not exists intelligence_relationship_from_idx on public.intelligence_entity_relationships(from_entity_id, relationship_status);
create index if not exists intelligence_relationship_to_idx on public.intelligence_entity_relationships(to_entity_id, relationship_status);

create table if not exists public.intelligence_verification_logs (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.intelligence_records(id) on delete cascade,
  previous_verification_status text,
  new_verification_status text not null,
  previous_publication_status text,
  new_publication_status text not null,
  verification_method text,
  reviewer text,
  notes text,
  evidence_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists intelligence_verification_logs_record_idx
  on public.intelligence_verification_logs(record_id, created_at desc);

create table if not exists public.intelligence_record_versions (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.intelligence_records(id) on delete cascade,
  version integer not null,
  snapshot jsonb not null,
  change_reason text,
  changed_by text,
  created_at timestamptz not null default now(),
  unique(record_id, version)
);
create index if not exists intelligence_record_versions_history_idx
  on public.intelligence_record_versions(record_id, version desc);

alter table public.intelligence_records
  add column if not exists search_vector tsvector generated always as (
    to_tsvector('simple',
      coalesce(title,'') || ' ' || coalesce(summary,'') || ' ' ||
      coalesce(geography,'') || ' ' || coalesce(country,'') || ' ' ||
      coalesce(business_type,'') || ' ' || coalesce(product_category,'') || ' ' ||
      coalesce(content::text,'') || ' ' || coalesce(public_content::text,'')
    )
  ) stored;
create index if not exists intelligence_records_search_vector_idx
  on public.intelligence_records using gin(search_vector);

create or replace function public.bump_intelligence_record_version()
returns trigger language plpgsql set search_path=public as $$
begin
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'updated_at' - 'version' - 'search_vector')
       is distinct from
       (to_jsonb(old) - 'updated_at' - 'version' - 'search_vector') then
      new.version := old.version + 1;
    end if;
  end if;
  if new.verification_status = 'verified' and (new.next_review_at is null or new.next_review_at <= now()) then
    new.next_review_at := now() + interval '180 days';
  end if;
  return new;
end;
$$;

create or replace function public.snapshot_intelligence_record_version()
returns trigger language plpgsql set search_path=public as $$
begin
  if tg_op = 'INSERT' or new.version is distinct from old.version then
    insert into public.intelligence_record_versions(record_id, version, snapshot, change_reason)
    values (
      new.id,
      new.version,
      to_jsonb(new) - 'search_vector',
      case when tg_op = 'INSERT' then 'Initial record version' else 'Record updated' end
    )
    on conflict (record_id, version) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.log_intelligence_verification_change()
returns trigger language plpgsql set search_path=public as $
declare
  linked_evidence_ids uuid[];
begin
  if tg_op = 'INSERT'
     or new.verification_status is distinct from old.verification_status
     or new.publication_status is distinct from old.publication_status then
    select coalesce(array_agg(e.id), '{}'::uuid[])
      into linked_evidence_ids
      from public.intelligence_record_evidence e
      where e.record_id = new.id and e.evidence_status = 'accepted';

    insert into public.intelligence_verification_logs(
      record_id, previous_verification_status, new_verification_status,
      previous_publication_status, new_publication_status,
      verification_method, reviewer, notes, evidence_ids
    ) values (
      new.id,
      case when tg_op = 'INSERT' then null else old.verification_status end,
      new.verification_status,
      case when tg_op = 'INSERT' then null else old.publication_status end,
      new.publication_status,
      new.verification_method,
      new.verified_by,
      new.reviewer_notes,
      linked_evidence_ids
    );
  end if;
  return new;
end;
$;

drop trigger if exists intelligence_record_version_bump on public.intelligence_records;
create trigger intelligence_record_version_bump
before update on public.intelligence_records
for each row execute function public.bump_intelligence_record_version();

drop trigger if exists intelligence_record_version_snapshot on public.intelligence_records;
create trigger intelligence_record_version_snapshot
after insert or update on public.intelligence_records
for each row execute function public.snapshot_intelligence_record_version();

drop trigger if exists intelligence_record_verification_log on public.intelligence_records;
create trigger intelligence_record_verification_log
after insert or update on public.intelligence_records
for each row execute function public.log_intelligence_verification_change();

drop trigger if exists intelligence_subsectors_updated_at on public.intelligence_subsectors;
create trigger intelligence_subsectors_updated_at before update on public.intelligence_subsectors
for each row execute function public.set_intelligence_updated_at();

alter table public.intelligence_subsectors enable row level security;
alter table public.intelligence_entities enable row level security;
alter table public.intelligence_entity_aliases enable row level security;
alter table public.intelligence_record_evidence enable row level security;
alter table public.intelligence_entity_records enable row level security;
alter table public.intelligence_entity_relationships enable row level security;
alter table public.intelligence_verification_logs enable row level security;
alter table public.intelligence_record_versions enable row level security;

revoke all on public.intelligence_subsectors, public.intelligence_entities,
  public.intelligence_entity_aliases, public.intelligence_record_evidence,
  public.intelligence_entity_records, public.intelligence_entity_relationships,
  public.intelligence_verification_logs, public.intelligence_record_versions
  from anon, authenticated;
grant all on public.intelligence_subsectors, public.intelligence_entities,
  public.intelligence_entity_aliases, public.intelligence_record_evidence,
  public.intelligence_entity_records, public.intelligence_entity_relationships,
  public.intelligence_verification_logs, public.intelligence_record_versions
  to service_role;

revoke all on function public.bump_intelligence_record_version() from public, anon, authenticated;
revoke all on function public.snapshot_intelligence_record_version() from public, anon, authenticated;
revoke all on function public.log_intelligence_verification_change() from public, anon, authenticated;
grant execute on function public.bump_intelligence_record_version() to service_role;
grant execute on function public.snapshot_intelligence_record_version() to service_role;
grant execute on function public.log_intelligence_verification_change() to service_role;

-- Backfill a first immutable snapshot for records created before Phase 3.
insert into public.intelligence_record_versions(record_id, version, snapshot, change_reason)
select r.id, r.version, to_jsonb(r) - 'search_vector', 'Phase 3 baseline snapshot'
from public.intelligence_records r
on conflict (record_id, version) do nothing;
