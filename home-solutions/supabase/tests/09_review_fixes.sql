-- Regression tests for the second security review: customer takeover through the website
-- RPCs, cash drawer figures, backdated counter sales, quote-line price guard, per-visitor
-- limit headers, quote bookkeeping columns, storage folders, payment upper bound, purchase
-- orders received twice, phone numbers inside event text.
begin;
select plan(69);
\ir helpers/setup.psql

-- Fixtures (as postgres) ---------------------------------------------------------------------
insert into public.customers (id, phone, name, email, notes, branch_id) values
  ('c0000000-0000-0000-0000-000000000091', '+18765550091', 'MoBay VIP', 'vip@example.test', 'VIP: gate code 1234', (select id from public.branches where slug = 'mobay')),
  ('c0000000-0000-0000-0000-000000000092', '+18765550092', 'Negril Regular', null, null, (select id from public.branches where slug = 'negril')),
  ('c0000000-0000-0000-0000-000000000093', '+18765550093', 'No Branch Yet', null, null, null);
insert into public.properties (customer_id, address) values ('c0000000-0000-0000-0000-000000000091', '1 Secret Lane, Montego Bay');
insert into public.quotes (id, branch_id, customer_id, source, status, gct_rate) values
  ('d0000000-0000-0000-0000-000000000091', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000092', 'phone', 'pricing', 15);
insert into public.quote_lines (id, quote_id, position, product_id, product_slug, product_name, quantity, unit_price)
select '90000000-0000-0000-0000-000000000091', 'd0000000-0000-0000-0000-000000000091', 1, id, slug, name, 1, sell_price from public.products where slug = 'steel-6p-32w';
insert into public.stock_items (id, sku, name, category, unit, sell_price) values
  ('e0000000-0000-0000-0000-000000000091', 'T-91', 'Test tile 91', 'tiles', 'box', 1000.00);
insert into public.stock_movements (stock_item_id, branch_id, delta, reason) values
  ('e0000000-0000-0000-0000-000000000091', (select id from public.branches where slug = 'negril'), 100, 'opening');
insert into public.site_visits (id, branch_id, customer_id, scheduled_date, slot) values
  ('f0000000-0000-0000-0000-000000000091', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000092', current_date + 1, 'morning');
-- accepted Negril quote -> job (contract total 25650.00), made as the owner
insert into public.quotes (id, branch_id, customer_id, source, status) values
  ('d0000000-0000-0000-0000-000000000092', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000092', 'phone', 'pricing');
insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, quantity, unit_price)
select 'd0000000-0000-0000-0000-000000000092', 1, id, slug, name, 1, sell_price from public.products where slug = 'steel-6p-32w';
update public.quotes set status = 'accepted' where id = 'd0000000-0000-0000-0000-000000000092';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
create temp table job91 as select public.convert_quote_to_job('d0000000-0000-0000-0000-000000000092') as r;
reset role;
grant select on job91 to authenticated;

-- [HIGH] Another branch's customer cannot be read or taken over through the website RPCs -------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');  -- sales rep, Negril
set local role authenticated;
select is((public.submit_quote('{"name":"Rep Trick","phone":"876 555 0091","branch":"negril","lines":[{"product":"steel-6p-32w"}]}') ->> 'ok'), 'true',
  'submit_quote with another branch''s customer''s phone is accepted ...');
select is((select count(*) from public.customers where id = 'c0000000-0000-0000-0000-000000000091'), 0::bigint, '... but the rep still cannot read that customer');
select is((select count(*) from public.properties where customer_id = 'c0000000-0000-0000-0000-000000000091'), 0::bigint, '... nor their addresses');
select results_eq($$select customer_id, customer_name, customer_phone from public.quotes where customer_phone = '+18765550091'$$,
  $$values (null::uuid, 'Rep Trick', '+18765550091')$$, '... the quote keeps only the name and phone as typed (no link)');
reset role;
set local role anon;
select is((public.submit_site_visit(jsonb_build_object('name','Anon Trick','phone','8765550091','branch','negril',
  'preferred_date', (app.jm_today() + (8 - extract(dow from app.jm_today())::int))::text, 'slot','morning')) ->> 'ok'), 'true', 'submit_site_visit with that phone is accepted ...');
reset role;
select is((select customer_id from public.site_visit_requests where phone = '+18765550091'), null, '... and is not linked to the Montego Bay customer');
select results_eq($$select name, email, notes, branch_id = (select id from public.branches where slug = 'mobay') from public.customers where id = 'c0000000-0000-0000-0000-000000000091'$$,
  $$values ('MoBay VIP', 'vip@example.test', 'VIP: gate code 1234', true)$$, 'the Montego Bay customer is unchanged');
set local role anon;
select public.submit_quote('{"name":"Negril Regular","phone":"8765550092","email":"reg@example.test","branch":"negril","lines":[{"product":"steel-6p-32w"}]}');
select public.submit_quote('{"name":"No Branch Yet","phone":"8765550093","branch":"negril","lines":[{"product":"steel-6p-32w"}]}');
reset role;
select is((select customer_id from public.quotes where customer_phone = '+18765550092' and source = 'website'), 'c0000000-0000-0000-0000-000000000092'::uuid,
  'a same-branch customer is still linked');
select is((select email from public.customers where id = 'c0000000-0000-0000-0000-000000000092'), 'reg@example.test', '... and their missing email filled in');
select is((select customer_id from public.quotes where customer_phone = '+18765550093' and source = 'website'), 'c0000000-0000-0000-0000-000000000093'::uuid,
  'a customer with no branch is linked');

-- customers_update: seeing a customer through a quote does not let a branch edit them
update public.quotes set customer_id = 'c0000000-0000-0000-0000-000000000091' where customer_phone = '+18765550091';  -- linked on purpose (as postgres, like a manager)
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select is((select count(*) from public.customers where id = 'c0000000-0000-0000-0000-000000000091'), 1::bigint, 'once linked on purpose, the Negril rep sees the customer');
update public.customers set branch_id = (select id from public.branches where slug = 'negril'), notes = 'stolen' where id = 'c0000000-0000-0000-0000-000000000091';
select throws_ok($$update public.customers set branch_id = (select id from public.branches where slug = 'mobay') where id = 'c0000000-0000-0000-0000-000000000092'$$,
  '42501', 'Only the owner or a manager can move a customer to another branch.', 'a rep cannot move their own customer to another branch');
-- counter sale with another branch's customer's phone: not linked either
create temp table cs91 as select public.record_counter_sale('{"client_id":"91919191-9191-4191-8191-919191919191","branch":"negril","customer":{"phone":"8765550091","name":"Walk In"},"items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000091","quantity":1}],"payments":[{"method":"card_terminal","amount":1000}]}'::jsonb) as r;
reset role;
select results_eq($$select notes, branch_id = (select id from public.branches where slug = 'mobay') from public.customers where id = 'c0000000-0000-0000-0000-000000000091'$$,
  $$values ('VIP: gate code 1234', true)$$, 'the Negril rep could not edit or take over the Montego Bay customer');
select results_eq($$select customer_id, customer_name from public.sales where client_id = '91919191-9191-4191-8191-919191919191'$$,
  $$values (null::uuid, 'Walk In')$$, 'a counter sale does not link another branch''s customer');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');  -- manager
set local role authenticated;
select lives_ok($$update public.customers set branch_id = (select id from public.branches where slug = 'negril') where id = 'c0000000-0000-0000-0000-000000000093'$$, 'a manager can move a customer');
reset role;

-- [HIGH] Cash drawer figures are set only by open_cash_drawer / close_cash_drawer ---------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok($$insert into public.cash_drawer_sessions (branch_id, opening_float) values ((select id from public.branches where slug = 'negril'), 0)$$,
  '42501', null, 'a rep cannot insert a drawer session directly');
create temp table d91 as select * from public.open_cash_drawer(null, 1000);
select results_eq($$select opened_by, opening_float, closed_at from d91$$,
  $$values ('a0000000-0000-0000-0000-000000000004'::uuid, 1000.00::numeric(12,2), null::timestamptz)$$, 'open_cash_drawer opens at the rep''s branch and records who opened it');
select throws_ok($$select public.open_cash_drawer(null, 50)$$, '22023', 'The drawer at this branch is already open. Close it first.', 'only one open drawer per branch');
select throws_ok(format($$update public.cash_drawer_sessions set closed_at = now(), expected_cash = 500, counted_cash = 500 where id = %L$$, (select id from d91)),
  '42501', null, 'a rep cannot write the drawer figures');
select lives_ok(format($$update public.cash_drawer_sessions set notes = 'till roll changed' where id = %L$$, (select id from d91)), 'a rep can add a note');
-- [MEDIUM-HIGH] backdated counter sales
select throws_ok($$select public.record_counter_sale('{"client_id":"92929292-9292-4292-8292-929292929292","branch":"negril","sold_at":"2020-01-01T10:00:00Z","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000091","quantity":1}],"payments":[{"method":"cash","amount":1000}]}'::jsonb)$$,
  '42501', 'This sale is dated more than 7 days ago. Ask a manager to record it.', 'a rep cannot record a sale dated years ago');
select lives_ok(format($$select public.record_counter_sale(jsonb_build_object('client_id','93939393-9393-4393-8393-939393939393','branch','negril','sold_at',%L,
  'items', jsonb_build_array(jsonb_build_object('stock_item_id','e0000000-0000-0000-0000-000000000091','quantity',1)),
  'payments', jsonb_build_array(jsonb_build_object('method','cash','amount',1000))))$$, now() - interval '2 days'), 'an offline sale from 2 days ago syncs');
reset role;
select results_eq($$select s.sold_at < now() - interval '1 day', p.received_at = now() from public.sales s join public.payments p on p.sale_id = s.id where s.client_id = '93939393-9393-4393-8393-939393939393'$$,
  $$values (true, true)$$, 'the sale keeps its own time; the cash is dated when it reached the database');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000005');  -- sales rep, Montego Bay
set local role authenticated;
select throws_ok(format($$select public.close_cash_drawer(%L, 0)$$, (select id from d91)), 'P0002', 'Cash drawer session not found.', 'another branch cannot close the drawer');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select results_eq(format($$select expected_cash, counted_cash, variance, closed_by from public.close_cash_drawer(%L, 1900)$$, (select id from d91)),
  $$values (2000.00::numeric(12,2), 1900.00::numeric(12,2), -100.00::numeric(12,2), 'a0000000-0000-0000-0000-000000000004'::uuid)$$,
  'close: expected = float + the backdated sale''s cash; the shortage shows');
select throws_ok(format($$select public.close_cash_drawer(%L, 2000)$$, (select id from d91)), '22023', 'This drawer is already closed.', 'a closed drawer cannot be closed again');
select throws_ok(format($$update public.cash_drawer_sessions set expected_cash = 1900 where id = %L$$, (select id from d91)), '42501', null, 'the expected cash cannot be overwritten afterwards');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');  -- branch manager, Negril
set local role authenticated;
select lives_ok($$select public.record_counter_sale('{"client_id":"94949494-9494-4494-8494-949494949494","branch":"negril","sold_at":"2026-01-05T10:00:00Z","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000091","quantity":1}],"payments":[{"method":"card_terminal","amount":1000}]}'::jsonb)$$,
  'a branch manager can record an old sale');
reset role;

-- [MEDIUM] Quote-line price guard and GCT ----------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok($$update public.quote_lines set unit_price = 1, product_id = null where id = '90000000-0000-0000-0000-000000000091'$$,
  '42501', null, 'a rep cannot clear the product to re-price a catalogue line');
select throws_ok($$update public.quote_lines set product_id = (select id from public.products where slug = 'alu-picture'), product_slug = 'alu-picture' where id = '90000000-0000-0000-0000-000000000091'$$,
  '42501', null, 'a rep cannot swap a priced line''s product');
select throws_ok($$insert into public.quote_lines (quote_id, position, product_slug, product_name, quantity, unit_price) values ('d0000000-0000-0000-0000-000000000091', 5, 'steel-6p-32w', 'Door', 1, 1)$$,
  '42501', null, 'a rep cannot add a catalogue line by slug at a lower price');
select throws_ok(format($$insert into public.quote_lines (quote_id, position, product_name, quantity, unit_price) values ('d0000000-0000-0000-0000-000000000091', 6, %L, 1, 1)$$,
  (select name from public.products where slug = 'steel-6p-32w')), '42501', null, 'nor by its exact name');
select throws_ok(format($$select public.price_quote('d0000000-0000-0000-0000-000000000091', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('product_name', %L, 'unit_price', 1))))$$,
  (select name from public.products where slug = 'steel-6p-32w')), '42501', null, 'nor through price_quote without a product key');
select throws_ok($$insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, quantity, unit_price) values ('d0000000-0000-0000-0000-000000000091', 7, (select id from public.products where slug = 'alu-picture'), 'steel-6p-32w', 'Mixed', 1, 1)$$,
  '22023', null, 'product id and slug must match');
select lives_ok($$insert into public.quote_lines (quote_id, position, product_name, quantity, unit_price) values ('d0000000-0000-0000-0000-000000000091', 8, 'Custom security grille', 1, 500)$$,
  'a free-text custom line is still priced freely');
select throws_ok($$update public.quotes set gct_rate = 0 where id = 'd0000000-0000-0000-0000-000000000091'$$, '42501', 'Only a manager can change the GCT rate on a quote.', 'a rep cannot zero the GCT rate');
reset role;
select is((select unit_price from public.quote_lines where id = '90000000-0000-0000-0000-000000000091'), 25650.00::numeric(12,2), 'the steel door line keeps its price');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
set local role authenticated;
select lives_ok($$update public.quotes set gct_rate = 0 where id = 'd0000000-0000-0000-0000-000000000091'$$, 'a manager can change the GCT rate');
reset role;

-- [LOW] Quote bookkeeping columns are set by the database ---------------------------------------
create temp table qbefore as select number, source, created_by, created_at, first_response_at, sent_at, accepted_at, lost_at from public.quotes where id = 'd0000000-0000-0000-0000-000000000091';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
update public.quotes set number = 'HS-Q-9999', source = 'website', created_by = 'a0000000-0000-0000-0000-000000000001', created_at = '2000-01-01',
  first_response_at = '2000-01-01', sent_at = '2000-01-01', accepted_at = '2000-01-01', lost_at = '2000-01-01' where id = 'd0000000-0000-0000-0000-000000000091';
reset role;
select results_eq($$select number, source, created_by, created_at, first_response_at, sent_at, accepted_at, lost_at from public.quotes where id = 'd0000000-0000-0000-0000-000000000091'$$,
  $$select * from qbefore$$, 'a rep cannot rewrite the number, source, author or status times of a quote');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
update public.quotes set status = 'sent', sent_at = '2000-01-01' where id = 'd0000000-0000-0000-0000-000000000091';
select throws_ok($$insert into public.quotes (branch_id, source) values ((select id from public.branches where slug = 'negril'), 'website')$$,
  '42501', 'Website quotes come only from the website quote form.', 'a rep cannot make a fake website quote');
insert into public.quotes (id, branch_id, source, status, number, created_by, accepted_at, gct_rate)
values ('d0000000-0000-0000-0000-000000000093', (select id from public.branches where slug = 'negril'), 'phone', 'pricing', 'HS-Q-8888', 'a0000000-0000-0000-0000-000000000001', '2000-01-01', 0);
reset role;
select ok((select sent_at > now() - interval '1 minute' from public.quotes where id = 'd0000000-0000-0000-0000-000000000091'), 'sent time comes from the status change, not the typed value');
select results_eq($$select number <> 'HS-Q-8888' and number like 'HS-Q-%', created_by, accepted_at, gct_rate is not distinct from (select gct_rate from public.settings) from public.quotes where id = 'd0000000-0000-0000-0000-000000000093'$$,
  $$values (true, 'a0000000-0000-0000-0000-000000000004'::uuid, null::timestamptz, true)$$, 'a rep''s new quote gets a real number, its author, no forged times and the Settings GCT rate');

-- [MEDIUM] Per-visitor limit trusts only the gateway's address; no global refusal ------------------
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.77","x-real-ip":"203.0.113.77"}', true);
select is(app.client_key(), null, 'x-forwarded-for / x-real-ip are never used as the visitor key');
select set_config('request.headers', '{"cf-connecting-ip":"2001:db8:1:2::1"}', true);
create temp table k6 as select app.client_key() as k;
select set_config('request.headers', '{"cf-connecting-ip":"2001:db8:1:2:ffff::9"}', true);
select is(app.client_key(), (select k from k6), 'IPv6 addresses in the same /64 share one key');
select set_config('request.headers', '{"cf-connecting-ip":"2001:db8:1:3::1"}', true);
select isnt(app.client_key(), (select k from k6), 'another /64 has its own key');
select set_config('request.headers', '{"cf-connecting-ip":"not an address"}', true);
select is(app.client_key(), null, 'a malformed address gives no key');
insert into public.quotes (branch_id, source, customer_phone, created_at)
select (select id from public.branches where slug = 'negril'), 'website', '+1876777' || lpad(g::text, 4, '0'), now() - interval '30 minutes' from generate_series(1, 300) g;
insert into public.site_visit_requests (branch_id, name, phone, preferred_date, slot, source, created_at)
select (select id from public.branches where slug = 'negril'), 'Flood', '+1876777' || lpad(g::text, 4, '0'), current_date + 3, 'morning', 'website', now() - interval '30 minutes' from generate_series(1, 300) g;
select set_config('request.headers', '{"cf-connecting-ip":"198.51.100.200"}', true);
set local role anon;
select is((public.submit_quote('{"name":"Real Customer","phone":"8765550094","branch":"negril","lines":[{"product":"steel-6p-32w"}]}') ->> 'ok'), 'true',
  'after 300 website quotes in an hour, a visitor with a gateway address is still served');
select is((public.submit_site_visit(jsonb_build_object('name','Real Customer','phone','8765550094','branch','negril',
  'preferred_date', (app.jm_today() + (8 - extract(dow from app.jm_today())::int))::text, 'slot','morning')) ->> 'ok'), 'true', '... and can still book a visit');
select set_config('request.headers', '{}', true);
select throws_ok($$select public.submit_quote('{"name":"No Address","phone":"8765550095","branch":"negril","lines":[{"product":"steel-6p-32w"}]}')$$,
  'P0001', 'We are receiving a lot of requests right now. Please try again in a few minutes or call your branch.', 'only requests without a gateway address are refused in a flood');
reset role;
select results_eq($$select bulk_flagged from public.quotes where customer_phone = '+18765550094'$$, $$values (true)$$, 'the flood-time quote is saved and flagged');
select results_eq($$select bulk_flagged from public.site_visit_requests where phone = '+18765550094'$$, $$values (true)$$, 'the flood-time visit request is saved and flagged');

-- [LOW] Storage uploads only into folders of records the uploader can see -------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000005');  -- sales rep, Montego Bay
set local role authenticated;
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('visit-photos', 'f0000000-0000-0000-0000-000000000091/evil.jpg', 'a0000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'a rep cannot upload into another branch''s visit folder');
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id) values ('job-signatures', %L, 'a0000000-0000-0000-0000-000000000005')$$, (select r ->> 'job_id' from job91) || '/sig.png'),
  '42501', null, 'nor into another branch''s job folder');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');  -- sales rep, Negril
set local role authenticated;
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('visit-photos', 'f0000000-0000-0000-0000-000000000091/front.jpg', 'a0000000-0000-0000-0000-000000000004')$$,
  'a rep uploads into an own-branch visit folder');
select throws_ok($$update storage.objects set name = 'f0000000-0000-0000-0000-00000000dead/front.jpg' where bucket_id = 'visit-photos' and name = 'f0000000-0000-0000-0000-000000000091/front.jpg'$$,
  '42501', null, '... and cannot move it out to a folder of a visit they cannot see');
reset role;
select ok(not exists (select 1 from pg_extension where extname = 'pg_cron') or exists (select 1 from cron.job where jobname = 'hs-cleanup-quote-photos'),
  'abandoned website photos are cleaned up every hour');

-- [LOW] record_payment: no more than the balance owing (sales rep) ---------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',9999999999.99,'job_id',%L))$$, (select r ->> 'job_id' from job91)),
  '22023', 'That is more than the balance owing (25650.00). Ask a manager.', 'a rep cannot record a payment above the balance');
select lives_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',25650,'job_id',%L))$$, (select r ->> 'job_id' from job91)),
  'a rep can take the full balance');
select throws_ok(format($$select public.record_payment(jsonb_build_object('kind','balance','method','cash','amount',1,'job_id',%L))$$, (select r ->> 'job_id' from job91)),
  '22023', null, '... but nothing more');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select lives_ok(format($$select public.record_payment(jsonb_build_object('kind','balance','method','cash','amount',100,'job_id',%L))$$, (select r ->> 'job_id' from job91)),
  'the branch manager may take more');

-- [LOW] A purchase order cannot be received twice ----------------------------------------------------
insert into public.purchase_orders (id, branch_id, status) values ('60000000-0000-0000-0000-000000000091', (select id from public.branches where slug = 'negril'), 'ordered');
insert into public.purchase_order_lines (id, purchase_order_id, stock_item_id, description, quantity, unit_cost) values
  ('61000000-0000-0000-0000-000000000091', '60000000-0000-0000-0000-000000000091', 'e0000000-0000-0000-0000-000000000091', 'Test tile 91', 10, 500);
select is((public.receive_purchase_order('60000000-0000-0000-0000-000000000091', '[{"line_id":"61000000-0000-0000-0000-000000000091","quantity":10}]')).status::text, 'received', 'branch manager receives the order');
select throws_ok($$update public.purchase_order_lines set quantity_received = 0 where id = '61000000-0000-0000-0000-000000000091'$$, '42501', null, 'quantity received cannot be reset by hand');
select throws_ok($$update public.purchase_orders set status = 'ordered' where id = '60000000-0000-0000-0000-000000000091'$$, '42501', 'A received purchase order cannot be reopened.', 'a received order cannot be reopened');
select throws_ok($$select public.receive_purchase_order('60000000-0000-0000-0000-000000000091', '[{"line_id":"61000000-0000-0000-0000-000000000091","quantity":10}]')$$, '22023', 'This purchase order is received.', 'nor received again');
select throws_ok($$insert into public.purchase_orders (branch_id, status) values ((select id from public.branches where slug = 'negril'), 'received')$$, '42501', null, 'an order cannot be created as received');
reset role;
select is((select count(*) from public.stock_movements where purchase_order_id = '60000000-0000-0000-0000-000000000091'), 1::bigint, 'one receive movement only');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok($$select public.receive_purchase_order('60000000-0000-0000-0000-000000000091', '[]')$$, 'P0002', null, 'a sales rep cannot receive purchase orders');
reset role;

-- [LOW] Phone numbers inside event text are dropped -------------------------------------------------
set local role anon;
select ok(public.log_site_event('page_view', '{"q":"call 876 555 1234","r":"(876) 555-1234 please","path":"/doors","product":"steel-6p-32w"}'), 'event stored');
reset role;
select is((select props from public.site_events where name = 'page_view' order by created_at desc limit 1), '{"path":"/doors","product":"steel-6p-32w"}'::jsonb,
  'phone numbers inside text are not stored; ordinary values are');

select * from finish();
rollback;
