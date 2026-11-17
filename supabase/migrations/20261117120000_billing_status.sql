-- Billing leaves the clinical lifecycle (docs/ARCHITECTURE.md section 5).
-- finalized, archived and billed stay in the case_status enum for old rows
-- but are no longer written.

alter table public.cases
  add column if not exists billing_status text not null default 'not_ready'
  check (billing_status in ('not_ready', 'ready', 'exported', 'billed'));

update public.cases
set billing_status = 'billed', status = 'reported'
where status in ('archived', 'billed');

update public.cases
set billing_status = 'ready', status = 'reported'
where status = 'finalized';

update public.cases
set billing_status = 'ready'
where status = 'reported' and billing_status = 'not_ready';
