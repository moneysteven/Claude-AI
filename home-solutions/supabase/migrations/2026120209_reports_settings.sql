-- Reports screen (DASHBOARD-BRIEF §4 "Reports"): every figure for one branch (or all the caller may
-- see) and one date range in a single round trip, plus the end-of-day close summary per branch.
--
-- SECURITY INVOKER: the tables are read as the signed-in user, so Row Level Security decides what
-- is counted (a branch manager only ever sees their own branch; anon has no execute grant and no
-- table access). Profit is returned only to the owner and managers (app.is_all_branch()), and the
-- cost tables it needs are themselves readable only by them. Nothing is invented: a figure the
-- database cannot work out is NULL (e.g. profit for items without a cost price), never 0.
-- Business dates use America/Jamaica. Idempotent: CREATE OR REPLACE only.
--
--   report_summary(p_from date, p_to date, p_branch uuid default null)  -> jsonb
--   report_day_close(p_day date default null, p_branch uuid default null) -> jsonb (one row per branch)
--
-- p_branch NULL = every branch the caller may see; a uuid = that branch only.

create or replace function public.report_summary(p_from date, p_to date, p_branch uuid default null)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_role public.staff_role := app.staff_role();
  v_from_ts timestamptz;
  v_to_ts timestamptz;
  v_profit boolean := app.is_all_branch();
  v_slug text;
  r jsonb;
begin
  if v_role is null or v_role not in ('owner', 'manager', 'branch_manager') then
    raise exception 'Reports are for the owner and managers.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Choose a start date on or before the end date.' using errcode = '22023';
  end if;
  if p_to - p_from > 731 then
    raise exception 'Choose a date range of up to two years.' using errcode = '22023';
  end if;
  v_from_ts := p_from::timestamp at time zone 'America/Jamaica';
  v_to_ts := (p_to + 1)::timestamp at time zone 'America/Jamaica';
  if p_branch is not null then
    select b.slug into v_slug from public.branches b where b.id = p_branch;
  end if;

  with
  q as (  -- quotes created in the range (the cohort used for conversion and response time)
    select x.* from public.quotes x
    where (p_branch is null or x.branch_id = p_branch) and x.created_at >= v_from_ts and x.created_at < v_to_ts
  ),
  qa as (  -- every quote the caller can see at the branch (pipeline, accepted / lost in range)
    select x.* from public.quotes x where (p_branch is null or x.branch_id = p_branch)
  ),
  pay as (
    select x.* from public.payments x
    where (p_branch is null or x.branch_id = p_branch) and x.voided_at is null
      and x.received_at >= v_from_ts and x.received_at < v_to_ts
  ),
  sal as (
    select x.* from public.sales x
    where (p_branch is null or x.branch_id = p_branch) and x.status = 'completed'
      and x.sold_at >= v_from_ts and x.sold_at < v_to_ts
  ),
  days as (
    select d::date as day from generate_series(p_from, p_to, interval '1 day') d
  ),
  ev as (  -- raw website events in the range (no personal data)
    select e.* from public.site_events e where e.created_at >= v_from_ts and e.created_at < v_to_ts
  ),
  evd as (  -- website events older than 90 days, rolled up per day
    select d.* from public.site_event_daily d where d.day between p_from and p_to
  ),
  wl as (  -- lines of website quotes created in the range ("requested on the website")
    select l.* from public.quote_lines l join q on q.id = l.quote_id where q.source = 'website'
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to, 'branch_id', p_branch, 'profit_visible', v_profit,
    'quotes', jsonb_build_object(
      'created', (select count(*) from q),
      'website', (select count(*) from q where q.source = 'website'),
      'accepted', (select count(*) from q where q.status = 'accepted'),
      'lost', (select count(*) from q where q.status = 'lost'),
      'expired', (select count(*) from q where q.status = 'expired'),
      'open', (select count(*) from q where q.status in ('new', 'measuring', 'pricing', 'sent')),
      'responded', (select count(*) from q where q.first_response_at is not null),
      'avg_response_mins', (select round(avg(extract(epoch from (q.first_response_at - q.created_at)) / 60)::numeric, 0)
                            from q where q.first_response_at is not null),
      'median_response_mins', (select round((percentile_cont(0.5) within group (order by extract(epoch from (q.first_response_at - q.created_at)) / 60))::numeric, 0)
                               from q where q.first_response_at is not null),
      'awaiting_response', (select count(*) from q where q.first_response_at is null and q.status = 'new')
    ),
    'accepted_in_range', jsonb_build_object(
      'count', (select count(*) from qa where qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts),
      'value', (select sum(qa.total) from qa where qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts),
      'unpriced', (select count(*) from qa where qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts and qa.total is null)
    ),
    'pipeline', coalesce((  -- open quotes right now, by status (value NULL = none of them priced yet)
      select jsonb_agg(jsonb_build_object('status', s.status, 'count', s.n, 'value', s.v, 'unpriced', s.u) order by s.ord)
      from (
        select st.status, st.ord,
               (select count(*) from qa where qa.status::text = st.status) as n,
               (select sum(qa.total) from qa where qa.status::text = st.status) as v,
               (select count(*) from qa where qa.status::text = st.status and qa.total is null) as u
        from (values ('new', 1), ('measuring', 2), ('pricing', 3), ('sent', 4)) st(status, ord)
      ) s), '[]'::jsonb),
    'money', jsonb_build_object(
      'deposits', (select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) from pay p where p.kind = 'deposit'),
      'deposits_count', (select count(*) from pay p where p.kind = 'deposit' and not p.is_refund),
      'balances', (select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) from pay p where p.kind = 'balance'),
      'counter_sales', (select coalesce(sum(s.total), 0) from sal s),
      'counter_count', (select count(*) from sal s),
      'by_method', coalesce((select jsonb_object_agg(m.method, m.amount) from (
          select p.method::text as method, sum(case when p.is_refund then -p.amount else p.amount end) as amount
          from pay p group by p.method) m), '{}'::jsonb)
    ),
    'profit', case when not v_profit then null else (
      select jsonb_build_object(
        'counter_revenue', coalesce(sum(i.line_total), 0),
        'counter_revenue_costed', coalesce(sum(i.line_total) filter (where c.unit_cost is not null), 0),
        'counter_cost', sum(i.quantity * c.unit_cost) filter (where c.unit_cost is not null),
        'counter_gross_profit', sum(i.line_total - i.quantity * c.unit_cost) filter (where c.unit_cost is not null),
        'counter_lines_without_cost', count(*) filter (where c.unit_cost is null),
        'jobs_revenue_costed', (select sum(l.line_total) from public.quote_lines l
            join qa on qa.id = l.quote_id and qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts
            join public.product_costs pc on pc.product_id = l.product_id
            where l.line_total is not null and pc.unit_cost is not null),
        'jobs_cost', (select sum(l.quantity * pc.unit_cost) from public.quote_lines l
            join qa on qa.id = l.quote_id and qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts
            join public.product_costs pc on pc.product_id = l.product_id
            where l.line_total is not null and pc.unit_cost is not null),
        'jobs_lines_without_cost', (select count(*) from public.quote_lines l
            join qa on qa.id = l.quote_id and qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts
            left join public.product_costs pc on pc.product_id = l.product_id
            where pc.unit_cost is null),
        'expenses', (select coalesce(sum(e.amount), 0) from public.expenses e
            where (p_branch is null or e.branch_id = p_branch) and e.voided_at is null and e.spent_on between p_from and p_to)
      )
      from sal s join public.sale_items i on i.sale_id = s.id
      left join public.stock_item_costs c on c.stock_item_id = i.stock_item_id
    ) end,
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'quotes', (select count(*) from q where (q.created_at at time zone 'America/Jamaica')::date = d.day),
        'accepted_value', (select coalesce(sum(qa.total), 0) from qa where qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts
                             and (qa.accepted_at at time zone 'America/Jamaica')::date = d.day),
        'deposits', (select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) from pay p
                     where p.kind = 'deposit' and (p.received_at at time zone 'America/Jamaica')::date = d.day),
        'counter_sales', (select coalesce(sum(s.total), 0) from sal s where (s.sold_at at time zone 'America/Jamaica')::date = d.day)
      ) order by d.day) from days d), '[]'::jsonb),
    'lost_reasons', coalesce((
      select jsonb_agg(jsonb_build_object('reason', l.reason, 'count', l.n) order by l.n desc, l.reason)
      from (select coalesce(nullif(trim(qa.lost_reason), ''), 'No reason given') as reason, count(*) as n
            from qa where qa.status = 'lost' and qa.lost_at >= v_from_ts and qa.lost_at < v_to_ts group by 1) l), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(t order by t.quoted_qty desc, t.add_to_quote desc, t.name) from (
        select coalesce(p.name, x.slug) as name, x.slug, sum(x.qty)::int as quoted_qty, sum(x.lines)::int as quoted_lines, sum(x.adds)::int as add_to_quote
        from (
          select coalesce(wl.product_slug, wl.product_name) as slug, wl.quantity as qty, 1 as lines, 0 as adds from wl
          union all
          select ev.props ->> 'product', 0, 0, 1 from ev where ev.name = 'add_to_quote' and ev.props ? 'product'
          union all
          select evd.detail, 0, 0, evd.events from evd where evd.name = 'add_to_quote' and evd.detail <> ''
        ) x left join public.products p on p.slug = x.slug
        where x.slug is not null
        group by 1, 2 order by 3 desc, 5 desc limit 10) t), '[]'::jsonb),
    'top_finishes', coalesce((
      select jsonb_agg(t order by t.quoted_qty desc, t.picked desc, t.finish) from (
        select x.finish, sum(x.qty)::int as quoted_qty, sum(x.picks)::int as picked
        from (
          select wl.finish, wl.quantity as qty, 0 as picks from wl where wl.finish is not null
          union all
          select ev.props ->> 'finish', 0, 1 from ev where ev.name = 'finish_picked' and ev.props ? 'finish'
        ) x group by 1 order by 2 desc, 3 desc limit 10) t), '[]'::jsonb),
    'funnel', jsonb_build_object(  -- website visits and Add to quote are not tied to a branch
      'site_wide', true,
      'visits', (select count(distinct ev.session_id) from ev where ev.name = 'page_view' and ev.session_id is not null)
                + (select coalesce(sum(evd.sessions), 0) from evd where evd.name = 'page_view'),
      'page_views', (select count(*) from ev where ev.name = 'page_view') + (select coalesce(sum(evd.events), 0) from evd where evd.name = 'page_view'),
      'add_to_quote', (select count(distinct ev.session_id) from ev where ev.name = 'add_to_quote' and ev.session_id is not null)
                + (select coalesce(sum(evd.sessions), 0) from evd where evd.name = 'add_to_quote'),
      'quote_sent', (select count(*) from q where q.source = 'website'),
      'accepted', (select count(*) from q where q.source = 'website' and q.status = 'accepted'),
      'visit_booked', (select count(*) from public.site_visit_requests r
                       where (p_branch is null or r.branch_id = p_branch) and r.source = 'website'
                         and r.created_at >= v_from_ts and r.created_at < v_to_ts),
      'calls', (select count(*) from ev where ev.name = 'call_tapped' and (v_slug is null or ev.branch_slug = v_slug))
               + (select coalesce(sum(evd.events), 0) from evd where evd.name = 'call_tapped' and (v_slug is null or evd.branch_slug = v_slug)),
      'whatsapp', (select count(*) from ev where ev.name = 'whatsapp_tapped') + (select coalesce(sum(evd.events), 0) from evd where evd.name = 'whatsapp_tapped'),
      'directions', (select count(*) from ev where ev.name = 'directions_tapped' and (v_slug is null or ev.branch_slug = v_slug))
                    + (select coalesce(sum(evd.events), 0) from evd where evd.name = 'directions_tapped' and (v_slug is null or evd.branch_slug = v_slug))
    ),
    'installers', coalesce((
      select jsonb_agg(t order by t.installs desc, t.visits_done desc, t.name) from (
        select s.id as staff_id, s.name, s.email,
          (select count(*) from public.site_visits v where v.assigned_to = s.id and v.status = 'done'
             and (p_branch is null or v.branch_id = p_branch)
             and coalesce(v.completed_at, v.updated_at) >= v_from_ts and coalesce(v.completed_at, v.updated_at) < v_to_ts) as visits_done,
          (select count(*) from public.site_visits v where v.assigned_to = s.id and v.status = 'no_show'
             and (p_branch is null or v.branch_id = p_branch) and v.scheduled_date between p_from and p_to) as no_shows,
          (select count(*) from public.visit_measurements m join public.site_visits v on v.id = m.site_visit_id
             where v.assigned_to = s.id and (p_branch is null or v.branch_id = p_branch)
               and m.created_at >= v_from_ts and m.created_at < v_to_ts) as openings_measured,
          (select count(*) from public.jobs j where j.assigned_installer = s.id and (p_branch is null or j.branch_id = p_branch)
             and j.installed_at >= v_from_ts and j.installed_at < v_to_ts) as installs,
          (select count(*) from public.jobs j where j.assigned_installer = s.id and (p_branch is null or j.branch_id = p_branch)
             and j.stage = 'snagging') as snagging_now
        from public.staff s
        where s.active and s.role = 'installer'
          and (p_branch is null or s.branch_id = p_branch
               or exists (select 1 from public.site_visits v where v.assigned_to = s.id and v.branch_id = p_branch)
               or exists (select 1 from public.jobs j where j.assigned_installer = s.id and j.branch_id = p_branch))
      ) t), '[]'::jsonb),
    'branches', coalesce((
      select jsonb_agg(t order by t.sort_order) from (
        select b.id as branch_id, b.slug, b.name, b.sort_order,
          (select count(*) from q where q.branch_id = b.id) as quotes,
          (select count(*) from q where q.branch_id = b.id and q.status = 'accepted') as accepted,
          (select round(avg(extract(epoch from (q.first_response_at - q.created_at)) / 60)::numeric, 0)
             from q where q.branch_id = b.id and q.first_response_at is not null) as response_mins,
          (select sum(qa.total) from qa where qa.branch_id = b.id and qa.accepted_at >= v_from_ts and qa.accepted_at < v_to_ts) as accepted_value,
          (select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) from pay p where p.branch_id = b.id and p.kind = 'deposit') as deposits,
          (select coalesce(sum(s.total), 0) from sal s where s.branch_id = b.id) as counter_sales
        from public.branches b
        where b.active and (p_branch is null or b.id = p_branch) and app.can_access_branch(b.id)
      ) t), '[]'::jsonb),
    'sample_rows', (select count(*) from q where q.is_sample) + (select count(*) from sal s where s.is_sample)
                   + (select count(*) from pay p where p.is_sample)
  ) into r;
  return r;
end $$;

comment on function public.report_summary(date, date, uuid) is
  'Reports screen: conversion, response time, pipeline, accepted value, deposits, counter sales, profit (owner/manager), website top products/finishes and funnel, lost reasons, installer productivity, per-branch table. RLS applies (SECURITY INVOKER).';

-- End-of-day close per branch: counter sales, money taken by method, refunds, voids and the cash
-- drawer (float, expected, counted, variance) for one Jamaica day.
create or replace function public.report_day_close(p_day date default null, p_branch uuid default null)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_role public.staff_role := app.staff_role();
  v_day date := coalesce(p_day, app.jm_today());
  v_from timestamptz;
  v_to timestamptz;
  r jsonb;
begin
  if v_role is null or v_role not in ('owner', 'manager', 'branch_manager') then
    raise exception 'Reports are for the owner and managers.' using errcode = '42501';
  end if;
  v_from := v_day::timestamp at time zone 'America/Jamaica';
  v_to := (v_day + 1)::timestamp at time zone 'America/Jamaica';
  select jsonb_build_object('day', v_day, 'branches', coalesce(jsonb_agg(t order by t.sort_order), '[]'::jsonb)) into r
  from (
    select b.id as branch_id, b.slug, b.name, b.sort_order,
      (select count(*) from public.sales s where s.branch_id = b.id and s.status = 'completed' and s.sold_at >= v_from and s.sold_at < v_to) as sales_count,
      (select coalesce(sum(s.total), 0) from public.sales s where s.branch_id = b.id and s.status = 'completed' and s.sold_at >= v_from and s.sold_at < v_to) as sales_total,
      (select count(*) from public.sales s where s.branch_id = b.id and s.status = 'voided' and s.voided_at >= v_from and s.voided_at < v_to) as voided_sales,
      (select coalesce(sum(p.amount), 0) from public.payments p where p.branch_id = b.id and p.voided_at is null and not p.is_refund
         and p.kind = 'deposit' and p.received_at >= v_from and p.received_at < v_to) as deposits,
      (select coalesce(sum(p.amount), 0) from public.payments p where p.branch_id = b.id and p.voided_at is null and not p.is_refund
         and p.kind = 'balance' and p.received_at >= v_from and p.received_at < v_to) as balances,
      (select coalesce(sum(p.amount), 0) from public.payments p where p.branch_id = b.id and p.voided_at is null and p.is_refund
         and p.received_at >= v_from and p.received_at < v_to) as refunds,
      coalesce((select jsonb_object_agg(m.method, m.amount) from (
          select p.method::text as method, sum(case when p.is_refund then -p.amount else p.amount end) as amount
          from public.payments p where p.branch_id = b.id and p.voided_at is null and p.received_at >= v_from and p.received_at < v_to
          group by p.method) m), '{}'::jsonb) as by_method,
      coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'opened_at', c.opened_at, 'closed_at', c.closed_at,
          'opening_float', c.opening_float, 'expected_cash', c.expected_cash, 'counted_cash', c.counted_cash, 'variance', c.variance,
          'is_sample', c.is_sample) order by c.opened_at)
        from public.cash_drawer_sessions c where c.branch_id = b.id
          and c.opened_at < v_to and (c.closed_at is null or c.closed_at >= v_from)), '[]'::jsonb) as drawers
    from public.branches b
    where b.active and (p_branch is null or b.id = p_branch) and app.can_access_branch(b.id)
  ) t;
  return r;
end $$;

comment on function public.report_day_close(date, uuid) is
  'Reports screen: end-of-day close per branch (counter sales, money by method, refunds, voids, cash drawer). RLS applies (SECURITY INVOKER).';

revoke execute on function public.report_summary(date, date, uuid) from public, anon;
revoke execute on function public.report_day_close(date, uuid) from public, anon;
grant execute on function public.report_summary(date, date, uuid) to authenticated;
grant execute on function public.report_day_close(date, uuid) to authenticated;

-- Settings > Staff & roles: the owner resets a person's counter PIN (they set a new one at the
-- counter). staff_pins is unreadable to every API role (the hash must never be selectable), so a
-- plain DELETE ... WHERE staff_id = … is refused; this owner-only DEFINER function removes the row
-- and writes the audit log (who reset whose PIN, never the hash). Returns true if a PIN was removed.
create or replace function public.reset_staff_pin(p_staff_id uuid)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare n int;
begin
  if not app.is_owner() then
    raise exception 'Only the owner can reset a counter PIN.' using errcode = '42501';
  end if;
  if p_staff_id is null or not exists (select 1 from public.staff s where s.id = p_staff_id) then
    raise exception 'That person was not found.' using errcode = 'P0002';
  end if;
  delete from public.staff_pins where staff_id = p_staff_id;
  get diagnostics n = row_count;
  if n > 0 then
    insert into public.audit_log (table_name, row_id, action, changed_fields, old_data, new_data, actor, actor_role)
    values ('staff_pins', p_staff_id::text, 'DELETE', array['pin_hash'], jsonb_build_object('staff_id', p_staff_id, 'pin', 'reset'), null,
            (select auth.uid()), app.staff_role()::text);
  end if;
  return n > 0;
end $$;

comment on function public.reset_staff_pin(uuid) is
  'Settings > Staff: owner-only counter PIN reset (deletes the bcrypt row, audited). The person sets a new PIN at the counter.';

revoke execute on function public.reset_staff_pin(uuid) from public, anon;
grant execute on function public.reset_staff_pin(uuid) to authenticated;
