-- Regression tests for the security review: money written only through the checked RPCs,
-- column guards per role, transfers, quote history, storage types, website limits.
begin;
select plan(68);
\ir helpers/setup.psql

-- Fixtures (as postgres) ------------------------------------------------------------------
insert into public.customers (id, phone, name, branch_id) values
  ('c0000000-0000-0000-0000-000000000081', '+18765550081', 'Negril Buyer', (select id from public.branches where slug = 'negril')),
  ('c0000000-0000-0000-0000-000000000082', '+18765550082', 'Secret Cust', (select id from public.branches where slug = 'mobay'));
insert into public.quotes (id, branch_id, customer_id, source, status) values
  ('d0000000-0000-0000-0000-000000000081', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000081', 'phone', 'pricing'),
  ('d0000000-0000-0000-0000-000000000082', (select id from public.branches where slug = 'mobay'), 'c0000000-0000-0000-0000-000000000082', 'phone', 'pricing'),
  ('d0000000-0000-0000-0000-000000000083', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000081', 'phone', 'pricing');
-- Negril quote: a priced steel door + a made-to-measure window
insert into public.quote_lines (id, quote_id, position, product_id, product_slug, product_name, quantity, unit_price)
select '90000000-0000-0000-0000-000000000081', 'd0000000-0000-0000-0000-000000000081', 1, id, slug, name, 1, sell_price from public.products where slug = 'steel-6p-32w';
insert into public.quote_lines (id, quote_id, position, product_id, product_slug, product_name, quantity, unit_price)
select '90000000-0000-0000-0000-000000000082', 'd0000000-0000-0000-0000-000000000081', 2, id, slug, name, 1, null from public.products where slug = 'alu-picture';
-- An accepted Negril quote (one priced line)
insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, quantity, unit_price)
select 'd0000000-0000-0000-0000-000000000083', 1, id, slug, name, 1, sell_price from public.products where slug = 'steel-6p-32w';
update public.quotes set status = 'accepted' where id = 'd0000000-0000-0000-0000-000000000083';
-- MoBay accepted quote -> job + invoice (made as the owner)
insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, quantity, unit_price)
select 'd0000000-0000-0000-0000-000000000082', 1, id, slug, name, 1, sell_price from public.products where slug = 'steel-6p-32w';
update public.quotes set status = 'accepted' where id = 'd0000000-0000-0000-0000-000000000082';
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
create temp table mobay_job as select public.convert_quote_to_job('d0000000-0000-0000-0000-000000000082') as r;
create temp table negril_job as select public.convert_quote_to_job('d0000000-0000-0000-0000-000000000083', 'a0000000-0000-0000-0000-000000000006') as r;
reset role;
grant select on mobay_job, negril_job to authenticated;
insert into public.stock_items (id, sku, name, category, unit, sell_price) values
  ('e0000000-0000-0000-0000-000000000081', 'T-81', 'Test tile 81', 'tiles', 'box', 1000.00);
insert into public.stock_movements (stock_item_id, branch_id, delta, reason) values
  ('e0000000-0000-0000-0000-000000000081', (select id from public.branches where slug = 'negril'), 100, 'opening'),
  ('e0000000-0000-0000-0000-000000000081', (select id from public.branches where slug = 'mobay'), 5, 'opening');
insert into public.site_visits (id, branch_id, customer_id, scheduled_date, slot, assigned_to) values
  ('f0000000-0000-0000-0000-000000000081', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000081', current_date + 1, 'morning', 'a0000000-0000-0000-0000-000000000006');

-- [HIGH] Counter sales only through record_counter_sale -------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');  -- sales rep, Negril
set local role authenticated;
select throws_ok($$insert into public.sales (branch_id, subtotal, total, status) values ((select id from public.branches where slug = 'negril'), 1, 1, 'completed')$$,
  '42501', null, 'sales rep cannot insert a sale directly');
select throws_ok($$insert into public.sale_items (sale_id, stock_item_id, description, quantity, unit_price) values (gen_random_uuid(), 'e0000000-0000-0000-0000-000000000081', 'x', 50, 0.01)$$,
  '42501', null, 'sales rep cannot insert sale items directly');

-- [HIGH] Payments only through record_payment, checked against the target's branch ---------
select throws_ok(format($$insert into public.payments (branch_id, kind, method, amount, invoice_id, job_id) values ((select id from public.branches where slug = 'negril'), 'deposit', 'cash', 50000, %L, %L)$$,
  (select r ->> 'invoice_id' from mobay_job), (select r ->> 'job_id' from mobay_job)), '42501', null, 'sales rep cannot insert a payment directly');
select throws_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',50000,'invoice_id',%L))$$, (select r ->> 'invoice_id' from mobay_job)),
  'P0002', 'Invoice not found.', 'record_payment refuses another branch''s invoice');
select throws_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',50000,'job_id',%L))$$, (select r ->> 'job_id' from mobay_job)),
  'P0002', 'Job not found.', 'record_payment refuses another branch''s job');
select lives_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',1000,'job_id',%L,'client_id','81818181-8181-4181-8181-818181818181'))$$, (select r ->> 'job_id' from negril_job)),
  'sales rep takes a deposit on an own-branch job');
reset role;
select results_eq($$select received_by, received_at > now() - interval '1 minute' from public.payments where client_id = '81818181-8181-4181-8181-818181818181'$$,
  $$values ('a0000000-0000-0000-0000-000000000004'::uuid, true)$$, 'received_by / received_at are set by the database');
select results_eq(format($$select amount_paid, status::text from public.invoices where id = %L$$, (select r ->> 'invoice_id' from mobay_job)),
  $$values (0.00::numeric(12,2), 'issued')$$, 'the Montego Bay invoice is untouched');
select is((select deposit_paid_at from public.jobs where id = (select (r ->> 'job_id')::uuid from mobay_job)), null, 'the Montego Bay job has no deposit');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select throws_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',10,'job_id',%L,'invoice_id',%L))$$,
  (select r ->> 'job_id' from negril_job), (select r ->> 'invoice_id' from mobay_job)), '22023', 'That invoice belongs to a different job.', 'owner: invoice and job must match');
select throws_ok(format($$select public.record_payment(jsonb_build_object('kind','deposit','method','cash','amount',10,'job_id',%L,'quote_id','d0000000-0000-0000-0000-000000000081'))$$,
  (select r ->> 'job_id' from negril_job)), '22023', 'That quote belongs to a different job or invoice.', 'owner: quote and job must match');
reset role;

-- [HIGH] Invoices: money and status columns are not editable by hand -------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok(format($$update public.invoices set amount_paid = 100000, status = 'paid', total = 1 where id = %L$$, (select r ->> 'invoice_id' from negril_job)),
  '42501', null, 'sales rep cannot rewrite invoice money or status');
select throws_ok($$insert into public.invoices (branch_id, total) values ((select id from public.branches where slug = 'negril'), 1)$$, '42501', null, 'sales rep cannot create invoices');
select lives_ok(format($$update public.invoices set due_date = current_date + 30 where id = %L$$, (select r ->> 'invoice_id' from negril_job)), 'sales rep can set the due date');
select throws_ok(format($$select public.void_invoice(%L, 'test')$$, (select r ->> 'invoice_id' from negril_job)), '42501', null, 'sales rep cannot void an invoice');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select throws_ok(format($$select public.void_invoice(%L, 'mistake')$$, (select r ->> 'invoice_id' from negril_job)), '22023', 'Refund or void this invoice''s payments first.', 'invoice with money on it cannot be voided');
reset role;

-- [HIGH] Jobs and site visits: column guards ----------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');  -- installer 1 (assigned to the Negril job and visit)
set local role authenticated;
select throws_ok(format($$update public.jobs set contract_total = 1 where id = %L$$, (select r ->> 'job_id' from negril_job)), '42501', null, 'installer cannot change the contract total');
select throws_ok(format($$update public.jobs set branch_id = (select id from public.branches where slug = 'mobay') where id = %L$$, (select r ->> 'job_id' from negril_job)), '42501', null, 'installer cannot move a job to another branch');
select throws_ok(format($$update public.jobs set customer_id = 'c0000000-0000-0000-0000-000000000082' where id = %L$$, (select r ->> 'job_id' from negril_job)), '42501', null, 'installer cannot swap the job''s customer');
select throws_ok($$update public.site_visits set customer_id = 'c0000000-0000-0000-0000-000000000082' where id = 'f0000000-0000-0000-0000-000000000081'$$, '42501', null, 'installer cannot swap the visit''s customer');
select is((select count(*) from public.customers where name = 'Secret Cust'), 0::bigint, 'installer still cannot read the unrelated customer');
select lives_ok(format($$update public.jobs set stage = 'installed', installed_at = now(), signed_by_name = 'Negril Buyer', signature_path = %L || '/sig.png' where id = %L$$,
  (select r ->> 'job_id' from negril_job), (select r ->> 'job_id' from negril_job)), 'installer marks the job installed with the signature');
select throws_ok(format($$update public.jobs set signature_path = 'other-job/sig.png' where id = %L$$, (select r ->> 'job_id' from negril_job)), '23514', null, 'signature must be in the job''s own folder');
select throws_ok(format($$update public.jobs set stage = 'closed' where id = %L$$, (select r ->> 'job_id' from negril_job)), '42501', null, 'installer cannot close the job');
select throws_ok($$insert into public.visit_photos (site_visit_id, storage_path) values ('f0000000-0000-0000-0000-000000000081', 'someone-else/photo.jpg')$$, '23514', null, 'visit photo must be in the visit''s own folder');
select lives_ok($$insert into public.visit_photos (site_visit_id, storage_path) values ('f0000000-0000-0000-0000-000000000081', 'f0000000-0000-0000-0000-000000000081/photo.jpg')$$, 'installer adds a photo to own visit');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');  -- sales rep, Negril
set local role authenticated;
select throws_ok(format($$update public.jobs set contract_total = 1 where id = %L$$, (select r ->> 'job_id' from negril_job)), '42501', null, 'sales rep cannot change the contract total');
select throws_ok($$insert into public.site_visits (branch_id, customer_id, scheduled_date, slot, assigned_to) values ((select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000082', current_date + 2, 'morning', 'a0000000-0000-0000-0000-000000000004')$$,
  '42501', 'Customer not found.', 'sales rep cannot attach a customer they cannot see to a visit');
select throws_ok($$update public.quotes set customer_id = 'c0000000-0000-0000-0000-000000000082' where id = 'd0000000-0000-0000-0000-000000000081'$$, '42501', 'Customer not found.', 'sales rep cannot attach a customer they cannot see to a quote');
select throws_ok($$update public.site_visits set assigned_to = 'a0000000-0000-0000-0000-000000000005' where id = 'f0000000-0000-0000-0000-000000000081'$$, '22023', 'Choose an active staff member at this branch.', 'visits are assigned only to staff of that branch');
select throws_ok($$update public.customers set is_sample = true where id = 'c0000000-0000-0000-0000-000000000081'$$, '42501', null, 'a real customer cannot be flagged as sample data');
select throws_ok($$insert into public.jobs (branch_id, contract_total) values ((select id from public.branches where slug = 'negril'), 1)$$, '42501', null, 'jobs come from accepted quotes (sales rep cannot insert one)');

-- [LOW] quotes.photo_path is set only by the website
select throws_ok($$update public.quotes set photo_path = 'incoming/someone-else.jpg' where id = 'd0000000-0000-0000-0000-000000000081'$$, '42501', null, 'sales rep cannot point a quote at another photo');

-- [MEDIUM] Quote history and locked lines ---------------------------------------------------------
select throws_ok($$insert into public.quote_versions (quote_id, version, snapshot) values ('d0000000-0000-0000-0000-000000000081', 99, '{}')$$, '42501', null, 'quote versions cannot be forged');
delete from public.quote_lines where quote_id = 'd0000000-0000-0000-0000-000000000083';
select is((select count(*) from public.quote_lines where quote_id = 'd0000000-0000-0000-0000-000000000083'), 1::bigint, 'lines of an accepted quote cannot be deleted');
select throws_ok($$update public.quotes set status = 'sent' where id = 'd0000000-0000-0000-0000-000000000083'$$, '42501', null, 'sales rep cannot reopen an accepted quote');
update public.quotes set subtotal = 1 where id = 'd0000000-0000-0000-0000-000000000081';
select is((select subtotal from public.quotes where id = 'd0000000-0000-0000-0000-000000000081'), null, 'a typed subtotal is replaced by the sum of the lines (TBC here)');

-- DEFECT: sales rep cannot re-price a catalogue item (quotes, like counter sales)
select throws_ok($$update public.quote_lines set unit_price = 1 where id = '90000000-0000-0000-0000-000000000081'$$, '42501', 'Only a manager can change the price of 6-Panel Steel Door 32″×80″ (White).', 'sales rep cannot change a catalogue price on a line');
select throws_ok($$select public.price_quote('d0000000-0000-0000-0000-000000000081', '{"lines":[{"id":"90000000-0000-0000-0000-000000000081","unit_price":1}]}')$$, '42501', null, 'price_quote refuses it too');
select throws_ok($$select public.price_quote('d0000000-0000-0000-0000-000000000081', '{"lines":[{"product":"steel-6p-32w","unit_price":1}]}')$$, '42501', null, 'nor can a rep add a catalogue item at a lower price');
select lives_ok($$select public.price_quote('d0000000-0000-0000-0000-000000000081', '{"lines":[{"id":"90000000-0000-0000-0000-000000000082","unit_price":18000},{"id":"90000000-0000-0000-0000-000000000081","quantity":2}]}')$$, 'sales rep prices the made-to-measure line and changes a quantity');
reset role;
select results_eq($$select subtotal, (select max(version) from public.quote_versions where quote_id = 'd0000000-0000-0000-0000-000000000081') from public.quotes where id = 'd0000000-0000-0000-0000-000000000081'$$,
  $$values (69300.00::numeric(12,2), 1)$$, 'priced: 2 x 25650 + 18000, and the re-price saved version 1');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');  -- manager
set local role authenticated;
select lives_ok($$update public.quote_lines set unit_price = 24000 where id = '90000000-0000-0000-0000-000000000081'$$, 'a manager may change a catalogue price');
reset role;

-- [MEDIUM] Transfers: branches fixed, sender sends, receiver receives ---------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');  -- branch manager, Negril
set local role authenticated;
insert into public.stock_transfers (id, from_branch_id, to_branch_id) values
  ('70000000-0000-0000-0000-000000000081', (select id from public.branches where slug = 'negril'), (select id from public.branches where slug = 'mobay'));
insert into public.stock_transfer_lines (transfer_id, stock_item_id, quantity) values ('70000000-0000-0000-0000-000000000081', 'e0000000-0000-0000-0000-000000000081', 7);
select throws_ok($$update public.stock_transfers set from_branch_id = to_branch_id, to_branch_id = from_branch_id where id = '70000000-0000-0000-0000-000000000081'$$,
  '42501', null, 'a transfer''s branches cannot be swapped');
select lives_ok($$update public.stock_transfers set status = 'sent', sent_at = '2000-01-01' where id = '70000000-0000-0000-0000-000000000081'$$, 'sending branch sends');
select throws_ok($$update public.stock_transfers set status = 'received' where id = '70000000-0000-0000-0000-000000000081'$$,
  '42501', 'Only the receiving branch can mark this transfer received.', 'the sender cannot mark it received');
reset role;
select ok((select sent_at > now() - interval '1 minute' from public.stock_transfers where id = '70000000-0000-0000-0000-000000000081'), 'sent time set by the database');
select is((select qty from public.stock_levels where stock_item_id = 'e0000000-0000-0000-0000-000000000081' and branch_id = (select id from public.branches where slug = 'mobay')),
  5.000::numeric, 'Montego Bay stock unchanged until Montego Bay receives');

-- DEFECT: sample receipts and real receipts do not collide; duplicates use no number -----------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.load_sample_data()$$, 'owner loads sample data (sample receipt 1 at Negril)');
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
create temp table rs1 as select public.record_counter_sale('{"client_id":"82828282-8282-4282-8282-828282828282","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000081","quantity":1}],"payments":[{"method":"cash","amount":1000}]}'::jsonb) as r;
create temp table rs2 as select public.record_counter_sale('{"client_id":"82828282-8282-4282-8282-828282828282","branch":"negril","items":[{"stock_item_id":"e0000000-0000-0000-0000-000000000081","quantity":1}],"payments":[{"method":"cash","amount":1000}]}'::jsonb) as r;
reset role;
select is((select (r ->> 'receipt_no')::int from rs1), 1, 'first real sale at Negril is receipt 1 even with sample data loaded');
select is((select r ->> 'duplicate' from rs2), 'true', 'resend is a duplicate');
select is((select last_value from public.branch_counters where kind = 'receipt' and branch_id = (select id from public.branches where slug = 'negril')), 1::bigint,
  'the duplicate did not use up a receipt number');

-- Storage: no SVG ---------------------------------------------------------------------------------
select ok((select bool_and(not ('image/svg+xml' = any(allowed_mime_types)) and not ('image/*' = any(allowed_mime_types))) from storage.buckets where id in ('quote-photos', 'visit-photos', 'job-signatures')),
  'no bucket accepts SVG or image/*');
set local role anon;
select throws_ok($$insert into storage.objects (bucket_id, name) values ('quote-photos', 'incoming/x.svg')$$, '42501', null, 'website cannot upload an .svg');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('quote-photos', 'incoming/81818181-photo.JPG')$$, 'website can upload a .JPG');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550081","branch":"negril","photo_path":"incoming/x.svg","lines":[{"product":"alu-picture"}]}')$$,
  'P0001', 'Photos must be an image up to 10 MB.', 'submit_quote refuses an .svg path');

-- Website: honeypot number, date limit, needs string, reviews setting ------------------------------
create temp table hp as select public.submit_quote('{"honeypot":"x","name":"Bot","phone":"8765550000","branch":"negril","lines":[{"product":"steel-6p-32w"}]}') as r;
create temp table real1 as select public.submit_quote('{"name":"Real Person","phone":"8765550083","branch":"negril","lines":[{"product":"steel-6p-32w"}]}') as r;
select is((select r ->> 'quote_number' from hp), (select r ->> 'quote_number' from real1), 'honeypot reply shows the next real quote number (indistinguishable)');
select throws_ok(format($$select public.submit_site_visit('{"name":"Ann","phone":"8765550084","branch":"negril","preferred_date":"%s","slot":"morning"}')$$, '9999-12-31'),
  'P0001', 'Please choose a date in the next 6 months.', 'far-future visit date refused');
select is((public.submit_site_visit(jsonb_build_object('name','Form Shape','phone','8765550085','branch','Negril (Head Office)',
  'date', (app.jm_today() + (8 - extract(dow from app.jm_today())::int))::text, 'time','Morning', 'needs','Windows, Showers & glass', 'notes','')) ->> 'ok'),
  'true', 'the booking form''s exact field shape is accepted');
reset role;
select is((select needs from public.site_visit_requests where phone = '+18765550085'), array['showers','windows'], 'comma-joined needs string saved as ids');
select ok((public.public_settings() ? 'reviews_permission') and (public.public_settings() ->> 'reviews_permission') is null, 'reviews permission is an [Owner to fill in] placeholder (NULL)');

-- [MEDIUM] Website limits: a burst is stored and flagged, one visitor cannot use up the budget ----
insert into public.quotes (branch_id, source, customer_phone, created_at)
select (select id from public.branches where slug = 'negril'), 'website', '+1876555' || lpad(g::text, 4, '0'), now() - interval '1 minute' from generate_series(1000, 1030) g;
set local role anon;
select is((public.submit_quote('{"name":"Busy Day","phone":"8765550086","branch":"negril","lines":[{"product":"steel-6p-32w"}]}') ->> 'ok'), 'true', 'a burst of website quotes does not block a real customer');
reset role;
select is((select bulk_flagged from public.quotes where customer_phone = '+18765550086'), true, '... the request is stored and flagged for a check');
select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.9"}', true);
set local role anon;
select public.submit_site_visit(jsonb_build_object('name','Same Visitor','phone','876555' || (2000 + g)::text,'branch','negril',
  'preferred_date', (app.jm_today() + (8 - extract(dow from app.jm_today())::int))::text,'slot','morning')) from generate_series(1, 10) g;
select throws_ok(format($$select public.submit_site_visit(jsonb_build_object('name','Same Visitor','phone','8765552999','branch','negril','preferred_date','%s','slot','morning'))$$,
  app.jm_today() + (8 - extract(dow from app.jm_today())::int)),
  'P0001', 'You have sent several visit requests in the last hour. Please call your branch instead.', 'one visitor is limited even with new phone numbers each time');
select set_config('request.headers', '{"cf-connecting-ip":"198.51.100.7"}', true);
select is((public.submit_site_visit(jsonb_build_object('name','Other Visitor','phone','8765553001','branch','negril',
  'preferred_date', (app.jm_today() + (8 - extract(dow from app.jm_today())::int))::text,'slot','morning')) ->> 'ok'), 'true', 'another visitor is not affected');
reset role;
select is((select count(*) from app.rate_hits where bucket = 'visit' and key ~ '^[0-9a-f]{64}$'), 11::bigint, 'only an anonymous hash is kept, never the IP');

-- Old website events roll up into daily totals --------------------------------------------------------
insert into public.site_events (name, props, branch_slug, session_id, created_at) values
  ('add_to_quote', '{"product":"alu-picture"}', null, '8b6f2c3e-1d2a-4b5c-9d8e-7f6a5b4c3d2e', now() - interval '120 days'),
  ('add_to_quote', '{"product":"alu-picture"}', null, '8b6f2c3e-1d2a-4b5c-9d8e-7f6a5b4c3d2f', now() - interval '120 days');
select is(app.rollup_site_events(90), 2, 'raw events older than 90 days removed');
select results_eq($$select name, detail, events, sessions from public.site_event_daily$$, $$values ('add_to_quote', 'alu-picture', 2, 2)$$, '... and kept as daily totals');

select * from finish();
rollback;
