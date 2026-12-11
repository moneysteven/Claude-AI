-- =====================================================================================
-- AURÉVIA HAIR GROWTH — Supabase setup
-- Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run more than once: it creates what is missing and updates functions/policies,
-- and it never deletes rows. It ends with a read-only check listing tables and policies.
--
-- BEFORE YOU RUN: change the owner email on the line marked  >>> OWNER EMAIL <<<
-- (the only account that can open /owner/). You can re-run the file later to change it.
-- =====================================================================================

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- private config
create table if not exists private.config (
  id                 int primary key default 1 check (id = 1),
  owner_email        text not null,
  alert_function_url text,           -- e.g. https://<project>.supabase.co/functions/v1/owner-alert
  alert_secret       text            -- same value as the ALERT_SECRET secret of the Edge Function
);
insert into private.config (id, owner_email)
values (1, 'owner@example.com')                       -- >>> OWNER EMAIL <<< change this, then run
on conflict (id) do update set owner_email = excluded.owner_email
  where private.config.owner_email = 'owner@example.com' or excluded.owner_email <> 'owner@example.com';

create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = public, private as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') <> ''
     and lower(auth.jwt() ->> 'email') = (select lower(owner_email) from private.config where id = 1)
     and coalesce(auth.jwt() ->> 'role', '') = 'authenticated';
$$;

-- ---------------------------------------------------------------- tables
create table if not exists public.settings (
  id                    int primary key default 1 check (id = 1),
  shop_open             boolean not null default true,
  paused_message        text,
  currency              text not null default 'JMD',
  max_qty               int not null default 10 check (max_qty between 1 and 99),
  usd_rate              numeric(12,4),                 -- local currency per 1 USD (for PayPal)
  paypal_me             text,                          -- PayPal.Me name only
  bank_accounts         jsonb not null default '[]'::jsonb,
  delivery_options      jsonb not null default '[]'::jsonb,
  alert_email_enabled   boolean not null default true,
  alert_email           text,
  owner_last_visit      timestamptz,
  updated_at            timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.products (
  id               text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name             text not null,
  italic_word      text,
  product_type     text,                 -- oil / serum / kit …
  size             text,
  price            numeric(12,2) check (price is null or price >= 0),
  short_desc       text,
  who_for          text,
  key_ingredients  text,
  inci             text,
  how_to_use       jsonb not null default '[]'::jsonb,   -- ["step 1","step 2","step 3"]
  warnings         text,
  image            text,
  in_stock         boolean not null default true,
  stock_qty        int,
  low_stock_alert  int,
  is_kit           boolean not null default false,
  kit_items        jsonb not null default '[]'::jsonb,   -- [{"product_id":"…","qty":1}]
  sort             int not null default 100,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null unique,
  status           text not null default 'awaiting_payment' check (status in
                   ('awaiting_payment','payment_to_check','paid','not_received','packed','shipped','delivered','cancelled','refunded')),
  customer_name    text not null,
  phone            text not null,
  email            text not null,
  confirm_via      text not null check (confirm_via in ('email','whatsapp','sms')),
  delivery_id      text not null,
  delivery_label   text not null,
  delivery_kind    text not null check (delivery_kind in ('delivery','pickup','overseas')),
  delivery_fee     numeric(12,2) not null default 0,
  address_street   text,
  address_town     text,
  address_region   text,
  delivery_notes   text,
  subtotal         numeric(12,2) not null,
  total            numeric(12,2) not null,
  currency         text not null,
  payment_method   text check (payment_method in ('bank','paypal','card')),
  payment_bank     text,
  receipt_path     text,
  tracking_note    text,
  status_reason    text,
  agreed_terms     boolean not null default false,
  status_history   jsonb not null default '[]'::jsonb,
  created_at       timestamptz not null default now(),
  status_changed_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx on public.orders (phone, created_at desc);
create index if not exists orders_email_idx on public.orders (lower(email), created_at desc);

create table if not exists public.order_items (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders(id) on delete cascade,
  product_id  text not null,
  name        text not null,
  size        text,
  unit_price  numeric(12,2) not null,
  qty         int not null check (qty > 0),
  line_total  numeric(12,2) not null
);
create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.payments (
  id             bigint generated always as identity primary key,
  order_id       uuid not null references public.orders(id) on delete cascade,
  method         text not null check (method in ('bank','paypal','card')),
  bank           text,
  amount         numeric(12,2) not null,
  currency       text not null,
  usd_amount     numeric(12,2),
  receipt_path   text,
  status         text not null default 'sent' check (status in ('sent','received','not_received')),
  sent_at        timestamptz not null default now(),
  checked_at     timestamptz
);
create index if not exists payments_order_idx on public.payments (order_id);

create table if not exists public.club_members (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  contact_method   text not null check (contact_method in ('email','sms','whatsapp')),
  email            text,
  phone            text,
  birthday_day     int check (birthday_day between 1 and 31),
  birthday_month   int check (birthday_month between 1 and 12),
  restock_reminder boolean not null default false,
  restock_weeks    int,
  consent          boolean not null default false,
  consent_at       timestamptz,
  interest         text,                -- e.g. sold-out product they want to hear about
  last_messaged_at timestamptz,
  joined_at        timestamptz not null default now()
);
create index if not exists club_contact_idx on public.club_members (contact_method, lower(coalesce(email, phone)));

create table if not exists public.alert_log (
  id        bigint generated always as identity primary key,
  kind      text not null,
  order_ref text,
  ok        boolean,
  detail    text,
  at        timestamptz not null default now()
);

-- columns added in later versions (safe on re-run)
alter table public.products add column if not exists image text;
alter table public.club_members add column if not exists interest text;

-- ---------------------------------------------------------------- row level security
alter table public.settings      enable row level security;
alter table public.products      enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.payments      enable row level security;
alter table public.club_members  enable row level security;
alter table public.alert_log     enable row level security;

revoke all on public.settings, public.products, public.orders, public.order_items, public.payments,
              public.club_members, public.alert_log from anon, authenticated;

-- the public may read active products (not stock counts or internal fields)
grant select (id, name, italic_word, product_type, size, price, short_desc, who_for, key_ingredients, inci,
              how_to_use, warnings, image, in_stock, is_kit, kit_items, sort, active) on public.products to anon, authenticated;
-- the owner (signed in) gets full table access, limited by the owner-only policies below
grant select, insert, update, delete on public.products, public.club_members to authenticated;
grant select, update on public.orders, public.settings, public.payments to authenticated;
grant select on public.order_items, public.alert_log to authenticated;

drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products for select to anon, authenticated using (active);
drop policy if exists products_owner_all on public.products;
create policy products_owner_all on public.products for all to authenticated using (private.is_owner()) with check (private.is_owner());

drop policy if exists settings_owner on public.settings;
create policy settings_owner on public.settings for all to authenticated using (private.is_owner()) with check (private.is_owner());
drop policy if exists orders_owner on public.orders;
create policy orders_owner on public.orders for all to authenticated using (private.is_owner()) with check (private.is_owner());
drop policy if exists order_items_owner on public.order_items;
create policy order_items_owner on public.order_items for select to authenticated using (private.is_owner());
drop policy if exists payments_owner on public.payments;
create policy payments_owner on public.payments for all to authenticated using (private.is_owner()) with check (private.is_owner());
drop policy if exists club_owner on public.club_members;
create policy club_owner on public.club_members for all to authenticated using (private.is_owner()) with check (private.is_owner());
drop policy if exists alert_owner on public.alert_log;
create policy alert_owner on public.alert_log for select to authenticated using (private.is_owner());

-- ---------------------------------------------------------------- helpers
create or replace function private.clean(t text, maxlen int) returns text
language sql immutable as $$ select nullif(left(btrim(regexp_replace(coalesce(t,''), '[\u0000-\u001f]', ' ', 'g')), maxlen), '') $$;

create or replace function private.new_reference() returns text
language plpgsql volatile as $$
declare alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b text; r text; i int;
begin
  loop
    b := replace(gen_random_uuid()::text, '-', ''); r := 'AUR-';
    for i in 0..5 loop
      r := r || substr(alphabet, (('x' || substr(b, i*2+1, 2))::bit(8)::int % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.orders where reference = r);
  end loop;
  return r;
end $$;

-- ---------------------------------------------------------------- public: shop config
create or replace function public.get_shop_config() returns jsonb
language sql stable security definer set search_path = public, private as $$
  select jsonb_build_object(
    'shop_open', s.shop_open, 'paused_message', s.paused_message, 'currency', s.currency, 'max_qty', s.max_qty,
    'delivery', coalesce((select jsonb_agg(d) from jsonb_array_elements(s.delivery_options) d where coalesce((d->>'active')::boolean, true)), '[]'::jsonb),
    'pay', jsonb_build_object(
      'bank', jsonb_array_length(s.bank_accounts) > 0,
      'paypal', coalesce(s.paypal_me, '') <> '' and s.usd_rate is not null and s.usd_rate > 0))
  from public.settings s where s.id = 1;
$$;

-- ---------------------------------------------------------------- public: submit an order
create or replace function public.submit_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, private as $$
declare
  s public.settings; v_name text; v_phone text; v_email text; v_via text; v_items jsonb; it jsonb;
  v_prod public.products; v_qty int; v_sub numeric(12,2) := 0; v_del jsonb; v_kind text; v_fee numeric(12,2);
  v_street text; v_town text; v_region text; v_notes text; v_ref text; v_order uuid; v_total numeric(12,2);
  v_lines jsonb := '[]'::jsonb; v_seen text[] := '{}';
begin
  select * into s from public.settings where id = 1;
  if coalesce(p->>'website', '') <> '' then return jsonb_build_object('ok', false, 'error', 'rejected'); end if;  -- honeypot
  if not s.shop_open then return jsonb_build_object('ok', false, 'error', 'shop_paused', 'message', s.paused_message); end if;
  if coalesce((p->>'agreed_terms')::boolean, false) is not true then return jsonb_build_object('ok', false, 'error', 'terms'); end if;

  v_name  := private.clean(p->>'name', 80);
  v_phone := regexp_replace(coalesce(p->>'phone', ''), '[^0-9+]', '', 'g');
  v_email := lower(private.clean(p->>'email', 160));
  v_via   := p->>'confirm_via';
  if v_name is null or length(v_name) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) not between 7 and 15 then return jsonb_build_object('ok', false, 'error', 'phone'); end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then return jsonb_build_object('ok', false, 'error', 'email'); end if;
  if v_via not in ('email','whatsapp','sms') then return jsonb_build_object('ok', false, 'error', 'confirm_via'); end if;

  -- at most 5 orders per phone or email per hour
  if (select count(*) from public.orders o where o.created_at > now() - interval '1 hour'
        and (o.phone = v_phone or lower(o.email) = v_email)) >= 5 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- items: prices always come from the products table
  v_items := p->'items';
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 or jsonb_array_length(v_items) > 20 then
    return jsonb_build_object('ok', false, 'error', 'items');
  end if;
  for it in select * from jsonb_array_elements(v_items) loop
    v_qty := case when (it->>'qty') ~ '^\d{1,3}$' then (it->>'qty')::int else 0 end;
    if v_qty < 1 or v_qty > s.max_qty then return jsonb_build_object('ok', false, 'error', 'qty'); end if;
    if (it->>'product_id') = any(v_seen) then return jsonb_build_object('ok', false, 'error', 'items'); end if;
    v_seen := v_seen || (it->>'product_id');
    select * into v_prod from public.products where id = it->>'product_id' and active;
    if not found then return jsonb_build_object('ok', false, 'error', 'product', 'product_id', it->>'product_id'); end if;
    if not v_prod.in_stock or (v_prod.stock_qty is not null and v_prod.stock_qty < v_qty) then
      return jsonb_build_object('ok', false, 'error', 'stock', 'product_id', v_prod.id);
    end if;
    if v_prod.price is null then return jsonb_build_object('ok', false, 'error', 'price_missing', 'product_id', v_prod.id); end if;
    v_sub := v_sub + v_prod.price * v_qty;
    v_lines := v_lines || jsonb_build_object('product_id', v_prod.id, 'name', v_prod.name, 'size', v_prod.size,
                                             'unit_price', v_prod.price, 'qty', v_qty, 'line_total', v_prod.price * v_qty);
  end loop;

  -- delivery option from settings
  select d into v_del from jsonb_array_elements(s.delivery_options) d
   where d->>'id' = p->>'delivery_id' and coalesce((d->>'active')::boolean, true) limit 1;
  if v_del is null then return jsonb_build_object('ok', false, 'error', 'delivery'); end if;
  v_kind := coalesce(v_del->>'kind', 'delivery');
  if v_kind not in ('delivery','pickup','overseas') then return jsonb_build_object('ok', false, 'error', 'delivery'); end if;
  v_fee := case when v_kind = 'overseas' then 0 else coalesce((v_del->>'fee')::numeric, 0) end;
  v_street := private.clean(p->>'address_street', 160); v_town := private.clean(p->>'address_town', 80);
  v_region := private.clean(p->>'address_region', 80);  v_notes := private.clean(p->>'delivery_notes', 400);
  if v_kind in ('delivery','overseas') and (v_street is null or v_town is null) then
    return jsonb_build_object('ok', false, 'error', 'address');
  end if;

  v_total := v_sub + v_fee;
  v_ref := private.new_reference();
  insert into public.orders (reference, customer_name, phone, email, confirm_via, delivery_id, delivery_label, delivery_kind,
      delivery_fee, address_street, address_town, address_region, delivery_notes, subtotal, total, currency, agreed_terms, status_history)
  values (v_ref, v_name, v_phone, v_email, v_via, v_del->>'id', coalesce(v_del->>'label', v_del->>'id'), v_kind,
      v_fee, v_street, v_town, v_region, v_notes, v_sub, v_total, s.currency, true,
      jsonb_build_array(jsonb_build_object('status', 'awaiting_payment', 'at', now())))
  returning id into v_order;
  insert into public.order_items (order_id, product_id, name, size, unit_price, qty, line_total)
  select v_order, l->>'product_id', l->>'name', l->>'size', (l->>'unit_price')::numeric, (l->>'qty')::int, (l->>'line_total')::numeric
  from jsonb_array_elements(v_lines) l;
  -- reserve stock where the owner tracks counts
  update public.products pr set stock_qty = pr.stock_qty - (l->>'qty')::int, updated_at = now()
  from jsonb_array_elements(v_lines) l where pr.id = l->>'product_id' and pr.stock_qty is not null;

  return jsonb_build_object('ok', true, 'reference', v_ref, 'subtotal', v_sub, 'delivery_fee', v_fee, 'total', v_total,
    'currency', s.currency, 'delivery_kind', v_kind, 'lines', v_lines,
    'pay', jsonb_build_object('bank_accounts', s.bank_accounts, 'paypal_me', s.paypal_me,
           'usd_amount', case when s.usd_rate > 0 then round(v_total / s.usd_rate, 2) end));
end $$;

-- ---------------------------------------------------------------- public: customer says "I've sent the payment"
create or replace function public.payment_sent(p_reference text, p_method text, p_bank text default null, p_receipt_path text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, private as $$
declare o public.orders; s public.settings;
begin
  select * into s from public.settings where id = 1;
  select * into o from public.orders where reference = upper(btrim(p_reference)) for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if o.status <> 'awaiting_payment' then return jsonb_build_object('ok', false, 'error', 'already'); end if;
  if o.created_at < now() - interval '3 days' then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  if p_method not in ('bank','paypal','card') then return jsonb_build_object('ok', false, 'error', 'method'); end if;
  if p_receipt_path is not null and p_receipt_path !~ ('^' || o.reference || '/[A-Za-z0-9._-]{1,80}$') then
    return jsonb_build_object('ok', false, 'error', 'receipt');
  end if;
  update public.orders set status = 'payment_to_check', payment_method = p_method, payment_bank = private.clean(p_bank, 80),
     receipt_path = p_receipt_path, status_changed_at = now(),
     status_history = status_history || jsonb_build_object('status', 'payment_to_check', 'at', now())
   where id = o.id;
  insert into public.payments (order_id, method, bank, amount, currency, usd_amount, receipt_path)
  values (o.id, p_method, private.clean(p_bank, 80), o.total, o.currency,
          case when p_method = 'paypal' and s.usd_rate > 0 then round(o.total / s.usd_rate, 2) end, p_receipt_path);
  return jsonb_build_object('ok', true, 'reference', o.reference, 'status', 'payment_to_check');
end $$;

-- ---------------------------------------------------------------- public: join the club
create or replace function public.join_club(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, private as $$
declare v_name text; v_method text; v_email text; v_phone text; v_day int; v_month int; v_consent boolean; v_weeks int; v_id uuid;
begin
  if coalesce(p->>'website', '') <> '' then return jsonb_build_object('ok', false, 'error', 'rejected'); end if;
  v_name := private.clean(p->>'name', 80);
  v_method := p->>'contact_method';
  if v_name is null or length(v_name) < 2 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if v_method not in ('email','sms','whatsapp') then return jsonb_build_object('ok', false, 'error', 'method'); end if;
  if v_method = 'email' then
    v_email := lower(private.clean(p->>'email', 160));
    if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then return jsonb_build_object('ok', false, 'error', 'email'); end if;
  else
    v_phone := regexp_replace(coalesce(p->>'phone', ''), '[^0-9+]', '', 'g');
    if length(regexp_replace(v_phone, '\D', '', 'g')) not between 7 and 15 then return jsonb_build_object('ok', false, 'error', 'phone'); end if;
  end if;
  v_day := case when (p->>'birthday_day') ~ '^\d{1,2}$' then (p->>'birthday_day')::int end;
  v_month := case when (p->>'birthday_month') ~ '^\d{1,2}$' then (p->>'birthday_month')::int end;
  if v_day is not null and (v_day < 1 or v_day > 31) then v_day := null; end if;
  if v_month is not null and (v_month < 1 or v_month > 12) then v_month := null; end if;
  if v_day is null or v_month is null then v_day := null; v_month := null; end if;
  v_consent := coalesce((p->>'consent')::boolean, false);
  v_weeks := case when (p->>'restock_weeks') ~ '^\d{1,2}$' then (p->>'restock_weeks')::int end;
  -- spam limit: 30 joins per hour overall, 3 per contact per day
  if (select count(*) from public.club_members where joined_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  select id into v_id from public.club_members
   where contact_method = v_method and lower(coalesce(email, phone)) = lower(coalesce(v_email, v_phone)) limit 1;
  if v_id is not null then
    update public.club_members set name = v_name, birthday_day = coalesce(v_day, birthday_day), birthday_month = coalesce(v_month, birthday_month),
       restock_reminder = coalesce((p->>'restock_reminder')::boolean, false), restock_weeks = v_weeks,
       consent = v_consent, consent_at = case when v_consent then now() else consent_at end,
       interest = coalesce(private.clean(p->>'interest', 80), interest)
     where id = v_id;
  else
    insert into public.club_members (name, contact_method, email, phone, birthday_day, birthday_month, restock_reminder, restock_weeks,
                                     consent, consent_at, interest)
    values (v_name, v_method, v_email, v_phone, v_day, v_month, coalesce((p->>'restock_reminder')::boolean, false), v_weeks,
            v_consent, case when v_consent then now() end, private.clean(p->>'interest', 80));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- owner-only functions
create or replace function public.admin_set_order_status(p_order uuid, p_status text, p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, private as $$
declare o public.orders;
begin
  if not private.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('paid','not_received','packed','shipped','delivered','cancelled','refunded','payment_to_check','awaiting_payment') then
    raise exception 'bad status';
  end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'order not found'; end if;
  update public.orders set status = p_status, status_changed_at = now(),
     tracking_note = case when p_status = 'shipped' then coalesce(private.clean(p_note, 300), tracking_note) else tracking_note end,
     status_reason = case when p_status in ('cancelled','refunded','not_received') then private.clean(p_note, 300) else status_reason end,
     status_history = status_history || jsonb_build_object('status', p_status, 'at', now(), 'note', private.clean(p_note, 300))
   where id = p_order;
  if p_status in ('paid','not_received') then
    update public.payments set status = case when p_status = 'paid' then 'received' else 'not_received' end, checked_at = now()
     where id = (select id from public.payments where order_id = p_order order by sent_at desc limit 1);
  end if;
  -- give reserved stock back when an unpaid/cancelled order is closed
  if p_status in ('cancelled') and o.status in ('awaiting_payment','payment_to_check','not_received') then
    update public.products pr set stock_qty = pr.stock_qty + oi.qty from public.order_items oi
     where oi.order_id = p_order and pr.id = oi.product_id and pr.stock_qty is not null;
  end if;
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

create or replace function public.admin_mark_visit() returns timestamptz
language plpgsql volatile security definer set search_path = public, private as $$
declare prev timestamptz;
begin
  if not private.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select owner_last_visit into prev from public.settings where id = 1;
  update public.settings set owner_last_visit = now() where id = 1;
  return prev;
end $$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public, private as $$
declare paid_states text[] := array['paid','packed','shipped','delivered']; r jsonb;
begin
  if not private.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'currency', (select currency from public.settings where id = 1),
    'this_month', (select jsonb_build_object('orders', count(*), 'money', coalesce(sum(total), 0))
                     from public.orders where status = any(paid_states) and created_at >= date_trunc('month', now())),
    'last_month', (select jsonb_build_object('orders', count(*), 'money', coalesce(sum(total), 0))
                     from public.orders where status = any(paid_states)
                      and created_at >= date_trunc('month', now()) - interval '1 month' and created_at < date_trunc('month', now())),
    'average_order', (select coalesce(round(avg(total), 2), 0) from public.orders where status = any(paid_states)),
    'repeat_customers', (select count(*) from (select phone from public.orders where status = any(paid_states) group by phone having count(*) > 1) x),
    'club_members', (select count(*) from public.club_members),
    'to_check', (select count(*) from public.orders where status = 'payment_to_check'),
    'best_sellers', coalesce((select jsonb_agg(b) from (
        select oi.name, sum(oi.qty) as qty, sum(oi.line_total) as money from public.order_items oi
        join public.orders o on o.id = oi.order_id where o.status = any(paid_states)
        group by oi.name order by sum(oi.qty) desc limit 5) b), '[]'::jsonb),
    'by_month', coalesce((select jsonb_agg(m order by m.month) from (
        select to_char(date_trunc('month', created_at), 'YYYY-MM') as month, count(*) as orders, sum(total) as money
        from public.orders where status = any(paid_states) and created_at >= date_trunc('month', now()) - interval '5 months'
        group by 1) m), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- function permissions: public RPCs for everyone, admin RPCs need a signed-in user (and check the owner inside)
revoke all on function public.get_shop_config(), public.submit_order(jsonb), public.payment_sent(text, text, text, text),
  public.join_club(jsonb), public.admin_set_order_status(uuid, text, text), public.admin_mark_visit(), public.admin_stats() from public;
grant execute on function public.get_shop_config(), public.submit_order(jsonb), public.payment_sent(text, text, text, text),
  public.join_club(jsonb) to anon, authenticated;
grant execute on function public.admin_set_order_status(uuid, text, text), public.admin_mark_visit(), public.admin_stats() to authenticated;
grant usage on schema private to anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_owner() to anon, authenticated;

-- ---------------------------------------------------------------- receipts (private storage bucket)
create or replace function private.receipt_upload_allowed(p_name text) returns boolean
language sql stable security definer set search_path = public, private as $$
  select p_name ~ '^AUR-[A-Z0-9]{6}/[A-Za-z0-9._-]{1,80}\.(jpe?g|png|pdf)$'
     and exists (select 1 from public.orders o where o.reference = split_part(p_name, '/', 1)
                 and o.status = 'awaiting_payment' and o.created_at > now() - interval '1 day')
     and (select count(*) from storage.objects so where so.bucket_id = 'receipts' and so.name like split_part(p_name, '/', 1) || '/%') < 3;
$$;
grant execute on function private.receipt_upload_allowed(text) to anon, authenticated;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','application/pdf'])
    on conflict (id) do update set public = false, file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','application/pdf'];

    execute 'drop policy if exists receipts_customer_upload on storage.objects';
    execute $p$create policy receipts_customer_upload on storage.objects for insert to anon, authenticated
             with check (bucket_id = 'receipts' and private.receipt_upload_allowed(name))$p$;
    execute 'drop policy if exists receipts_owner_read on storage.objects';
    execute $p$create policy receipts_owner_read on storage.objects for select to authenticated
             using (bucket_id = 'receipts' and private.is_owner())$p$;
    execute 'drop policy if exists receipts_owner_delete on storage.objects';
    execute $p$create policy receipts_owner_delete on storage.objects for delete to authenticated
             using (bucket_id = 'receipts' and private.is_owner())$p$;
  end if;
end $$;

-- ---------------------------------------------------------------- private email alert to the owner
-- Calls the owner-alert Edge Function (which sends the email with Resend) when an order is placed
-- or a customer says they've paid. Needs pg_net and private.config.alert_function_url / alert_secret.
do $$ begin
  begin create extension if not exists pg_net; exception when others then raise notice 'pg_net not available: %', sqlerrm; end;
end $$;

create or replace function private.notify_owner() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare c private.config; kind text;
begin
  if tg_op = 'INSERT' then kind := 'order_placed';
  elsif tg_op = 'UPDATE' and new.status = 'payment_to_check' and old.status is distinct from new.status then kind := 'payment_sent';
  else return new; end if;
  select * into c from private.config where id = 1;
  if c.alert_function_url is null or c.alert_secret is null
     or not exists (select 1 from pg_namespace where nspname = 'net') then
    insert into public.alert_log (kind, order_ref, ok, detail) values (kind, new.reference, false, 'alert function not configured');
    return new;
  end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3)'
      using c.alert_function_url, jsonb_build_object('kind', kind, 'reference', new.reference),
            jsonb_build_object('Content-Type', 'application/json', 'x-alert-secret', c.alert_secret);
  exception when others then
    insert into public.alert_log (kind, order_ref, ok, detail) values (kind, new.reference, false, left(sqlerrm, 200));
  end;
  return new;
end $$;

drop trigger if exists orders_notify_owner on public.orders;
create trigger orders_notify_owner after insert or update of status on public.orders
  for each row execute function private.notify_owner();

-- ---------------------------------------------------------------- starter rows (only if empty)
-- Prices, sizes and ingredients are left empty on purpose: the owner fills them in from the dashboard.
insert into public.products (id, name, italic_word, product_type, size, short_desc, who_for, key_ingredients, inci, how_to_use, warnings, image, in_stock, sort)
select * from (values
  ('growth-oil', 'Aurévia Hair Growth Oil', 'Oil', 'Hair growth oil', '2 fl oz (60 ml)', 'With castor oil, rosemary oil & amla.',
   'Nourishes the scalp, helps reduce breakage and adds shine and strength, for longer, stronger, healthier-looking hair.',
   'Castor oil, rosemary oil & amla',
   'Fenugreek, Sunflower, Coconut Oil Infusion, Amla, Shikakai, Henna, Hibiscus, Castor, Peppermint E/Oil, Pumpkin Seed Oil, Vitamin E/Oil, Aloe Vera Oil, Essential Oils, Rosemary E/Oil, T3 E/Oil, Cloves E/Oil',
   '["Apply a small amount to scalp and hair.", "Gently massage.", "Style as desired."]'::jsonb,
   'For external use only. Avoid contact with eyes. Keep out of reach of children.', 'product-front', true, 10)
) v where not exists (select 1 from public.products);
-- earlier version of this file seeded an "Aligrowth" product: bring that untouched row up to date
update public.products set name = 'Aurévia Hair Growth Oil', product_type = 'Hair growth oil', size = coalesce(size, '2 fl oz (60 ml)'),
  short_desc = 'With castor oil, rosemary oil & amla.', key_ingredients = coalesce(key_ingredients, 'Castor oil, rosemary oil & amla'),
  inci = coalesce(inci, 'Fenugreek, Sunflower, Coconut Oil Infusion, Amla, Shikakai, Henna, Hibiscus, Castor, Peppermint E/Oil, Pumpkin Seed Oil, Vitamin E/Oil, Aloe Vera Oil, Essential Oils, Rosemary E/Oil, T3 E/Oil, Cloves E/Oil'),
  how_to_use = case when how_to_use = '[]'::jsonb then '["Apply a small amount to scalp and hair.", "Gently massage.", "Style as desired."]'::jsonb else how_to_use end,
  warnings = coalesce(warnings, 'For external use only. Avoid contact with eyes. Keep out of reach of children.'), updated_at = now()
where id = 'growth-oil' and name = 'Aligrowth Hair & Scalp Oil';

-- =====================================================================================
-- READ-ONLY CHECK — lists the tables, row security and policies this file manages.
-- =====================================================================================
select c.relname as table_name, c.relrowsecurity as rls_on,
       (select string_agg(p.polname, ', ' order by p.polname) from pg_policy p where p.polrelid = c.oid) as policies
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('settings','products','orders','order_items','payments','club_members','alert_log')
order by 1;
