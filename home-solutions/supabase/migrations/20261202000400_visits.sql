-- 2026120204_visits.sql
-- Site visits screen + installer phone view (DASHBOARD-BRIEF §4 "Site visits"). Idempotent:
-- CREATE OR REPLACE / IF NOT EXISTS only.
--
--   quote_lines.visit_measurement_id (new nullable column, ON DELETE SET NULL)
--       Which installer measurement a quote line came from, so sending twice never duplicates an
--       opening, two identical openings (same label and size) both reach the quote, and a
--       re-measured opening updates its own line instead of leaving a stale one behind.
--
--   app.visit_date_problem(branch, date) -> text | null
--       The website's date rules for a site visit, with the website's messages: today or later
--       (Jamaica time), at most 6 months ahead, never on a day the branch is closed (branch hours,
--       else business hours; Sunday when no hours are set). Used by schedule_visit_request and by
--       the site_visits_guard_date trigger, so a direct UPDATE of scheduled_date is refused too.
--
--   schedule_visit_request(request, date, slot, assigned_to, address, notes) -> site_visits row
--       SECURITY INVOKER (RLS + the existing site_visits guard decide who may schedule what).
--       Turns a website / phone "Book a free site visit" request into a confirmed site visit at
--       the REQUEST'S branch and marks the request scheduled, in one transaction. Pressing it twice
--       returns the visit already made.
--
--   book_visit_for_caller(branch, name, phone, date, slot, needs, notes, source, assigned_to, address, customer)
--       Phone / walk-in booking: request + confirmed visit in ONE transaction (no orphan request
--       when scheduling fails). SECURITY INVOKER.
--
--   visit_contacts(ids uuid[]) -> (site_visit_id, name, phone, needs, request_notes, address, lat, lng)
--       Who to call and where to go for visits the caller can already see (owner / manager: all;
--       branch manager / sales rep: own branch; installer: only visits assigned to them). Needed
--       because installers cannot read visit requests, and a website request whose phone belongs
--       to another branch's customer has no customer link (name / phone as the customer typed them).
--       SECURITY DEFINER in the private app schema with a fixed search_path and the same visibility
--       rule as the site_visits RLS policy; the public function is a thin INVOKER wrapper.
--
--   send_visit_measurements(site_visit_id) -> {quote_id, quote_number, lines_added, lines_updated,
--                                              already_sent, changed_after_pricing[]}
--       Installer measurements into the linked quote's lines (creates the quote at the visit's
--       branch when there is none). Each line is tied to its measurement by id:
--         * a measurement with no line yet -> a new line;
--         * a measurement whose line is unchanged -> counted in already_sent;
--         * a re-measured opening whose line is still unpriced (no price, or only the catalogue
--           price of a fixed-size product) on a new / measuring / pricing quote -> line updated;
--         * otherwise (priced by the office, or quote already sent) -> listed in
--           changed_after_pricing so the screen can warn; the line is NOT changed.
--       Nothing on the quote is ever deleted here.

-- ---------------------------------------------------------------------------
alter table public.quote_lines
  add column if not exists visit_measurement_id uuid references public.visit_measurements (id) on delete set null;
create index if not exists quote_lines_visit_measurement_id_idx on public.quote_lines (visit_measurement_id);
comment on column public.quote_lines.visit_measurement_id is
  'The installer measurement this line was made from (send_visit_measurements). NULL for lines added any other way.';

-- ---------------------------------------------------------------------------
create or replace function app.visit_date_problem(p_branch_id uuid, p_date date) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hours jsonb;
  v_dow int;
  k_days constant text[] := array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  k_names constant text[] := array['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
begin
  if p_date is null then return 'Please fill in a preferred date.'; end if;
  if p_date < app.jm_today() then return 'Please choose today or a later date.'; end if;
  if p_date > (app.jm_today() + interval '6 months')::date then return 'Please choose a date in the next 6 months.'; end if;
  select coalesce((select b.hours from public.branches b where b.id = p_branch_id), s.hours)
    into v_hours from public.settings s where s.id = 1;
  v_dow := extract(dow from p_date)::int;
  if (v_hours is null and v_dow = 0)
     or (v_hours is not null and coalesce(jsonb_typeof(v_hours -> k_days[v_dow + 1]), 'null') = 'null') then
    return format('We don''t do visits on %ss, please pick another day.', k_names[v_dow + 1]);
  end if;
  return null;
end $$;

comment on function app.visit_date_problem(uuid, date) is
  'The website''s site-visit date rule for a branch: NULL when the date is fine, else the website''s message.';

create or replace function app.guard_visit_date() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare v_msg text;
begin
  if new.scheduled_date is distinct from old.scheduled_date then
    v_msg := app.visit_date_problem(new.branch_id, new.scheduled_date);
    if v_msg is not null then raise exception '%', v_msg using errcode = '22023'; end if;
  end if;
  return new;
end $$;

drop trigger if exists site_visits_guard_date on public.site_visits;
create trigger site_visits_guard_date before update of scheduled_date on public.site_visits
  for each row execute function app.guard_visit_date();

-- ---------------------------------------------------------------------------
create or replace function public.schedule_visit_request(
  p_request_id uuid,
  p_date date,
  p_slot public.visit_slot,
  p_assigned_to uuid default null,
  p_address text default null,
  p_notes text default null
) returns public.site_visits
language plpgsql security invoker set search_path = '' as $$
declare
  r public.site_visit_requests;
  v public.site_visits;
  v_msg text;
begin
  select * into r from public.site_visit_requests where id = p_request_id for update;
  if not found then
    raise exception 'Visit request not found.' using errcode = 'P0002';
  end if;
  if r.status = 'cancelled' then
    raise exception 'This request was cancelled. Reopen it before scheduling.' using errcode = '22023';
  end if;
  if p_date is null or p_slot is null then
    raise exception 'Choose a date and morning or afternoon.' using errcode = '22023';
  end if;
  v_msg := app.visit_date_problem(r.branch_id, p_date);
  if v_msg is not null then
    raise exception '%', v_msg using errcode = '22023';
  end if;

  -- pressed twice (or two people at once: the row lock above serialises them)
  select * into v from public.site_visits
   where request_id = r.id and status <> 'cancelled'
   order by created_at limit 1;
  if found then return v; end if;

  insert into public.site_visits (branch_id, request_id, customer_id, scheduled_date, slot, assigned_to, status, address, notes, created_by)
  values (r.branch_id, r.id, r.customer_id, p_date, p_slot, p_assigned_to, 'confirmed',
          nullif(btrim(coalesce(p_address, '')), ''),
          coalesce(nullif(btrim(coalesce(p_notes, '')), ''), r.notes),
          app.active_uid())
  returning * into v;

  update public.site_visit_requests
     set status = 'scheduled',
         handled_by = coalesce(handled_by, app.active_uid()),
         first_response_at = coalesce(first_response_at, now())
   where id = r.id;
  return v;
end $$;

comment on function public.schedule_visit_request(uuid, date, public.visit_slot, uuid, text, text) is
  'Schedule a site-visit request as a confirmed visit at the request''s branch (website date rules: today or later, within 6 months, branch open that day). SECURITY INVOKER: RLS applies. Safe to press twice.';

-- ---------------------------------------------------------------------------
create or replace function public.book_visit_for_caller(
  p_branch_id uuid,
  p_name text,
  p_phone text,
  p_date date,
  p_slot public.visit_slot,
  p_needs text[] default '{}',
  p_notes text default null,
  p_source public.quote_source default 'phone',
  p_assigned_to uuid default null,
  p_address text default null,
  p_customer_id uuid default null
) returns public.site_visits
language plpgsql security invoker set search_path = '' as $$
declare
  r public.site_visit_requests;
  v_msg text;
begin
  if length(btrim(coalesce(p_name, ''))) < 1 or p_branch_id is null then
    raise exception 'Please fill in the name, phone and branch.' using errcode = '22023';
  end if;
  if p_date is null or p_slot is null then
    raise exception 'Choose a date and morning or afternoon.' using errcode = '22023';
  end if;
  v_msg := app.visit_date_problem(p_branch_id, p_date);
  if v_msg is not null then raise exception '%', v_msg using errcode = '22023'; end if;
  insert into public.site_visit_requests (branch_id, customer_id, name, phone, preferred_date, slot, needs, notes, source, status)
  values (p_branch_id, p_customer_id, btrim(p_name), p_phone, p_date, p_slot, coalesce(p_needs, '{}'),
          nullif(btrim(coalesce(p_notes, '')), ''), coalesce(p_source, 'phone'), 'new')
  returning * into r;
  -- any failure below (bad assignee, RLS, guard) rolls the request back too
  return public.schedule_visit_request(r.id, p_date, p_slot, p_assigned_to, p_address, p_notes);
end $$;

comment on function public.book_visit_for_caller(uuid, text, text, date, public.visit_slot, text[], text, public.quote_source, uuid, text, uuid) is
  'Phone / walk-in booking: visit request + confirmed site visit in one transaction. SECURITY INVOKER: RLS applies.';

-- ---------------------------------------------------------------------------
create or replace function app.visit_contacts(p_ids uuid[])
returns table (site_visit_id uuid, name text, phone text, needs text[], request_notes text, address text, lat numeric, lng numeric)
language sql stable security definer set search_path = '' as $$
  select v.id,
         coalesce(c.name, r.name),
         coalesce(c.phone, r.phone),
         coalesce(r.needs, '{}'::text[]),
         r.notes,
         coalesce(v.address, p.address),
         p.lat, p.lng
  from public.site_visits v
  left join public.customers c on c.id = v.customer_id
  left join public.site_visit_requests r on r.id = v.request_id
  left join public.properties p on p.id = v.property_id
  where v.id = any (p_ids[1:500])
    and app.is_active_staff()
    and (app.is_all_branch() or v.branch_id = app.scoped_branch() or v.assigned_to = app.active_uid())
$$;

create or replace function public.visit_contacts(p_ids uuid[])
returns table (site_visit_id uuid, name text, phone text, needs text[], request_notes text, address text, lat numeric, lng numeric)
language sql stable security invoker set search_path = '' as $$
  select * from app.visit_contacts(p_ids)
$$;

comment on function public.visit_contacts(uuid[]) is
  'Name, phone, needs and address for site visits the caller can see (installers: only their own). Max 500 ids.';

-- ---------------------------------------------------------------------------
create or replace function app.send_visit_measurements(p_site_visit_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v public.site_visits;
  q public.quotes;
  m record;
  l public.quote_lines;
  p public.products;
  v_src public.quote_source;
  v_name text; v_phone text; v_email text;
  v_pos int; total int;
  n_added int := 0; n_updated int := 0; n_same int := 0;
  v_changed jsonb := '[]'::jsonb;
  v_auto_price numeric(12,2);
  v_still_auto boolean;
begin
  if not app.is_active_staff() then
    raise exception 'Site visit not found.' using errcode = 'P0002';
  end if;
  select * into v from public.site_visits where id = p_site_visit_id for update;
  if not found or not coalesce(app.is_all_branch() or v.branch_id = app.scoped_branch() or v.assigned_to = app.active_uid(), false) then
    raise exception 'Site visit not found.' using errcode = 'P0002';
  end if;
  select count(*) into total from public.visit_measurements where site_visit_id = v.id;
  if total = 0 then
    raise exception 'Measure at least one opening first.' using errcode = '22023';
  end if;
  if v.quote_id is not null then select * into q from public.quotes where id = v.quote_id for update; end if;
  if q.status in ('accepted', 'lost', 'expired') then
    raise exception 'The quote for this visit is % and can no longer change.', q.status using errcode = '22023';
  end if;
  if q.id is null then
    select r.source, coalesce(c.name, r.name), coalesce(c.phone, r.phone), c.email
      into v_src, v_name, v_phone, v_email
      from (select 1) one
      left join public.customers c on c.id = v.customer_id
      left join public.site_visit_requests r on r.id = v.request_id;
    insert into public.quotes (branch_id, customer_id, property_id, source, status, customer_name, customer_phone, customer_email, created_by, is_sample)
    values (v.branch_id, v.customer_id, v.property_id, coalesce(v_src, 'phone'), 'measuring', v_name, v_phone, v_email, app.active_uid(), v.is_sample)
    returning * into q;
    update public.site_visits set quote_id = q.id where id = v.id;
  end if;

  select coalesce(max(position), 0) into v_pos from public.quote_lines where quote_id = q.id;

  for m in select * from public.visit_measurements where site_visit_id = v.id order by position, created_at, id loop
    p := null;
    if m.product_id is not null then select * into p from public.products where id = m.product_id; end if;

    select * into l from public.quote_lines where quote_id = q.id and visit_measurement_id = m.id order by position limit 1;
    if not found then
      -- lines sent before the measurement link existed: adopt ONE matching unlinked line
      select * into l from public.quote_lines x
       where x.quote_id = q.id and x.visit_measurement_id is null
         and x.price_note = 'Measured: ' || m.label
         and x.product_id is not distinct from m.product_id
         and x.finish is not distinct from m.finish
         and x.width_in is not distinct from m.width_in
         and x.height_in is not distinct from m.height_in
         and x.quantity = m.quantity
       order by x.position limit 1;
      if found then
        update public.quote_lines set visit_measurement_id = m.id where id = l.id;
      end if;
    end if;

    if l.id is null then
      v_pos := v_pos + 1;
      insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, finish,
                                      width_in, height_in, quantity, unit_price, size_to_confirm, price_note, visit_measurement_id)
      values (q.id, v_pos, p.id, p.slug, coalesce(p.name, m.label), p.category, p.material, m.finish, m.width_in, m.height_in, m.quantity,
              case when p.size_mode = 'fixed' then p.sell_price end,
              m.width_in is null or m.height_in is null, 'Measured: ' || m.label, m.id);
      n_added := n_added + 1;
    elsif l.product_id is not distinct from m.product_id
      and l.finish is not distinct from m.finish
      and l.width_in is not distinct from m.width_in
      and l.height_in is not distinct from m.height_in
      and l.quantity = m.quantity
      and l.price_note is not distinct from 'Measured: ' || m.label then
      n_same := n_same + 1;
    else
      -- re-measured: update the line only while nobody has priced it yet
      select pp.sell_price into v_auto_price from public.products pp where pp.id = l.product_id and pp.size_mode = 'fixed';
      v_still_auto := q.status in ('new', 'measuring', 'pricing')
                      and (l.unit_price is null or l.unit_price is not distinct from v_auto_price);
      if v_still_auto then
        begin
          update public.quote_lines
             set product_id = p.id, product_slug = p.slug, product_name = coalesce(p.name, m.label),
                 category = p.category, material = p.material, finish = m.finish,
                 width_in = m.width_in, height_in = m.height_in, quantity = m.quantity,
                 unit_price = case when p.size_mode = 'fixed' then p.sell_price end,
                 size_to_confirm = m.width_in is null or m.height_in is null,
                 price_note = 'Measured: ' || m.label
           where id = l.id;
          n_updated := n_updated + 1;
        exception when insufficient_privilege or invalid_parameter_value then
          v_still_auto := false;
        end;
      end if;
      if not v_still_auto then
        v_changed := v_changed || jsonb_build_array(jsonb_build_object(
          'measurement_id', m.id, 'line_id', l.id, 'label', m.label,
          'line_size', case when l.width_in is null or l.height_in is null then null
                            else trim(to_char(l.width_in, 'FM9999.##'), '.') || ' × ' || trim(to_char(l.height_in, 'FM9999.##'), '.') end,
          'measured_size', case when m.width_in is null or m.height_in is null then null
                            else trim(to_char(m.width_in, 'FM9999.##'), '.') || ' × ' || trim(to_char(m.height_in, 'FM9999.##'), '.') end));
      end if;
    end if;
    l := null;
  end loop;

  if (n_added > 0 or n_updated > 0) and q.status in ('new', 'measuring') then
    update public.quotes set status = 'pricing' where id = q.id;
  end if;
  return jsonb_build_object('quote_id', q.id, 'quote_number', q.number,
                            'lines_added', n_added, 'lines_updated', n_updated, 'already_sent', n_same,
                            'changed_after_pricing', v_changed);
end $$;

create or replace function public.send_visit_measurements(p_site_visit_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$
  select app.send_visit_measurements(p_site_visit_id)
$$;

comment on function public.send_visit_measurements(uuid) is
  'Installer measurements -> the visit''s quote lines, one line per measurement (linked by quote_lines.visit_measurement_id). Safe to press twice; a re-measured opening updates its unpriced line, a priced one is reported in changed_after_pricing.';

-- ---------------------------------------------------------------------------
revoke execute on function public.schedule_visit_request(uuid, date, public.visit_slot, uuid, text, text) from public, anon;
revoke execute on function public.book_visit_for_caller(uuid, text, text, date, public.visit_slot, text[], text, public.quote_source, uuid, text, uuid) from public, anon;
revoke execute on function app.visit_date_problem(uuid, date) from public, anon;
revoke execute on function public.visit_contacts(uuid[]) from public, anon;
revoke execute on function public.send_visit_measurements(uuid) from public, anon;
revoke execute on function app.visit_contacts(uuid[]) from public, anon;
revoke execute on function app.send_visit_measurements(uuid) from public, anon;
grant execute on function public.schedule_visit_request(uuid, date, public.visit_slot, uuid, text, text) to authenticated, service_role;
grant execute on function public.book_visit_for_caller(uuid, text, text, date, public.visit_slot, text[], text, public.quote_source, uuid, text, uuid) to authenticated, service_role;
grant execute on function app.visit_date_problem(uuid, date) to authenticated, service_role;
grant execute on function public.visit_contacts(uuid[]) to authenticated, service_role;
grant execute on function public.send_visit_measurements(uuid) to authenticated, service_role;
grant execute on function app.visit_contacts(uuid[]) to authenticated, service_role;
grant execute on function app.send_visit_measurements(uuid) to authenticated, service_role;
