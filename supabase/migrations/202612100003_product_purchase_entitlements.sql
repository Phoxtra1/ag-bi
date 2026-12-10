-- Stripe-backed product orders and customer access entitlements.
alter table public.information_products add column if not exists deliverable_content jsonb not null default '{}'::jsonb;
revoke all on public.information_products from anon, authenticated;
grant select (id,title,slug,product_type,description,scope,sector_id,geography,currency,price,pricing_method,access_duration_days,delivery_format,product_status,preview_content,published_at,updated_at) on public.information_products to anon, authenticated;
create table if not exists public.information_product_orders (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, product_id uuid not null references public.information_products(id) on delete restrict, stripe_checkout_session_id text unique, stripe_payment_intent_id text, amount numeric(12,2) not null, currency text not null, payment_status text not null default 'pending' check(payment_status in ('pending','paid','failed','refunded','expired')), paid_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists information_product_orders_user_idx on public.information_product_orders(user_id,created_at desc);
create index if not exists information_product_orders_product_idx on public.information_product_orders(product_id);
create table if not exists public.information_product_entitlements (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, product_id uuid not null references public.information_products(id) on delete restrict, order_id uuid not null unique references public.information_product_orders(id) on delete restrict, granted_at timestamptz not null default now(), expires_at timestamptz, access_status text not null default 'active' check(access_status in ('active','expired','revoked')), unique(user_id,product_id,order_id));
create index if not exists information_product_entitlements_user_idx on public.information_product_entitlements(user_id,access_status);
alter table public.information_product_orders enable row level security;
alter table public.information_product_entitlements enable row level security;
drop policy if exists own_product_orders_read on public.information_product_orders;
create policy own_product_orders_read on public.information_product_orders for select to authenticated using(user_id=auth.uid());
drop policy if exists own_product_entitlements_read on public.information_product_entitlements;
create policy own_product_entitlements_read on public.information_product_entitlements for select to authenticated using(user_id=auth.uid());
revoke all on public.information_product_orders from anon,authenticated;
revoke all on public.information_product_entitlements from anon,authenticated;
grant select on public.information_product_orders,public.information_product_entitlements to authenticated;
grant all on public.information_product_orders,public.information_product_entitlements to service_role;