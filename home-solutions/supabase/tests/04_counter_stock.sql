-- Counter sales: idempotent offline sync, per-branch receipt numbers, stock at the right branch.
begin;
select plan(24);
\ir helpers/setup.psql

insert into public.stock_items (id, sku, name, category, unit, sell_price) values
  ('e0000000-0000-0000-0000-000000000011', 'T-11', 'Test tile box', 'tiles', 'box', 1500.00),
  ('e0000000-0000-0000-0000-000000000012', 'T-12', 'Test unpriced', 'hardware', 'each', null);

-- Owner receives opening stock at Negril and Montego Bay
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.adjust_stock('e0000000-0000-0000-0000-000000000011', (select id from public.branches where slug = 'negril'), 10, 'opening', 'test')$$, 'owner adds opening stock at Negril');
select lives_ok($$select public.adjust_stock('e0000000-0000-0000-0000-000000000011', (select id from public.branches where slug = 'mobay'), 5, 'opening', 'test')$$, 'owner adds opening stock at Montego Bay');
reset role;

-- Sales rep (Negril) sells 3 boxes offline; the same sale is sent twice.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
create temp table r1 as select public.record_counter_sale('{"client_id":"11111111-1111-4111-8111-111111111111","branch":"negril",
  "items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":3}],
  "payments":[{"method":"cash","amount":4500.00,"tendered":5000.00}],
  "customer":{"phone":"876 555 0101","name":"Counter Test"}}'::jsonb) as r;
create temp table r2 as select public.record_counter_sale('{"client_id":"11111111-1111-4111-8111-111111111111","branch":"negril",
  "items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":3}],
  "payments":[{"method":"cash","amount":4500.00,"tendered":5000.00}]}'::jsonb) as r;
select is((select r ->> 'duplicate' from r1), 'false', 'first send creates the sale');
select is((select r ->> 'duplicate' from r2), 'true', 'second send is recognised as a duplicate');
select is((select r ->> 'sale_id' from r2), (select r ->> 'sale_id' from r1), 'duplicate returns the existing sale');
select is((select r ->> 'total' from r1), '4500.00', 'total from the database price');
select throws_ok($$select public.record_counter_sale('{"client_id":"22222222-2222-4222-8222-222222222222","branch":"mobay","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":1}],"payments":[{"method":"cash","amount":1500}]}')$$,
  '42501', 'You can only sell at your own branch.', 'sales rep cannot sell at another branch');
select throws_ok($$select public.record_counter_sale('{"client_id":"33333333-3333-4333-8333-333333333333","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":1,"unit_price":1}],"payments":[{"method":"cash","amount":1}]}')$$,
  '42501', 'Only a manager can change the price of Test tile box.', 'sales rep cannot change a price');
select throws_ok($$select public.record_counter_sale('{"client_id":"44444444-4444-4444-8444-444444444444","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":1}],"payments":[{"method":"cash","amount":1000}]}')$$,
  '22023', 'Payments (1000.00) must add up to the total (1500.00).', 'payments must add up');
select throws_ok($$select public.record_counter_sale('{"client_id":"55555555-5555-4555-8555-555555555555","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000012","quantity":1}],"payments":[{"method":"cash","amount":1}]}')$$,
  '22023', 'Test unpriced has no price yet.', 'unpriced item refused');
create temp table r3 as select public.record_counter_sale('{"client_id":"66666666-6666-4666-8666-666666666666","branch":"negril",
  "items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":1}],
  "payments":[{"method":"card_terminal","amount":1000.00,"reference":"T1"},{"method":"lynk","amount":500.00}]}'::jsonb) as r;
reset role;

select is((select count(*) from public.sales where client_id = '11111111-1111-4111-8111-111111111111'), 1::bigint, 'only one sale stored for the repeated client_id');
select is((select count(*) from public.sale_items si join public.sales s on s.id = si.sale_id where s.client_id = '11111111-1111-4111-8111-111111111111'), 1::bigint, 'items stored once');
select is((select count(*) from public.payments p join public.sales s on s.id = p.sale_id where s.client_id = '11111111-1111-4111-8111-111111111111'), 1::bigint, 'payment stored once');
select is((select change_given from public.payments p join public.sales s on s.id = p.sale_id where s.client_id = '11111111-1111-4111-8111-111111111111'), 500.00::numeric, 'change calculated');
select is((select count(*) from public.payments p join public.sales s on s.id = p.sale_id where s.client_id = '66666666-6666-4666-8666-666666666666'), 2::bigint, 'split payment stored as two rows');
select is((select qty from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000011' and branch_id = (select id from public.branches where slug = 'negril')),
  6.000::numeric, 'stock dropped at Negril only (10 - 3 - 1)');
select is((select qty from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000011' and branch_id = (select id from public.branches where slug = 'mobay')),
  5.000::numeric, 'Montego Bay stock untouched');
select is((select count(*) from public.stock_movements where stock_item_id = 'e0000000-0000-0000-0000-000000000011' and reason = 'sale'), 2::bigint, 'each sale item wrote a stock movement');
select ok((select (r3.r ->> 'receipt_no')::int = (r1.r ->> 'receipt_no')::int + 1 from r1, r3), 'receipt numbers are sequential per branch');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
set local role authenticated;
select throws_ok($$select public.record_counter_sale('{"client_id":"88888888-8888-4888-8888-888888888888","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000011","quantity":1}],"payments":[{"method":"cash","amount":1500}]}')$$,
  '42501', 'You can only sell at your own branch.', 'installers cannot make counter sales');
reset role;

-- Void: sales rep refused, branch manager allowed, stock returns
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok(format($$select public.void_sale(%L, 'test')$$, (select r ->> 'sale_id' from r1)), '42501', null, 'sales rep cannot void a sale');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select lives_ok(format($$select public.void_sale(%L, 'customer returned it')$$, (select r ->> 'sale_id' from r1)), 'branch manager voids the sale');
reset role;
select is((select qty from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000011' and branch_id = (select id from public.branches where slug = 'negril')),
  9.000::numeric, 'voiding puts the stock back');
select throws_ok(format($$delete from public.sales where id = %L$$, (select r ->> 'sale_id' from r1)), '42501', null, 'sales are never deleted');

select * from finish();
rollback;
