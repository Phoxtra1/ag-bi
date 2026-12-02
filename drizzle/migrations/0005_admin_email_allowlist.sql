CREATE TABLE public.admin_email_allowlist (email text PRIMARY KEY CHECK (email = lower(email)), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.admin_email_allowlist TO service_role;
ALTER TABLE public.admin_email_allowlist ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email)
  on conflict (id) do update set email = excluded.email;
  if exists (select 1 from public.admin_email_allowlist a where a.email = lower(new.email)) then
    insert into public.user_roles(user_id, role)
    select new.id, 'admin' where not exists (select 1 from public.user_roles r where r.user_id = new.id and r.role = 'admin');
  end if;
  return new;
end; $$;

CREATE OR REPLACE FUNCTION public.grant_allowlisted_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  insert into public.user_roles(user_id, role)
  select p.id, 'admin' from public.profiles p
  where lower(p.email) = new.email
    and not exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin');
  return new;
end; $$;
CREATE TRIGGER on_admin_allowlist_insert AFTER INSERT ON public.admin_email_allowlist FOR EACH ROW EXECUTE FUNCTION public.grant_allowlisted_admin();