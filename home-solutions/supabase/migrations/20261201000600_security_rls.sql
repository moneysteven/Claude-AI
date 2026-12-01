-- 20261201000600_security_rls.sql
-- Sign-in, roles and Row Level Security for EVERY table.
--
-- ===========================================================================
-- MAKE YOUR FIRST SIGN-UP THE OWNER (run once in the SQL editor after you sign up,
-- replacing OWNER_EMAIL with the email you signed up with):
--
--   update public.staff set role = 'owner', active = true where email = 'OWNER_EMAIL';
--
-- ===========================================================================
--
-- Who sees what:
--   owner          everything, all branches
--   manager        all branches; cannot change staff, settings, branches or price rules
--   branch_manager own branch only (incl. stock, purchase orders, expenses). Never reads the cost
--                  price tables (product_costs, stock_item_costs); does see the unit costs on
--                  their own branch's purchase orders, which they place (the brief only bars
--                  sales reps from costs)
--   sales_rep      own branch: quotes, visits, customers, counter sales, payments; NEVER costs/profit
--   installer      only the site visits / jobs assigned to them (+ their measurements,
--                  photos and tasks, and the customers / properties on them)
--   not activated  nothing (the dashboard shows "Your account is waiting for the owner to activate it")
--   anon           no table access at all; the website uses the public RPCs only

-- ---------------------------------------------------------------------------
-- New Supabase Auth users get an INACTIVE staff row with no role.
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.staff (id, email, name)
  values (new.id, new.email, nullif(btrim(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', '')), ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

-- Keep the email on staff in step with auth.users.
create or replace function app.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.staff set email = new.email where id = new.id and email is distinct from new.email;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function app.handle_user_email_change();

-- There must always be at least one active owner.
create or replace function app.protect_last_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role is distinct from 'owner' or not new.active)
     and not exists (select 1 from public.staff s where s.id <> old.id and s.role = 'owner' and s.active) then
    raise exception 'There must always be at least one active owner.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger staff_protect_last_owner before update or delete on public.staff
  for each row execute function app.protect_last_owner();

create or replace function app.staff_activation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.active and not old.active then new.activated_at := now(); end if;
  return new;
end $$;
create trigger staff_activation before update of active on public.staff
  for each row execute function app.staff_activation();

-- ---------------------------------------------------------------------------
-- Helper functions used by the policies. SECURITY DEFINER (they read staff, which is
-- itself protected) with a fixed, empty search_path. Policies call them as
-- (select app.fn()) so Postgres evaluates them once per query, not once per row.

-- The signed-in user's id, only if they are an ACTIVE staff member with a role.
create or replace function app.active_uid() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.staff s where s.id = (select auth.uid()) and s.active and s.role is not null
$$;

create or replace function app.current_staff() returns public.staff
language sql stable security definer set search_path = '' as $$
  select s.* from public.staff s where s.id = (select auth.uid()) and s.active and s.role is not null
$$;

create or replace function app.staff_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select s.role from public.staff s where s.id = (select auth.uid()) and s.active
$$;

create or replace function app.is_active_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff s where s.id = (select auth.uid()) and s.active and s.role is not null)
$$;

create or replace function app.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.role = 'owner' from public.staff s where s.id = (select auth.uid()) and s.active), false)
$$;

-- Owner or manager: every branch, and may see cost prices.
create or replace function app.is_all_branch() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.role in ('owner', 'manager') from public.staff s where s.id = (select auth.uid()) and s.active), false)
$$;

create or replace function app.can_see_costs() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_all_branch()
$$;

-- Home branch of a branch manager or sales rep (NULL for everyone else).
create or replace function app.scoped_branch() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.branch_id from public.staff s
  where s.id = (select auth.uid()) and s.active and s.role in ('branch_manager', 'sales_rep')
$$;

-- Home branch of a branch manager only.
create or replace function app.managed_branch() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.branch_id from public.staff s
  where s.id = (select auth.uid()) and s.active and s.role = 'branch_manager'
$$;

create or replace function app.can_access_branch(p_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.is_all_branch() or (p_branch is not null and p_branch = app.scoped_branch()), false)
$$;

grant execute on function
  app.active_uid(), app.current_staff(), app.staff_role(), app.is_active_staff(), app.is_owner(),
  app.is_all_branch(), app.can_see_costs(), app.scoped_branch(), app.managed_branch(), app.can_access_branch(uuid)
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Table privileges. anon: none. authenticated: CRUD, narrowed per table, then RLS decides rows.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

revoke insert, update, delete on public.audit_log from authenticated;
revoke insert, update, delete on public.site_events from authenticated;
revoke insert, update, delete on public.branch_counters from authenticated;
revoke update, delete on public.stock_movements from authenticated;
-- Money is written only by the SECURITY DEFINER functions in "app", which check branch,
-- role, prices, discounts and totals: record_counter_sale (sales + items + payments),
-- record_payment / refund_payment / void_payment, convert_quote_to_job / void_invoice and
-- the payments trigger (invoices). Staff can read these tables (RLS) but not write them.
revoke insert, update, delete on public.payments from authenticated;
revoke insert, update, delete on public.sales from authenticated;
revoke insert, update, delete on public.sale_items from authenticated;
revoke insert, update, delete on public.invoices from authenticated;
grant update (due_date) on public.invoices to authenticated;      -- the only hand-editable invoice field
-- Cash drawers: open_cash_drawer() / close_cash_drawer() set the float, times, people and the
-- expected cash; staff can only add notes by hand (so a shortage cannot be typed away).
revoke insert, update, delete on public.cash_drawer_sessions from authenticated;
grant update (notes) on public.cash_drawer_sessions to authenticated;
-- Purchase-order lines: quantity received changes only through receive_purchase_order().
revoke insert, update on public.purchase_order_lines from authenticated;
grant insert (id, purchase_order_id, stock_item_id, description, quantity, unit_cost),
      update (stock_item_id, description, quantity, unit_cost) on public.purchase_order_lines to authenticated;
-- Every re-price is kept: versions are written only by price_quote (app.save_quote_version).
revoke insert, update, delete on public.quote_versions from authenticated;
revoke insert, delete on public.settings from authenticated;
revoke select, insert, update on public.staff_pins from authenticated;  -- owner may DELETE (reset a PIN)
revoke insert, update on public.stock_levels from authenticated;   -- qty only changes through stock_movements
grant insert (stock_item_id, branch_id, reorder_level), update (reorder_level) on public.stock_levels to authenticated;

-- ---------------------------------------------------------------------------
-- RLS on for every table
alter table public.branches enable row level security;
alter table public.settings enable row level security;
alter table public.staff enable row level security;
alter table public.staff_pins enable row level security;
alter table public.customers enable row level security;
alter table public.properties enable row level security;
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.price_rules enable row level security;
alter table public.suppliers enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.quote_versions enable row level security;
alter table public.site_visit_requests enable row level security;
alter table public.site_visits enable row level security;
alter table public.visit_measurements enable row level security;
alter table public.visit_photos enable row level security;
alter table public.jobs enable row level security;
alter table public.job_tasks enable row level security;
alter table public.invoices enable row level security;
alter table public.branch_counters enable row level security;
alter table public.sales enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.cash_drawer_sessions enable row level security;
alter table public.stock_items enable row level security;
alter table public.stock_item_costs enable row level security;
alter table public.stock_levels enable row level security;
alter table public.stock_transfers enable row level security;
alter table public.stock_transfer_lines enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_lines enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.site_events enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------------------
-- Policies: exactly one permissive policy per table and command (advisor lint 0006).

-- branches / settings / price rules: every active staff member reads; only the owner writes.
create policy branches_select on public.branches for select to authenticated using ((select app.is_active_staff()));
create policy branches_insert on public.branches for insert to authenticated with check ((select app.is_owner()));
create policy branches_update on public.branches for update to authenticated using ((select app.is_owner())) with check ((select app.is_owner()));
create policy branches_delete on public.branches for delete to authenticated using ((select app.is_owner()));

create policy settings_select on public.settings for select to authenticated using ((select app.is_active_staff()));
create policy settings_update on public.settings for update to authenticated using ((select app.is_owner())) with check ((select app.is_owner()));

create policy price_rules_select on public.price_rules for select to authenticated using ((select app.is_active_staff()));
create policy price_rules_insert on public.price_rules for insert to authenticated with check ((select app.is_owner()));
create policy price_rules_update on public.price_rules for update to authenticated using ((select app.is_owner())) with check ((select app.is_owner()));
create policy price_rules_delete on public.price_rules for delete to authenticated using ((select app.is_owner()));

-- staff: active staff see the staff list; only the owner adds, changes roles or removes.
create policy staff_select on public.staff for select to authenticated using ((select app.is_active_staff()));
create policy staff_insert on public.staff for insert to authenticated with check ((select app.is_owner()));
create policy staff_update on public.staff for update to authenticated using ((select app.is_owner())) with check ((select app.is_owner()));
create policy staff_delete on public.staff for delete to authenticated using ((select app.is_owner()));
create policy staff_pins_delete on public.staff_pins for delete to authenticated using ((select app.is_owner()));

-- products: staff read; owner/manager edit; owner deletes. Costs: owner/manager only.
create policy products_select on public.products for select to authenticated using ((select app.is_active_staff()));
create policy products_insert on public.products for insert to authenticated with check ((select app.is_all_branch()));
create policy products_update on public.products for update to authenticated using ((select app.is_all_branch())) with check ((select app.is_all_branch()));
create policy products_delete on public.products for delete to authenticated using ((select app.is_owner()));

create policy product_costs_select on public.product_costs for select to authenticated using ((select app.can_see_costs()));
create policy product_costs_insert on public.product_costs for insert to authenticated with check ((select app.can_see_costs()));
create policy product_costs_update on public.product_costs for update to authenticated using ((select app.can_see_costs())) with check ((select app.can_see_costs()));
create policy product_costs_delete on public.product_costs for delete to authenticated using ((select app.can_see_costs()));

-- suppliers: owner/manager, and branch managers (purchase orders)
create policy suppliers_select on public.suppliers for select to authenticated
  using ((select app.is_all_branch()) or (select app.managed_branch()) is not null);
create policy suppliers_insert on public.suppliers for insert to authenticated
  with check ((select app.is_all_branch()) or (select app.managed_branch()) is not null);
create policy suppliers_update on public.suppliers for update to authenticated
  using ((select app.is_all_branch()) or (select app.managed_branch()) is not null)
  with check ((select app.is_all_branch()) or (select app.managed_branch()) is not null);
create policy suppliers_delete on public.suppliers for delete to authenticated using ((select app.is_owner()));

-- customers: own branch, or linked to a quote / visit request / sale at own branch, or to
-- a visit / job assigned to the signed-in installer.
create policy customers_select on public.customers for select to authenticated using (
  (select app.is_all_branch())
  or branch_id = (select app.scoped_branch())
  or exists (select 1 from public.quotes q where q.customer_id = customers.id and q.branch_id = (select app.scoped_branch()))
  or exists (select 1 from public.site_visit_requests r where r.customer_id = customers.id and r.branch_id = (select app.scoped_branch()))
  or exists (select 1 from public.sales s where s.customer_id = customers.id and s.branch_id = (select app.scoped_branch()))
  or exists (select 1 from public.site_visits v where v.customer_id = customers.id and v.assigned_to = (select app.active_uid()))
  or exists (select 1 from public.jobs j where j.customer_id = customers.id and j.assigned_installer = (select app.active_uid()))
);
create policy customers_insert on public.customers for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
-- Only the customer's own branch edits it (owner / manager: any). A quote or visit request at
-- another branch shows the customer there (above) but never lets that branch change them, and
-- app.guard_customers stops anyone but the owner / a manager moving a customer between branches.
-- The website RPCs never link a request to another branch's customer (see submit_quote).
create policy customers_update on public.customers for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy customers_delete on public.customers for delete to authenticated using ((select app.is_owner()));

-- properties: whoever can see the customer
create policy properties_select on public.properties for select to authenticated
  using (exists (select 1 from public.customers c where c.id = properties.customer_id));
create policy properties_insert on public.properties for insert to authenticated
  with check (((select app.scoped_branch()) is not null or (select app.is_all_branch())) and exists (select 1 from public.customers c where c.id = properties.customer_id));
create policy properties_update on public.properties for update to authenticated
  using (((select app.scoped_branch()) is not null or (select app.is_all_branch())) and exists (select 1 from public.customers c where c.id = properties.customer_id))
  with check (((select app.scoped_branch()) is not null or (select app.is_all_branch())) and exists (select 1 from public.customers c where c.id = properties.customer_id));
create policy properties_delete on public.properties for delete to authenticated using ((select app.is_owner()));

-- quotes (+ lines, versions): owner/manager all branches; branch manager / sales rep own branch.
create policy quotes_select on public.quotes for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy quotes_insert on public.quotes for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy quotes_update on public.quotes for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy quotes_delete on public.quotes for delete to authenticated using ((select app.is_owner()));

create policy quote_lines_select on public.quote_lines for select to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_lines.quote_id));
-- Lines are locked once a quote is accepted, lost or expired (owner / manager excepted).
create policy quote_lines_insert on public.quote_lines for insert to authenticated
  with check (exists (select 1 from public.quotes q where q.id = quote_lines.quote_id
                      and ((select app.is_all_branch()) or q.status not in ('accepted', 'lost', 'expired'))));
create policy quote_lines_update on public.quote_lines for update to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_lines.quote_id
                 and ((select app.is_all_branch()) or q.status not in ('accepted', 'lost', 'expired'))))
  with check (exists (select 1 from public.quotes q where q.id = quote_lines.quote_id
                      and ((select app.is_all_branch()) or q.status not in ('accepted', 'lost', 'expired'))));
create policy quote_lines_delete on public.quote_lines for delete to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_lines.quote_id
                 and ((select app.is_all_branch()) or q.status not in ('accepted', 'lost', 'expired'))));

-- versions: read-only history (written by price_quote through app.save_quote_version)
create policy quote_versions_select on public.quote_versions for select to authenticated
  using (exists (select 1 from public.quotes q where q.id = quote_versions.quote_id));

-- site visit requests
create policy site_visit_requests_select on public.site_visit_requests for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy site_visit_requests_insert on public.site_visit_requests for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy site_visit_requests_update on public.site_visit_requests for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy site_visit_requests_delete on public.site_visit_requests for delete to authenticated using ((select app.is_owner()));

-- site visits: branch staff, or the person assigned (installer / rep)
create policy site_visits_select on public.site_visits for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()) or assigned_to = (select app.active_uid()));
create policy site_visits_insert on public.site_visits for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy site_visits_update on public.site_visits for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()) or assigned_to = (select app.active_uid()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()) or assigned_to = (select app.active_uid()));
create policy site_visits_delete on public.site_visits for delete to authenticated using ((select app.is_owner()));

create policy visit_measurements_select on public.visit_measurements for select to authenticated
  using (exists (select 1 from public.site_visits v where v.id = visit_measurements.site_visit_id));
create policy visit_measurements_insert on public.visit_measurements for insert to authenticated
  with check (exists (select 1 from public.site_visits v where v.id = visit_measurements.site_visit_id));
create policy visit_measurements_update on public.visit_measurements for update to authenticated
  using (exists (select 1 from public.site_visits v where v.id = visit_measurements.site_visit_id))
  with check (exists (select 1 from public.site_visits v where v.id = visit_measurements.site_visit_id));
create policy visit_measurements_delete on public.visit_measurements for delete to authenticated
  using (exists (select 1 from public.site_visits v where v.id = visit_measurements.site_visit_id));

create policy visit_photos_select on public.visit_photos for select to authenticated
  using (exists (select 1 from public.site_visits v where v.id = visit_photos.site_visit_id));
create policy visit_photos_insert on public.visit_photos for insert to authenticated
  with check (exists (select 1 from public.site_visits v where v.id = visit_photos.site_visit_id));
create policy visit_photos_update on public.visit_photos for update to authenticated
  using (exists (select 1 from public.site_visits v where v.id = visit_photos.site_visit_id))
  with check (exists (select 1 from public.site_visits v where v.id = visit_photos.site_visit_id));
create policy visit_photos_delete on public.visit_photos for delete to authenticated
  using (exists (select 1 from public.site_visits v where v.id = visit_photos.site_visit_id));

-- jobs: branch staff, or the assigned installer
create policy jobs_select on public.jobs for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()) or assigned_installer = (select app.active_uid()));
-- jobs are made from accepted quotes by convert_quote_to_job(); only owner / manager add one by hand
create policy jobs_insert on public.jobs for insert to authenticated
  with check ((select app.is_all_branch()));
create policy jobs_update on public.jobs for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()) or assigned_installer = (select app.active_uid()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()) or assigned_installer = (select app.active_uid()));
create policy jobs_delete on public.jobs for delete to authenticated using ((select app.is_owner()));

create policy job_tasks_select on public.job_tasks for select to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_tasks.job_id));
create policy job_tasks_insert on public.job_tasks for insert to authenticated
  with check (exists (select 1 from public.jobs j where j.id = job_tasks.job_id));
create policy job_tasks_update on public.job_tasks for update to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_tasks.job_id))
  with check (exists (select 1 from public.jobs j where j.id = job_tasks.job_id));
create policy job_tasks_delete on public.job_tasks for delete to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_tasks.job_id));

-- invoices / payments / counter sales: branch scope, read-only (written by the definer RPCs;
-- no deletes; voids & refunds are recorded). Invoices: only due_date is editable by hand.
create policy invoices_select on public.invoices for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy invoices_update on public.invoices for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));

create policy payments_select on public.payments for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));

create policy sales_select on public.sales for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));

create policy sale_items_select on public.sale_items for select to authenticated
  using (exists (select 1 from public.sales s where s.id = sale_items.sale_id));

create policy branch_counters_select on public.branch_counters for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));

-- expenses: owner/manager, or the branch manager of that branch
create policy expenses_select on public.expenses for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy expenses_insert on public.expenses for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy expenses_update on public.expenses for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.managed_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy expenses_delete on public.expenses for delete to authenticated using ((select app.is_owner()));

-- cash drawer sessions: branch scope
create policy cash_drawer_sessions_select on public.cash_drawer_sessions for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
-- Opened and closed only by open_cash_drawer() / close_cash_drawer(), which set who, when and
-- the expected cash themselves; by hand staff may only edit the notes (column grant above).
create policy cash_drawer_sessions_update on public.cash_drawer_sessions for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));

-- stock: items readable by counter staff; costs owner/manager only
create policy stock_items_select on public.stock_items for select to authenticated
  using ((select app.is_all_branch()) or (select app.scoped_branch()) is not null);
create policy stock_items_insert on public.stock_items for insert to authenticated with check ((select app.is_all_branch()));
create policy stock_items_update on public.stock_items for update to authenticated
  using ((select app.is_all_branch())) with check ((select app.is_all_branch()));
create policy stock_items_delete on public.stock_items for delete to authenticated using ((select app.is_owner()));

create policy stock_item_costs_select on public.stock_item_costs for select to authenticated using ((select app.can_see_costs()));
create policy stock_item_costs_insert on public.stock_item_costs for insert to authenticated with check ((select app.can_see_costs()));
create policy stock_item_costs_update on public.stock_item_costs for update to authenticated
  using ((select app.can_see_costs())) with check ((select app.can_see_costs()));
create policy stock_item_costs_delete on public.stock_item_costs for delete to authenticated using ((select app.can_see_costs()));

create policy stock_levels_select on public.stock_levels for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy stock_levels_insert on public.stock_levels for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy stock_levels_update on public.stock_levels for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.managed_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));

create policy stock_movements_select on public.stock_movements for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.scoped_branch()));
create policy stock_movements_insert on public.stock_movements for insert to authenticated
  with check (((select app.is_all_branch()) or branch_id = (select app.managed_branch()))
              and reason in ('opening', 'receive', 'adjustment', 'stock_take', 'return', 'damage'));

create policy stock_transfers_select on public.stock_transfers for select to authenticated
  using ((select app.is_all_branch()) or from_branch_id = (select app.scoped_branch()) or to_branch_id = (select app.scoped_branch()));
create policy stock_transfers_insert on public.stock_transfers for insert to authenticated
  with check (((select app.is_all_branch()) or from_branch_id = (select app.managed_branch())) and status = 'draft');
-- Both branch managers may update a transfer row; app.guard_stock_transfers decides which
-- status change each may make (sender: send / cancel; receiver: receive) and keeps the
-- branches fixed after it is created.
create policy stock_transfers_update on public.stock_transfers for update to authenticated
  using ((select app.is_all_branch()) or from_branch_id = (select app.managed_branch()) or to_branch_id = (select app.managed_branch()))
  with check ((select app.is_all_branch()) or from_branch_id = (select app.managed_branch()) or to_branch_id = (select app.managed_branch()));

-- lines: only the sending branch edits them, and only while the transfer is a draft
create policy stock_transfer_lines_select on public.stock_transfer_lines for select to authenticated
  using (exists (select 1 from public.stock_transfers t where t.id = stock_transfer_lines.transfer_id));
create policy stock_transfer_lines_insert on public.stock_transfer_lines for insert to authenticated
  with check (exists (select 1 from public.stock_transfers t where t.id = stock_transfer_lines.transfer_id and t.status = 'draft'
                      and ((select app.is_all_branch()) or t.from_branch_id = (select app.managed_branch()))));
create policy stock_transfer_lines_update on public.stock_transfer_lines for update to authenticated
  using (exists (select 1 from public.stock_transfers t where t.id = stock_transfer_lines.transfer_id and t.status = 'draft'
                 and ((select app.is_all_branch()) or t.from_branch_id = (select app.managed_branch()))))
  with check (exists (select 1 from public.stock_transfers t where t.id = stock_transfer_lines.transfer_id and t.status = 'draft'
                      and ((select app.is_all_branch()) or t.from_branch_id = (select app.managed_branch()))));
create policy stock_transfer_lines_delete on public.stock_transfer_lines for delete to authenticated
  using (exists (select 1 from public.stock_transfers t where t.id = stock_transfer_lines.transfer_id and t.status = 'draft'
                 and ((select app.is_all_branch()) or t.from_branch_id = (select app.managed_branch()))));

create policy purchase_orders_select on public.purchase_orders for select to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy purchase_orders_insert on public.purchase_orders for insert to authenticated
  with check ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy purchase_orders_update on public.purchase_orders for update to authenticated
  using ((select app.is_all_branch()) or branch_id = (select app.managed_branch()))
  with check ((select app.is_all_branch()) or branch_id = (select app.managed_branch()));
create policy purchase_orders_delete on public.purchase_orders for delete to authenticated using ((select app.is_owner()));

create policy purchase_order_lines_select on public.purchase_order_lines for select to authenticated
  using (exists (select 1 from public.purchase_orders p where p.id = purchase_order_lines.purchase_order_id));
create policy purchase_order_lines_insert on public.purchase_order_lines for insert to authenticated
  with check (exists (select 1 from public.purchase_orders p where p.id = purchase_order_lines.purchase_order_id));
create policy purchase_order_lines_update on public.purchase_order_lines for update to authenticated
  using (exists (select 1 from public.purchase_orders p where p.id = purchase_order_lines.purchase_order_id))
  with check (exists (select 1 from public.purchase_orders p where p.id = purchase_order_lines.purchase_order_id));
create policy purchase_order_lines_delete on public.purchase_order_lines for delete to authenticated
  using (exists (select 1 from public.purchase_orders p where p.id = purchase_order_lines.purchase_order_id));

-- website events: owner/manager and branch managers (reports); written only by log_site_event()
create policy site_events_select on public.site_events for select to authenticated
  using ((select app.is_all_branch()) or (select app.managed_branch()) is not null);

-- audit log: owner/manager read; written only by triggers
create policy audit_log_select on public.audit_log for select to authenticated using ((select app.is_all_branch()));

-- ---------------------------------------------------------------------------
-- Column guards. RLS decides WHICH rows someone may write; these BEFORE triggers decide WHAT
-- they may change in them (column grants cannot differ per role). They check direct API
-- writes only (current_user = 'authenticated'): the SECURITY DEFINER functions in "app" run
-- as their owner and make their own checks. Owner / manager (app.is_all_branch()) may change
-- any column except where noted.

-- Columns whose value differs between two versions of a row.
create or replace function app.changed_columns(o jsonb, n jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(k order by k), '{}') from jsonb_object_keys(n) k where (n -> k) is distinct from (o -> k) and k <> 'updated_at'
$$;

-- May p_staff be assigned to work at p_branch? (active, and at that branch or all-branch)
create or replace function app.is_assignable(p_staff uuid, p_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff s where s.id = p_staff and s.active and s.role is not null
                 and (s.branch_id = p_branch or s.role in ('owner', 'manager')))
$$;

grant execute on function app.changed_columns(jsonb, jsonb), app.is_assignable(uuid, uuid) to authenticated, service_role;

-- Sample rows are made and removed only by load_sample_data() / clear_sample_data(), so a
-- real record can never be flagged as sample (and then wiped by the Settings switch).
create or replace function app.guard_is_sample() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated'
     and ((tg_op = 'INSERT' and new.is_sample) or (tg_op = 'UPDATE' and new.is_sample is distinct from old.is_sample)) then
    raise exception 'Sample data is added and removed only with the Sample data switch in Settings.' using errcode = '42501';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['customers', 'properties', 'suppliers', 'quotes', 'site_visit_requests', 'site_visits', 'jobs',
                           'expenses', 'cash_drawer_sessions', 'stock_items', 'stock_transfers', 'purchase_orders'] loop
    execute format('create trigger %I before insert or update of is_sample on public.%I for each row execute function app.guard_is_sample()',
                   t || '_guard_sample', t);
  end loop;
end $$;

-- Raise unless the referenced row is one the caller can already read (RLS applies: these
-- triggers run as the signed-in user). Stops "point my row at someone else's customer to read it".
create or replace function app.require_visible(p_table text, p_id uuid, p_what text) returns void
language plpgsql stable set search_path = '' as $$
declare ok boolean;
begin
  if p_id is null then return; end if;
  execute format('select exists (select 1 from public.%I x where x.id = $1)', p_table) into ok using p_id;
  if not ok then raise exception '% not found.', p_what using errcode = '42501'; end if;
end $$;
grant execute on function app.require_visible(text, uuid, text) to authenticated, service_role;

-- customers: only the owner / a manager moves a customer to another branch (a branch cannot
-- take over, or hand away, a customer record).
create or replace function app.guard_customers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.branch_id is distinct from old.branch_id and not app.is_all_branch() then
    raise exception 'Only the owner or a manager can move a customer to another branch.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger customers_guard before update on public.customers for each row execute function app.guard_customers();

-- quotes: the customer's photo is attached only by the website (submit_quote); links must be
-- visible; an accepted quote stays accepted (owner / manager can reopen it). The bookkeeping
-- columns (number, source, who made it, when, and the status times that feed the response-time
-- and website-funnel reports) are set by the database, never typed in. A sales rep cannot
-- change the GCT rate except to the rate in Settings.
-- Runs AFTER quotes_before_write (trigger names fire in alphabetical order), so it has the
-- final say over the status times.
create or replace function app.guard_quotes() returns trigger
language plpgsql set search_path = '' as $$
declare v_gct numeric; v_last text;
begin
  if current_user <> 'authenticated' or app.is_all_branch() then return new; end if;
  if (tg_op = 'INSERT' and new.photo_path is not null) or (tg_op = 'UPDATE' and new.photo_path is distinct from old.photo_path) then
    raise exception 'The photo of the opening comes only from the website quote form.' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' or new.customer_id is distinct from old.customer_id then perform app.require_visible('customers', new.customer_id, 'Customer'); end if;
  if tg_op = 'INSERT' or new.property_id is distinct from old.property_id then perform app.require_visible('properties', new.property_id, 'Property'); end if;
  if new.assigned_to is not null and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
     and not app.is_assignable(new.assigned_to, new.branch_id) then
    raise exception 'Choose an active staff member at this branch.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and old.status = 'accepted' and new.status is distinct from old.status then
    raise exception 'Only the owner or a manager can reopen an accepted quote.' using errcode = '42501';
  end if;

  if app.staff_role() = 'sales_rep' then
    select s.gct_rate into v_gct from public.settings s where s.id = 1;
    if tg_op = 'INSERT' then
      new.gct_rate := v_gct;
    elsif new.gct_rate is distinct from old.gct_rate and new.gct_rate is distinct from v_gct then
      raise exception 'Only a manager can change the GCT rate on a quote.' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'INSERT' then
    if new.source = 'website' then
      raise exception 'Website quotes come only from the website quote form.' using errcode = '42501';
    end if;
    -- the number must be the one the sequence just gave this row (not typed in)
    begin
      v_last := app.doc_number('HS-Q-', currval('public.quote_number_seq'));
    exception when object_not_in_prerequisite_state then
      v_last := null;
    end;
    if new.number is distinct from v_last then
      new.number := app.doc_number('HS-Q-', nextval('public.quote_number_seq'));
    end if;
    new.created_by := app.active_uid();
    new.created_at := now();
    new.first_response_at := case when new.status <> 'new' then now() end;
    new.sent_at := case when new.status = 'sent' then now() end;
    new.accepted_at := case when new.status = 'accepted' then now() end;
    new.lost_at := case when new.status = 'lost' then now() end;
  else
    new.number := old.number;
    new.source := old.source;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    if new.status is distinct from old.status then
      new.first_response_at := case when old.first_response_at is null and old.status = 'new' then now() else old.first_response_at end;
      new.sent_at := case when new.status = 'sent' then now() else old.sent_at end;
      new.accepted_at := case when new.status = 'accepted' then now() else old.accepted_at end;
      new.lost_at := case when new.status = 'lost' then now() else old.lost_at end;
    else
      new.first_response_at := old.first_response_at;
      new.sent_at := old.sent_at;
      new.accepted_at := old.accepted_at;
      new.lost_at := old.lost_at;
    end if;
  end if;
  return new;
end $$;
create trigger quotes_guard before insert or update on public.quotes for each row execute function app.guard_quotes();

-- quote lines: a sales rep cannot change a catalogue price (same rule as record_counter_sale).
-- Made-to-measure / "Price on request" lines (sell_price NULL) are priced freely. The product
-- is found by id, else by slug, else by exact name, so clearing product_id (or leaving it out)
-- does not turn a catalogue item into a free-priced line; nor can a rep swap a priced line's
-- product for another one.
create or replace function app.guard_quote_line_price() returns trigger
language plpgsql set search_path = '' as $$
declare v_pid uuid; v_price numeric(12,2); v_name text; v_old_price numeric(12,2);
begin
  if app.staff_role() is distinct from 'sales_rep' then return new; end if;
  if tg_op = 'UPDATE' and new.unit_price is not distinct from old.unit_price and new.product_id is not distinct from old.product_id
     and new.product_slug is not distinct from old.product_slug and new.product_name is not distinct from old.product_name then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.product_id is not null and new.product_id is distinct from old.product_id then
    select p.sell_price, p.name into v_old_price, v_name from public.products p where p.id = old.product_id;
    if v_old_price is not null then
      raise exception 'Only a manager can change the product on a % line.', v_name using errcode = '42501';
    end if;
  end if;
  -- which catalogue product is this line?
  v_pid := new.product_id;
  if v_pid is null and new.product_slug is not null then
    select p.id into v_pid from public.products p where p.slug = new.product_slug;
  end if;
  if v_pid is null and new.product_name is not null then
    select p.id into v_pid from public.products p
     where lower(p.name) = lower(btrim(new.product_name)) and p.sell_price is not null
     order by p.sort_order limit 1;
  end if;
  if v_pid is null then return new; end if;
  if new.product_id is null then new.product_id := v_pid; end if;
  select p.sell_price, p.name into v_price, v_name from public.products p where p.id = v_pid;
  if new.product_slug is not null and new.product_slug is distinct from (select p.slug from public.products p where p.id = new.product_id) then
    raise exception 'The product on this line does not match %.', new.product_slug using errcode = '22023';
  end if;
  if v_price is not null and new.unit_price is distinct from v_price then
    raise exception 'Only a manager can change the price of %.', v_name using errcode = '42501';
  end if;
  return new;
end $$;
create trigger quote_lines_guard_price before insert or update on public.quote_lines for each row execute function app.guard_quote_line_price();

create or replace function app.guard_site_visit_requests() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' or app.is_all_branch() then return new; end if;
  if tg_op = 'INSERT' or new.customer_id is distinct from old.customer_id then perform app.require_visible('customers', new.customer_id, 'Customer'); end if;
  return new;
end $$;
create trigger site_visit_requests_guard before insert or update on public.site_visit_requests for each row execute function app.guard_site_visit_requests();

-- site visits: installers only mark the visit (status, notes, completed time); branch staff
-- cannot move a visit to another branch or point it at records they cannot see.
create or replace function app.guard_site_visits() returns trigger
language plpgsql set search_path = '' as $$
declare v_changed text[];
begin
  if current_user <> 'authenticated' or app.is_all_branch() then return new; end if;
  if tg_op = 'UPDATE' then
    v_changed := app.changed_columns(to_jsonb(old), to_jsonb(new));
    if app.staff_role() = 'installer' then
      if exists (select 1 from unnest(v_changed) c where c not in ('status', 'completed_at', 'notes')) then
        raise exception 'Installers can only update the status and notes of their visits.' using errcode = '42501';
      end if;
      if new.status is distinct from old.status and new.status not in ('confirmed', 'done', 'no_show') then
        raise exception 'Installers can mark a visit confirmed, done or no-show.' using errcode = '42501';
      end if;
    elsif v_changed && array['branch_id', 'request_id', 'created_by', 'created_at'] then
      raise exception 'Only the owner or a manager can move a visit to another branch.' using errcode = '42501';
    end if;
  end if;
  if tg_op = 'INSERT' or new.customer_id is distinct from old.customer_id then perform app.require_visible('customers', new.customer_id, 'Customer'); end if;
  if tg_op = 'INSERT' or new.property_id is distinct from old.property_id then perform app.require_visible('properties', new.property_id, 'Property'); end if;
  if tg_op = 'INSERT' or new.quote_id is distinct from old.quote_id then perform app.require_visible('quotes', new.quote_id, 'Quote'); end if;
  if tg_op = 'INSERT' then perform app.require_visible('site_visit_requests', new.request_id, 'Visit request'); end if;
  if new.assigned_to is not null and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
     and not app.is_assignable(new.assigned_to, new.branch_id) then
    raise exception 'Choose an active staff member at this branch.' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger site_visits_guard before insert or update on public.site_visits for each row execute function app.guard_site_visits();

-- jobs: installers only mark installed / snagging, add notes and the customer's signature;
-- branch staff cannot change the branch, customer, quote or contract total.
create or replace function app.guard_jobs() returns trigger
language plpgsql set search_path = '' as $$
declare v_changed text[];
begin
  if current_user <> 'authenticated' or app.is_all_branch() then return new; end if;
  v_changed := app.changed_columns(to_jsonb(old), to_jsonb(new));
  if app.staff_role() = 'installer' then
    if exists (select 1 from unnest(v_changed) c where c not in ('stage', 'installed_at', 'notes', 'signature_path', 'signed_by_name', 'signed_at')) then
      raise exception 'Installers can only mark the job installed, add notes and take the customer''s signature.' using errcode = '42501';
    end if;
    if new.stage is distinct from old.stage and new.stage not in ('installed', 'snagging') then
      raise exception 'Installers can mark a job installed or snagging.' using errcode = '42501';
    end if;
  elsif v_changed && array['number', 'quote_id', 'branch_id', 'customer_id', 'property_id', 'contract_total', 'deposit_paid_at', 'created_by', 'created_at'] then
    raise exception 'Only the owner or a manager can change the branch, customer, quote or contract total of a job.' using errcode = '42501';
  end if;
  if new.assigned_installer is not null and new.assigned_installer is distinct from old.assigned_installer
     and not app.is_assignable(new.assigned_installer, new.branch_id) then
    raise exception 'Choose an active staff member at this branch.' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger jobs_guard before update on public.jobs for each row execute function app.guard_jobs();

-- stock transfers: the branches are fixed once created; the SENDING branch manager sends or
-- cancels, the RECEIVING branch manager receives (owner / manager may do either). Dates and
-- "received by" are set here, never typed in.
create or replace function app.guard_stock_transfers() returns trigger
language plpgsql set search_path = '' as $$
declare v_mine uuid;
begin
  if current_user <> 'authenticated' then return new; end if;
  if new.from_branch_id is distinct from old.from_branch_id or new.to_branch_id is distinct from old.to_branch_id then
    raise exception 'A transfer''s branches cannot be changed. Cancel it and start a new one.' using errcode = '42501';
  end if;
  new.number := old.number; new.created_by := old.created_by; new.created_at := old.created_at;
  new.sent_at := old.sent_at; new.received_at := old.received_at; new.received_by := old.received_by;
  if new.status is distinct from old.status then
    if not app.is_all_branch() then
      v_mine := app.managed_branch();
      if new.status in ('sent', 'cancelled') and old.from_branch_id is distinct from v_mine then
        raise exception 'Only the sending branch can send or cancel this transfer.' using errcode = '42501';
      elsif new.status = 'received' and old.to_branch_id is distinct from v_mine then
        raise exception 'Only the receiving branch can mark this transfer received.' using errcode = '42501';
      elsif new.status = 'draft' then
        raise exception 'A transfer cannot go back to draft.' using errcode = '22023';
      end if;
    end if;
    if new.status = 'sent' then new.sent_at := now(); end if;
    if new.status = 'received' then new.received_at := now(); new.received_by := app.active_uid(); end if;
  end if;
  return new;
end $$;
create trigger stock_transfers_guard before update on public.stock_transfers for each row execute function app.guard_stock_transfers();

-- purchase orders: "partly received" and "received" are set only by receive_purchase_order(),
-- and a received order cannot be reopened (so its stock cannot be received twice).
create or replace function app.guard_purchase_orders() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'INSERT' then
    if new.status in ('partly_received', 'received') then
      raise exception 'Stock is received with Receive on the purchase order.' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if old.status = 'received' then
      raise exception 'A received purchase order cannot be reopened.' using errcode = '42501';
    elsif new.status in ('partly_received', 'received') then
      raise exception 'Stock is received with Receive on the purchase order.' using errcode = '42501';
    elsif old.status = 'partly_received' and new.status <> 'cancelled' then
      raise exception 'A partly received purchase order can only be received or cancelled.' using errcode = '42501';
    end if;
  end if;
  if new.branch_id is distinct from old.branch_id and not app.is_all_branch() then
    raise exception 'Only the owner or a manager can move a purchase order to another branch.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger purchase_orders_guard before insert or update on public.purchase_orders for each row execute function app.guard_purchase_orders();
