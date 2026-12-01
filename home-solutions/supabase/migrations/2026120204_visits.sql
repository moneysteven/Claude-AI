-- 2026120204_visits.sql
-- Site visits screen + installer phone view (DASHBOARD-BRIEF §4 "Site visits"). Idempotent:
-- CREATE OR REPLACE only, no table changes.
--
--   schedule_visit_request(request, date, slot, assigned_to, address, notes) -> site_visits row
--       SECURITY INVOKER (RLS + the existing site_visits guard decide who may schedule what).
--       Turns a website / phone "Book a free site visit" request into a confirmed site visit at
--       the REQUEST'S branch and marks the request scheduled, in one transaction. Pressing it twice
--       returns the visit already made. Same date rules as the website: today or later (Jamaica
--       time), never on a Sunday.
--
--   visit_contacts(ids uuid[]) -> (site_visit_id, name, phone, needs, request_notes, address, lat, lng)
--       Who to call and where to go for visits the caller can already see (owner / manager: all;
--       branch manager / sales rep: own branch; installer: only visits assigned to them). Needed
--       because installers cannot read visit requests, and a website request whose phone belongs
--       to another branch's customer has no customer link (name / phone as the customer typed them).
--       SECURITY DEFINER in the private app schema with a fixed search_path and the same visibility
--       rule as the site_visits RLS policy; the public function is a thin INVOKER wrapper.
--
--   send_visit_measurements(site_visit_id) -> {quote_id, quote_number, lines_added, already_sent}
--       Installer measurements straight into the linked quote's lines (creates the quote at the
--       visit's branch when there is none), like measurements_to_quote() but safe to press twice:
--       an opening that is already on the quote with the same label, product, finish, size and
--       quantity is not added again. Nothing on the quote is ever deleted or re-priced here.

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
  if p_date < app.jm_today() then
    raise exception 'Please choose today or a later date.' using errcode = '22023';
  end if;
  if extract(isodow from p_date) = 7 then
    raise exception 'We don''t do visits on Sundays, please pick another day.' using errcode = '22023';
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
  'Schedule a site-visit request as a confirmed visit at the request''s branch (today or later, never Sunday). SECURITY INVOKER: RLS applies. Safe to press twice.';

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
  v_src public.quote_source;
  v_name text; v_phone text; v_email text;
  v_pos int; n int; total int;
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
  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, finish,
                                  width_in, height_in, quantity, unit_price, size_to_confirm, price_note)
  select q.id, v_pos + row_number() over (order by m.position, m.created_at), p.id, p.slug,
         coalesce(p.name, m.label), p.category, p.material, m.finish, m.width_in, m.height_in, m.quantity,
         case when p.size_mode = 'fixed' then p.sell_price end,
         m.width_in is null or m.height_in is null, 'Measured: ' || m.label
  from public.visit_measurements m
  left join public.products p on p.id = m.product_id
  where m.site_visit_id = v.id
    and not exists (
      select 1 from public.quote_lines l
       where l.quote_id = q.id
         and l.price_note = 'Measured: ' || m.label
         and l.product_id is not distinct from m.product_id
         and l.finish is not distinct from m.finish
         and l.width_in is not distinct from m.width_in
         and l.height_in is not distinct from m.height_in
         and l.quantity = m.quantity);
  get diagnostics n = row_count;
  if n > 0 and q.status in ('new', 'measuring') then update public.quotes set status = 'pricing' where id = q.id; end if;
  return jsonb_build_object('quote_id', q.id, 'quote_number', q.number, 'lines_added', n, 'already_sent', total - n);
end $$;

create or replace function public.send_visit_measurements(p_site_visit_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$
  select app.send_visit_measurements(p_site_visit_id)
$$;

comment on function public.send_visit_measurements(uuid) is
  'Installer measurements -> the visit''s quote lines (creates the quote if needed). Safe to press twice: openings already on the quote are skipped.';

-- ---------------------------------------------------------------------------
revoke execute on function public.schedule_visit_request(uuid, date, public.visit_slot, uuid, text, text) from public, anon;
revoke execute on function public.visit_contacts(uuid[]) from public, anon;
revoke execute on function public.send_visit_measurements(uuid) from public, anon;
revoke execute on function app.visit_contacts(uuid[]) from public, anon;
revoke execute on function app.send_visit_measurements(uuid) from public, anon;
grant execute on function public.schedule_visit_request(uuid, date, public.visit_slot, uuid, text, text) to authenticated, service_role;
grant execute on function public.visit_contacts(uuid[]) to authenticated, service_role;
grant execute on function public.send_visit_measurements(uuid) to authenticated, service_role;
grant execute on function app.visit_contacts(uuid[]) to authenticated, service_role;
grant execute on function app.send_visit_measurements(uuid) to authenticated, service_role;
