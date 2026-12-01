-- Catalogue & stock (migration 20261202000700_catalogue.sql): product-photo bucket rules, product
-- edits reaching the website (public_products), and transfers / purchase orders created with their
-- lines in one call, scoped by role.
begin;
select plan(24);
\ir helpers/setup.psql

-- Bucket
select is((select public from storage.buckets where id = 'product-photos'), true, 'product-photos is public-read');
select is((select file_size_limit from storage.buckets where id = 'product-photos'), 5242880::bigint, 'product photos max 5 MB');
select ok((select not ('image/svg+xml' = any(allowed_mime_types)) from storage.buckets where id = 'product-photos'), 'no SVG');

create temp table t_ids (k text primary key, id uuid);
grant all on t_ids to authenticated;
insert into t_ids values ('negril', (select id from public.branches where slug = 'negril'));
insert into t_ids values ('mobay', (select id from public.branches where slug = 'mobay'));

-- Owner uploads a product photo; sales rep and branch manager cannot; bad paths refused.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('product-photos', 'products/alu-picture/test-1.webp', auth.uid()::text) $$,
  'owner uploads a product photo');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('product-photos', 'products/alu-picture/x.svg', auth.uid()::text) $$,
  '42501', null, 'SVG path refused');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('product-photos', 'elsewhere/x.jpg', auth.uid()::text) $$,
  '42501', null, 'outside products/<slug>/ refused');

-- Owner edits a product: the website reads it after reload.
update public.products set sell_price = 30000, name = 'Picture Window (test)' where slug = 'alu-picture';
update public.products set show_on_website = false where slug = 'alu-slider';
reset role;
set local role anon;
select is((select sell_price from public.public_products() where slug = 'alu-picture'), 30000.00::numeric, 'website sees the new price');
select is((select name from public.public_products() where slug = 'alu-picture'), 'Picture Window (test)', 'website sees the new name');
select is((select count(*) from public.public_products() where slug = 'alu-slider'), 0::bigint, 'hidden product leaves the website');
reset role;

select pg_temp.as_user('a0000000-0000-0000-0000-000000000004'); -- sales rep Negril
set local role authenticated;
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('product-photos', 'products/alu-picture/rep.jpg', auth.uid()::text) $$,
  '42501', null, 'sales rep cannot upload product photos');
update public.products set sell_price = 1 where slug = 'alu-picture';
reset role;
select is((select sell_price from public.products where slug = 'alu-picture'), 30000.00::numeric, 'sales rep cannot change a product price');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000003'); -- branch manager Negril
set local role authenticated;
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('product-photos', 'products/alu-picture/bm.jpg', auth.uid()::text) $$,
  '42501', null, 'branch manager cannot upload product photos');
reset role;

-- Stock item (owner) and opening stock at Negril
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
with x as (insert into public.stock_items (sku, name, category, unit) values ('CAT-TEST-1', 'Catalogue test tile', 'tiles', 'box') returning id)
insert into t_ids select 'item', id from x;
select lives_ok($$ select public.adjust_stock((select id from t_ids where k = 'item'), (select id from t_ids where k = 'negril'), 10, 'opening', null) $$, 'opening stock');
reset role;

-- Branch manager Negril: transfer from own branch with lines, sent at once.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select lives_ok($$ insert into t_ids select 'tr', (public.create_stock_transfer(jsonb_build_object(
  'from_branch_id', (select id from t_ids where k = 'negril'), 'to_branch_id', (select id from t_ids where k = 'mobay'),
  'lines', jsonb_build_array(jsonb_build_object('stock_item_id', (select id from t_ids where k = 'item'), 'quantity', 4)), 'send', true))).id $$,
  'branch manager sends a transfer from own branch');
select is((select status::text from public.stock_transfers where id = (select id from t_ids where k = 'tr')), 'sent', 'transfer is sent');
select is((select qty from public.stock_levels where stock_item_id = (select id from t_ids where k = 'item') and branch_id = (select id from t_ids where k = 'negril')),
  6.000::numeric, 'stock left Negril');
select throws_ok($$ select public.create_stock_transfer(jsonb_build_object(
  'from_branch_id', (select id from t_ids where k = 'mobay'), 'to_branch_id', (select id from t_ids where k = 'negril'),
  'lines', jsonb_build_array(jsonb_build_object('stock_item_id', (select id from t_ids where k = 'item'), 'quantity', 1)))) $$,
  '42501', null, 'branch manager cannot start a transfer from another branch');
select throws_ok($$ select public.create_stock_transfer(jsonb_build_object(
  'from_branch_id', (select id from t_ids where k = 'negril'), 'to_branch_id', (select id from t_ids where k = 'mobay'), 'lines', '[]'::jsonb)) $$,
  '22023', 'Add at least one item to the transfer.', 'empty transfer refused');

-- Purchase order with lines at own branch, then receive part of it.
select lives_ok($$ insert into t_ids select 'po', (public.create_purchase_order(jsonb_build_object(
  'branch_id', (select id from t_ids where k = 'negril'), 'status', 'ordered',
  'lines', jsonb_build_array(jsonb_build_object('stock_item_id', (select id from t_ids where k = 'item'), 'quantity', 5, 'unit_cost', 100))))).id $$,
  'branch manager creates a purchase order');
select is((select total from public.purchase_orders where id = (select id from t_ids where k = 'po')), 500.00::numeric, 'order total from its lines');
select is((select description from public.purchase_order_lines where purchase_order_id = (select id from t_ids where k = 'po')), 'Catalogue test tile', 'line named after the item');
select is((public.receive_purchase_order((select id from t_ids where k = 'po'),
  jsonb_build_array(jsonb_build_object('line_id', (select id from public.purchase_order_lines where purchase_order_id = (select id from t_ids where k = 'po')), 'quantity', 2)))).status::text,
  'partly_received', 'part received');
select is((select qty from public.stock_levels where stock_item_id = (select id from t_ids where k = 'item') and branch_id = (select id from t_ids where k = 'negril')),
  8.000::numeric, 'received stock added at Negril');
reset role;

-- Sales rep cannot make purchase orders.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok($$ select public.create_purchase_order(jsonb_build_object('branch_id', (select id from t_ids where k = 'negril'),
  'lines', jsonb_build_array(jsonb_build_object('description', 'x', 'quantity', 1)))) $$, '42501', null, 'sales rep cannot create a purchase order');
reset role;

select * from finish();
rollback;
