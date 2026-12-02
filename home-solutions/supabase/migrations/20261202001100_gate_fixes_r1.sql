-- Quality gate round 1 fixes (`supabase db lint` must report nothing).
--  1. app.try_date was IMMUTABLE but `text::date` is only STABLE (it depends on DateStyle).
--     It now parses the fixed YYYY-MM-DD shape with make_date(), which is immutable, so the
--     declared volatility is true. Invalid dates (2026-02-30) still return NULL.
--  2. app.clear_sample_data used a temp table created at run time (_hs_sample_ids), which static
--     analysis reports as a missing relation (42P01). The ids are now collected into a text[]
--     variable; behaviour is unchanged.

create or replace function app.try_date(t text) returns date
language plpgsql immutable set search_path = '' as $$
begin
  if t is null or t !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return make_date(substr(t, 1, 4)::int, substr(t, 6, 2)::int, substr(t, 9, 2)::int);
exception when others then
  return null;
end $$;

create or replace function app.clear_sample_data()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  n_audit int;
  v_ids text[];
begin
  if not app.is_owner() then raise exception 'Only the owner can turn sample data on or off.' using errcode = '42501'; end if;
  perform set_config('app.clearing_sample_data', 'on', true);

  -- Every sample row id (collected before the deletes so their audit rows can be removed too).
  select coalesce(array_agg(distinct u.id), '{}') into v_ids from (
    select id::text as id from public.customers where is_sample union all
    select p.id::text from public.properties p where p.is_sample or p.customer_id in (select id from public.customers where is_sample) union all
    select id::text from public.quotes where is_sample union all
    select l.id::text from public.quote_lines l join public.quotes q on q.id = l.quote_id where q.is_sample union all
    select id::text from public.site_visit_requests where is_sample union all
    select id::text from public.site_visits where is_sample union all
    select id::text from public.jobs where is_sample union all
    select t.id::text from public.job_tasks t join public.jobs j on j.id = t.job_id where j.is_sample union all
    select id::text from public.invoices where is_sample union all
    select id::text from public.payments where is_sample union all
    select id::text from public.sales where is_sample union all
    select i.id::text from public.sale_items i join public.sales s on s.id = i.sale_id where s.is_sample union all
    select id::text from public.stock_items where is_sample union all
    select id::text from public.expenses where is_sample union all
    select id::text from public.cash_drawer_sessions where is_sample union all
    select id::text from public.stock_transfers where is_sample union all
    select id::text from public.purchase_orders where is_sample union all
    select id::text from public.suppliers where is_sample
  ) u;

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
   where a.row_id in (select unnest(v_ids))
      or split_part(a.row_id, ':', 1) in (select unnest(v_ids))
      or coalesce(a.new_data ->> 'is_sample', a.old_data ->> 'is_sample') = 'true';
  get diagnostics n_audit = row_count;

  update public.settings set sample_data_enabled = false where id = 1;
  perform set_config('app.clearing_sample_data', 'off', true);
  return jsonb_build_object('ok', true, 'audit_rows_removed', n_audit);
end $function$;
