-- PRSamuels Designz: two ways to pay. Run this ONCE, after 001_launch_fixes.sql.
-- Supabase > SQL Editor > New query > paste all of this > Run.
--
-- It adds two columns to orders and updates three functions. Every order already
-- saved keeps all it has and counts as a bank transfer. Everything runs as one
-- step: if any line fails, nothing changes.
-- Do NOT run setup.sql or 001_launch_fixes.sql again afterwards.

begin;

do $$ begin
  if to_regprocedure('public.check_sender(jsonb, jsonb, text, uuid)') is null then
    raise exception 'Run 001_launch_fixes.sql first, then this file.'; end if; end $$;

-- ---------- How each order is paid, and the meeting agreed for a pickup ----------
alter table public.orders add column if not exists payment text not null default 'bank';
alter table public.orders add column if not exists meeting jsonb; -- {"date": "2027-01-15", "time": "14:30", "place": "..."}, set by the owner
alter table public.orders drop constraint if exists orders_payment_known;
alter table public.orders add constraint orders_payment_known check (payment in ('bank', 'person'));
-- "Payment received" is a step of bank transfers only. In person, the last step means collected and paid.
alter table public.orders drop constraint if exists orders_payment_steps;
alter table public.orders add constraint orders_payment_steps check (payment = 'bank' or status <> 'paid');
alter table public.orders drop constraint if exists orders_payment_pickup;
alter table public.orders add constraint orders_payment_pickup check (payment = 'bank' or coalesce(delivery ->> 'needs', '') = 'none');
alter table public.orders drop constraint if exists orders_meeting_size;
alter table public.orders add constraint orders_meeting_size check (meeting is null or (jsonb_typeof(meeting) = 'object' and length(meeting::text) <= 600));

-- What a customer may see of an order: never the private note. Bank details come
-- along only for a bank transfer, once the owner has confirmed it, the total is
-- known and it is unpaid.
create or replace function public.order_view(o public.orders) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare fee int := public.amount(o.delivery -> 'fee'); total int := o.subtotal + fee + o.extra; bank jsonb; begin
  if o.payment = 'bank' and total is not null and o.paid_at is null and o.status in ('confirmed', 'preparing', 'sent', 'completed') then
    select data into bank from public.bank_details where coalesce(data ->> 'accountNumber', '') <> ''; end if;
  return jsonb_build_object('reference', o.reference, 'status', o.status, 'customer', o.customer, 'delivery', o.delivery, 'items', o.items, 'subtotal', o.subtotal,
    'extra', o.extra, 'total', total, 'paidAt', o.paid_at, 'history', o.history, 'createdAt', o.created_at, 'bank', bank, 'payment', o.payment, 'meeting', o.meeting); end $$;

-- ---------- Place an order ----------
create or replace function public.place_order(customer jsonb, delivery jsonb, items jsonb, seen int, request_key uuid, agreed jsonb, trap text default '', pass uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare s jsonb; who jsonb; way jsonb; line jsonb; p public.products; b public.bundles; o public.orders; accepted jsonb; pay text;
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
  return public.order_view(o); end $$;

-- ---------- What the shop loads ----------
-- As before, plus one yes or no: has the owner entered an account number? The
-- number itself stays private.
create or replace function public.bank_ready() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.bank_details where trim(coalesce(data ->> 'accountNumber', '')) <> '') $$;

create or replace function public.site_data() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'grades', coalesce((select jsonb_agg(to_jsonb(g) order by g.position, g.name) from public.grades g where not g.hidden), '[]'),
    'subjects', coalesce((select jsonb_agg(to_jsonb(s) order by s.position, s.name) from public.subjects s where not s.hidden), '[]'),
    'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.position, p.title) from public.products p where p.status <> 'hidden'), '[]'),
    'bundles', coalesce((select jsonb_agg(to_jsonb(b) order by b.position, b.name) from public.bundles b where b.published), '[]'),
    'settings', (select data from public.site_settings),
    'bankReady', public.bank_ready()) $$;

-- ---------- Who may call what ----------
revoke execute on function public.order_view(public.orders), public.place_order(jsonb, jsonb, jsonb, int, uuid, jsonb, text, uuid), public.site_data(), public.bank_ready() from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, jsonb, int, uuid, jsonb, text, uuid), public.site_data(), public.bank_ready() to anon, authenticated;

commit;
notify pgrst, 'reload schema';
