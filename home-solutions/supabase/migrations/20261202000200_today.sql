-- Today screen (DASHBOARD-BRIEF §4 "Today"): live tile numbers, branch league table and the
-- live activity feed, each in one round trip.
--
-- Both functions are SECURITY INVOKER: they read the tables as the signed-in user, so Row Level
-- Security decides what is counted (a branch manager / sales rep only ever sees their own branch;
-- anon has no execute grant and no table access). Nothing here reads cost prices or profit.
-- Business dates use America/Jamaica (app.jm_today()). Idempotent: CREATE OR REPLACE only.
--
--   today_summary(p_branch uuid default null)              -> jsonb (tiles + league)
--   today_activity(p_branch uuid default null, p_limit int) -> setof rows, newest first
--
-- p_branch NULL = every branch the caller may see; a uuid = that branch only.

create or replace function public.today_summary(p_branch uuid default null)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with d as (
    select app.jm_today() as today,
           (app.jm_today() - (extract(isodow from app.jm_today())::int - 1)) as week_start
  ), w as (
    select d.today, d.week_start,
           (d.today::timestamp at time zone 'America/Jamaica') as day_ts,
           (d.week_start::timestamp at time zone 'America/Jamaica') as week_ts,
           ((d.today - 29)::timestamp at time zone 'America/Jamaica') as month_ts
    from d
  ), q as (
    select x.* from public.quotes x where p_branch is null or x.branch_id = p_branch
  ), pay as (
    select x.* from public.payments x, w
    where (p_branch is null or x.branch_id = p_branch) and x.voided_at is null and x.received_at >= w.week_ts
  ), sal as (
    select x.* from public.sales x, w
    where (p_branch is null or x.branch_id = p_branch) and x.status = 'completed' and x.sold_at >= w.week_ts
  ), b as (
    select br.id, br.slug, br.name, br.sort_order from public.branches br
    where br.active and (p_branch is null or br.id = p_branch) and app.can_access_branch(br.id)
  )
  select jsonb_build_object(
    'today', w.today,
    'week_start', w.week_start,
    'tiles', jsonb_build_object(
      'new_quotes', (select count(*) from q where q.status = 'new'),
      'new_quotes_today', (select count(*) from q where q.created_at >= w.day_ts),
      'visit_requests', (select count(*) from public.site_visit_requests r
                         where r.status = 'new' and (p_branch is null or r.branch_id = p_branch)),
      'visits_today', (select count(*) from public.site_visits v
                       where v.scheduled_date = w.today and v.status in ('requested', 'confirmed', 'done')
                         and (p_branch is null or v.branch_id = p_branch)),
      'awaiting_price', (select count(*) from q where q.status = 'pricing'),
      'sent_value_week', (select coalesce(sum(q.total), 0) from q where q.sent_at >= w.week_ts),
      'sent_count_week', (select count(*) from q where q.sent_at >= w.week_ts),
      'sent_unpriced_week', (select count(*) from q where q.sent_at >= w.week_ts and q.total is null),
      'deposits_today', (select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0)
                         from pay p where p.kind = 'deposit' and p.received_at >= w.day_ts),
      'deposits_count_today', (select count(*) from pay p where p.kind = 'deposit' and not p.is_refund and p.received_at >= w.day_ts),
      'counter_sales_today', (select coalesce(sum(s.total), 0) from sal s where s.sold_at >= w.day_ts),
      'counter_count_today', (select count(*) from sal s where s.sold_at >= w.day_ts),
      'installs_week', (select count(*) from public.jobs j
                        where j.install_date between w.week_start and w.week_start + 5
                          and (p_branch is null or j.branch_id = p_branch))
    ),
    'league', coalesce((
      select jsonb_agg(row_to_json(l) order by l.sales desc, l.sort_order)
      from (
        select b.id as branch_id, b.slug, b.name, b.sort_order,
          (select coalesce(sum(s.total), 0) from sal s where s.branch_id = b.id)
          + (select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0)
             from pay p where p.branch_id = b.id and p.kind in ('deposit', 'balance')) as sales,
          (select count(*) from q where q.branch_id = b.id and q.accepted_at >= w.month_ts) as won,
          (select count(*) from q where q.branch_id = b.id
             and (q.accepted_at >= w.month_ts or (q.status = 'lost' and q.lost_at >= w.month_ts))) as decided,
          (select round(avg(extract(epoch from (q.first_response_at - q.created_at)) / 60)::numeric, 0)
             from q where q.branch_id = b.id and q.created_at >= w.month_ts and q.first_response_at is not null) as response_mins,
          (select count(*) from q where q.branch_id = b.id and q.created_at >= w.month_ts and q.first_response_at is null
             and q.status = 'new') as awaiting_response,
          (select count(*) from q where q.branch_id = b.id and q.created_at >= w.day_ts)
          + (select count(*) from public.site_visit_requests r where r.branch_id = b.id and r.created_at >= w.day_ts)
          + (select count(*) from sal s where s.branch_id = b.id and s.sold_at >= w.day_ts) as activity_today
        from b
      ) l), '[]'::jsonb),
    'has_sample', (
      exists (select 1 from q where q.is_sample)
      or exists (select 1 from pay p where p.is_sample)
      or exists (select 1 from sal s where s.is_sample)
      or exists (select 1 from public.site_visit_requests r where r.is_sample and (p_branch is null or r.branch_id = p_branch))
    )
  )
  from w
$$;

comment on function public.today_summary(uuid) is
  'Today screen tiles + branch league (sales Mon-today; conversion and response time over 30 days). SECURITY INVOKER: RLS scopes it.';

-- Activity feed: what happened, newest first, over the last 7 days. One row per event:
--   quote (new request), quote_sent, quote_accepted, visit_request, payment (deposit / balance / refund),
--   sale (counter sale), installed (job installed).
-- `lines` (quotes only) holds the first 3 lines exactly as stored, so the feed can say
-- "2× uPVC Friction Casement 36″ × 48″ White"; `line_count` is the total.
create or replace function public.today_activity(p_branch uuid default null, p_limit int default 30)
returns table (
  id text, kind text, at timestamptz, branch_id uuid, ref_id uuid, ref text,
  who text, source text, amount numeric, status text, lines jsonb, line_count int, detail jsonb, is_sample boolean
)
language sql stable security invoker set search_path = '' as $$
  with w as (select now() - interval '7 days' as since)
  select * from (
    select 'quote:' || q.id, 'quote', q.created_at, q.branch_id, q.id, q.number, q.customer_name, q.source::text,
           q.total, q.status::text,
           (select coalesce(jsonb_agg(jsonb_build_object('qty', l.quantity, 'name', l.product_name, 'material', l.material,
                     'finish', l.finish, 'w', l.width_in, 'h', l.height_in, 'stc', l.size_to_confirm) order by l.position, l.created_at), '[]'::jsonb)
              from (select * from public.quote_lines l0 where l0.quote_id = q.id order by l0.position, l0.created_at limit 3) l),
           (select count(*)::int from public.quote_lines l where l.quote_id = q.id),
           jsonb_build_object('photo', q.photo_path is not null, 'bulk_flagged', q.bulk_flagged), q.is_sample
    from public.quotes q, w where q.created_at >= w.since and (p_branch is null or q.branch_id = p_branch)
    union all
    select 'quote_sent:' || q.id, 'quote_sent', q.sent_at, q.branch_id, q.id, q.number, q.customer_name, q.source::text,
           q.total, q.status::text, null, null, null, q.is_sample
    from public.quotes q, w where q.sent_at >= w.since and (p_branch is null or q.branch_id = p_branch)
    union all
    select 'quote_accepted:' || q.id, 'quote_accepted', q.accepted_at, q.branch_id, q.id, q.number, q.customer_name, q.source::text,
           q.total, q.status::text, null, null, null, q.is_sample
    from public.quotes q, w where q.accepted_at >= w.since and (p_branch is null or q.branch_id = p_branch)
    union all
    select 'visit_request:' || r.id, 'visit_request', r.created_at, r.branch_id, r.id, null, r.name, r.source::text,
           null, r.status::text, null, null,
           jsonb_build_object('date', r.preferred_date, 'slot', r.slot, 'needs', to_jsonb(r.needs)), r.is_sample
    from public.site_visit_requests r, w where r.created_at >= w.since and (p_branch is null or r.branch_id = p_branch)
    union all
    select 'payment:' || p.id, 'payment', p.received_at, p.branch_id, p.id, null, null, p.method::text,
           p.amount, case when p.is_refund then 'refund' else p.kind::text end, null, null,
           jsonb_build_object('job_id', p.job_id, 'quote_id', p.quote_id), p.is_sample
    from public.payments p, w where p.received_at >= w.since and p.voided_at is null and p.kind <> 'counter'
      and (p_branch is null or p.branch_id = p_branch)
    union all
    select 'sale:' || s.id, 'sale', s.sold_at, s.branch_id, s.id, s.receipt_no::text, s.customer_name, null,
           s.total, s.status::text, null, null, null, s.is_sample
    from public.sales s, w where s.sold_at >= w.since and s.status = 'completed' and (p_branch is null or s.branch_id = p_branch)
    union all
    select 'installed:' || j.id, 'installed', j.installed_at, j.branch_id, j.id, j.number, null, null,
           null, j.stage::text, null, null, null, j.is_sample
    from public.jobs j, w where j.installed_at >= w.since and (p_branch is null or j.branch_id = p_branch)
  ) a(id, kind, at, branch_id, ref_id, ref, who, source, amount, status, lines, line_count, detail, is_sample)
  order by a.at desc, a.id
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;

comment on function public.today_activity(uuid, int) is
  'Today screen live activity feed (last 7 days, newest first). SECURITY INVOKER: RLS scopes it.';

revoke execute on function public.today_summary(uuid) from public, anon;
revoke execute on function public.today_activity(uuid, int) from public, anon;
grant execute on function public.today_summary(uuid) to authenticated, service_role;
grant execute on function public.today_activity(uuid, int) to authenticated, service_role;

-- Indexes the two functions lean on (time-window filters). IF NOT EXISTS keeps this re-runnable.
create index if not exists quotes_sent_at_idx on public.quotes (sent_at) where sent_at is not null;
create index if not exists quotes_accepted_at_idx on public.quotes (accepted_at) where accepted_at is not null;
create index if not exists payments_received_at_idx on public.payments (received_at);
create index if not exists sales_sold_at_idx on public.sales (sold_at);
create index if not exists jobs_install_date_idx on public.jobs (install_date) where install_date is not null;
