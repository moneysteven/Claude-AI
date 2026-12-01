-- 20261201001100_sample_data.sql
-- Optional demo data for trying the dashboard, OFF by default and never in seed.sql.
--   load_sample_data()   owner only: adds clearly labelled "Sample data" rows and sets
--                        settings.sample_data_enabled = true
--   clear_sample_data()  owner only: removes every sample row (and its audit entries) and
--                        sets settings.sample_data_enabled = false
-- Sample rows use is_sample = true and the words "Sample data" in their names. They use the
-- real catalogue (and its real prices / "Price on request"); the two demo counter items are
-- labelled "Sample data" and are not real stock.

create or replace function app.load_sample_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b1 uuid; b2 uuid;
  c1 uuid; c2 uuid; c3 uuid;
  q1 uuid; q2 uuid; q3 uuid;
  j1 uuid; inv1 uuid;
  s1 uuid; s2 uuid; sale1 uuid;
  v_today date := app.jm_today();
  v_visit date;
begin
  if not app.is_owner() then raise exception 'Only the owner can turn sample data on or off.' using errcode = '42501'; end if;
  if exists (select 1 from public.customers where is_sample) then
    update public.settings set sample_data_enabled = true where id = 1;
    return jsonb_build_object('ok', true, 'already_loaded', true);
  end if;

  select id into b1 from public.branches where slug = 'negril';
  select id into b2 from public.branches where slug = 'mobay';
  if b1 is null or b2 is null then raise exception 'Branches are missing; run the seed first.'; end if;
  -- next Monday-Saturday date for the demo visit
  v_visit := v_today + 1;
  if extract(dow from v_visit) = 0 then v_visit := v_visit + 1; end if;

  insert into public.customers (phone, name, parish, branch_id, notes, is_sample) values
    ('+18765550101', 'Sample data · Customer A', 'Westmoreland', b1, 'Sample data', true) returning id into c1;
  insert into public.customers (phone, name, parish, branch_id, notes, is_sample) values
    ('+18765550102', 'Sample data · Customer B', 'St. James', b2, 'Sample data', true) returning id into c2;
  insert into public.customers (phone, name, parish, branch_id, notes, is_sample) values
    ('+18765550103', 'Sample data · Customer C', 'Westmoreland', b1, 'Sample data', true) returning id into c3;
  insert into public.properties (customer_id, address, parish, notes, is_sample)
    values (c1, 'Sample data · 1 Demo Road', 'Westmoreland', 'Sample data', true);

  -- New website quote with a made-to-measure line (price TBC) and a priced steel door
  insert into public.quotes (number, branch_id, customer_id, status, source, customer_name, customer_phone, notes, is_sample)
  values (app.doc_number('HS-QS-', nextval('public.sample_quote_number_seq')), b2, c2, 'new', 'website',
          'Sample data · Customer B', '+18765550102', 'Sample data', true) returning id into q1;
  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, finish, width_in, height_in, quantity, unit_price, size_to_confirm)
  select q1, 1, p.id, p.slug, p.name, p.category, p.material, p.finishes_allowed[1], 36, 48, 2, p.sell_price, false
  from public.products p where p.slug = (select slug from public.products where size_mode = 'made_to_measure' and active order by sort_order limit 1);
  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, width_in, height_in, quantity, unit_price)
  select q1, 2, p.id, p.slug, p.name, p.category, p.material, p.fixed_width_in, p.fixed_height_in, 1, p.sell_price
  from public.products p where p.slug = 'steel-6p-32w';

  -- Accepted quote (priced steel doors) -> job with a deposit
  insert into public.quotes (number, branch_id, customer_id, status, source, customer_name, customer_phone, notes, is_sample)
  values (app.doc_number('HS-QS-', nextval('public.sample_quote_number_seq')), b1, c1, 'sent', 'walk_in',
          'Sample data · Customer A', '+18765550101', 'Sample data', true) returning id into q2;
  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, width_in, height_in, quantity, unit_price)
  select q2, 1, p.id, p.slug, p.name, p.category, p.material, p.fixed_width_in, p.fixed_height_in, 2, p.sell_price
  from public.products p where p.slug = 'steel-6p-36w';
  update public.quotes set status = 'accepted' where id = q2;
  insert into public.jobs (number, quote_id, branch_id, customer_id, contract_total, stage, notes, is_sample)
  select 'HS-JS-0001', q.id, q.branch_id, q.customer_id, q.total, 'production', 'Sample data', true from public.quotes q where q.id = q2
  returning id into j1;
  insert into public.invoices (number, job_id, quote_id, branch_id, customer_id, status, subtotal, discount, gct_rate, gct_amount, total, issued_at, is_sample)
  select 'HS-INVS-0001', j1, q.id, q.branch_id, q.customer_id, 'issued', q.subtotal, q.discount, q.gct_rate, q.gct_amount, q.total, now(), true
  from public.quotes q where q.id = q2 returning id into inv1;
  insert into public.job_tasks (job_id, position, title) values (j1, 1, 'Sample data · Order doors'), (j1, 2, 'Sample data · Book installation');
  insert into public.payments (branch_id, kind, method, amount, quote_id, job_id, invoice_id, customer_id, reference, notes, is_sample)
  values (b1, 'deposit', 'bank_transfer', 10000.00, q2, j1, inv1, c1, 'SAMPLE', 'Sample data', true);

  -- Lost quote
  insert into public.quotes (number, branch_id, customer_id, status, source, customer_name, customer_phone, notes, is_sample)
  values (app.doc_number('HS-QS-', nextval('public.sample_quote_number_seq')), b1, c3, 'sent', 'phone',
          'Sample data · Customer C', '+18765550103', 'Sample data', true) returning id into q3;
  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, width_in, height_in, quantity, unit_price)
  select q3, 1, p.id, p.slug, p.name, p.category, p.material, p.fixed_width_in, p.fixed_height_in, 1, p.sell_price
  from public.products p where p.slug = 'steel-oval';
  update public.quotes set status = 'lost', lost_reason = 'Sample data · price' where id = q3;

  -- Visit request + scheduled visit
  insert into public.site_visit_requests (branch_id, customer_id, name, phone, preferred_date, slot, needs, notes, source, is_sample)
  values (b2, c2, 'Sample data · Customer B', '+18765550102', v_visit, 'morning', array['windows'], 'Sample data', 'website', true);
  insert into public.site_visits (branch_id, customer_id, quote_id, scheduled_date, slot, status, notes, is_sample)
  values (b2, c2, q1, v_visit, 'morning', 'confirmed', 'Sample data', true);

  -- Demo counter items (NOT real stock) and one counter sale at Negril
  insert into public.stock_items (sku, name, category, unit, sell_price, is_sample)
  values ('SAMPLE-TILE', 'Sample data · Demo tile (not real stock)', 'tiles', 'box', 1000.00, true) returning id into s1;
  insert into public.stock_items (sku, name, category, unit, sell_price, is_sample)
  values ('SAMPLE-HW', 'Sample data · Demo hinge (not real stock)', 'hardware', 'each', 500.00, true) returning id into s2;
  insert into public.stock_movements (stock_item_id, branch_id, delta, reason, note) values
    (s1, b1, 20, 'opening', 'Sample data'), (s2, b1, 50, 'opening', 'Sample data');
  insert into public.sales (branch_id, customer_name, subtotal, total, notes, is_sample)
  values (b1, 'Sample data · Walk-in', 2500.00, 2500.00, 'Sample data', true) returning id into sale1;
  insert into public.sale_items (sale_id, stock_item_id, description, sku, quantity, unit_price) values
    (sale1, s1, 'Sample data · Demo tile (not real stock)', 'SAMPLE-TILE', 2, 1000.00),
    (sale1, s2, 'Sample data · Demo hinge (not real stock)', 'SAMPLE-HW', 1, 500.00);
  insert into public.payments (branch_id, kind, method, amount, sale_id, tendered, change_given, notes, is_sample)
  values (b1, 'counter', 'cash', 2500.00, sale1, 3000.00, 500.00, 'Sample data', true);

  -- A few anonymous website events
  insert into public.site_events (name, props, branch_slug, is_sample) values
    ('page_view', '{"path": "/", "sample": true}', null, true),
    ('add_to_quote', '{"product": "steel-6p-32w", "sample": true}', null, true),
    ('quote_sent', '{"lines": 2, "sample": true}', 'mobay', true),
    ('call_tapped', '{"branch": "negril", "sample": true}', 'negril', true);

  update public.settings set sample_data_enabled = true where id = 1;
  return jsonb_build_object('ok', true, 'already_loaded', false);
end $$;

create or replace function app.clear_sample_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n_audit int;
begin
  if not app.is_owner() then raise exception 'Only the owner can turn sample data on or off.' using errcode = '42501'; end if;
  perform set_config('app.clearing_sample_data', 'on', true);

  create temp table if not exists _hs_sample_ids (id text primary key) on commit drop;
  insert into _hs_sample_ids
  select id::text from public.customers where is_sample union
  select p.id::text from public.properties p where p.is_sample or p.customer_id in (select id from public.customers where is_sample) union
  select id::text from public.quotes where is_sample union
  select l.id::text from public.quote_lines l join public.quotes q on q.id = l.quote_id where q.is_sample union
  select id::text from public.site_visit_requests where is_sample union
  select id::text from public.site_visits where is_sample union
  select id::text from public.jobs where is_sample union
  select t.id::text from public.job_tasks t join public.jobs j on j.id = t.job_id where j.is_sample union
  select id::text from public.invoices where is_sample union
  select id::text from public.payments where is_sample union
  select id::text from public.sales where is_sample union
  select i.id::text from public.sale_items i join public.sales s on s.id = i.sale_id where s.is_sample union
  select id::text from public.stock_items where is_sample union
  select id::text from public.expenses where is_sample union
  select id::text from public.cash_drawer_sessions where is_sample union
  select id::text from public.stock_transfers where is_sample union
  select id::text from public.purchase_orders where is_sample union
  select id::text from public.suppliers where is_sample
  on conflict do nothing;

  delete from public.payments where is_sample and is_refund;
  delete from public.payments where is_sample;
  delete from public.invoices where is_sample;
  delete from public.jobs where is_sample;
  delete from public.stock_movements where stock_item_id in (select id from public.stock_items where is_sample);
  delete from public.sales where is_sample;
  delete from public.site_visits where is_sample;
  delete from public.quotes where is_sample;
  delete from public.site_visit_requests where is_sample;
  delete from public.stock_transfers where is_sample;
  delete from public.purchase_orders where is_sample;
  delete from public.stock_items where is_sample;
  delete from public.expenses where is_sample;
  delete from public.cash_drawer_sessions where is_sample;
  delete from public.customers where is_sample;
  delete from public.suppliers where is_sample;
  delete from public.site_events where is_sample;
  delete from public.branch_counters where kind = 'receipt_sample';

  delete from public.audit_log a
   where a.row_id in (select id from _hs_sample_ids)
      or split_part(a.row_id, ':', 1) in (select id from _hs_sample_ids)
      or coalesce(a.new_data ->> 'is_sample', a.old_data ->> 'is_sample') = 'true';
  get diagnostics n_audit = row_count;

  update public.settings set sample_data_enabled = false where id = 1;
  perform set_config('app.clearing_sample_data', 'off', true);
  return jsonb_build_object('ok', true, 'audit_rows_removed', n_audit);
end $$;

create or replace function public.load_sample_data() returns jsonb
  language sql security invoker set search_path = '' as $$ select app.load_sample_data() $$;
create or replace function public.clear_sample_data() returns jsonb
  language sql security invoker set search_path = '' as $$ select app.clear_sample_data() $$;

revoke execute on function public.load_sample_data(), public.clear_sample_data() from public, anon;
grant execute on function public.load_sample_data(), public.clear_sample_data() to authenticated, service_role;
grant execute on function app.load_sample_data(), app.clear_sample_data() to authenticated, service_role;
