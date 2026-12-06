-- Refine public Info Services intake references and consultation pricing.
-- Consultation rate is US$50/hour: 30m=$25, 60m=$50, 90m=$75, 120m=$100.\n\n-- Guest-submitted requests may include private attachments without requiring an account.\nalter table public.infoservice_attachments alter column user_id drop not null;

create or replace function public.get_infoservice_request_reference(
  p_request_id uuid,
  p_email text
) returns text
language plpgsql
security definer
set search_path=public
as $$
declare
  v_reference text;
begin
  if p_request_id is null or length(trim(coalesce(p_email,''))) < 5 then
    raise exception 'A valid request reference and matching email are required.';
  end if;
  select request_reference into v_reference
  from public.infoservice_requests
  where id = p_request_id
    and lower(email) = lower(trim(p_email));
  if v_reference is null then
    raise exception 'Request not found.';
  end if;
  return v_reference;
end;
$$;
revoke all on function public.get_infoservice_request_reference(uuid,text) from public;
grant execute on function public.get_infoservice_request_reference(uuid,text) to anon, authenticated;

create or replace function public.create_appointment(
 p_slot_id uuid,
 p_booking_type text,
 p_duration_minutes integer,
 p_full_name text,
 p_email text,
 p_phone text,
 p_service_category text,
 p_request_type text,
 p_description text,
 p_additional_information text default null
) returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
 s public.appointment_slots%rowtype;
 v_count integer;
 v_id uuid;
 v_amount numeric(12,2);
begin
 if p_booking_type not in ('request_submission','consultation') then
   raise exception 'Invalid appointment type.';
 end if;
 if p_duration_minutes not in (30,60,90,120) then
   raise exception 'Select a valid appointment duration.';
 end if;
 if length(trim(coalesce(p_full_name,''))) < 2
    or position('@' in lower(trim(coalesce(p_email,'')))) < 2
    or length(trim(coalesce(p_phone,''))) < 5
    or length(trim(coalesce(p_description,''))) < 10 then
   raise exception 'Complete your name, valid email, phone number and appointment description.';
 end if;
 if p_service_category not in ('trade_supplier_verification','info_report_verification') then
   raise exception 'Select one of the current Info Solution service areas.';
 end if;
 if length(trim(coalesce(p_request_type,''))) < 2 then
   raise exception 'Select the service you want to discuss.';
 end if;

 select * into s
 from public.appointment_slots
 where id=p_slot_id and published and starts_at>now()
 for update;
 if not found then
   raise exception 'This appointment time is no longer available. Please choose another.';
 end if;
 if p_duration_minutes > extract(epoch from (s.ends_at-s.starts_at))/60 then
   raise exception 'The selected time slot is shorter than the appointment duration.';
 end if;
 select count(*) into v_count
 from public.appointments
 where slot_id=p_slot_id and status not in ('cancelled','declined');
 if v_count >= s.capacity then
   raise exception 'This appointment time has just been booked. Please choose another.';
 end if;

 v_amount := case
   when p_booking_type='request_submission' then 0
   when p_duration_minutes=30 then 25
   when p_duration_minutes=60 then 50
   when p_duration_minutes=90 then 75
   when p_duration_minutes=120 then 100
   else 0
 end;

 insert into public.appointments(
   slot_id,booking_type,duration_minutes,full_name,email,phone,
   service_category,request_type,description,additional_information,
   amount,currency,payment_status,status,user_id
 )
 values(
   p_slot_id,p_booking_type,p_duration_minutes,trim(p_full_name),
   lower(trim(p_email)),trim(p_phone),p_service_category,
   nullif(trim(p_request_type),''),trim(p_description),
   nullif(trim(p_additional_information),''),v_amount,'USD',
   case when v_amount>0 then 'pending' else 'not_required' end,
   case when v_amount>0 then 'pending' else 'confirmed' end,
   auth.uid()
 )
 returning id into v_id;

 return jsonb_build_object(
   'appointment_id',v_id,
   'amount',v_amount,
   'currency','USD',
   'payment_required',v_amount>0
 );
end;
$$;

grant execute on function public.create_appointment(uuid,text,integer,text,text,text,text,text,text,text) to anon,authenticated;
