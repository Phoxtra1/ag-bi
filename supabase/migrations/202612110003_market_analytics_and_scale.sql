-- Auditable market metrics and publication-gated trend forecasts.
-- Forecasts require sufficient, comparable historical observations and human approval.
create table if not exists public.market_metric_observations(
 id uuid primary key default gen_random_uuid(),
 sector_id uuid not null references public.intelligence_sectors(id) on delete restrict,
 record_id uuid not null references public.intelligence_records(id) on delete restrict,
 evidence_id uuid not null references public.intelligence_record_evidence(id) on delete restrict,
 metric_code text not null check(metric_code~'^[a-z0-9_]{2,80}$'),
 metric_label text not null check(char_length(btrim(metric_label)) between 2 and 120),
 period_start date not null check(extract(day from period_start)=1),
 value numeric(20,6) not null check(value>-1000000000000000 and value<1000000000000000),
 unit text not null check(char_length(btrim(unit)) between 1 and 40),
 geography text not null default 'Global',country text,
 observation_status text not null default 'approved' check(observation_status in('approved','rejected')),
 captured_by text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(record_id,metric_code,period_start)
);
create index if not exists market_metric_observations_series_idx on public.market_metric_observations(sector_id,metric_code,geography,country,period_start) where observation_status='approved';
alter table public.market_metric_observations enable row level security;
revoke all on public.market_metric_observations from anon,authenticated;
grant all on public.market_metric_observations to service_role;

create or replace function public.validate_market_metric_observation()
returns trigger language plpgsql set search_path='' as $metric_validate$
declare v_record_sector uuid;v_verification text;v_publication text;v_evidence_record uuid;v_evidence_status text;
begin
 select record.sector_id,record.verification_status,record.publication_status into v_record_sector,v_verification,v_publication from public.intelligence_records record where record.id=new.record_id;
 select evidence.record_id,evidence.evidence_status into v_evidence_record,v_evidence_status from public.intelligence_record_evidence evidence where evidence.id=new.evidence_id;
 if v_record_sector is null or v_record_sector<>new.sector_id then raise exception 'The selected record does not belong to the selected sector.';end if;
 if v_verification<>'verified' or v_publication<>'published' then raise exception 'Market observations require a verified and published intelligence record.';end if;
 if v_evidence_record is distinct from new.record_id or v_evidence_status<>'accepted' then raise exception 'Market observations require accepted evidence attached to the selected record.';end if;
 new.updated_at:=now();return new;
end;
$metric_validate$;
drop trigger if exists market_metric_observations_validate on public.market_metric_observations;
create trigger market_metric_observations_validate before insert or update on public.market_metric_observations for each row execute function public.validate_market_metric_observation();
revoke all on function public.validate_market_metric_observation() from public,anon,authenticated;
grant execute on function public.validate_market_metric_observation() to service_role;

create table if not exists public.market_metric_forecast_runs(
 id uuid primary key default gen_random_uuid(),
 sector_id uuid not null references public.intelligence_sectors(id) on delete restrict,sector_name text not null,
 metric_code text not null,metric_label text not null,geography text not null,country text,unit text not null,
 history_start date not null,history_end date not null,observation_count integer not null check(observation_count>=12),
 month_count integer not null check(month_count>=12),slope_per_month numeric(20,6) not null,intercept numeric(24,6) not null,
 r_squared numeric(8,6) not null check(r_squared between 0 and 1),mae numeric(20,6) not null check(mae>=0),
 model_version text not null,publication_status text not null default 'pending_review' check(publication_status in('pending_review','published','withdrawn')),
 generated_at timestamptz not null default now(),reviewed_at timestamptz,review_notes text
);
create index if not exists market_metric_forecast_runs_public_idx on public.market_metric_forecast_runs(publication_status,generated_at desc);
create index if not exists market_metric_forecast_runs_series_idx on public.market_metric_forecast_runs(sector_id,metric_code,geography,country,generated_at desc);
alter table public.market_metric_forecast_runs enable row level security;
revoke all on public.market_metric_forecast_runs from anon,authenticated;
grant all on public.market_metric_forecast_runs to service_role;
grant select(id,sector_id,sector_name,metric_code,metric_label,geography,country,unit,history_start,history_end,observation_count,month_count,slope_per_month,r_squared,mae,model_version,publication_status,generated_at) on public.market_metric_forecast_runs to anon,authenticated;
drop policy if exists market_metric_forecast_runs_public_read on public.market_metric_forecast_runs;
create policy market_metric_forecast_runs_public_read on public.market_metric_forecast_runs for select to anon,authenticated using(publication_status='published');

create table if not exists public.market_metric_forecast_points(
 id uuid primary key default gen_random_uuid(),forecast_run_id uuid not null references public.market_metric_forecast_runs(id) on delete cascade,
 period_start date not null check(extract(day from period_start)=1),predicted_value numeric(20,6) not null,
 lower_bound numeric(20,6) not null,upper_bound numeric(20,6) not null,created_at timestamptz not null default now(),
 unique(forecast_run_id,period_start),check(lower_bound<=predicted_value and predicted_value<=upper_bound)
);
create index if not exists market_metric_forecast_points_run_idx on public.market_metric_forecast_points(forecast_run_id,period_start);
alter table public.market_metric_forecast_points enable row level security;
revoke all on public.market_metric_forecast_points from anon,authenticated;
grant all on public.market_metric_forecast_points to service_role;
grant select(id,forecast_run_id,period_start,predicted_value,lower_bound,upper_bound) on public.market_metric_forecast_points to anon,authenticated;
drop policy if exists market_metric_forecast_points_public_read on public.market_metric_forecast_points;
create policy market_metric_forecast_points_public_read on public.market_metric_forecast_points for select to anon,authenticated using(
 exists(select 1 from public.market_metric_forecast_runs run where run.id=forecast_run_id and run.publication_status='published')
);

create or replace view public.published_market_forecasts with(security_invoker=true) as
select run.id as forecast_run_id,run.sector_id,run.sector_name,run.metric_code,run.metric_label,run.geography,run.country,run.unit,
 run.history_start,run.history_end,run.observation_count,run.month_count,run.slope_per_month,run.r_squared,run.mae,run.model_version,
 run.generated_at,point.period_start,point.predicted_value,point.lower_bound,point.upper_bound
from public.market_metric_forecast_runs run join public.market_metric_forecast_points point on point.forecast_run_id=run.id
where run.publication_status='published';
grant select on public.published_market_forecasts to anon,authenticated;
comment on table public.market_metric_observations is 'Monthly evidence-backed indicators requiring a currently verified, published record and accepted evidence.';
comment on table public.market_metric_forecast_runs is 'Auditable trend forecasts remain pending review until a System Manager publishes them.';
comment on view public.published_market_forecasts is 'Only approved forecast points are public, with history, sample size, model version and error metadata.';
