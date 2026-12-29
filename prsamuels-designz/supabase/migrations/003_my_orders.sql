-- PRSamuels Designz: "My orders" for returning customers. Run this ONCE, after 002_payment_methods.sql.
-- Supabase > SQL Editor > New query > paste all of this > Run.
--
-- It adds one new private table and two functions, and updates place_order. No
-- order, request, chart or setting is changed or removed. Everything runs as one
-- step: if any line fails, nothing changes.
-- Do NOT run setup.sql, 001 or 002 by themselves afterwards.

begin;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'payment') then
    raise exception 'Run 002_payment_methods.sql first, then this file.'; end if; end $$;

-- ---------- One private key for each order ----------
-- The customer's device gets a long random token when the order is placed. Only
-- its fingerprint (SHA-256) is stored here, so the token can't be read back, not
-- even from a copy of the database. Nobody can open this table from the website
-- or the dashboard: only the functions below use it.
create table if not exists public.order_tokens (
  reference text primary key references public.orders (reference) on update cascade on delete cascade,
  fingerprint text not null unique check (length(fingerprint) = 64),
  created_at timestamptz not null default now());
alter table public.order_tokens enable row level security;
revoke all on public.order_tokens from public, anon, authenticated;

create or replace function public.token_print(token text) returns text language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to(token, 'UTF8')), 'hex') $$;

-- What place_order answers: the order, with a new token (244 random bits). A
-- checkout sent twice gets a fresh one, because the first answer never arrived.
create or replace function public.order_receipt(ref text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare o public.orders; token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); begin
  select * into o from public.orders where reference = ref;
  if o.erased_at is not null then raise exception 'Please reload the page and try again.'; end if;
  insert into public.order_tokens (reference, fingerprint) values (ref, public.token_print(token))
    on conflict (reference) do update set fingerprint = excluded.fingerprint, created_at = now();
  return public.order_view(o) || jsonb_build_object('token', token); end $$;

-- When an order's personal details are removed, its token stops working too.
create or replace function public.drop_token() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.order_tokens where reference = new.reference; return null; end $$;
drop trigger if exists orders_drop_token on public.orders;
create trigger orders_drop_token after update of erased_at on public.orders for each row when (new.erased_at is not null) execute function public.drop_token();

-- ---------- My orders ----------
-- Answers only for tokens the caller already holds, 50 at most. A wrong token
-- gives nothing, and no name, phone number, email or reference works here.
create or replace function public.my_orders(tokens text[]) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(cardinality(tokens), 0) = 0 then return '[]'; end if;
  if cardinality(tokens) > 50 then raise exception 'That is too many orders at once.'; end if;
  return coalesce((select jsonb_agg(public.order_view(o) order by o.created_at desc) from public.orders o join public.order_tokens k on k.reference = o.reference
    where o.erased_at is null and k.fingerprint in (select public.token_print(t) from unnest(tokens) t where t ~ '^[0-9a-f]{64}$')), '[]'); end $$;

-- ---------- Place an order: as before, plus the token in the answer ----------
create or replace function public.place_order(customer jsonb, delivery jsonb, items jsonb, seen int, request_key uuid, agreed jsonb, trap text default '', pass uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare s jsonb; who jsonb; way jsonb; line jsonb; p public.products; b public.bundles; o public.orders; accepted jsonb; pay text;
  qty int; unit int; note text; id text; title text; inside jsonb; standard int; each int; lines jsonb := '[]'; subtotal bigint := 0; extra bigint := 0; begin
  if request_key is null then raise exception 'Please reload the page and try again.'; end if;
  -- Sent twice, for example after a dropped connection: hand back the order that was saved.
  select * into o from public.orders x where x.request_key = request_key;
  if found then return public.order_receipt(o.reference); end if;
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
  -- How they pay. Only the two ways below exist, and paying in person needs an in-person pickup.
  pay := coalesce(nullif(delivery ->> 'payment', ''), 'bank');
  if pay not in ('bank', 'person') then raise exception 'Choose how you would like to pay.'; end if;
  if pay = 'person' and coalesce(way ->> 'needs', 'none') <> 'none' then raise exception 'You can pay in person only when you pick up your order.'; end if;
  if not coalesce((s #>> array['payments', pay])::boolean, true) then
    raise exception '%', case pay when 'bank' then 'Bank transfer is not available right now. Please choose another way to pay.' else 'Paying in person is not available right now. Please choose another way to pay.' end; end if;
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
    insert into public.orders (reference, customer, delivery, items, subtotal, extra, history, request_key, accepted, payment) values (public.new_reference(), who,
      jsonb_build_object('method', way ->> 'id', 'name', way ->> 'name', 'needs', coalesce(way ->> 'needs', 'none'), 'fee', public.amount(way -> 'fee'), 
        'parish', case when way ->> 'needs' in ('parish', 'address') then left(trim(coalesce(delivery ->> 'parish', '')), 60) else '' end,
        'address', case when way ->> 'needs' = 'address' then left(trim(coalesce(delivery ->> 'address', '')), 300) else '' end,
        'meet', case when coalesce(way ->> 'needs', 'none') = 'none' then left(trim(coalesce(delivery ->> 'meet', '')), 200) else '' end,
        'note', left(trim(coalesce(delivery ->> 'note', '')), 500)),
      lines, subtotal, extra, jsonb_build_array(jsonb_build_object('status', 'received', 'at', now())), request_key, accepted, pay) returning * into o;
  exception when unique_violation then -- the same checkout arrived twice at the same moment
    select * into o from public.orders x where x.request_key = request_key;
    if not found then raise exception 'Please try again.'; end if;
  end;
  return public.order_receipt(o.reference); end $$;

-- ---------- Who may call what ----------
revoke execute on function public.token_print(text), public.order_receipt(text), public.drop_token(), public.my_orders(text[]), public.place_order(jsonb, jsonb, jsonb, int, uuid, jsonb, text, uuid) from public, anon, authenticated;
grant execute on function public.my_orders(text[]), public.place_order(jsonb, jsonb, jsonb, int, uuid, jsonb, text, uuid) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
