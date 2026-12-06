-- Align the database constraints and invoice metadata with the current Info Services model.
-- Preserve historical category values for existing requests while accepting the two active service lines.
alter table public.infoservice_requests
  drop constraint if exists infoservice_requests_category_check;
alter table public.infoservice_requests
  add constraint infoservice_requests_category_check
  check (category in (
    'career_education',
    'business_information',
    'contracts_commitments',
    'travel_relocation',
    'info_report_verification',
    'trade_supplier_verification'
  ));

alter table public.payment_records
  alter column user_id drop not null;

alter table public.invoices
  add column if not exists document_type text not null default 'invoice',
  add column if not exists terms text,
  add column if not exists sent_at timestamptz,
  add column if not exists customer_phone text;

alter table public.invoices
  drop constraint if exists invoices_document_type_check;
alter table public.invoices
  add constraint invoices_document_type_check
  check (document_type in ('quotation','invoice'));

create index if not exists invoices_document_type_status_idx
  on public.invoices(document_type,status,created_at desc);
