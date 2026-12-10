-- Commercial information products reference approved central intelligence records.
-- Product metadata is public only when published; source and internal record content remain private.
create table if not exists public.information_products (
  id uuid primary key default gen_random_uuid(),
  intelligence_record_id uuid references public.intelligence_records(id) on delete restrict,
  title text not null,
  slug text not null unique,
  product_type text not null default 'dataset' check (product_type in ('dataset','directory','report','market_brief','subscription')),
  description text not null,
  scope text,
  sector_id uuid references public.intelligence_sectors(id) on delete restrict,
  geography text,
  currency text not null default 'GHS',
  price numeric(12,2) not null default 0 check (price >= 0),
  pricing_method text not null default 'one_time' check (pricing_method in ('one_time','subscription','quote')),
  access_duration_days integer,
  delivery_format text not null default 'dashboard' check (delivery_format in ('dashboard','download','dashboard_and_download')),
  product_status text not null default 'draft' check (product_status in ('draft','review','published','unavailable','archived')),
  preview_content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists information_products_status_idx on public.information_products(product_status,sector_id);
alter table public.information_products enable row level security;
revoke all on public.information_products from anon, authenticated;
grant all on public.information_products to service_role;
grant select (id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,product_status,preview_content,published_at,updated_at)
  on public.information_products to anon, authenticated;
drop policy if exists public_read_published_information_products on public.information_products;
create policy public_read_published_information_products on public.information_products
for select to anon,authenticated using (product_status='published');
create or replace function public.set_information_product_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists information_products_updated_at on public.information_products;
create trigger information_products_updated_at before update on public.information_products
for each row execute function public.set_information_product_updated_at();
revoke all on function public.set_information_product_updated_at() from public,anon,authenticated;
grant execute on function public.set_information_product_updated_at() to service_role;
