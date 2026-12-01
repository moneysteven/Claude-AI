-- 20261201000800_public_rpcs.sql
-- The ONLY things the public website (anon key) can call. Anonymous visitors have no table
-- access at all; these functions validate everything and write/read on their behalf.
--   submit_quote(payload)        estimator "Send quote request" -> quote + lines (prices taken from the database)
--   submit_site_visit(payload)   "Book a free site visit" -> site_visit_request
--   log_site_event(name, props)  anonymous events (whitelisted names, personal-looking data stripped)
--   public_products()            the catalogue as the website needs it (no costs)
--   public_branches()            branch details + effective opening hours
--   public_settings()            business details, hours, finishes, WhatsApp (NULL until set)
-- Each public.* function is a thin SECURITY INVOKER wrapper around a SECURITY DEFINER
-- function in the private "app" schema (fixed empty search_path), so the API never exposes a
-- definer function directly.
--
-- Rate limits (one script must not be able to block real customers):
--   * 5 website quotes / 5 visit requests per phone number per hour
--   * 10 per visitor per hour, keyed by a salted, daily-rotating hash of the visitor's IP
--     address (the IP itself is never stored; hits are kept for one day). The address is
--     taken ONLY from cf-connecting-ip, which the hosted Supabase gateway (Cloudflare) sets
--     and a visitor cannot forge; x-forwarded-for / x-real-ip are never used (their first hop
--     is whatever the caller sends). IPv6 visitors are keyed by their /64 network, since one
--     household or phone gets a whole /64. Locally there is no gateway: the header is
--     whatever the caller sends (or nothing), so this limit has NO effect in local development.
--   * a burst of more than 30 in 10 minutes, or more than 300 in an hour, is still SAVED but
--     marked bulk_flagged so staff check it before calling. Nobody with a gateway address is
--     refused because of other people's traffic. Above 300 in an hour, only requests that
--     arrive WITHOUT a gateway address (which cannot be limited per visitor) are refused.
-- Each check takes an advisory lock first, so simultaneous requests cannot slip past a limit.
-- An existing customer (same phone) is linked to the new request only if they belong to the
-- chosen branch or to no branch; otherwise the request keeps the name and phone as typed and
-- the owner / a manager links it on purpose. (Linking would show another branch's customer,
-- with their email, notes and addresses, to whoever knows their phone number.)

-- Safe parsers (bad input -> NULL instead of an error)
create or replace function app.try_numeric(t text) returns numeric
language plpgsql immutable set search_path = '' as $$
begin
  return nullif(btrim(t), '')::numeric;
exception when others then
  return null;
end $$;

create or replace function app.try_date(t text) returns date
language plpgsql immutable set search_path = '' as $$
begin
  if t is null or t !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return t::date;
exception when others then
  return null;
end $$;

create or replace function app.reject(msg text) returns void
language plpgsql volatile set search_path = '' as $$
begin
  raise exception '%', msg using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Per-visitor rate limiting (private schema: not reachable through the API)
create table app.instance_secret (
  id int primary key default 1 check (id = 1),
  salt bytea not null default extensions.gen_random_bytes(32)
);
insert into app.instance_secret (id) values (1);
revoke all on app.instance_secret from public, anon, authenticated;

create table app.rate_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  key text not null,
  at timestamptz not null default now()
);
create index rate_hits_bucket_key_at_idx on app.rate_hits (bucket, key, at desc);
create index rate_hits_at_idx on app.rate_hits (at);
revoke all on app.rate_hits from public, anon, authenticated;

-- Anonymous key for this request's visitor: HMAC-SHA256(secret salt, Jamaica date + IP, or
-- the /64 network for IPv6). Only the gateway-set cf-connecting-ip is trusted. NULL if unknown.
create or replace function app.client_key() returns text
language plpgsql stable security definer set search_path = '' as $$
declare h jsonb; v_ip inet; v_id text;
begin
  begin
    h := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
    v_ip := nullif(btrim(h ->> 'cf-connecting-ip'), '')::inet;
  exception when others then
    return null;
  end;
  if v_ip is null then return null; end if;
  v_id := case when family(v_ip) = 6 then host(network(set_masklen(v_ip, 64))) || '/64' else host(v_ip) end;
  return encode(extensions.hmac(convert_to(app.jm_today()::text || '|' || v_id, 'UTF8'),
                                (select s.salt from app.instance_secret s where s.id = 1), 'sha256'), 'hex');
end $$;

-- The customer to link a website request to: the existing one with this phone number if they
-- belong to p_branch or to no branch (their email is filled in if it was missing), a new
-- customer at p_branch if there is none, or NULL if the number belongs to another branch's
-- customer (the request then keeps only the name and phone as typed).
create or replace function app.website_customer(p_phone text, p_name text, p_email text, p_branch uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_branch uuid;
begin
  insert into public.customers (phone, name, email, branch_id) values (p_phone, p_name, p_email, p_branch)
  on conflict (phone) do nothing
  returning id into v_id;
  if v_id is not null then return v_id; end if;
  select c.id, c.branch_id into v_id, v_branch from public.customers c where c.phone = p_phone for update;
  if v_branch is not null and v_branch <> p_branch then return null; end if;
  update public.customers c set email = coalesce(c.email, p_email), updated_at = now() where c.id = v_id;
  return v_id;
end $$;

-- true = this visitor already made p_limit requests of this kind within p_window (refuse);
-- false = allowed, and the request is counted (the count rolls back if the request fails).
create or replace function app.client_over_limit(p_bucket text, p_limit int, p_window interval) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare k text := app.client_key(); n int;
begin
  if k is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('rl:' || p_bucket || ':' || k, 0));
  delete from app.rate_hits where at < now() - interval '1 day';
  select count(*) into n from app.rate_hits h where h.bucket = p_bucket and h.key = k and h.at > now() - p_window;
  if n >= p_limit then return true; end if;
  insert into app.rate_hits (bucket, key) values (p_bucket, k);
  return false;
end $$;

-- ---------------------------------------------------------------------------
create or replace function app.submit_quote(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_phone text;
  v_email text;
  v_notes text;
  v_branch public.branches;
  v_lines jsonb;
  l jsonb;
  pr public.products;
  v_key text;
  v_w numeric;
  v_h numeric;
  v_qty numeric;
  v_finish text;
  v_model text;
  v_stc boolean;
  v_clean jsonb := '[]'::jsonb;
  v_photo text;
  v_cust uuid;
  q public.quotes;
  v_bulk boolean;
  v_hour bigint;
begin
  if jsonb_typeof(payload) is distinct from 'object' then perform app.reject('Something went wrong. Please try again.'); end if;

  -- Honeypot: a hidden field people never fill in. Bots get a normal-looking reply; nothing is stored.
  -- The fake number is the next real one (peeked, not used up), so it cannot be told apart.
  if nullif(btrim(coalesce(payload ->> 'honeypot', '')), '') is not null then
    return jsonb_build_object('ok', true, 'quote_number', app.doc_number('HS-Q-',
      (select case when sq.is_called then sq.last_value + 1 else sq.last_value end from public.quote_number_seq sq)));
  end if;

  v_lines := coalesce(payload -> 'lines', payload -> 'items');
  if jsonb_typeof(v_lines) is distinct from 'array' or jsonb_array_length(v_lines) = 0 then
    perform app.reject('Your quote is empty. Add at least one item first.');
  end if;
  if jsonb_array_length(v_lines) > 50 then perform app.reject('Your quote has too many items. Please call your branch.'); end if;

  select b.* into v_branch from public.branches b
   where b.active and (b.slug = payload ->> 'branch' or lower(b.name) = lower(btrim(payload ->> 'branch')));
  if v_branch.id is null then perform app.reject('Choose your nearest branch.'); end if;

  v_name := btrim(regexp_replace(coalesce(payload ->> 'name', ''), '\s+', ' ', 'g'));
  if length(v_name) < 2 or length(v_name) > 80 then perform app.reject('Enter your name.'); end if;

  v_phone := app.normalise_phone(payload ->> 'phone');
  if v_phone is null or length(payload ->> 'phone') > 20 then perform app.reject('Enter a phone number we can call.'); end if;

  v_email := nullif(lower(btrim(coalesce(payload ->> 'email', ''))), '');
  if v_email is not null and (length(v_email) > 120 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    perform app.reject('Check your email address, or leave it blank.');
  end if;

  v_notes := nullif(btrim(coalesce(payload ->> 'notes', '')), '');
  if length(v_notes) > 1000 then perform app.reject('Your notes are too long (1000 characters at most).'); end if;

  -- Rate limits (see the top of this file)
  perform pg_advisory_xact_lock(hashtextextended('rl:quote:phone:' || v_phone, 0));
  if (select count(*) from public.quotes x
       where x.customer_phone = v_phone and x.source = 'website' and x.created_at > now() - interval '1 hour') >= 5 then
    perform app.reject('You have sent several quote requests in the last hour. Please call your branch instead.');
  end if;
  if app.client_over_limit('quote', 10, interval '1 hour') then
    perform app.reject('You have sent several quote requests in the last hour. Please call your branch instead.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('rl:quote:global', 0));
  v_hour := (select count(*) from public.quotes x where x.source = 'website' and x.created_at > now() - interval '1 hour');
  if v_hour >= 300 and app.client_key() is null then
    perform app.reject('We are receiving a lot of requests right now. Please try again in a few minutes or call your branch.');
  end if;
  v_bulk := v_hour >= 300
            or (select count(*) from public.quotes x where x.source = 'website' and x.created_at > now() - interval '10 minutes') >= 30;

  -- Lines: product, material, size and price come from the DATABASE, never from the browser.
  for l in select * from jsonb_array_elements(v_lines) loop
    if jsonb_typeof(l) <> 'object' then perform app.reject('Something went wrong. Please try again.'); end if;
    pr := null;
    v_key := nullif(btrim(coalesce(l ->> 'product', l ->> 'productId', l ->> 'product_slug', '')), '');
    if v_key is not null then
      select p.* into pr from public.products p where p.slug = v_key and p.active and p.show_on_website;
    elsif nullif(btrim(coalesce(l ->> 'name', l ->> 'product_name', '')), '') is not null then
      select p.* into pr from public.products p
       where p.active and p.show_on_website
         and lower(p.name) = lower(btrim(coalesce(l ->> 'name', l ->> 'product_name')))
         and (nullif(l ->> 'material', '') is null or lower(coalesce(p.material, '')) = lower(l ->> 'material'))
       order by p.sort_order limit 1;
    end if;
    if pr.id is null then
      perform app.reject('One of the items in your quote is no longer available. Please remove it and try again.');
    end if;

    v_finish := nullif(btrim(coalesce(l ->> 'finish', '')), '');
    if v_finish is not null and not (v_finish = any (pr.finishes_allowed)) then
      perform app.reject(format('The %s finish is not available for %s.', v_finish, pr.name));
    end if;
    v_model := left(nullif(btrim(coalesce(l ->> 'model', '')), ''), 80);

    v_qty := app.try_numeric(coalesce(l ->> 'quantity', l ->> 'qty', '1'));
    if v_qty is null or v_qty <> trunc(v_qty) or v_qty < 1 or v_qty > 99 then
      perform app.reject('Enter a quantity between 1 and 99.');
    end if;

    if pr.size_mode = 'fixed' then
      v_w := pr.fixed_width_in;
      v_h := pr.fixed_height_in;
    else
      v_w := app.try_numeric(coalesce(l ->> 'width_in', l ->> 'w'));
      v_h := app.try_numeric(coalesce(l ->> 'height_in', l ->> 'h'));
      if v_w is not null and v_h is not null then
        if v_w < 12 or v_w > 240 then perform app.reject('Enter a width between 12 and 240 inches.'); end if;
        if v_h < 12 or v_h > 192 then perform app.reject('Enter a height between 12 and 192 inches.'); end if;
        v_w := round(v_w, 2);
        v_h := round(v_h, 2);
      else
        v_w := null;
        v_h := null;
      end if;
    end if;
    v_stc := v_w is null or v_h is null
             or coalesce(app.try_numeric(case lower(coalesce(l ->> 'size_to_confirm', l ->> 'sizeToConfirm', '')) when 'true' then '1' else '0' end), 0) = 1;

    v_clean := v_clean || jsonb_build_object(
      'product_id', pr.id, 'slug', pr.slug, 'name', pr.name, 'category', pr.category, 'material', pr.material,
      'model', v_model, 'finish', v_finish, 'w', v_w, 'h', v_h, 'qty', v_qty::int, 'price', pr.sell_price, 'stc', v_stc);
  end loop;

  -- Optional photo of the opening: must already be uploaded to quote-photos under incoming/.
  v_photo := nullif(btrim(coalesce(payload ->> 'photo_path', '')), '');
  if v_photo is not null then
    -- same rule as the storage upload policy: incoming/<name>.jpg|jpeg|png|webp|heic|heif
    if length(v_photo) > 300 or v_photo !~* '^incoming/[A-Za-z0-9][A-Za-z0-9._-]*\.(jpe?g|png|webp|heic|heif)$' or v_photo like '%..%' then
      perform app.reject('Photos must be an image up to 10 MB.');
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'quote-photos' and o.name = v_photo) then
      perform app.reject('We could not find your photo. Please choose it again.');
    end if;
    if exists (select 1 from public.quotes x where x.photo_path = v_photo) then
      perform app.reject('We could not find your photo. Please choose it again.');
    end if;
  end if;

  v_cust := app.website_customer(v_phone, v_name, v_email, v_branch.id);

  insert into public.quotes (branch_id, customer_id, status, source, customer_name, customer_phone, customer_email, notes, photo_path, bulk_flagged)
  values (v_branch.id, v_cust, 'new', 'website', v_name, v_phone, v_email, v_notes, v_photo, v_bulk)
  returning * into q;

  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, model, finish,
                                  width_in, height_in, quantity, unit_price, size_to_confirm)
  select q.id, x.ord, (x.v ->> 'product_id')::uuid, x.v ->> 'slug', x.v ->> 'name', (x.v ->> 'category')::public.product_category,
         x.v ->> 'material', x.v ->> 'model', x.v ->> 'finish', (x.v ->> 'w')::numeric, (x.v ->> 'h')::numeric,
         (x.v ->> 'qty')::int, (x.v ->> 'price')::numeric, (x.v ->> 'stc')::boolean
  from jsonb_array_elements(v_clean) with ordinality as x(v, ord);

  return jsonb_build_object('ok', true, 'quote_number', q.number);
end $$;

-- ---------------------------------------------------------------------------
create or replace function app.submit_site_visit(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_phone text;
  v_branch public.branches;
  v_date date;
  v_slot public.visit_slot;
  v_hours jsonb;
  v_dow int;
  v_needs text[];
  v_notes text;
  v_cust uuid;
  v_bulk boolean;
  v_hour bigint;
  k_days constant text[] := array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  k_names constant text[] := array['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
begin
  if jsonb_typeof(payload) is distinct from 'object' then perform app.reject('Something went wrong. Please try again.'); end if;
  if nullif(btrim(coalesce(payload ->> 'honeypot', '')), '') is not null then
    return jsonb_build_object('ok', true);
  end if;

  v_name := btrim(regexp_replace(coalesce(payload ->> 'name', ''), '\s+', ' ', 'g'));
  v_phone := app.normalise_phone(payload ->> 'phone');
  select b.* into v_branch from public.branches b
   where b.active and (b.slug = payload ->> 'branch' or lower(b.name) = lower(btrim(payload ->> 'branch')));
  v_date := app.try_date(coalesce(payload ->> 'preferred_date', payload ->> 'date'));
  if length(v_name) < 1 or length(v_name) > 80 or v_branch.id is null or v_date is null then
    perform app.reject('Please fill in your name, phone, branch and a preferred date.');
  end if;
  if v_phone is null or length(payload ->> 'phone') > 20 then perform app.reject('Enter a phone number we can call.'); end if;

  -- Same messages as the website form.
  if v_date < app.jm_today() then perform app.reject('Please choose today or a later date.'); end if;
  if v_date > (app.jm_today() + interval '6 months')::date then perform app.reject('Please choose a date in the next 6 months.'); end if;
  select coalesce(v_branch.hours, s.hours) into v_hours from public.settings s where s.id = 1;
  v_dow := extract(dow from v_date)::int;
  if v_hours is null and v_dow = 0
     or v_hours is not null and coalesce(jsonb_typeof(v_hours -> k_days[v_dow + 1]), 'null') = 'null' then
    perform app.reject(format('We don''t do visits on %ss, please pick another day.', k_names[v_dow + 1]));
  end if;

  v_slot := case lower(btrim(coalesce(payload ->> 'slot', payload ->> 'time', '')))
              when 'morning' then 'morning'::public.visit_slot
              when 'afternoon' then 'afternoon'::public.visit_slot end;
  if v_slot is null then perform app.reject('Please choose morning or afternoon.'); end if;

  -- needs: the website's ids or labels -> ids (unknown values are ignored). Accepts a JSON
  -- array, or the booking form's own comma-joined string ("Windows, Showers & glass"); no
  -- label contains a comma, so splitting on commas is safe.
  select coalesce(array_agg(distinct m.id order by m.id), '{}') into v_needs
  from (select n from jsonb_array_elements_text(case when jsonb_typeof(payload -> 'needs') = 'array' then payload -> 'needs' else '[]'::jsonb end) n
        union all
        select n from regexp_split_to_table(case when jsonb_typeof(payload -> 'needs') = 'string' then left(payload ->> 'needs', 500) end, '\s*,\s*') n) x
  join (values ('windows', 'Windows'), ('doors', 'Doors'), ('showers', 'Showers & glass'),
               ('railings', 'Railings'), ('blinds', 'Blinds'), ('commercial', 'Commercial')) m(id, label)
    on lower(btrim(x.n)) in (m.id, lower(m.label));

  v_notes := nullif(btrim(coalesce(payload ->> 'notes', '')), '');
  if length(v_notes) > 1000 then perform app.reject('Your notes are too long (1000 characters at most).'); end if;

  perform pg_advisory_xact_lock(hashtextextended('rl:visit:phone:' || v_phone, 0));
  if (select count(*) from public.site_visit_requests r
       where r.phone = v_phone and r.source = 'website' and r.created_at > now() - interval '1 hour') >= 5 then
    perform app.reject('You have sent several visit requests in the last hour. Please call your branch instead.');
  end if;
  if app.client_over_limit('visit', 10, interval '1 hour') then
    perform app.reject('You have sent several visit requests in the last hour. Please call your branch instead.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('rl:visit:global', 0));
  v_hour := (select count(*) from public.site_visit_requests r where r.source = 'website' and r.created_at > now() - interval '1 hour');
  if v_hour >= 300 and app.client_key() is null then
    perform app.reject('We are receiving a lot of requests right now. Please try again in a few minutes or call your branch.');
  end if;
  v_bulk := v_hour >= 300
            or (select count(*) from public.site_visit_requests r where r.source = 'website' and r.created_at > now() - interval '10 minutes') >= 30;

  v_cust := app.website_customer(v_phone, v_name, null, v_branch.id);

  insert into public.site_visit_requests (branch_id, customer_id, name, phone, preferred_date, slot, needs, notes, status, source, bulk_flagged)
  values (v_branch.id, v_cust, v_name, v_phone, v_date, v_slot, v_needs, v_notes, 'new', 'website', v_bulk);

  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------
-- Anonymous events. Returns true if stored, false if ignored (unknown name, over a limit, too big).
create or replace function app.log_site_event(p_name text, p_props jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_props jsonb := '{}'::jsonb;
  v_sid uuid;
  v_branch text;
  r record;
  n int := 0;
begin
  if p_name is null or p_name not in (
    'page_view', 'product_viewed', 'category_filter', 'finish_picked', 'add_to_quote', 'estimator_step',
    'estimator_abandoned', 'quote_sent', 'visit_booked', 'call_tapped', 'directions_tapped', 'use_my_location',
    'whatsapp_tapped', 'instagram_tapped') then
    return false;
  end if;

  if jsonb_typeof(p_props) = 'object' then
    if (p_props ->> 'sid') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      v_sid := (p_props ->> 'sid')::uuid;
    end if;
    for r in select key, value from jsonb_each(p_props) loop
      exit when n >= 20;
      continue when r.key = 'sid' or length(r.key) > 40 or r.key !~ '^[A-Za-z0-9_]+$';
      -- drop anything that could identify a person
      continue when r.key ~* '(name|phone|tel|mobile|cell|email|mail|addr|street|note|message|comment|contact|ip|lat|lng|lon|geo|location|coord|user|customer|whatsapp_number|dob|birth|trn|id_number)';
      continue when jsonb_typeof(r.value) not in ('string', 'number', 'boolean');
      if jsonb_typeof(r.value) = 'string' then
        continue when length(r.value #>> '{}') > 120
                   or (r.value #>> '{}') ~ '@'
                   -- a phone number anywhere in the text (7+ digits once spaces, dots, dashes,
                   -- brackets and plus signs are removed), e.g. 'call 876 555 1234'
                   or regexp_replace(r.value #>> '{}', '[\s().+-]', '', 'g') ~ '[0-9]{7,}';
      end if;
      v_props := v_props || jsonb_build_object(r.key, r.value);
      n := n + 1;
    end loop;
  end if;
  if octet_length(v_props::text) > 2048 then return false; end if;

  select b.slug into v_branch from public.branches b where b.slug = v_props ->> 'branch';

  -- Rate limits: per browser session (locked, so a burst cannot slip past it), and overall
  -- (approximate; over-limit events are simply dropped).
  if v_sid is not null then
    perform pg_advisory_xact_lock(hashtextextended('rl:event:' || v_sid::text, 0));
    if (select count(*) from public.site_events e where e.session_id = v_sid and e.created_at > now() - interval '1 minute') >= 60 then
      return false;
    end if;
  end if;
  if (select count(*) from public.site_events e where e.created_at > now() - interval '1 minute') >= 300 then
    return false;
  end if;

  insert into public.site_events (name, props, branch_slug, session_id) values (p_name, v_props, v_branch, v_sid);
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- Read-only views for the website
create or replace function app.public_products()
returns table (slug text, category public.product_category, material text, name text, spec text, finishes_allowed text[],
               finish_kind text, size_mode public.size_mode, fixed_width_in numeric, fixed_height_in numeric,
               sell_price numeric, price_source_note text, image_path text, sort_order int)
language sql stable security definer set search_path = '' as $$
  select p.slug, p.category, p.material, p.name, p.spec, p.finishes_allowed, p.finish_kind, p.size_mode,
         p.fixed_width_in, p.fixed_height_in, p.sell_price, p.price_source_note, p.image_path, p.sort_order
  from public.products p
  where p.active and p.show_on_website
  order by p.sort_order, p.name
$$;

create or replace function app.public_branches()
returns table (slug text, name text, address text, parish text, phones text[], fax text, email text, lat numeric, lng numeric,
               location_approximate boolean, hours jsonb, sort_order int)
language sql stable security definer set search_path = '' as $$
  select b.slug, b.name, b.address, b.parish, b.phones, b.fax, b.email, b.lat, b.lng, b.location_approximate,
         coalesce(b.hours, s.hours), b.sort_order
  from public.branches b left join public.settings s on s.id = 1
  where b.active
  order by b.sort_order, b.name
$$;

create or replace function app.public_settings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'business_name', s.business_name, 'legal_name', s.legal_name, 'tagline', s.tagline, 'strapline', s.strapline,
    'founded_year', s.founded_year, 'mission', s.mission, 'vision', s.vision, 'email', s.email, 'whatsapp', s.whatsapp,
    'instagram_url', s.instagram_url, 'facebook_url', s.facebook_url, 'findyello_url', s.findyello_url,
    'timezone', s.timezone, 'currency', s.currency, 'hours', s.hours, 'price_source', s.price_source,
    'also_stocks', s.also_stocks, 'finishes', s.finishes,
    'reviews_permission', s.reviews_permission)  -- NULL/false = keep reviews hidden [Owner to fill in]
  from public.settings s where s.id = 1
$$;

-- Public API wrappers (SECURITY INVOKER; the app.* functions above do the work)
create or replace function public.submit_quote(payload jsonb) returns jsonb
  language sql security invoker set search_path = '' as $$ select app.submit_quote(payload) $$;
create or replace function public.submit_site_visit(payload jsonb) returns jsonb
  language sql security invoker set search_path = '' as $$ select app.submit_site_visit(payload) $$;
create or replace function public.log_site_event(name text, props jsonb default '{}'::jsonb) returns boolean
  language sql security invoker set search_path = '' as $$ select app.log_site_event(name, props) $$;
create or replace function public.public_products()
returns table (slug text, category public.product_category, material text, name text, spec text, finishes_allowed text[],
               finish_kind text, size_mode public.size_mode, fixed_width_in numeric, fixed_height_in numeric,
               sell_price numeric, price_source_note text, image_path text, sort_order int)
  language sql stable security invoker set search_path = '' as $$ select * from app.public_products() $$;
create or replace function public.public_branches()
returns table (slug text, name text, address text, parish text, phones text[], fax text, email text, lat numeric, lng numeric,
               location_approximate boolean, hours jsonb, sort_order int)
  language sql stable security invoker set search_path = '' as $$ select * from app.public_branches() $$;
create or replace function public.public_settings() returns jsonb
  language sql stable security invoker set search_path = '' as $$ select app.public_settings() $$;

revoke execute on function
  public.submit_quote(jsonb), public.submit_site_visit(jsonb), public.log_site_event(text, jsonb),
  public.public_products(), public.public_branches(), public.public_settings() from public;
grant execute on function
  public.submit_quote(jsonb), public.submit_site_visit(jsonb), public.log_site_event(text, jsonb),
  public.public_products(), public.public_branches(), public.public_settings()
to anon, authenticated, service_role;
grant execute on function
  app.submit_quote(jsonb), app.submit_site_visit(jsonb), app.log_site_event(text, jsonb),
  app.public_products(), app.public_branches(), app.public_settings(),
  app.try_numeric(text), app.try_date(text), app.reject(text), app.client_key(), app.client_over_limit(text, int, interval)
to anon, authenticated, service_role;
-- only called from inside the definer functions above
revoke execute on function app.website_customer(text, text, text, uuid) from public, anon, authenticated;
