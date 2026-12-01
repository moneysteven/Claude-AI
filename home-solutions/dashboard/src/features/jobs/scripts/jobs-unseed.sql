-- Removes only the rows created by jobs-seed.sql (phones +187655507xx, jobs HS-JS-07xx) and their audit entries.
begin;
set local app.clearing_sample_data = 'on';
create temp table _j on commit drop as select id, quote_id, customer_id, property_id from public.jobs where number like 'HS-JS-07%' and is_sample;
create temp table _c on commit drop as select id from public.customers where phone like '+187655507%' and is_sample;
create temp table _ids on commit drop as
  select id::text from _j union select quote_id::text from _j union select id::text from _c
  union select id::text from public.payments where job_id in (select id from _j) or quote_id in (select quote_id from _j)
  union select id::text from public.invoices where job_id in (select id from _j);
-- signature files: delete them first through the Storage API (direct deletes from storage.objects are refused)
delete from public.payments where refund_of in (select id from public.payments where job_id in (select id from _j));
delete from public.payments where job_id in (select id from _j) or quote_id in (select quote_id from _j);
delete from public.invoices where job_id in (select id from _j);
delete from public.job_tasks where job_id in (select id from _j);
update public.jobs set quote_id = null where id in (select id from _j);
delete from public.jobs where id in (select id from _j);
delete from public.quote_versions where quote_id in (select quote_id from _j);
delete from public.quote_lines where quote_id in (select quote_id from _j);
delete from public.quotes where id in (select quote_id from _j) or customer_id in (select id from _c);
delete from public.properties where customer_id in (select id from _c);
delete from public.customers where id in (select id from _c);
delete from public.audit_log where row_id in (select id from _ids) or (table_name = 'quote_lines' and new_data->>'quote_id' in (select quote_id::text from _j))
  or (table_name = 'quote_lines' and old_data->>'quote_id' in (select quote_id::text from _j));
commit;
