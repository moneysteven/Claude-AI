-- 20261201000500_events_audit.sql
-- Anonymous website events (no personal data) and the audit log. Audit triggers record
-- every change to prices, costs, discounts, statuses, payments, refunds, voids and stock,
-- plus staff roles and settings: who did it, when, and the row before and after.

create table public.site_events (
  id bigint generated always as identity primary key,
  name text not null check (name in (
    'page_view', 'product_viewed', 'category_filter', 'finish_picked', 'add_to_quote',
    'estimator_step', 'estimator_abandoned', 'quote_sent', 'visit_booked', 'call_tapped',
    'directions_tapped', 'use_my_location', 'whatsapp_tapped', 'instagram_tapped')),
  props jsonb not null default '{}' check (jsonb_typeof(props) = 'object' and octet_length(props::text) <= 2048),
  branch_slug text,                       -- optional, e.g. which branch "call tapped" was for
  session_id uuid,                        -- random per-browser-tab id (not personal), for the funnel
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.site_events is 'Anonymous website events. Never contains names, phones, emails or notes.';
create index site_events_created_idx on public.site_events (created_at desc);
create index site_events_name_created_idx on public.site_events (name, created_at desc);
create index site_events_session_idx on public.site_events (session_id, created_at);
create index site_events_is_sample_idx on public.site_events (is_sample) where is_sample;

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  changed_fields text[],
  old_data jsonb,
  new_data jsonb,
  actor uuid,                             -- auth.uid() of the staff member (NULL = system / website)
  actor_role text,                        -- database role: authenticated / anon / postgres ...
  at timestamptz not null default now()
);
create index audit_log_table_row_idx on public.audit_log (table_name, row_id, at desc);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_actor_idx on public.audit_log (actor, at desc);

-- Generic audit trigger. TG_ARGV = the columns to watch on UPDATE (none = any column).
create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  changed text[];
  j jsonb;
begin
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into changed
    from jsonb_object_keys(n) k
    where (n -> k) is distinct from (o -> k) and k not in ('updated_at');
    if changed is null then return null; end if;
    if tg_nargs > 0 and not (changed && tg_argv::text[]) then return null; end if;
  end if;
  j := coalesce(n, o);
  insert into public.audit_log (table_name, row_id, action, changed_fields, old_data, new_data, actor, actor_role)
  values (
    tg_table_name,
    coalesce(j ->> 'id', j ->> 'product_id',
             (j ->> 'stock_item_id') || coalesce(':' || (j ->> 'branch_id'), '')),
    tg_op, changed, o, n,
    (select auth.uid()),
    coalesce(nullif(current_setting('role', true), 'none'), session_user)
  );
  return null;
end $$;

-- Prices, costs, catalogue switches
create trigger audit_products after update or delete on public.products
  for each row execute function app.audit_row('sell_price', 'active', 'show_on_website', 'name', 'spec', 'finishes_allowed', 'size_mode');
create trigger audit_product_costs after insert or update or delete on public.product_costs
  for each row execute function app.audit_row();
create trigger audit_price_rules after insert or update or delete on public.price_rules
  for each row execute function app.audit_row();
create trigger audit_stock_items after update or delete on public.stock_items
  for each row execute function app.audit_row('sell_price', 'active', 'name', 'sku', 'barcode');
create trigger audit_stock_item_costs after insert or update or delete on public.stock_item_costs
  for each row execute function app.audit_row();

-- Quotes: status, discount, GCT, totals, line prices
create trigger audit_quotes after insert or update or delete on public.quotes
  for each row execute function app.audit_row('status', 'discount', 'gct_rate', 'subtotal', 'total', 'valid_until', 'assigned_to', 'lost_reason', 'branch_id');
create trigger audit_quote_lines after insert or update or delete on public.quote_lines
  for each row execute function app.audit_row('unit_price', 'quantity', 'width_in', 'height_in', 'finish', 'product_id');

-- Visits / jobs: status changes
create trigger audit_site_visit_requests after update or delete on public.site_visit_requests
  for each row execute function app.audit_row('status');
create trigger audit_site_visits after insert or update or delete on public.site_visits
  for each row execute function app.audit_row('status', 'scheduled_date', 'slot', 'assigned_to');
create trigger audit_jobs after insert or update or delete on public.jobs
  for each row execute function app.audit_row('stage', 'contract_total', 'deposit_due', 'assigned_installer', 'signature_path');

-- Money
create trigger audit_invoices after insert or update or delete on public.invoices
  for each row execute function app.audit_row('status', 'subtotal', 'discount', 'gct_rate', 'total', 'amount_paid', 'voided_at');
create trigger audit_payments after insert or update or delete on public.payments
  for each row execute function app.audit_row();
create trigger audit_sales after insert or update or delete on public.sales
  for each row execute function app.audit_row('status', 'voided_at', 'subtotal', 'discount', 'total');
create trigger audit_sale_items after insert or update or delete on public.sale_items
  for each row execute function app.audit_row();
create trigger audit_expenses after insert or update or delete on public.expenses
  for each row execute function app.audit_row();
create trigger audit_cash_drawer_sessions after insert or update or delete on public.cash_drawer_sessions
  for each row execute function app.audit_row();

-- Stock
create trigger audit_stock_levels after insert or update or delete on public.stock_levels
  for each row execute function app.audit_row('qty', 'reorder_level');
create trigger audit_stock_transfers after insert or update or delete on public.stock_transfers
  for each row execute function app.audit_row('status');
create trigger audit_purchase_orders after insert or update or delete on public.purchase_orders
  for each row execute function app.audit_row('status', 'total');
create trigger audit_purchase_order_lines after insert or update or delete on public.purchase_order_lines
  for each row execute function app.audit_row('unit_cost', 'quantity', 'quantity_received');

-- People and settings
create trigger audit_staff after update or delete on public.staff
  for each row execute function app.audit_row('role', 'active', 'branch_id');
create trigger audit_settings after update on public.settings
  for each row execute function app.audit_row();
create trigger audit_branches after update or delete on public.branches
  for each row execute function app.audit_row();

-- The audit log itself cannot be changed.
create trigger audit_log_immutable before update or delete on public.audit_log
  for each row execute function app.forbid_change();
