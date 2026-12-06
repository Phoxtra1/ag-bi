CREATE OR REPLACE FUNCTION public.confirm_manual_invoice_payment(p_invoice_id uuid, p_provider_reference text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare inv public.invoices%rowtype; payment_ref text;
begin
  if not (public.has_staff_role() or coalesce(auth.role(),'') = 'service_role') then raise exception 'Staff access required'; end if;
  select * into inv from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  if inv.status = 'void' then raise exception 'A void invoice cannot be paid'; end if;
  if inv.status = 'paid' then return; end if;
  payment_ref := coalesce(nullif(p_provider_reference,''), 'MANUAL-' || inv.id::text);
  insert into public.payment_records(invoice_id,user_id,provider,provider_reference,amount,currency,status,confirmed_at)
  values(inv.id,inv.user_id,'manual',payment_ref,inv.amount,inv.currency,'succeeded',now())
  on conflict (provider_reference) do nothing;
  update public.invoices set status='paid',updated_at=now() where id=inv.id;
  if inv.discovery_request_id is not null then
    update public.info_discovery_requests set status='paid',updated_at=now() where id=inv.discovery_request_id;
  elsif inv.infoservice_request_id is not null then
    update public.infoservice_requests set status='paid',updated_at=now() where id=inv.infoservice_request_id;
  end if;
end;
$function$;
ALTER TABLE public.infoservice_messages ALTER COLUMN sent_by DROP NOT NULL;