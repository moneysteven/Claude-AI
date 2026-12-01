-- 20261201000300_jobs_money.sql
-- Jobs created from accepted quotes (deposit -> production -> ready -> install scheduled ->
-- installed -> snagging -> closed) with tasks; invoices; counter sales with a sequential
-- receipt number PER BRANCH and an idempotent client_id for offline sync; payments
-- (deposit / balance / counter; refunds and voids are recorded, never deleted);
-- expenses; and cash-drawer sessions per branch.

create type public.job_stage as enum ('deposit', 'production', 'ready', 'install_scheduled', 'installed', 'snagging', 'closed');
create type public.invoice_status as enum ('draft', 'issued', 'paid', 'void');
create type public.payment_kind as enum ('deposit', 'balance', 'counter');
create type public.payment_method as enum ('cash', 'card_terminal', 'bank_transfer', 'lynk', 'cheque');
create type public.sale_status as enum ('completed', 'voided');

create sequence public.job_number_seq;
create sequence public.invoice_number_seq;

-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.doc_number('HS-J-', nextval('public.job_number_seq')),
  quote_id uuid unique references public.quotes (id) on delete restrict,
  branch_id uuid not null references public.branches (id),
  customer_id uuid references public.customers (id) on delete set null,
  property_id uuid references public.properties (id) on delete set null,
  stage public.job_stage not null default 'deposit',
  assigned_installer uuid references public.staff (id) on delete set null,
  contract_total numeric(12,2) check (contract_total >= 0),
  deposit_due numeric(12,2) check (deposit_due >= 0),     -- [Owner to fill in: deposit policy]
  deposit_paid_at timestamptz,
  production_due date,
  ready_at timestamptz,
  install_date date,
  installed_at timestamptz,
  closed_at timestamptz,
  signature_path text,                   -- storage: job-signatures bucket, always "<job id>/<file>"
  signed_by_name text,
  signed_at timestamptz,
  notes text,
  is_sample boolean not null default false,
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- the signature file must sit in the job's own folder (see visit_photos_path_in_own_folder)
  constraint jobs_signature_path_in_own_folder check (signature_path is null or (signature_path like id::text || '/%' and signature_path not like '%..%'))
);
create index jobs_branch_stage_idx on public.jobs (branch_id, stage);
create index jobs_customer_id_idx on public.jobs (customer_id);
create index jobs_property_id_idx on public.jobs (property_id);
create index jobs_installer_date_idx on public.jobs (assigned_installer, install_date);
create index jobs_created_by_idx on public.jobs (created_by);
create index jobs_is_sample_idx on public.jobs (is_sample) where is_sample;
create trigger jobs_updated_at before update on public.jobs for each row execute function app.set_updated_at();

create table public.job_tasks (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  position int not null default 0,
  title text not null,
  assigned_to uuid references public.staff (id) on delete set null,
  due_date date,
  done_at timestamptz,
  done_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_tasks_job_idx on public.job_tasks (job_id, position);
create index job_tasks_assigned_to_idx on public.job_tasks (assigned_to);
create index job_tasks_done_by_idx on public.job_tasks (done_by);
create trigger job_tasks_updated_at before update on public.job_tasks for each row execute function app.set_updated_at();

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.doc_number('HS-INV-', nextval('public.invoice_number_seq')),
  job_id uuid references public.jobs (id) on delete restrict,
  quote_id uuid references public.quotes (id) on delete restrict,
  branch_id uuid not null references public.branches (id),
  customer_id uuid references public.customers (id) on delete set null,
  status public.invoice_status not null default 'draft',
  subtotal numeric(12,2),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  gct_rate numeric(5,2) check (gct_rate between 0 and 100),
  gct_amount numeric(12,2),
  total numeric(12,2),
  amount_paid numeric(12,2) not null default 0,  -- maintained from payments
  issued_at timestamptz,
  due_date date,
  voided_at timestamptz,
  void_reason text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invoices_job_id_idx on public.invoices (job_id);
create index invoices_quote_id_idx on public.invoices (quote_id);
create index invoices_branch_status_idx on public.invoices (branch_id, status);
create index invoices_customer_id_idx on public.invoices (customer_id);
create index invoices_is_sample_idx on public.invoices (is_sample) where is_sample;
create trigger invoices_updated_at before update on public.invoices for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Per-branch counters (sequential receipt numbers)
create table public.branch_counters (
  branch_id uuid not null references public.branches (id) on delete cascade,
  kind text not null,
  last_value bigint not null default 0,
  primary key (branch_id, kind)
);
comment on table public.branch_counters is 'Sequential numbers per branch (e.g. counter-sale receipts). Maintained by triggers.';

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  receipt_no bigint not null,             -- sequential per branch (assigned by trigger)
  client_id uuid not null unique default gen_random_uuid(),  -- idempotent offline sync key
  customer_id uuid references public.customers (id) on delete set null,
  customer_name text,
  customer_phone text,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  gct_amount numeric(12,2) not null default 0 check (gct_amount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  status public.sale_status not null default 'completed',
  voided_at timestamptz,
  voided_by uuid references public.staff (id) on delete set null,
  void_reason text,
  sold_by uuid references public.staff (id) on delete set null,
  sold_at timestamptz not null default now(),  -- device time for offline sales
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  -- sample sales (load_sample_data) have their own counter, so they never collide with real receipts
  unique (branch_id, is_sample, receipt_no)
);
create index sales_branch_sold_idx on public.sales (branch_id, sold_at desc);
create index sales_customer_id_idx on public.sales (customer_id);
create index sales_sold_by_idx on public.sales (sold_by);
create index sales_voided_by_idx on public.sales (voided_by);
create index sales_is_sample_idx on public.sales (is_sample) where is_sample;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  kind public.payment_kind not null,
  method public.payment_method not null,
  amount numeric(12,2) not null check (amount > 0),
  is_refund boolean not null default false,  -- refunds are separate rows (money out)
  refund_of uuid references public.payments (id) on delete restrict,
  quote_id uuid references public.quotes (id) on delete restrict,
  job_id uuid references public.jobs (id) on delete restrict,
  invoice_id uuid references public.invoices (id) on delete restrict,
  sale_id uuid references public.sales (id) on delete restrict,
  customer_id uuid references public.customers (id) on delete set null,
  reference text,                         -- terminal slip / transfer ref / cheque no.
  tendered numeric(12,2) check (tendered >= 0),      -- cash handed over
  change_given numeric(12,2) check (change_given >= 0),
  client_id uuid unique,                  -- idempotent offline sync key (optional)
  received_by uuid references public.staff (id) on delete set null,
  received_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.staff (id) on delete set null,
  void_reason text,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  constraint payments_refund_link check (is_refund = (refund_of is not null)),
  constraint payments_has_target check (quote_id is not null or job_id is not null or invoice_id is not null or sale_id is not null)
);
create index payments_branch_received_idx on public.payments (branch_id, received_at desc);
create index payments_refund_of_idx on public.payments (refund_of);
create index payments_quote_id_idx on public.payments (quote_id);
create index payments_job_id_idx on public.payments (job_id);
create index payments_invoice_id_idx on public.payments (invoice_id);
create index payments_sale_id_idx on public.payments (sale_id);
create index payments_customer_id_idx on public.payments (customer_id);
create index payments_received_by_idx on public.payments (received_by);
create index payments_voided_by_idx on public.payments (voided_by);
create index payments_is_sample_idx on public.payments (is_sample) where is_sample;

-- ---------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  supplier_id uuid references public.suppliers (id) on delete set null,
  category text not null,
  description text,
  amount numeric(12,2) not null check (amount > 0),
  method public.payment_method,
  spent_on date not null default app.jm_today(),
  receipt_path text,
  voided_at timestamptz,
  void_reason text,
  created_by uuid references public.staff (id) on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_branch_date_idx on public.expenses (branch_id, spent_on desc);
create index expenses_supplier_id_idx on public.expenses (supplier_id);
create index expenses_created_by_idx on public.expenses (created_by);
create index expenses_is_sample_idx on public.expenses (is_sample) where is_sample;
create trigger expenses_updated_at before update on public.expenses for each row execute function app.set_updated_at();

create table public.cash_drawer_sessions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  opened_by uuid references public.staff (id) on delete set null,
  opened_at timestamptz not null default now(),
  opening_float numeric(12,2) not null default 0 check (opening_float >= 0),
  closed_by uuid references public.staff (id) on delete set null,
  closed_at timestamptz,
  expected_cash numeric(12,2),            -- float + cash taken - cash refunds (set on close)
  counted_cash numeric(12,2) check (counted_cash >= 0),
  variance numeric(12,2) generated always as (counted_cash - expected_cash) stored,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cash_drawer_sessions_branch_idx on public.cash_drawer_sessions (branch_id, opened_at desc);
create unique index cash_drawer_one_open_per_branch on public.cash_drawer_sessions (branch_id) where closed_at is null;
create index cash_drawer_sessions_opened_by_idx on public.cash_drawer_sessions (opened_by);
create index cash_drawer_sessions_closed_by_idx on public.cash_drawer_sessions (closed_by);
create trigger cash_drawer_sessions_updated_at before update on public.cash_drawer_sessions for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Receipt number: next value per branch, assigned on insert.
create or replace function app.assign_receipt_no() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  insert into public.branch_counters as c (branch_id, kind, last_value)
  values (new.branch_id, case when new.is_sample then 'receipt_sample' else 'receipt' end, 1)
  on conflict (branch_id, kind) do update set last_value = c.last_value + 1
  returning last_value into v;
  new.receipt_no := v;
  return new;
end $$;
create trigger sales_receipt_no before insert on public.sales for each row execute function app.assign_receipt_no();

-- Money rows are never deleted (voids/refunds are recorded instead). Only clear_sample_data()
-- may remove rows flagged is_sample.
create or replace function app.forbid_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce((to_jsonb(old) ->> 'is_sample')::boolean, false)
     and current_setting('app.clearing_sample_data', true) = 'on' then
    return old;
  end if;
  raise exception '% rows are never deleted; void or refund instead.', tg_table_name using errcode = '42501';
end $$;
create trigger payments_no_delete before delete on public.payments for each row execute function app.forbid_delete();
create trigger sales_no_delete before delete on public.sales for each row execute function app.forbid_delete();
create trigger invoices_no_delete before delete on public.invoices for each row execute function app.forbid_delete();

-- Keep invoice.amount_paid / status and job.deposit_paid_at in step with payments.
create or replace function app.payments_after_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_inv uuid; v_paid numeric(12,2);
begin
  for v_inv in select distinct x from unnest(array[new.invoice_id, case when tg_op = 'UPDATE' then old.invoice_id end]) x where x is not null loop
    select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) into v_paid
    from public.payments p where p.invoice_id = v_inv and p.voided_at is null;
    update public.invoices i
       set amount_paid = v_paid,
           status = case when i.status = 'void' then i.status
                         when i.total is not null and v_paid >= i.total then 'paid'::public.invoice_status
                         when i.status = 'paid' then 'issued'::public.invoice_status
                         else i.status end
     where i.id = v_inv;
  end loop;
  if new.job_id is not null and new.kind = 'deposit' and not new.is_refund and new.voided_at is null then
    update public.jobs set deposit_paid_at = coalesce(deposit_paid_at, new.received_at) where id = new.job_id;
  end if;
  return null;
end $$;
create trigger payments_after_change after insert or update on public.payments for each row execute function app.payments_after_change();
