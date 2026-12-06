-- Accept only the current public Info Services categories.
-- Historical requests keep their original category values; new submissions use the two active categories.

create or replace function public.submit_infoservice_request(
 p_full_name text,
 p_email text,
 p_category text,
 p_request_details text,
 p_request_type text default null,
 p_request_summary text default null,
 p_phone text default null
) returns uuid
language plpgsql
security definer
set search_path=public
as $$
declare
 v_id uuid;
begin
 if length(trim(coalesce(p_full_name,'')))<2
    or length(trim(coalesce(p_email,'')))<5
    or length(trim(coalesce(p_request_details,'')))<20 then
  raise exception 'Please provide your name, valid email and a meaningful description.';
 end if;

 if p_category not in ('trade_supplier_verification','info_report_verification') then
  raise exception 'Invalid service area. Select Trade & Supplier Verification or Information & Report Verification.';
 end if;

 if length(trim(coalesce(p_request_summary,'')))>50 then
  raise exception 'The short request description must be 50 characters or fewer.';
 end if;

 insert into public.infoservice_requests(
  user_id,full_name,email,phone,category,request_type,request_summary,request_details,status
 )
 values(
  auth.uid(),
  trim(p_full_name),
  lower(trim(p_email)),
  nullif(trim(p_phone),''),
  p_category,
  nullif(trim(p_request_type),''),
  nullif(trim(p_request_summary),''),
  trim(p_request_details),
  'submitted'
 )
 returning id into v_id;

 return v_id;
end;
$$;

grant execute on function public.submit_infoservice_request(text,text,text,text,text,text,text) to anon,authenticated;
