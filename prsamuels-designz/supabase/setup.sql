-- PRSamuels Designz: the whole database, in one go.
-- Supabase > SQL Editor > New query > paste all of this > Run.
-- Safe to run again: it never deletes charts, orders or settings.

-- ---------- Tables ----------
create table if not exists public.owners (user_id uuid primary key references auth.users (id) on delete cascade);

create table if not exists public.grades (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'), name text not null check (length(name) between 1 and 80),
  note text, position int not null default 0, hidden boolean not null default false);

create table if not exists public.subjects (
  id text primary key check (length(id) <= 90), grade text not null references public.grades (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{1,40}$'), name text not null check (length(name) between 1 and 80),
  position int not null default 0, hidden boolean not null default false, sample boolean not null default false, unique (grade, slug));

create table if not exists public.products (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'), title text not null check (length(title) between 1 and 140),
  grades text[] not null default '{}', subject text, type text not null default 'chart' check (type in ('chart', 'poster', 'label')),
  size text, finish text, price int check (price between 0 and 10000000), wide boolean not null default false,
  description text not null default '', previews jsonb not null default '{}', photos jsonb not null default '[]',
  personalizable boolean not null default true, status text not null default 'available' check (status in ('available', 'made', 'soldout', 'hidden')),
  featured boolean not null default false, sample boolean not null default false, position int not null default 0, added date not null default current_date);

create table if not exists public.bundles (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'), name text not null check (length(name) between 1 and 140),
  products text[] not null default '{}', price int check (price between 0 and 10000000),
  published boolean not null default false, sample boolean not null default false, position int not null default 0);

-- One row each: words and settings everyone may read, and bank details only the owner may read.
create table if not exists public.site_settings (id boolean primary key default true check (id), data jsonb not null default '{}');
create table if not exists public.bank_details (id boolean primary key default true check (id), data jsonb not null default '{}');
insert into public.site_settings default values on conflict do nothing;
insert into public.bank_details default values on conflict do nothing;

create table if not exists public.orders (
  reference text primary key, status text not null default 'received' check (status in ('received', 'confirmed', 'paid', 'preparing', 'sent', 'completed', 'cancelled')),
  customer jsonb not null, delivery jsonb not null, items jsonb not null, subtotal int not null, extra int,
  paid_at timestamptz, history jsonb not null, owner_note text not null default '', created_at timestamptz not null default now());

create table if not exists public.requests (
  reference text primary key, kind text not null check (kind in ('custom', 'school')),
  status text not null default 'received' check (status in ('received', 'contacted', 'quoted', 'accepted', 'completed', 'declined')),
  customer jsonb not null, details jsonb not null, picture text, history jsonb not null, owner_note text not null default '', created_at timestamptz not null default now());

create index if not exists orders_created on public.orders (created_at desc);
create index if not exists requests_created on public.requests (created_at desc);

-- ---------- Who may do what ----------
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.owners where user_id = (select auth.uid())) $$;

do $$ declare t text; begin
  foreach t in array array['owners', 'grades', 'subjects', 'products', 'bundles', 'site_settings', 'bank_details', 'orders', 'requests'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists "owner does everything" on public.%I', t);
    if t <> 'owners' then
      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
      execute format('create policy "owner does everything" on public.%I for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()))', t);
    end if;
  end loop;
end $$;

-- The public reads what is on show, and nothing else.
grant select on public.grades, public.subjects, public.products, public.bundles, public.site_settings to anon;
drop policy if exists "public reads" on public.grades;        create policy "public reads" on public.grades for select to anon, authenticated using (not hidden);
drop policy if exists "public reads" on public.subjects;      create policy "public reads" on public.subjects for select to anon, authenticated using (not hidden);
drop policy if exists "public reads" on public.products;      create policy "public reads" on public.products for select to anon, authenticated using (status <> 'hidden');
drop policy if exists "public reads" on public.bundles;       create policy "public reads" on public.bundles for select to anon, authenticated using (published);
drop policy if exists "public reads" on public.site_settings; create policy "public reads" on public.site_settings for select to anon, authenticated using (true);

-- Everything the website needs, in one request.
create or replace function public.site_data() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'grades', coalesce((select jsonb_agg(to_jsonb(g) order by g.position, g.name) from public.grades g where not g.hidden), '[]'),
    'subjects', coalesce((select jsonb_agg(to_jsonb(s) order by s.position, s.name) from public.subjects s where not s.hidden), '[]'),
    'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.position, p.title) from public.products p where p.status <> 'hidden'), '[]'),
    'bundles', coalesce((select jsonb_agg(to_jsonb(b) order by b.position, b.name) from public.bundles b where b.published), '[]'),
    'settings', (select data from public.site_settings)) $$;

-- ---------- Helpers ----------
create or replace function public.new_reference() returns text language plpgsql volatile set search_path = '' as $$
declare letters text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; ref text; raw bytea; begin
  loop
    raw := decode(replace(gen_random_uuid()::text, '-', ''), 'hex'); ref := 'PRS-';
    for i in 0..3 loop ref := ref || substr(letters, get_byte(raw, i) % 31 + 1, 1); end loop;
    exit when not exists (select 1 from public.orders where reference = ref) and not exists (select 1 from public.requests where reference = ref);
  end loop;
  return ref; end $$;

create or replace function public.phone_key(p text) returns text language sql immutable set search_path = '' as
$$ select regexp_replace(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '^1(?=\d{10}$)', '') $$;

-- Money from the settings: a number, or null while the owner has not set it.
create or replace function public.amount(v jsonb) returns int language sql immutable set search_path = '' as
$$ select case when v #>> '{}' ~ '^\d{1,8}$' then (v #>> '{}')::int end $$;

create or replace function public.check_customer(c jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare n text := trim(coalesce(c ->> 'name', '')); p text := trim(coalesce(c ->> 'phone', '')); e text := trim(coalesce(c ->> 'email', '')); begin
  if length(n) not between 2 and 100 then raise exception 'Please enter your name.'; end if;
  if length(public.phone_key(p)) not between 7 and 15 or length(p) > 30 then raise exception 'Please enter a phone number we can call.'; end if;
  if e <> '' and (length(e) > 200 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'Please check your email address.'; end if;
  return jsonb_build_object('name', n, 'phone', p, 'email', e); end $$;

-- A calm limit, so nobody can flood the owner from one phone number, or at all.
create or replace function public.check_pace(phone text) returns void language plpgsql stable security definer set search_path = '' as $$
declare mine int; everyone int; begin
  select count(*) filter (where public.phone_key(x.customer ->> 'phone') = public.phone_key(phone)), count(*) into mine, everyone
    from (select customer from public.orders where created_at > now() - interval '1 hour' union all select customer from public.requests where created_at > now() - interval '1 hour') x;
  if mine >= 8 or everyone >= 200 then raise exception 'Too many orders in a short time. Please call PRSamuels Designz.'; end if; end $$;

-- What a customer may see of an order: never the private note. Bank details
-- are included only once the full total is known.
create or replace function public.order_view(o public.orders) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare fee int := public.amount(o.delivery -> 'fee'); total int := o.subtotal + fee + o.extra; bank jsonb; begin
  if total is not null and o.status <> 'cancelled' then
    select data into bank from public.bank_details where coalesce(data ->> 'accountNumber', '') <> ''; end if;
  return jsonb_build_object('reference', o.reference, 'status', o.status, 'customer', o.customer, 'delivery', o.delivery, 'items', o.items, 'subtotal', o.subtotal,
    'extra', o.extra, 'total', total, 'paidAt', o.paid_at, 'history', o.history, 'createdAt', o.created_at, 'bank', bank); end $$;

-- ---------- Place an order. Prices come from the tables, never from the browser. ----------
create or replace function public.place_order(customer jsonb, delivery jsonb, items jsonb, seen int) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare s jsonb; who jsonb; way jsonb; line jsonb; p public.products; b public.bundles; o public.orders;
  qty int; unit int; note text; id text; title text; inside jsonb; standard int; each int; lines jsonb := '[]'; subtotal bigint := 0; extra bigint := 0; begin
  select data into s from public.site_settings;
  if coalesce((s #>> '{orders,paused}')::boolean, false) then raise exception '%', coalesce(nullif(s #>> '{orders,message}', ''), 'New orders are paused for now. Please check back soon.'); end if;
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
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 100 then raise exception 'Your cart is empty.'; end if;

  for line in select * from jsonb_array_elements(items) loop
    id := line ->> 'id'; note := left(trim(coalesce(line ->> 'personalization', '')), 200); inside := null;
    if coalesce(line ->> 'qty', '') !~ '^[1-9]\d?$' then raise exception 'Choose a quantity from 1 to 99.'; end if;
    qty := (line ->> 'qty')::int;
    if id like 'bundle:%' then
      select * into b from public.bundles x where x.id = substr(line ->> 'id', 8) and x.published;
      if not found or exists (select 1 from unnest(b.products) c left join public.products x on x.id = c where x.id is null or x.status in ('soldout', 'hidden')) then
        raise exception '% can''t be ordered right now. Please remove it from your cart.', coalesce(b.name, 'One of these bundles'); end if;
      select coalesce(b.price, sum(coalesce(x.price, standard))::int), jsonb_agg(x.title order by c.n) into unit, inside
        from unnest(b.products) with ordinality c (pid, n) join public.products x on x.id = c.pid;
      title := b.name; note := '';
    else
      select * into p from public.products x where x.id = line ->> 'id';
      if not found or p.status in ('soldout', 'hidden') then raise exception '% can''t be ordered right now. Please remove it from your cart.', case when p.status = 'soldout' then p.title else 'One of these charts' end; end if;
      unit := coalesce(p.price, standard); title := p.title;
      if not p.personalizable then note := ''; end if;
    end if;
    subtotal := subtotal + unit::bigint * qty;
    if note <> '' then extra := extra + each::bigint * qty; end if; -- stays unknown (null) until the owner sets a price
    lines := lines || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', id, 'title', title, 'qty', qty, 'unit', unit, 'personalization', note, 'inside', inside)));
  end loop;
  if subtotal > 100000000 then raise exception 'For an order this large, please call PRSamuels Designz.'; end if;
  if seen is distinct from subtotal::int then raise exception 'A price has changed since you opened this page. Please check the new total.' using hint = 'price'; end if;

  insert into public.orders (reference, customer, delivery, items, subtotal, extra, history) values (public.new_reference(), who,
    jsonb_build_object('method', way ->> 'id', 'name', way ->> 'name', 'fee', public.amount(way -> 'fee'), 'parish', left(trim(coalesce(delivery ->> 'parish', '')), 60), 'address', left(trim(coalesce(delivery ->> 'address', '')), 300), 'note', left(trim(coalesce(delivery ->> 'note', '')), 500)),
    lines, subtotal, extra, jsonb_build_array(jsonb_build_object('status', 'received', 'at', now()))) returning * into o;
  return public.order_view(o); end $$;

-- ---------- Look up one order: the reference AND the phone or email must match. ----------
create or replace function public.track_order(ref text, contact text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare o public.orders; key text := regexp_replace(regexp_replace(upper(coalesce(ref, '')), '[^A-Z0-9]', '', 'g'), '^PRS', ''); c text := trim(coalesce(contact, '')); begin
  select * into o from public.orders where reference = 'PRS-' || key;
  if not found then return null; end if;
  if position('@' in c) > 0 then if lower(c) <> lower(coalesce(o.customer ->> 'email', '')) then return null; end if;
  elsif length(public.phone_key(c)) < 7 or public.phone_key(c) <> public.phone_key(o.customer ->> 'phone') then return null; end if;
  return public.order_view(o); end $$;

-- ---------- Custom chart and school requests ----------
create or replace function public.place_request(kind text, customer jsonb, details jsonb, picture text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who jsonb := public.check_customer(customer); r public.requests; begin
  if kind not in ('custom', 'school') then raise exception 'Unknown request.'; end if;
  if jsonb_typeof(details) is distinct from 'object' or length(details::text) > 6000 then raise exception 'That is a little too long. Please shorten your notes.'; end if;
  if picture is not null and picture !~ '^[0-9a-f-]{36}\.jpg$' then raise exception 'The picture could not be added.'; end if;
  perform public.check_pace(who ->> 'phone');
  insert into public.requests (reference, kind, customer, details, picture, history) values (public.new_reference(), kind, who, details, picture, jsonb_build_array(jsonb_build_object('status', 'received', 'at', now()))) returning * into r;
  return jsonb_build_object('reference', r.reference, 'status', r.status); end $$;

-- Only these four can be called from the website. The rest are internal.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.site_data(), public.place_order(jsonb, jsonb, jsonb, int), public.track_order(text, text), public.place_request(text, jsonb, jsonb, text), public.is_owner() to anon, authenticated;

-- ---------- Pictures ----------
-- previews: watermarked, low-resolution, public. references: customers' photos, private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('previews', 'previews', true, 1048576, array['image/webp', 'image/jpeg']), ('references', 'references', false, 5242880, array['image/jpeg'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "prs owner previews" on storage.objects;
create policy "prs owner previews" on storage.objects for all to authenticated using (bucket_id in ('previews', 'references') and (select public.is_owner())) with check (bucket_id in ('previews', 'references') and (select public.is_owner()));
drop policy if exists "prs customers send" on storage.objects;
create policy "prs customers send" on storage.objects for insert to anon with check (bucket_id = 'references' and name ~ '^[0-9a-f-]{36}\.jpg$');

-- ---------- Live updates in the dashboard ----------
do $$ declare t text; begin
  foreach t in array array['orders', 'requests'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop; end $$;

-- ---------- Starting grades and subjects (the owner can change them all) ----------
insert into public.grades (id, name, note, position) values ('k', 'Kindergarten', 'K1-K3', 0), ('g1', 'Grade 1', null, 1), ('g2', 'Grade 2', null, 2), ('g3', 'Grade 3', null, 3), ('g4', 'Grade 4', null, 4), ('g5', 'Grade 5', null, 5), ('g6', 'Grade 6', null, 6) on conflict do nothing;
insert into public.subjects (id, grade, slug, name, position, sample)
  select g.id || '-' || s.slug, g.id, s.slug, s.name, s.n, true from public.grades g join (values
    ('early-literacy', 'Early Literacy', 0, true), ('numbers', 'Numbers', 1, true), ('shapes', 'Shapes', 2, true), ('colours', 'Colours', 3, true),
    ('mathematics', 'Mathematics', 0, false), ('language-arts', 'Language Arts', 1, false), ('science', 'Science', 2, false), ('social-studies', 'Social Studies', 3, false)) s (slug, name, n, kinder)
    on s.kinder = (g.id = 'k') where g.id in ('k', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6') and not exists (select 1 from public.products) and not exists (select 1 from public.subjects) on conflict do nothing;
