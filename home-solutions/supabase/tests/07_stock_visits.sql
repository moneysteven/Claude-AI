-- Transfers between branches, purchase-order receiving, cash drawer close, measurements -> quote.
begin;
select plan(12);
\ir helpers/setup.psql

insert into public.stock_items (id, sku, name, category, sell_price) values ('e0000000-0000-0000-0000-000000000021', 'T-21', 'Test profile', 'profiles', 800);
insert into public.suppliers (id, name) values ('50000000-0000-0000-0000-000000000001', 'Test supplier');
insert into public.customers (id, phone, name, branch_id) values ('c0000000-0000-0000-0000-000000000021', '+18765550021', 'Visit Customer', (select id from public.branches where slug = 'negril'));
insert into public.site_visits (id, branch_id, customer_id, scheduled_date, slot, assigned_to) values
  ('f0000000-0000-0000-0000-000000000021', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000021', current_date + 1, 'morning', 'a0000000-0000-0000-0000-000000000006');

-- Branch manager (Negril): receive a purchase order, then transfer to Montego Bay
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
insert into public.purchase_orders (id, supplier_id, branch_id, status) values ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', (select id from public.branches where slug = 'negril'), 'ordered');
insert into public.purchase_order_lines (id, purchase_order_id, stock_item_id, description, quantity, unit_cost) values
  ('61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000021', 'Test profile', 10, 500);
select is((select (public.receive_purchase_order('60000000-0000-0000-0000-000000000001', '[{"line_id":"61000000-0000-0000-0000-000000000001","quantity":10}]')).status::text), 'received', 'purchase order received');
select throws_ok($$update public.stock_levels set qty = 999 where stock_item_id = 'e0000000-0000-0000-0000-000000000021'$$, '42501', null, 'stock quantity cannot be edited directly');
insert into public.stock_transfers (id, from_branch_id, to_branch_id) values ('70000000-0000-0000-0000-000000000001', (select id from public.branches where slug = 'negril'), (select id from public.branches where slug = 'mobay'));
insert into public.stock_transfer_lines (transfer_id, stock_item_id, quantity) values ('70000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000021', 4);
update public.stock_transfers set status = 'sent' where id = '70000000-0000-0000-0000-000000000001';
reset role;
select is((select qty from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000021' and branch_id = (select id from public.branches where slug = 'negril')), 6.000::numeric, 'sending takes stock out of Negril');
select is((select count(*) from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000021' and branch_id = (select id from public.branches where slug = 'mobay')), 0::bigint, 'nothing at Montego Bay until received');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
update public.stock_transfers set status = 'received' where id = '70000000-0000-0000-0000-000000000001';
reset role;
select is((select qty from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000021' and branch_id = (select id from public.branches where slug = 'mobay')), 4.000::numeric, 'receiving adds stock at Montego Bay');
select ok((select count(*) from public.audit_log where table_name = 'stock_levels') >= 3, 'stock changes are in the audit log');

-- Cash drawer: float 5000 + cash payments since opening
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
insert into public.cash_drawer_sessions (id, branch_id, opened_by, opening_float) values
  ('80000000-0000-0000-0000-000000000001', (select id from public.branches where slug = 'negril'), 'a0000000-0000-0000-0000-000000000004', 5000);
select public.record_counter_sale('{"client_id":"99999999-9999-4999-8999-999999999999","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000021","quantity":2}],"payments":[{"method":"cash","amount":1600,"tendered":2000}]}');
select results_eq($$select expected_cash, counted_cash, variance from public.close_cash_drawer('80000000-0000-0000-0000-000000000001', 6500)$$,
  $$values (6600.00::numeric(12,2), 6500.00::numeric(12,2), -100.00::numeric(12,2))$$, 'drawer close: expected, counted, variance');
reset role;

-- Installer measures two openings and sends them into a quote
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
set local role authenticated;
insert into public.visit_measurements (site_visit_id, position, label, width_in, height_in, product_id, finish) values
  ('f0000000-0000-0000-0000-000000000021', 1, 'Kitchen window', 36, 48, (select id from public.products where slug = 'upvc-casement'), 'White'),
  ('f0000000-0000-0000-0000-000000000021', 2, 'Back door', 32, 80, (select id from public.products where slug = 'steel-6p-32w'), null);
create temp table mq as select public.measurements_to_quote('f0000000-0000-0000-0000-000000000021') as r;
select is((select (r ->> 'lines_added')::int from mq), 2, 'two measured lines sent to the quote');
select is((select count(*) from public.quotes), 0::bigint, 'installer still cannot read quotes');
reset role;
select results_eq($$select product_slug, width_in, height_in, unit_price from public.quote_lines where quote_id = (select (r ->> 'quote_id')::uuid from mq) order by position$$,
  $$values ('upvc-casement', 36.00::numeric(6,2), 48.00::numeric(6,2), null::numeric(12,2)), ('steel-6p-32w', 32.00, 80.00, 25650.00)$$, 'quote lines carry measured sizes; fixed-price product priced');
select is((select status::text from public.quotes where id = (select (r ->> 'quote_id')::uuid from mq)), 'pricing', 'quote moves to pricing');
select is((select quote_id from public.site_visits where id = 'f0000000-0000-0000-0000-000000000021'), (select (r ->> 'quote_id')::uuid from mq), 'visit linked to the quote');

select * from finish();
rollback;
