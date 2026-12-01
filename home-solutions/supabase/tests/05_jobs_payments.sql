-- Price a quote -> versions; accept -> convert to job; deposit -> payment + audit log.
begin;
select plan(26);
\ir helpers/setup.psql

insert into public.customers (id, phone, name, branch_id) values
  ('c0000000-0000-0000-0000-000000000011', '+18765550011', 'Job Customer', (select id from public.branches where slug = 'negril'));
insert into public.quotes (id, branch_id, customer_id, source, customer_name) values
  ('d0000000-0000-0000-0000-000000000011', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000011', 'website', 'Job Customer');
insert into public.quote_lines (id, quote_id, position, product_id, product_slug, product_name, material, finish, width_in, height_in, quantity, unit_price)
select '90000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000011', 1, id, slug, name, material, 'White', 36, 48, 2, null
from public.products where slug = 'alu-picture';
insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, material, width_in, height_in, quantity, unit_price)
select 'd0000000-0000-0000-0000-000000000011', 2, id, slug, name, material, fixed_width_in, fixed_height_in, 1, sell_price
from public.products where slug = 'steel-6p-32w';

select is((select subtotal from public.quotes where id = 'd0000000-0000-0000-0000-000000000011'), null, 'subtotal TBC while a line is unpriced');

-- Sales rep prices the made-to-measure line
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select lives_ok($$select public.price_quote('d0000000-0000-0000-0000-000000000011', '{"lines":[{"id":"90000000-0000-0000-0000-000000000001","unit_price":20000,"price_note":"12 sq ft x rate"}]}')$$, 'sales rep prices the quote');
select throws_ok($$select public.price_quote('d0000000-0000-0000-0000-000000000011', '{"discount":1000}')$$, '42501', 'Your role cannot give discounts.', 'sales rep cannot discount while no limit is set');
select throws_ok($$select public.convert_quote_to_job('d0000000-0000-0000-0000-000000000011')$$, '22023', 'Only an accepted quote can become a job.', 'only accepted quotes convert');
select throws_ok($$update public.quotes set status = 'lost' where id = 'd0000000-0000-0000-0000-000000000011'$$, '22023', 'Choose a reason the quote was lost.', 'lost needs a reason');
reset role;

select results_eq($$select subtotal, gct_amount, total, status::text from public.quotes where id = 'd0000000-0000-0000-0000-000000000011'$$,
  $$values (65650.00::numeric(12,2), 0.00::numeric(12,2), 65650.00::numeric(12,2), 'pricing')$$, 'totals recalculated: 2 x 20000 + 25650');
select is((select count(*) from public.quote_versions where quote_id = 'd0000000-0000-0000-0000-000000000011'), 1::bigint, 'pricing wrote a quote_versions row');
select is((select (snapshot -> 'lines' -> 0 ->> 'unit_price') from public.quote_versions where quote_id = 'd0000000-0000-0000-0000-000000000011'), '20000.00', 'version snapshot holds the lines');
select ok((select first_response_at is not null from public.quotes where id = 'd0000000-0000-0000-0000-000000000011'), 'first response time recorded');

-- Owner prices again with GCT and a discount -> version 2
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.price_quote('d0000000-0000-0000-0000-000000000011', '{"gct_rate":15,"discount":650,"status":"sent"}')$$, 'owner re-prices with GCT and discount');
reset role;
select results_eq($$select subtotal, discount, gct_amount, total from public.quotes where id = 'd0000000-0000-0000-0000-000000000011'$$,
  $$values (65650.00::numeric(12,2), 650.00::numeric(12,2), 9750.00::numeric(12,2), 74750.00::numeric(12,2))$$, '(65650 - 650) + 15% GCT');
select is((select max(version) from public.quote_versions where quote_id = 'd0000000-0000-0000-0000-000000000011'), 2, 'every re-price kept');
select ok((select sent_at is not null from public.quotes where id = 'd0000000-0000-0000-0000-000000000011'), 'sent time recorded');

-- Accept, convert to job (twice = same job), take a deposit
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
update public.quotes set status = 'accepted' where id = 'd0000000-0000-0000-0000-000000000011';
create temp table j1 as select public.convert_quote_to_job('d0000000-0000-0000-0000-000000000011') as r;
create temp table j2 as select public.convert_quote_to_job('d0000000-0000-0000-0000-000000000011') as r;
select is((select r ->> 'created' from j1), 'true', 'job created');
select is((select r ->> 'job_id' from j2), (select r ->> 'job_id' from j1), 'converting twice returns the same job');
create temp table p1 as select public.record_payment(jsonb_build_object('kind','deposit','method','bank_transfer','amount',30000,
  'job_id', (select r ->> 'job_id' from j1), 'reference','TRX-1','client_id','77777777-7777-4777-8777-777777777777')) as r;
create temp table p2 as select public.record_payment(jsonb_build_object('kind','deposit','method','bank_transfer','amount',30000,
  'job_id', (select r ->> 'job_id' from j1), 'reference','TRX-1','client_id','77777777-7777-4777-8777-777777777777')) as r;
select throws_ok(format($$select public.refund_payment(%L, 100, 'test')$$, (select r ->> 'id' from p1)), '42501', null, 'sales rep cannot refund');
reset role;

select results_eq($$select stage::text, contract_total, branch_id from public.jobs where quote_id = 'd0000000-0000-0000-0000-000000000011'$$,
  $$select 'deposit', 74750.00::numeric(12,2), id from public.branches where slug = 'negril'$$, 'job holds the accepted total at the quote''s branch');
select results_eq($$select status::text, total, amount_paid from public.invoices where quote_id = 'd0000000-0000-0000-0000-000000000011'$$,
  $$values ('issued', 74750.00::numeric(12,2), 30000.00::numeric(12,2))$$, 'invoice issued; deposit counted');
select is((select count(*) from public.payments where job_id = (select (r ->> 'job_id')::uuid from j1)), 1::bigint, 'deposit stored once (idempotent client_id)');
select is((select p2.r ->> 'duplicate' from p2), 'true', 'resend reported as duplicate');
select ok((select deposit_paid_at is not null from public.jobs where quote_id = 'd0000000-0000-0000-0000-000000000011'), 'job deposit date set');
select results_eq($$select action, actor from public.audit_log where table_name = 'payments'$$,
  $$values ('INSERT', 'a0000000-0000-0000-0000-000000000004'::uuid)$$, 'audit log: payment recorded with the staff member');
select ok((select count(*) from public.audit_log where table_name = 'quotes' and row_id = 'd0000000-0000-0000-0000-000000000011' and 'status' = any(changed_fields)) >= 2,
  'audit log: quote status changes');
select ok((select count(*) from public.audit_log where table_name = 'quote_lines' and 'unit_price' = any(changed_fields)) >= 1, 'audit log: price changes');
select ok((select count(*) from public.audit_log where table_name = 'jobs' and action = 'INSERT') >= 1, 'audit log: job created');
select throws_ok(format($$delete from public.payments where id = %L$$, (select r ->> 'id' from p1)), '42501', null, 'payments are never deleted');

select * from finish();
rollback;
