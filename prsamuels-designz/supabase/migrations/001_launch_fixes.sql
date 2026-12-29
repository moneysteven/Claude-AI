-- PRSamuels Designz: launch fixes. Run this ONCE on the live project, after setup.sql.
-- Supabase > SQL Editor > New query > paste all of this > Run.
--
-- It only adds columns, tables and rules. No chart, order, request or setting is
-- deleted or rewritten. Everything runs as one step: if any line fails, nothing changes.
-- Do NOT run setup.sql again afterwards: it would bring the old rules back.

begin;

-- ---------- New columns (existing rows keep everything they have) ----------
do $$ declare t text; begin
  foreach t in array array['orders', 'requests'] loop
    execute format('alter table public.%I add column if not exists request_key uuid', t);            -- the one-time id each checkout sends
    execute format('alter table public.%I add column if not exists accepted jsonb', t);              -- which terms were agreed to, and when
    execute format('alter table public.%I add column if not exists erased_at timestamptz', t);       -- when personal details were removed
    execute format('alter table public.%I add column if not exists updated_at timestamptz not null default now()', t);
    execute format('create unique index if not exists %I on public.%I (request_key)', t || '_request_key', t);
    execute format('create index if not exists %I on public.%I (updated_at desc)', t || '_updated', t);
  end loop; end $$;

create or replace function public.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists touch on public.orders;   create trigger touch before update on public.orders for each row execute function public.touch();
drop trigger if exists touch on public.requests; create trigger touch before update on public.requests for each row execute function public.touch();

-- ---------- Private tables. Row-level security is on and there are no policies:
-- nobody can read them through the website or the dashboard. ----------
create table if not exists public.attempts (id bigint generated always as identity primary key, kind text not null, who text, about text, at timestamptz not null default now());
create index if not exists attempts_at on public.attempts (at);
create table if not exists public.human_passes (id uuid primary key default gen_random_uuid(), expires_at timestamptz not null default now() + interval '10 minutes');
create table if not exists public.visitor_salt (id boolean primary key default true check (id), salt text not null default gen_random_uuid()::text || gen_random_uuid()::text);
insert into public.visitor_salt default values on conflict do nothing;
do $$ declare t text; begin
  foreach t in array array['attempts', 'human_passes', 'visitor_salt'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop; end $$;
grant select, insert, delete on public.human_passes to service_role; -- only the human-check function writes here

-- ---------- Helpers ----------
-- A scrambled form of the visitor's internet address, used only for limits and
-- kept for a day at most. The address itself is never stored.
create or replace function public.visitor() returns text language plpgsql stable security definer set search_path = '' as $$
declare h jsonb := nullif(current_setting('request.headers', true), '')::jsonb; ip text; begin
  ip := nullif(trim(coalesce(h ->> 'cf-connecting-ip', split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1))), '');
  if ip is null then return null; end if;
  -- One household on IPv6 has many addresses: count its network as one visitor.
  if position(':' in ip) > 0 then begin ip := host(network(set_masklen(ip::inet, 64))); exception when others then null; end; end if;
  return encode(sha256(convert_to(ip || (select salt from public.visitor_salt), 'UTF8')), 'hex'); end $$;

-- 8 characters after PRS-. Older 4-character references keep working.
create or replace function public.new_reference() returns text language plpgsql volatile set search_path = '' as $$
declare letters text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; ref text; raw bytea; i int; begin
  loop
    raw := decode(replace(gen_random_uuid()::text, '-', ''), 'hex'); ref := 'PRS-';
    foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop ref := ref || substr(letters, get_byte(raw, i) % 31 + 1, 1); end loop; -- bytes 6 and 8 of a uuid are not random
    exit when not exists (select 1 from public.orders where reference = ref) and not exists (select 1 from public.requests where reference = ref);
  end loop;
  return ref; end $$;

create or replace function public.check_customer(c jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare n text := trim(coalesce(c ->> 'name', '')); p text := trim(coalesce(c ->> 'phone', '')); e text := trim(coalesce(c ->> 'email', '')); begin
  if length(n) not between 2 and 100 then raise exception 'Please enter your name.'; end if;
  -- Jamaica and the rest of the +1 area: ten digits. Anywhere else: a + and the country code.
  if length(p) > 30 or not (case when p ~ '^\+' and p !~ '^\+\s*1' then regexp_replace(p, '\D', '', 'g') ~ '^[2-9]\d{7,14}$' else public.phone_key(p) ~ '^[2-9]\d{2}[2-9]\d{6}$' end) then
    raise exception 'Please enter the full phone number with area code, for example 876-555-0142.'; end if;
  if e <> '' and (length(e) > 200 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'Please check your email address.'; end if;
  return jsonb_build_object('name', n, 'phone', p, 'email', e); end $$;

-- Limits are per visitor. A flood makes them tighter for each visitor, but one
-- person can never close the shop for everyone else.
create or replace function public.check_pace(phone text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare me text := public.visitor(); num text := public.phone_key(phone); mine int; same int; everyone int; begin
  delete from public.attempts where at < now() - interval '1 day';
  select count(*) filter (where a.who = me), count(*) filter (where a.about = encode(sha256(convert_to(num || (select salt from public.visitor_salt), 'UTF8')), 'hex')), count(*) into mine, same, everyone
    from public.attempts a where a.kind = 'send' and a.at > now() - interval '1 hour';
  if mine >= (case when everyone >= 200 then 4 else 15 end) or same >= 15 then raise exception 'Too many orders in a short time. Please call PRSamuels Designz.'; end if;
  insert into public.attempts (kind, who, about) values ('send', me, encode(sha256(convert_to(num || (select salt from public.visitor_salt), 'UTF8')), 'hex')); end $$;

-- The checks every order and request goes through first.
create or replace function public.check_sender(s jsonb, agreed jsonb, trap text, pass uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_variable
declare now_version text := nullif(s #>> '{legal,version}', ''); theirs text := trim(coalesce(agreed ->> 'version', '')); begin
  if coalesce(trap, '') <> '' then raise exception 'This could not be sent. Please call PRSamuels Designz.'; end if;
  if coalesce((s #>> '{orders,paused}')::boolean, false) then raise exception '%', coalesce(nullif(s #>> '{orders,message}', ''), 'New orders are paused for now. Please check back soon.'); end if;
  if (agreed ->> 'adult') is distinct from 'true' or theirs !~ '^[0-9A-Za-z.:-]{1,40}$' then raise exception 'Please confirm that you are 18 or older and agree to the terms.'; end if;
  if now_version is not null and now_version <> theirs then raise exception 'Our terms were updated while this page was open. Please read them and tick the box again.' using hint = 'terms'; end if;
  if coalesce(s #>> '{security,turnstile}', '') <> '' then
    delete from public.human_passes h where h.expires_at < now();
    delete from public.human_passes h where h.id = pass;
    if not found then raise exception 'Please complete the "I am human" check, then try again.' using hint = 'human'; end if;
  end if;
  return jsonb_build_object('version', theirs, 'adult', true, 'at', now()); end $$;

-- The same rule the shop uses: samples, sold-out and hidden charts can't be
-- ordered, nor charts whose every grade or subject is hidden.
create or replace function public.can_order(p public.products) returns boolean language sql stable security definer set search_path = '' as $$
  select p.status not in ('soldout', 'hidden') and not p.sample and (cardinality(p.grades) = 0 or exists (
    select 1 from public.grades g where g.id = any (p.grades) and not g.hidden and (coalesce(p.subject, '') = '' or exists (
      select 1 from public.subjects x where x.grade = g.id and x.slug = p.subject and not x.hidden)))) $$;

-- What a customer may see of an order: never the private note. Bank details come
-- along only once the owner has confirmed it, the total is known and it is unpaid.
create or replace function public.order_view(o public.orders) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare fee int := public.amount(o.delivery -> 'fee'); total int := o.subtotal + fee + o.extra; bank jsonb; begin
  if total is not null and o.paid_at is null and o.status in ('confirmed', 'preparing', 'sent', 'completed') then
    select data into bank from public.bank_details where coalesce(data ->> 'accountNumber', '') <> ''; end if;
  return jsonb_build_object('reference', o.reference, 'status', o.status, 'customer', o.customer, 'delivery', o.delivery, 'items', o.items, 'subtotal', o.subtotal,
    'extra', o.extra, 'total', total, 'paidAt', o.paid_at, 'history', o.history, 'createdAt', o.created_at, 'bank', bank); end $$;

-- ---------- Place an order ----------
drop function if exists public.place_order(jsonb, jsonb, jsonb, int); -- the old way in, without the new checks
create or replace function public.place_order(customer jsonb, delivery jsonb, items jsonb, seen int, request_key uuid, agreed jsonb, trap text default '', pass uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare s jsonb; who jsonb; way jsonb; line jsonb; p public.products; b public.bundles; o public.orders; accepted jsonb;
  qty int; unit int; note text; id text; title text; inside jsonb; standard int; each int; lines jsonb := '[]'; subtotal bigint := 0; extra bigint := 0; begin
  if request_key is null then raise exception 'Please reload the page and try again.'; end if;
  -- Sent twice, for example after a dropped connection: hand back the order that was saved.
  select * into o from public.orders x where x.request_key = request_key;
  if found then return public.order_view(o); end if;
  select data into s from public.site_settings;
  accepted := public.check_sender(s, agreed, trap, pass);
  who := public.check_customer(customer);
  perform public.check_pace(who ->> 'phone');
  standard := coalesce(public.amount(s #> '{pricing,chart}'), 800);
  each := public.amount(s #> '{pricing,personalization}');
  select m into way from jsonb_array_elements(coalesce(s #> '{delivery,methods}',
    '[{"id":"knutsford","name":"Knutsford","needs":"parish"},{"id":"zipmail","name":"Zip Mail","needs":"address"},{"id":"pickup","name":"In-Person pick up","needs":"none"}]')) m
    where m ->> 'id' = delivery ->> 'method' and not coalesce((m ->> 'hidden')::boolean, false);
  if way is null then raise exception 'Choose a delivery method.'; end if;
  if way ->> 'needs' in ('parish', 'address') and length(trim(coalesce(delivery ->> 'parish', ''))) < 2 then raise exception 'Choose your parish.'; end if;
  if way ->> 'needs' = 'address' and length(trim(coalesce(delivery ->> 'address', ''))) < 5 then raise exception 'Enter your address.'; end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'Your cart is empty.'; end if;
  if jsonb_array_length(items) not between 1 and 100 then raise exception 'Your cart is empty.'; end if;

  for line in select * from jsonb_array_elements(items) loop
    id := line ->> 'id'; note := left(trim(coalesce(line ->> 'personalization', '')), 200); inside := null;
    if coalesce(line ->> 'qty', '') !~ '^[1-9]\d?$' then raise exception 'Choose a quantity from 1 to 99.'; end if;
    qty := (line ->> 'qty')::int;
    if id like 'bundle:%' then
      select * into b from public.bundles x where x.id = substr(line ->> 'id', 8) and x.published;
      if not found or b.sample or cardinality(b.products) = 0
        or exists (select 1 from unnest(b.products) c left join public.products x on x.id = c where x.id is null or not public.can_order(x)) then
        raise exception '% can''t be ordered right now. Please remove it from your cart.', coalesce(b.name, 'One of these bundles'); end if;
      select coalesce(b.price, sum(coalesce(x.price, standard))::int), jsonb_agg(x.title order by c.n) into unit, inside
        from unnest(b.products) with ordinality c (pid, n) join public.products x on x.id = c.pid;
      title := b.name; note := '';
    else
      select * into p from public.products x where x.id = line ->> 'id';
      if not found or not public.can_order(p) then raise exception '% can''t be ordered right now. Please remove it from your cart.', case when p.status = 'soldout' or p.sample then p.title else 'One of these charts' end; end if;
      unit := coalesce(p.price, standard); title := p.title;
      if not p.personalizable then note := ''; end if;
    end if;
    subtotal := subtotal + unit::bigint * qty;
    if note <> '' then extra := extra + each::bigint * qty; end if; -- stays unknown (null) until the owner sets a price
    lines := lines || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', id, 'title', title, 'qty', qty, 'unit', unit, 'personalization', note, 'inside', inside)));
  end loop;
  if subtotal > 100000000 then raise exception 'For an order this large, please call PRSamuels Designz.'; end if;
  if seen is distinct from subtotal::int then raise exception 'A price has changed since you opened this page. Please check the new total.' using hint = 'price'; end if;

  begin
    insert into public.orders (reference, customer, delivery, items, subtotal, extra, history, request_key, accepted) values (public.new_reference(), who,
      jsonb_build_object('method', way ->> 'id', 'name', way ->> 'name', 'fee', public.amount(way -> 'fee'), 'parish', left(trim(coalesce(delivery ->> 'parish', '')), 60), 'address', left(trim(coalesce(delivery ->> 'address', '')), 300), 'note', left(trim(coalesce(delivery ->> 'note', '')), 500)),
      lines, subtotal, extra, jsonb_build_array(jsonb_build_object('status', 'received', 'at', now())), request_key, accepted) returning * into o;
  exception when unique_violation then -- the same checkout arrived twice at the same moment
    select * into o from public.orders x where x.request_key = request_key;
    if not found then raise exception 'Please try again.'; end if;
  end;
  return public.order_view(o); end $$;

-- ---------- Look up one order. Wrong guesses are counted. ----------
create or replace function public.track_order(ref text, contact text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare o public.orders; me text := public.visitor(); key text := regexp_replace(regexp_replace(upper(coalesce(ref, '')), '[^A-Z0-9]', '', 'g'), '^PRS', ''); c text := trim(coalesce(contact, '')); ok boolean := false; begin
  if (select count(*) from public.attempts a where a.kind = 'track' and a.who = me and a.at > now() - interval '15 minutes') >= 10
    -- The short references of the first orders get a limit of their own, whoever is asking.
    or (length(key) = 4 and (select count(*) from public.attempts a where a.kind = 'track' and a.about = key and a.at > now() - interval '1 hour') >= 20) then
    raise exception 'Too many tries. Please wait 15 minutes, or call PRSamuels Designz.'; end if;
  select * into o from public.orders where reference = 'PRS-' || key;
  if found and o.erased_at is null then
    if position('@' in c) > 0 then ok := lower(c) = lower(coalesce(o.customer ->> 'email', ''));
    else ok := length(public.phone_key(c)) >= 7 and public.phone_key(c) = public.phone_key(o.customer ->> 'phone'); end if;
  end if;
  if ok then return public.order_view(o); end if;
  delete from public.attempts where at < now() - interval '1 day';
  insert into public.attempts (kind, who, about) values ('track', me, left(key, 12));
  return null; end $$;

-- ---------- Custom chart and school requests ----------
-- The request is saved first. When it comes with a picture, the answer carries
-- the one file name that may be uploaded for it, in the next 15 minutes.
drop function if exists public.place_request(text, jsonb, jsonb, text);
create or replace function public.place_request(kind text, customer jsonb, details jsonb, wants_picture boolean, request_key uuid, agreed jsonb, trap text default '', pass uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare s jsonb; who jsonb; accepted jsonb; r public.requests; file text; begin
  if request_key is null then raise exception 'Please reload the page and try again.'; end if;
  select * into r from public.requests x where x.request_key = request_key;
  if not found then
    select data into s from public.site_settings;
    accepted := public.check_sender(s, agreed, trap, pass);
    who := public.check_customer(customer);
    if kind is null or kind not in ('custom', 'school') then raise exception 'Unknown request.'; end if;
    if jsonb_typeof(details) is distinct from 'object' or length(details::text) > 6000 then raise exception 'That is a little too long. Please shorten your notes.'; end if;
    perform public.check_pace(who ->> 'phone');
    -- At most 30 pictures an hour altogether. After that, requests still arrive, without one.
    if wants_picture and (select count(*) from public.requests x where x.picture is not null and x.created_at > now() - interval '1 hour') < 30 then file := gen_random_uuid() || '.jpg'; end if;
    begin
      insert into public.requests (reference, kind, customer, details, picture, history, request_key, accepted) values (public.new_reference(), kind, who, details, file, jsonb_build_array(jsonb_build_object('status', 'received', 'at', now())), request_key, accepted) returning * into r;
    exception when unique_violation then
      select * into r from public.requests x where x.request_key = request_key;
      if not found then raise exception 'Please try again.'; end if;
    end;
  end if;
  return jsonb_build_object('reference', r.reference, 'status', r.status, 'upload', case when public.upload_open(r.picture) then r.picture end); end $$;

-- True only for a file name that belongs to a request made in the last 15 minutes.
-- A name can be used once: customers cannot replace or read a stored file.
create or replace function public.upload_open(file text) returns boolean language sql stable security definer set search_path = '' as
$$ select file is not null and exists (select 1 from public.requests r where r.picture = file and r.created_at > now() - interval '15 minutes') $$;

-- ---------- Who may call what ----------
revoke execute on function public.touch(), public.visitor(), public.new_reference(), public.check_customer(jsonb), public.check_pace(text), public.check_sender(jsonb, jsonb, text, uuid),
  public.can_order(public.products), public.order_view(public.orders), public.place_order(jsonb, jsonb, jsonb, int, uuid, jsonb, text, uuid), public.track_order(text, text),
  public.place_request(text, jsonb, jsonb, boolean, uuid, jsonb, text, uuid), public.upload_open(text) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, jsonb, int, uuid, jsonb, text, uuid), public.track_order(text, text), public.place_request(text, jsonb, jsonb, boolean, uuid, jsonb, text, uuid) to anon, authenticated;
grant execute on function public.upload_open(text) to anon; -- the upload rule below needs it; it only answers yes or no

-- ---------- Customers' pictures: 2 MB at most, one for each request ----------
update storage.buckets set file_size_limit = 2097152 where id = 'references';
drop policy if exists "prs customers send" on storage.objects;
create policy "prs customers send" on storage.objects for insert to anon with check (bucket_id = 'references' and public.upload_open(name));

commit;
notify pgrst, 'reload schema';
