-- Meet Conroy selling server: Postgres schema for Supabase (docs/DESIGN.md section 8).
--
-- Layout
--   mc_private  tables. NOT in the API's exposed schemas. RLS enabled AND forced on every table; owners get
--               read-only policies (defence in depth); no write policy exists for anon or authenticated.
--   mc_api      one SQL function per Store method (adapters/store-supabase.js). Exposed to the REST endpoint,
--               but EXECUTE is granted to service_role only. Each function is one transaction.
--   nothing is created in public.
--
-- Every function: security invoker (getUserContact excepted), set search_path = '', fully qualified names,
-- takes one jsonb argument named p and returns jsonb with camelCase keys (the Store interface's shape).
--
-- Run as the database owner (Supabase: the SQL editor, or `supabase db push` with this file as a migration).
-- Requires Postgres 15+ (sha256() is built in from 11; jsonb, row comparisons). Idempotent: safe to re-run.

begin;

-- ---------------------------------------------------------------------------------------------------------
-- Schemas and base privileges
-- ---------------------------------------------------------------------------------------------------------
create schema if not exists mc_private;
create schema if not exists mc_api;

revoke all on schema mc_private from public;
revoke all on schema mc_api from public;
do $$
begin
  execute 'revoke all on schema mc_private from anon, authenticated';
  execute 'revoke all on schema mc_api from anon, authenticated';
end $$;
grant usage on schema mc_private to service_role;
grant usage on schema mc_api to service_role;

alter default privileges in schema mc_private revoke all on tables from public;
alter default privileges in schema mc_private revoke execute on functions from public;
alter default privileges in schema mc_api revoke execute on functions from public;

-- ---------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------
create table if not exists mc_private.sellers (
  user_id             uuid primary key references auth.users(id) on delete restrict,
  whop_account_id     text unique check (whop_account_id ~ '^biz_[A-Za-z0-9]{4,64}$'),
  state               text not null default 'creating' check (state in ('creating','active','disconnected','conflict')),
  country             char(2) check (country ~ '^[A-Z]{2}$'),
  verification        text not null default 'not_started'
                      check (verification in ('not_started','in_progress','needs_action','verified','rejected')),
  can_accept_payments boolean not null default false,
  can_withdraw        boolean not null default false,
  status_checked_at   timestamptz,
  created_at          timestamptz not null default date_trunc('milliseconds', now()),
  updated_at          timestamptz not null default date_trunc('milliseconds', now()),
  constraint active_has_account check (state <> 'active' or whop_account_id is not null)
);
-- Onboarding lease (docs/DESIGN.md 5.1): one request at a time may call Whop's createAccount for a user.
alter table mc_private.sellers add column if not exists lease_id uuid;
alter table mc_private.sellers add column if not exists claimed_at timestamptz;

create table if not exists mc_private.products (
  id               uuid primary key,
  seller_user_id   uuid not null references mc_private.sellers(user_id),
  whop_product_id  text unique check (whop_product_id ~ '^prod_[A-Za-z0-9]{4,64}$'),
  title            text not null check (char_length(title) between 1 and 80),
  description      text not null default '' check (char_length(description) <= 1500),
  price_cents      integer not null check (price_cents between 900 and 1000000),
  status           text not null default 'active' check (status in ('active','paused')),
  file_key         text check (file_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{32}$'),
  pending_file_key text check (pending_file_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{32}$'),
  created_at       timestamptz not null default date_trunc('milliseconds', now()),
  updated_at       timestamptz not null default date_trunc('milliseconds', now()),
  constraint file_key_in_seller_folder check (file_key is null or file_key like seller_user_id::text || '/' || id::text || '/%'),
  constraint pending_key_in_seller_folder check (pending_file_key is null or pending_file_key like seller_user_id::text || '/' || id::text || '/%')
);
create index if not exists products_seller_created on mc_private.products (seller_user_id, created_at desc, id desc);

create table if not exists mc_private.orders (
  id               uuid primary key,
  product_id       uuid not null references mc_private.products(id),
  seller_user_id   uuid not null references mc_private.sellers(user_id),
  buyer_user_id    uuid not null references auth.users(id),
  price_cents      integer not null check (price_cents between 900 and 1000000),
  fee_cents        integer not null,
  currency         text not null default 'usd' check (currency = 'usd'),
  status           text not null default 'created' check (status in
                   ('created','waiting','paid','partly_refunded','refunded','disputed','dispute_lost','failed','expired')),
  whop_checkout_id text unique check (whop_checkout_id ~ '^ch_[A-Za-z0-9]{4,64}$'),
  whop_variant_id  text check (whop_variant_id ~ '^plan_[A-Za-z0-9]{4,64}$'),
  whop_payment_id  text unique check (whop_payment_id ~ '^pay_[A-Za-z0-9]{4,64}$'),
  purchase_url     text check (purchase_url ~ '^https://([a-z0-9-]+\.)*whop\.com/' and char_length(purchase_url) <= 2048),
  refunded_cents   integer not null default 0 check (refunded_cents >= 0 and refunded_cents <= price_cents),
  fee_seen_cents   integer,
  created_at       timestamptz not null default date_trunc('milliseconds', now()),
  expires_at       timestamptz not null,
  paid_at          timestamptz,
  updated_at       timestamptz not null default date_trunc('milliseconds', now()),
  -- 3% for every new order. A sale saved before the fee changed (17 December 2026, Jamaica time) keeps the 8% it
  -- was charged. A new order cannot be backdated: mc_api.create_order never sets created_at, so it is now().
  constraint fee_is_3_percent check (fee_cents = (price_cents * 3 + 50) / 100
    or (created_at < timestamptz '2026-12-17 00:00:00-05' and fee_cents = (price_cents * 8 + 50) / 100)),
  constraint buyer_is_not_seller check (buyer_user_id <> seller_user_id)
);
-- Whop's own numbers for the paid payment, uncapped (tax added on top and card surcharges make them larger
-- than price_cents), and Whop's updated_at, so an older re-read can never overwrite a newer one.
-- refunded_cents above is what we show: least(whop_refunded_cents, price_cents), so its check never fires.
alter table mc_private.orders add column if not exists whop_total_cents bigint check (whop_total_cents >= 0);
alter table mc_private.orders add column if not exists whop_refunded_cents bigint not null default 0 check (whop_refunded_cents >= 0);
alter table mc_private.orders add column if not exists whop_updated_at timestamptz;
-- Set when the fee Whop reports is lower than the order's 3%: access stays paused until the owner has looked.
alter table mc_private.orders add column if not exists fee_hold boolean not null default false;
-- The fee is 3% (the owner, 17 December 2026; it was 8%). A database made from an earlier copy of this file swaps its
-- fee_is_8_percent check for the 3% one. Sales saved at 8% before that date stay valid (their refunds, entitlements
-- and audit rows point at them); only new orders must be 3%. An order saved at 8% on or after that date fails the
-- check: adding it then stops with "violated by some row" and the whole file rolls back, changing nothing (run it
-- with psql -v ON_ERROR_STOP=1, or in the SQL editor, so the error stops it; README "Deploy on Supabase" step 4).
alter table mc_private.orders drop constraint if exists fee_is_8_percent;
do $$
begin
  if not exists (select 1 from pg_catalog.pg_constraint
                 where conrelid = 'mc_private.orders'::regclass and conname = 'fee_is_3_percent') then
    alter table mc_private.orders add constraint fee_is_3_percent check (fee_cents = (price_cents * 3 + 50) / 100
      or (created_at < timestamptz '2026-12-17 00:00:00-05' and fee_cents = (price_cents * 8 + 50) / 100));
  end if;
end $$;
create index if not exists orders_seller_created on mc_private.orders (seller_user_id, created_at desc, id desc);
create index if not exists orders_buyer_product on mc_private.orders (buyer_user_id, product_id, created_at desc);
create index if not exists orders_open on mc_private.orders (status, expires_at) where status in ('created','waiting','failed');

create table if not exists mc_private.external_payments (
  whop_payment_id text primary key check (whop_payment_id ~ '^pay_[A-Za-z0-9]{4,64}$'),
  seller_user_id  uuid not null references mc_private.sellers(user_id),
  whop_product_id text check (whop_product_id ~ '^prod_[A-Za-z0-9]{4,64}$'),
  total_cents     integer not null check (total_cents >= 0),
  refunded_cents  integer not null default 0 check (refunded_cents >= 0),
  state           text not null check (state in
                  ('created','waiting','paid','partly_refunded','refunded','disputed','dispute_lost','failed','expired')),
  paid_at         timestamptz,
  created_at      timestamptz not null default date_trunc('milliseconds', now()),
  updated_at      timestamptz not null default date_trunc('milliseconds', now())
);
create index if not exists external_seller_created on mc_private.external_payments (seller_user_id, created_at desc);

create table if not exists mc_private.entitlements (
  order_id      uuid primary key references mc_private.orders(id),
  buyer_user_id uuid not null references auth.users(id),
  product_id    uuid not null references mc_private.products(id),
  state         text not null check (state in ('active','paused','revoked')),
  granted_at    timestamptz not null default date_trunc('milliseconds', now()),
  changed_at    timestamptz not null default date_trunc('milliseconds', now()),
  reason        text check (char_length(reason) <= 100)
);
create index if not exists entitlements_buyer_product on mc_private.entitlements (buyer_user_id, product_id);

create table if not exists mc_private.refunds (
  id             uuid primary key,
  order_id       uuid not null references mc_private.orders(id),
  requested_by   uuid not null references auth.users(id),
  amount_cents   integer check (amount_cents > 0),
  whop_refund_id text unique check (char_length(whop_refund_id) <= 64),
  state          text not null default 'requested' check (state in ('requested','pending','succeeded','failed')),
  created_at     timestamptz not null default date_trunc('milliseconds', now()),
  updated_at     timestamptz not null default date_trunc('milliseconds', now())
);
create index if not exists refunds_order_state on mc_private.refunds (order_id, state);

create table if not exists mc_private.processed_events (
  event_id    text primary key check (char_length(event_id) between 1 and 255),
  event_type  text not null check (char_length(event_type) <= 100),
  body_sha256 text not null check (body_sha256 ~ '^[0-9a-f]{64}$'),
  outcome     text not null check (outcome in ('applied','ignored','mismatch')),
  received_at timestamptz not null default now()
);

create table if not exists mc_private.idempotency_keys (
  user_id        uuid not null,
  scope          text not null check (char_length(scope) <= 64),
  key            text not null check (key ~ '^[A-Za-z0-9_-]{16,128}$'),
  request_sha256 text not null check (request_sha256 ~ '^[0-9a-f]{64}$'),
  state          text not null check (state in ('in_progress','done','failed')),
  status_code    integer,
  response       jsonb,
  started_at     timestamptz not null,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  primary key (user_id, scope, key)
);

create table if not exists mc_private.rate_limits (
  bucket       text not null check (char_length(bucket) <= 200),
  window_start timestamptz not null,
  hits         integer not null,
  primary key (bucket, window_start)
);

create table if not exists mc_private.blocks (
  key   text primary key check (char_length(key) <= 200),
  until timestamptz not null
);

create table if not exists mc_private.audit_log (
  id           bigint primary key,           -- set by the chain trigger, in chain order
  at           timestamptz not null default date_trunc('milliseconds', now()),
  actor_type   text not null check (actor_type in ('user','whop','system','owner')),
  actor_id     text,
  action       text not null check (char_length(action) <= 64),
  subject_type text,
  subject_id   text,
  request_id   text,
  details      jsonb not null default '{}',  -- never secrets, emails or tokens
  prev_hash    bytea,
  row_hash     bytea not null
);

-- ---------------------------------------------------------------------------------------------------------
-- Row-level security: enabled and forced everywhere; read-only owner policies; no write policies.
-- ---------------------------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['sellers','products','orders','external_payments','entitlements','refunds',
                           'processed_events','idempotency_keys','rate_limits','blocks','audit_log'] loop
    execute format('alter table mc_private.%I enable row level security', t);
    execute format('alter table mc_private.%I force row level security', t);
    execute format('revoke all on mc_private.%I from public', t);
    execute format('revoke all on mc_private.%I from anon, authenticated', t);
  end loop;
end $$;

drop policy if exists sellers_self_read on mc_private.sellers;
create policy sellers_self_read on mc_private.sellers for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists products_owner_read on mc_private.products;
create policy products_owner_read on mc_private.products for select to authenticated
  using (seller_user_id = (select auth.uid()));
drop policy if exists orders_party_read on mc_private.orders;
create policy orders_party_read on mc_private.orders for select to authenticated
  using (buyer_user_id = (select auth.uid()) or seller_user_id = (select auth.uid()));
drop policy if exists entitlements_self_read on mc_private.entitlements;
create policy entitlements_self_read on mc_private.entitlements for select to authenticated
  using (buyer_user_id = (select auth.uid()));
-- external_payments, refunds, processed_events, idempotency_keys, rate_limits, blocks, audit_log: no policies.

grant select, insert, update on mc_private.sellers, mc_private.products, mc_private.orders,
  mc_private.external_payments, mc_private.entitlements, mc_private.refunds to service_role;
grant select, insert on mc_private.processed_events to service_role;
grant select, insert, update, delete on mc_private.idempotency_keys, mc_private.rate_limits, mc_private.blocks to service_role;
grant select, insert on mc_private.audit_log to service_role;
revoke update, delete, truncate on mc_private.audit_log from service_role;
-- Money rows are never deleted by the server.
revoke delete, truncate on mc_private.sellers, mc_private.products, mc_private.orders, mc_private.external_payments,
  mc_private.entitlements, mc_private.refunds, mc_private.processed_events from service_role;

-- ---------------------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_private.ts(t timestamptz) returns text
language sql stable set search_path = '' as $$
  select case when t is null then null else to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
$$;

create or replace function mc_private.seller_json(s mc_private.sellers) returns jsonb
language sql stable set search_path = '' as $$
  select case when s.user_id is null then null else jsonb_build_object(
    'userId', s.user_id, 'whopAccountId', s.whop_account_id, 'state', s.state, 'country', s.country,
    'verification', s.verification, 'canAcceptPayments', s.can_accept_payments, 'canWithdraw', s.can_withdraw,
    'statusCheckedAt', mc_private.ts(s.status_checked_at), 'createdAt', mc_private.ts(s.created_at),
    'updatedAt', mc_private.ts(s.updated_at)) end
$$;

create or replace function mc_private.product_json(r mc_private.products) returns jsonb
language sql stable set search_path = '' as $$
  select case when r.id is null then null else jsonb_build_object(
    'id', r.id, 'sellerUserId', r.seller_user_id, 'whopProductId', r.whop_product_id, 'title', r.title,
    'description', r.description, 'priceCents', r.price_cents, 'status', r.status, 'fileKey', r.file_key,
    'pendingFileKey', r.pending_file_key, 'createdAt', mc_private.ts(r.created_at), 'updatedAt', mc_private.ts(r.updated_at)) end
$$;

create or replace function mc_private.order_json(o mc_private.orders) returns jsonb
language sql stable set search_path = '' as $$
  select case when o.id is null then null else jsonb_build_object(
    'id', o.id, 'productId', o.product_id, 'sellerUserId', o.seller_user_id, 'buyerUserId', o.buyer_user_id,
    'priceCents', o.price_cents, 'feeCents', o.fee_cents, 'currency', o.currency, 'status', o.status,
    'whopCheckoutId', o.whop_checkout_id, 'whopVariantId', o.whop_variant_id, 'whopPaymentId', o.whop_payment_id,
    'purchaseUrl', o.purchase_url, 'refundedCents', o.refunded_cents, 'feeSeenCents', o.fee_seen_cents,
    'createdAt', mc_private.ts(o.created_at), 'expiresAt', mc_private.ts(o.expires_at), 'paidAt', mc_private.ts(o.paid_at),
    'updatedAt', mc_private.ts(o.updated_at), 'whopTotalCents', o.whop_total_cents, 'whopRefundedCents', o.whop_refunded_cents,
    'whopUpdatedAt', mc_private.ts(o.whop_updated_at), 'feeHold', o.fee_hold) end
$$;

create or replace function mc_private.external_json(e mc_private.external_payments) returns jsonb
language sql stable set search_path = '' as $$
  select case when e.whop_payment_id is null then null else jsonb_build_object(
    'whopPaymentId', e.whop_payment_id, 'sellerUserId', e.seller_user_id, 'whopProductId', e.whop_product_id,
    'totalCents', e.total_cents, 'refundedCents', e.refunded_cents, 'state', e.state, 'paidAt', mc_private.ts(e.paid_at),
    'createdAt', mc_private.ts(e.created_at), 'updatedAt', mc_private.ts(e.updated_at)) end
$$;

create or replace function mc_private.entitlement_json(e mc_private.entitlements) returns jsonb
language sql stable set search_path = '' as $$
  select case when e.order_id is null then null else jsonb_build_object(
    'orderId', e.order_id, 'buyerUserId', e.buyer_user_id, 'productId', e.product_id, 'state', e.state,
    'grantedAt', mc_private.ts(e.granted_at), 'changedAt', mc_private.ts(e.changed_at), 'reason', e.reason) end
$$;

create or replace function mc_private.refund_json(r mc_private.refunds) returns jsonb
language sql stable set search_path = '' as $$
  select case when r.id is null then null else jsonb_build_object(
    'id', r.id, 'orderId', r.order_id, 'requestedBy', r.requested_by, 'amountCents', r.amount_cents,
    'whopRefundId', r.whop_refund_id, 'state', r.state, 'createdAt', mc_private.ts(r.created_at),
    'updatedAt', mc_private.ts(r.updated_at)) end
$$;

create or replace function mc_private.audit_json(a mc_private.audit_log) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'at', mc_private.ts(a.at), 'actorType', a.actor_type, 'actorId', a.actor_id,
    'action', a.action, 'subjectType', a.subject_type, 'subjectId', a.subject_id, 'requestId', a.request_id,
    'details', a.details, 'prevHash', encode(a.prev_hash, 'hex'), 'rowHash', encode(a.row_hash, 'hex'))
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Append-only, hash-chained audit log
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_private.audit_canonical(a mc_private.audit_log) returns text
language sql stable set search_path = '' as $$
  select jsonb_build_array(a.id, mc_private.ts(a.at), a.actor_type, a.actor_id, a.action, a.subject_type,
                           a.subject_id, a.request_id, a.details)::text
$$;

create or replace function mc_private.audit_chain() returns trigger
language plpgsql set search_path = '' as $$
declare
  prev bytea;
  last_id bigint;
begin
  -- One writer at a time, so ids and the chain follow commit order.
  perform pg_advisory_xact_lock(hashtextextended('mc_private.audit_log', 0));
  select a.row_hash, a.id into prev, last_id from mc_private.audit_log a order by a.id desc limit 1;
  new.id := coalesce(last_id, 0) + 1;
  new.at := date_trunc('milliseconds', now());
  new.prev_hash := prev;
  new.row_hash := pg_catalog.sha256(coalesce(prev, ''::bytea) || convert_to(mc_private.audit_canonical(new), 'UTF8'));
  return new;
end $$;

create or replace function mc_private.audit_refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_log is append-only';
end $$;

drop trigger if exists audit_chain on mc_private.audit_log;
create trigger audit_chain before insert on mc_private.audit_log
  for each row execute function mc_private.audit_chain();
drop trigger if exists audit_no_update on mc_private.audit_log;
create trigger audit_no_update before update or delete on mc_private.audit_log
  for each row execute function mc_private.audit_refuse_change();
drop trigger if exists audit_no_truncate on mc_private.audit_log;
create trigger audit_no_truncate before truncate on mc_private.audit_log
  for each statement execute function mc_private.audit_refuse_change();

create or replace function mc_private.audit(e jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare a mc_private.audit_log;
begin
  if e is null or jsonb_typeof(e) <> 'object' then return null; end if;
  insert into mc_private.audit_log (actor_type, actor_id, action, subject_type, subject_id, request_id, details, row_hash)
  values (e->>'actorType', e->>'actorId', e->>'action', e->>'subjectType', e->>'subjectId', e->>'requestId',
          coalesce(e->'details', '{}'::jsonb), '\x00'::bytea)
  returning * into a;
  return mc_private.audit_json(a);
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: users and sellers
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.get_user_contact(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  -- The one security-definer function: reads only email and confirmation for one user id.
  select (select jsonb_build_object('email', u.email, 'emailConfirmed', u.email_confirmed_at is not null)
          from auth.users u where u.id = (p->>'userId')::uuid)
$$;

create or replace function mc_api.get_session_status(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  -- The second security-definer function: says only whether ONE session of ONE user is still live
  -- (not signed out or revoked, not past not_after) and the user is not banned or deleted. Nothing else.
  select to_jsonb((case when exists (
    select 1 from auth.sessions s join auth.users u on u.id = s.user_id
    where s.id = (p->>'sessionId')::uuid and s.user_id = (p->>'userId')::uuid
      and (s.not_after is null or s.not_after > now())
      and (u.banned_until is null or u.banned_until <= now())
      and u.deleted_at is null
  ) then 'active' else 'inactive' end)::text)
$$;

create or replace function mc_api.get_seller(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.seller_json(s) from mc_private.sellers s where s.user_id = (p->>'userId')::uuid)
$$;

create or replace function mc_api.get_seller_by_whop_account(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.seller_json(s) from mc_private.sellers s where s.whop_account_id = p->>'bizId')
$$;

create or replace function mc_api.begin_seller_create(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
-- Claims the right to call Whop's createAccount for this user: 'claimed', 'in_progress' (another request
-- holds a live lease) or 'exists' (already linked). The row lock makes two first calls take turns.
declare
  s mc_private.sellers;
  lease_s integer := least(greatest(coalesce((p->>'leaseSeconds')::integer, 120), 10), 600);
begin
  insert into mc_private.sellers (user_id, country, lease_id, claimed_at)
  values ((p->>'userId')::uuid, nullif(p->>'country', ''), (p->>'leaseId')::uuid, now())
  on conflict (user_id) do nothing;
  if found then return to_jsonb('claimed'::text); end if;
  select * into s from mc_private.sellers where user_id = (p->>'userId')::uuid for update;
  if s.whop_account_id is not null then return to_jsonb('exists'::text); end if;
  if s.lease_id is not null and s.claimed_at > now() - make_interval(secs => lease_s) then
    return to_jsonb('in_progress'::text);
  end if;
  update mc_private.sellers set lease_id = (p->>'leaseId')::uuid, claimed_at = now(),
    country = coalesce(country, nullif(p->>'country', '')), updated_at = date_trunc('milliseconds', now())
  where user_id = s.user_id;
  return to_jsonb('claimed'::text);
end $$;

create or replace function mc_api.release_seller_lease(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  update mc_private.sellers set lease_id = null, claimed_at = null, updated_at = date_trunc('milliseconds', now())
  where user_id = (p->>'userId')::uuid and whop_account_id is null and lease_id = (p->>'leaseId')::uuid;
  return null;
end $$;

create or replace function mc_api.set_seller_account(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
-- Links the Whop account. Never re-points a seller already linked to a DIFFERENT account (returns null).
declare s mc_private.sellers;
begin
  update mc_private.sellers set whop_account_id = p->>'bizId',
    state = case when state = 'disconnected' then state else 'active' end,
    lease_id = null, claimed_at = null, updated_at = date_trunc('milliseconds', now())
  where user_id = (p->>'userId')::uuid and (whop_account_id is null or whop_account_id = p->>'bizId')
  returning * into s;
  if not found then
    if not exists (select 1 from mc_private.sellers where user_id = (p->>'userId')::uuid) then raise exception 'seller missing'; end if;
    return null;
  end if;
  return mc_private.seller_json(s);
end $$;

create or replace function mc_api.mark_seller_conflict(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
-- Only the request that holds the lease may mark a conflict.
begin
  update mc_private.sellers set state = 'conflict', lease_id = null, claimed_at = null, updated_at = date_trunc('milliseconds', now())
  where user_id = (p->>'userId')::uuid and whop_account_id is null and lease_id = (p->>'leaseId')::uuid;
  return to_jsonb(found);
end $$;

create or replace function mc_api.update_seller_status(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare s mc_private.sellers; f jsonb := coalesce(p->'fields', '{}'::jsonb);
begin
  update mc_private.sellers set
    verification        = coalesce(f->>'verification', verification),
    can_accept_payments = coalesce((f->>'canAcceptPayments')::boolean, can_accept_payments),
    can_withdraw        = coalesce((f->>'canWithdraw')::boolean, can_withdraw),
    status_checked_at   = coalesce((f->>'statusCheckedAt')::timestamptz, status_checked_at),
    updated_at          = date_trunc('milliseconds', now())
  where user_id = (p->>'userId')::uuid returning * into s;
  if not found then return null; end if;
  return mc_private.seller_json(s);
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: products
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.create_product(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.products;
begin
  insert into mc_private.products (id, seller_user_id, title, description, price_cents)
  values ((p->>'id')::uuid, (p->>'sellerUserId')::uuid, p->>'title', coalesce(p->>'description', ''), (p->>'priceCents')::integer)
  on conflict (id) do nothing;
  select * into r from mc_private.products where id = (p->>'id')::uuid;
  if r.seller_user_id <> (p->>'sellerUserId')::uuid then return null; end if;
  return mc_private.product_json(r);
end $$;

create or replace function mc_api.set_whop_product_id(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.products;
begin
  update mc_private.products set whop_product_id = coalesce(whop_product_id, p->>'prodId'), updated_at = date_trunc('milliseconds', now())
  where id = (p->>'productId')::uuid returning * into r;
  if not found then raise exception 'product missing'; end if;
  return mc_private.product_json(r);
end $$;

create or replace function mc_api.get_product_for_seller(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.product_json(r) from mc_private.products r
          where r.id = (p->>'productId')::uuid and r.seller_user_id = (p->>'sellerUserId')::uuid)
$$;

create or replace function mc_api.get_product(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.product_json(r) from mc_private.products r where r.id = (p->>'productId')::uuid)
$$;

create or replace function mc_api.list_products_for_seller(p jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  lim integer := least(greatest(coalesce((p->>'limit')::integer, 20), 1), 50);
  st text := coalesce(p->>'status', 'all');
  after_at timestamptz := (p->'after'->>'createdAt')::timestamptz;
  after_id text := p->'after'->>'id';
  items jsonb;
  total integer;
begin
  with page as (
    select r as prod, r.created_at, r.id::text collate "C" as k
    from mc_private.products r
    where r.seller_user_id = (p->>'sellerUserId')::uuid
      and (st = 'all' or r.status = st)
      and (after_at is null or r.created_at < after_at
           or (r.created_at = after_at and r.id::text collate "C" < after_id collate "C"))
    order by r.created_at desc, k desc
    limit lim + 1
  ), numbered as (
    select prod, created_at, k, row_number() over (order by created_at desc, k desc) as rn from page
  )
  select coalesce(jsonb_agg(mc_private.product_json(prod) order by created_at desc, k desc) filter (where rn <= lim), '[]'::jsonb),
         count(*)
  into items, total from numbered;
  return jsonb_build_object('items', items, 'hasMore', total > lim);
end $$;

create or replace function mc_api.update_product(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.products; patch jsonb := coalesce(p->'patch', '{}'::jsonb);
begin
  update mc_private.products set
    title       = case when patch ? 'title' then patch->>'title' else title end,
    description = case when patch ? 'description' then patch->>'description' else description end,
    price_cents = case when patch ? 'priceCents' then (patch->>'priceCents')::integer else price_cents end,
    updated_at  = date_trunc('milliseconds', now())
  where id = (p->>'productId')::uuid and seller_user_id = (p->>'sellerUserId')::uuid
  returning * into r;
  if not found then return null; end if;
  return mc_private.product_json(r);
end $$;

create or replace function mc_api.set_product_status(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.products;
begin
  update mc_private.products set status = p->>'status', updated_at = date_trunc('milliseconds', now())
  where id = (p->>'productId')::uuid and seller_user_id = (p->>'sellerUserId')::uuid returning * into r;
  if not found then return null; end if;
  return mc_private.product_json(r);
end $$;

create or replace function mc_api.set_pending_file_key(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.products;
begin
  update mc_private.products set pending_file_key = p->>'key', updated_at = date_trunc('milliseconds', now())
  where id = (p->>'productId')::uuid and seller_user_id = (p->>'sellerUserId')::uuid returning * into r;
  if not found then return null; end if;
  return mc_private.product_json(r);
end $$;

create or replace function mc_api.confirm_product_file(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.products;
begin
  update mc_private.products set file_key = pending_file_key, pending_file_key = null, updated_at = date_trunc('milliseconds', now())
  where id = (p->>'productId')::uuid and seller_user_id = (p->>'sellerUserId')::uuid and pending_file_key = p->>'key'
  returning * into r;
  if not found then return null; end if;
  return mc_private.product_json(r);
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: orders
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.create_order(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare o mc_private.orders; r_in jsonb := p->'row';
begin
  insert into mc_private.orders (id, product_id, seller_user_id, buyer_user_id, price_cents, fee_cents, expires_at)
  values ((r_in->>'id')::uuid, (r_in->>'productId')::uuid, (r_in->>'sellerUserId')::uuid, (r_in->>'buyerUserId')::uuid,
          (r_in->>'priceCents')::integer, (r_in->>'feeCents')::integer, (r_in->>'expiresAt')::timestamptz)
  on conflict (id) do nothing;
  select * into o from mc_private.orders where id = (r_in->>'id')::uuid;
  return mc_private.order_json(o);
end $$;

create or replace function mc_api.get_order(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.order_json(o) from mc_private.orders o where o.id = (p->>'orderId')::uuid)
$$;

create or replace function mc_api.get_order_for_buyer(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.order_json(o) from mc_private.orders o
          where o.id = (p->>'orderId')::uuid and o.buyer_user_id = (p->>'buyerUserId')::uuid)
$$;

create or replace function mc_api.get_sale_for_seller(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.order_json(o) from mc_private.orders o
          where o.id = (p->>'orderId')::uuid and o.seller_user_id = (p->>'sellerUserId')::uuid)
$$;

create or replace function mc_api.find_open_order(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.order_json(o) from mc_private.orders o
          where o.buyer_user_id = (p->>'buyerUserId')::uuid and o.product_id = (p->>'productId')::uuid
            and o.price_cents = (p->>'priceCents')::integer and o.status in ('created','failed')
            and o.created_at >= (p->>'sinceIso')::timestamptz and o.expires_at > (p->>'nowIso')::timestamptz
          order by o.created_at desc limit 1)
$$;

create or replace function mc_api.set_order_checkout(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare o mc_private.orders;
begin
  update mc_private.orders set whop_checkout_id = p->>'chId', whop_variant_id = p->>'planId', purchase_url = p->>'purchaseUrl',
    updated_at = date_trunc('milliseconds', now())
  where id = (p->>'orderId')::uuid returning * into o;
  if not found then raise exception 'order missing'; end if;
  return mc_private.order_json(o);
end $$;

create or replace function mc_api.list_open_orders_for_product(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(mc_private.order_json(o)), '[]'::jsonb) from mc_private.orders o
  where o.product_id = (p->>'productId')::uuid and o.status in ('created','failed')
$$;

create or replace function mc_api.expire_order(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  update mc_private.orders set status = 'expired', updated_at = date_trunc('milliseconds', now())
  where id = (p->>'orderId')::uuid and status in ('created','failed');
  return to_jsonb(found);
end $$;

create or replace function mc_api.list_expirable_orders(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(mc_private.order_json(x)), '[]'::jsonb) from (
    select * from mc_private.orders o where o.status in ('created','failed') and o.expires_at < (p->>'nowIso')::timestamptz
    order by o.expires_at limit least(greatest(coalesce((p->>'limit')::integer, 50), 1), 200)) x
$$;

create or replace function mc_api.list_stale_open_orders(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(mc_private.order_json(x)), '[]'::jsonb) from (
    select * from mc_private.orders o where o.status in ('created','waiting') and o.whop_checkout_id is not null
      and o.created_at < (p->>'beforeIso')::timestamptz
    order by o.created_at limit least(greatest(coalesce((p->>'limit')::integer, 50), 1), 200)) x
$$;

create or replace function mc_api.set_order_display_state(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  if p->>'state' not in ('waiting','failed') then return to_jsonb(false); end if;
  update mc_private.orders set status = p->>'state', updated_at = date_trunc('milliseconds', now())
  where id = (p->>'orderId')::uuid and status in ('created','waiting','failed') and status <> p->>'state';
  return to_jsonb(found);
end $$;

create or replace function mc_api.list_orders_needing_fee_check(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(mc_private.order_json(x)), '[]'::jsonb) from (
    select * from mc_private.orders o where o.status in ('paid','partly_refunded') and o.whop_payment_id is not null
      and o.fee_seen_cents is null
    order by o.paid_at nulls last limit least(greatest(coalesce((p->>'limit')::integer, 20), 1), 200)) x
$$;

create or replace function mc_api.set_order_fee_seen(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
-- Records the fee Whop reports. With hold, access is paused until the owner has looked (docs/DESIGN.md 4).
declare hold boolean := coalesce((p->>'hold')::boolean, false);
begin
  update mc_private.orders set fee_seen_cents = (p->>'cents')::integer, fee_hold = fee_hold or hold,
    updated_at = date_trunc('milliseconds', now())
  where id = (p->>'orderId')::uuid;
  if not found then return null; end if;
  perform mc_private.audit(p->'audit');
  if hold then
    update mc_private.entitlements set state = 'paused', changed_at = date_trunc('milliseconds', now()), reason = 'fee_hold'
    where order_id = (p->>'orderId')::uuid and state = 'active';
    if found then
      perform mc_private.audit(jsonb_build_object('actorType', 'system', 'action', 'entitlement.paused', 'subjectType', 'order',
        'subjectId', p->>'orderId', 'requestId', p->'audit'->>'requestId', 'details', jsonb_build_object('reason', 'fee_hold')));
    end if;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: sales
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.list_sales_for_seller(p jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  lim integer := least(greatest(coalesce((p->>'limit')::integer, 20), 1), 50);
  st text := coalesce(p->>'status', 'all');
  seller uuid := (p->>'sellerUserId')::uuid;
  after_at timestamptz := (p->'after'->>'createdAt')::timestamptz;
  after_key text := p->'after'->>'id';
  wanted text[];
  items jsonb;
  total integer;
begin
  wanted := case st
    when 'paid' then array['paid','partly_refunded']
    when 'waiting' then array['waiting']
    when 'refunded' then array['refunded']
    when 'disputed' then array['disputed','dispute_lost']
    else null end;
  with rows as (
    select o.created_at, o.id::text collate "C" as k,
           jsonb_build_object('source', 'app', 'order', mc_private.order_json(o), 'productTitle', pr.title) as item
    from mc_private.orders o left join mc_private.products pr on pr.id = o.product_id
    where o.seller_user_id = seller and o.status not in ('created','expired','failed')
      and (wanted is null or o.status = any(wanted))
    union all
    select e.created_at, e.whop_payment_id collate "C", jsonb_build_object('source', 'whop', 'external', mc_private.external_json(e))
    from mc_private.external_payments e
    where e.seller_user_id = seller and e.state not in ('created','expired','failed')
      and (wanted is null or e.state = any(wanted))
  ), visible as (
    select * from rows
    where after_at is null or created_at < after_at or (created_at = after_at and k < after_key collate "C")
    order by created_at desc, k desc
    limit lim + 1
  ), numbered as (
    select item, created_at, k, row_number() over (order by created_at desc, k desc) as rn from visible
  )
  select coalesce(jsonb_agg(item order by created_at desc, k desc) filter (where rn <= lim), '[]'::jsonb), count(*)
  into items, total from numbered;
  return jsonb_build_object('items', items, 'hasMore', total > lim);
end $$;

create or replace function mc_api.get_external_payment_for_seller(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.external_json(e) from mc_private.external_payments e
          where e.whop_payment_id = p->>'payId' and e.seller_user_id = (p->>'sellerUserId')::uuid)
$$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: money events. Each records the event id IN THE SAME TRANSACTION as the state change.
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.has_processed_event(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select to_jsonb(exists (select 1 from mc_private.processed_events where event_id = p->>'eventId'))
$$;

create or replace function mc_private.mark_processed(p jsonb, outcome text) returns boolean
language plpgsql set search_path = '' as $$
begin
  insert into mc_private.processed_events (event_id, event_type, body_sha256, outcome)
  values (p->>'eventId', left(p->>'eventType', 100), p->>'bodySha256', outcome)
  on conflict (event_id) do nothing;
  return found;
end $$;

create or replace function mc_api.record_processed_event(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  if not mc_private.mark_processed(p, p->>'outcome') then return to_jsonb('duplicate'::text); end if;
  perform mc_private.audit(p->'audit');
  return to_jsonb('applied'::text);
end $$;

create or replace function mc_api.apply_payment_state(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
-- Applies one re-read of a Whop payment to an order, in one transaction. The same rules as the memory store:
--  'duplicate'       the event id was already processed
--  'applied'         state changed (or confirmed) and the event id recorded
--  'stale'           an older read than the one applied (Whop's updated_at older, or less refunded): no change,
--                    the event is NOT recorded (the caller re-reads)
--  'second_payment'  another payment is already this order's paid one: no change, NOT recorded
--  'ignored'         an unpaid attempt on an order another payment already paid: recorded only
-- The order is pinned to a payment only once Whop says it is paid; 'revoked' is final; refunded and
-- dispute_lost orders stay so; a fee hold keeps access paused. Whop's numbers go in uncapped columns.
declare
  o mc_private.orders;
  e mc_private.entitlements;
  prev text;
  next_state text;
  new_state text := p->>'orderState';
  ent text := p->>'entitlement';
  want text;
  is_paid boolean := (p->>'paymentStatus') = 'paid';
  pinned boolean;
  new_refunded bigint := greatest(coalesce((p->>'refundedCents')::bigint, 0), 0);
  new_total bigint := (p->>'totalCents')::bigint;
  new_at timestamptz := (p->>'whopUpdatedAt')::timestamptz;
  order_audit jsonb := '{"waiting":"order.waiting","paid":"order.paid","partly_refunded":"order.refunded","refunded":"order.refunded","disputed":"order.disputed","dispute_lost":"order.disputed","failed":"order.failed"}';
  ent_audit jsonb := '{"active":"entitlement.granted","paused":"entitlement.paused","revoked":"entitlement.revoked"}';
  refund jsonb := p->'refund';
  rid uuid;
begin
  if exists (select 1 from mc_private.processed_events where event_id = p->>'eventId') then return to_jsonb('duplicate'::text); end if;
  select * into o from mc_private.orders where id = (p->>'orderId')::uuid for update;
  if not found then raise exception 'order missing'; end if;
  if o.whop_payment_id is not null and o.whop_payment_id <> p->>'paymentId' then
    if is_paid then return to_jsonb('second_payment'::text); end if;
    if not mc_private.mark_processed(p, 'ignored') then return to_jsonb('duplicate'::text); end if;
    return to_jsonb('ignored'::text);
  end if;
  pinned := o.whop_payment_id is not null and o.whop_payment_id = p->>'paymentId';
  if pinned and ((new_at is not null and o.whop_updated_at is not null and new_at < o.whop_updated_at)
                 or new_refunded < o.whop_refunded_cents) then
    return to_jsonb('stale'::text);
  end if;
  if not mc_private.mark_processed(p, 'applied') then return to_jsonb('duplicate'::text); end if;
  prev := o.status;
  next_state := case when prev in ('refunded','dispute_lost') then prev else new_state end;
  update mc_private.orders set
    status = next_state,
    whop_payment_id = case when is_paid or pinned then p->>'paymentId' else whop_payment_id end,
    whop_refunded_cents = case when is_paid or pinned then greatest(whop_refunded_cents, new_refunded) else whop_refunded_cents end,
    whop_total_cents = case when (is_paid or pinned) and new_total is not null then new_total else whop_total_cents end,
    whop_updated_at = case when (is_paid or pinned) and new_at is not null and (whop_updated_at is null or new_at >= whop_updated_at)
                           then new_at else whop_updated_at end,
    refunded_cents = case when is_paid or pinned then least(greatest(whop_refunded_cents, new_refunded), price_cents)::integer
                          else refunded_cents end,
    paid_at = case when paid_at is null and p->>'paidAt' is not null and ent <> 'none' then (p->>'paidAt')::timestamptz else paid_at end,
    updated_at = date_trunc('milliseconds', now())
  where id = o.id
  returning * into o;
  if prev <> next_state and order_audit ? next_state then
    perform mc_private.audit(jsonb_build_object('actorType', 'whop', 'action', order_audit->>next_state, 'subjectType', 'order',
      'subjectId', o.id, 'requestId', p->>'requestId', 'details', jsonb_build_object('from', prev, 'to', next_state, 'eventType', p->>'eventType')));
  end if;

  want := case when ent = 'active' and o.fee_hold then 'paused' else ent end;
  select * into e from mc_private.entitlements where order_id = o.id for update;
  if not found then
    -- Only a verified payment.succeeded may create an entitlement.
    if (p->>'allowGrant')::boolean and want in ('active','paused') then
      insert into mc_private.entitlements (order_id, buyer_user_id, product_id, state, reason)
      values (o.id, o.buyer_user_id, o.product_id, want, left(p->>'eventType', 100));
      perform mc_private.audit(jsonb_build_object('actorType', 'whop', 'action', ent_audit->>want, 'subjectType', 'order',
        'subjectId', o.id, 'requestId', p->>'requestId', 'details', jsonb_build_object('eventType', p->>'eventType')));
    end if;
  elsif want <> 'none' and e.state <> want and e.state <> 'revoked' then
    update mc_private.entitlements set state = want, changed_at = date_trunc('milliseconds', now()), reason = left(p->>'eventType', 100)
    where order_id = o.id;
    perform mc_private.audit(jsonb_build_object('actorType', 'whop', 'action', ent_audit->>want, 'subjectType', 'order',
      'subjectId', o.id, 'requestId', p->>'requestId', 'details', jsonb_build_object('eventType', p->>'eventType')));
  end if;

  if refund is not null and jsonb_typeof(refund) = 'object' then
    update mc_private.refunds r set state = refund->>'state',
      whop_refund_id = case when r.whop_refund_id is null and not exists (
          select 1 from mc_private.refunds x where x.whop_refund_id = refund->>'whopRefundId' and x.id <> r.id)
        then refund->>'whopRefundId' else r.whop_refund_id end,
      updated_at = date_trunc('milliseconds', now())
    where r.id = (refund->>'id')::uuid and r.order_id = o.id
    returning r.id into rid;
    if rid is not null then
      perform mc_private.audit(jsonb_build_object('actorType', 'whop', 'action', 'refund.updated', 'subjectType', 'refund',
        'subjectId', rid, 'requestId', p->>'requestId', 'details', jsonb_build_object('state', refund->>'state')));
    end if;
  end if;
  return to_jsonb('applied'::text);
end $$;

create or replace function mc_api.record_external_payment(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare existing uuid;
begin
  if not mc_private.mark_processed(p, 'applied') then return to_jsonb('duplicate'::text); end if;
  select seller_user_id into existing from mc_private.external_payments where whop_payment_id = p->>'whopPaymentId' for update;
  if existing is not null and existing <> (p->>'sellerUserId')::uuid then raise exception 'external payment seller mismatch'; end if;
  insert into mc_private.external_payments (whop_payment_id, seller_user_id, whop_product_id, total_cents, refunded_cents, state, paid_at)
  values (p->>'whopPaymentId', (p->>'sellerUserId')::uuid, p->>'whopProductId', (p->>'totalCents')::integer,
          (p->>'refundedCents')::integer, p->>'state', (p->>'paidAt')::timestamptz)
  on conflict (whop_payment_id) do update set
    whop_product_id = excluded.whop_product_id, total_cents = excluded.total_cents, refunded_cents = excluded.refunded_cents,
    state = excluded.state, paid_at = coalesce(excluded.paid_at, mc_private.external_payments.paid_at),
    updated_at = date_trunc('milliseconds', now());
  return to_jsonb('applied'::text);
end $$;

create or replace function mc_api.apply_account_state(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  s mc_private.sellers;
  f jsonb := coalesce(p->'fields', '{}'::jsonb);
  pr record;
begin
  if not mc_private.mark_processed(p, 'applied') then return to_jsonb('duplicate'::text); end if;
  select * into s from mc_private.sellers where user_id = (p->>'sellerUserId')::uuid for update;
  if not found then raise exception 'seller missing'; end if;
  update mc_private.sellers set
    verification        = coalesce(f->>'verification', verification),
    can_accept_payments = coalesce((f->>'canAcceptPayments')::boolean, can_accept_payments),
    can_withdraw        = coalesce((f->>'canWithdraw')::boolean, can_withdraw),
    status_checked_at   = coalesce((f->>'statusCheckedAt')::timestamptz, status_checked_at),
    updated_at          = date_trunc('milliseconds', now())
  where user_id = s.user_id;
  if (p->>'disconnect')::boolean and s.state <> 'disconnected' then
    update mc_private.sellers set state = 'disconnected' where user_id = s.user_id;
    perform mc_private.audit(jsonb_build_object('actorType', 'whop', 'action', 'seller.disconnected', 'subjectType', 'seller',
      'subjectId', s.user_id, 'requestId', p->>'requestId', 'details', jsonb_build_object('eventType', p->>'eventType')));
    for pr in select id from mc_private.products where seller_user_id = s.user_id and status <> 'paused' order by created_at loop
      update mc_private.products set status = 'paused', updated_at = date_trunc('milliseconds', now()) where id = pr.id;
      perform mc_private.audit(jsonb_build_object('actorType', 'whop', 'action', 'product.paused', 'subjectType', 'product',
        'subjectId', pr.id, 'requestId', p->>'requestId', 'details', jsonb_build_object('reason', 'account.deleted')));
    end loop;
  end if;
  return to_jsonb('applied'::text);
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: entitlements and refunds
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.get_entitlement(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.entitlement_json(e) from mc_private.entitlements e
          where e.order_id = (p->>'orderId')::uuid and e.buyer_user_id = (p->>'buyerUserId')::uuid)
$$;

create or replace function mc_api.get_entitlement_for_product(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.entitlement_json(e) from mc_private.entitlements e
          where e.buyer_user_id = (p->>'buyerUserId')::uuid and e.product_id = (p->>'productId')::uuid
          order by case e.state when 'active' then 3 when 'paused' then 2 else 1 end desc limit 1)
$$;

create or replace function mc_api.create_refund(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
-- One open refund per order: the order row lock makes concurrent requests take turns, and a refund that
-- is still requested or pending (touched within openWindowMs) refuses a second one ('in_progress').
declare
  r mc_private.refunds;
  win_ms bigint := least(greatest(coalesce((p->>'openWindowMs')::bigint, 900000), 60000), 86400000);
begin
  select * into r from mc_private.refunds where id = (p->>'id')::uuid;
  if found then return jsonb_build_object('outcome', 'existing', 'refund', mc_private.refund_json(r)); end if;
  perform 1 from mc_private.orders where id = (p->>'orderId')::uuid for update;
  if not found then raise exception 'order missing'; end if;
  if exists (select 1 from mc_private.refunds x where x.order_id = (p->>'orderId')::uuid and x.state in ('requested','pending')
             and x.updated_at > now() - make_interval(secs => win_ms / 1000.0)) then
    return jsonb_build_object('outcome', 'in_progress', 'refund', null);
  end if;
  insert into mc_private.refunds (id, order_id, requested_by, amount_cents)
  values ((p->>'id')::uuid, (p->>'orderId')::uuid, (p->>'requestedBy')::uuid, (p->>'amountCents')::integer)
  on conflict (id) do nothing;
  select * into r from mc_private.refunds where id = (p->>'id')::uuid;
  return jsonb_build_object('outcome', 'created', 'refund', mc_private.refund_json(r));
end $$;

create or replace function mc_api.update_refund_state(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r mc_private.refunds;
begin
  update mc_private.refunds x set state = p->>'state',
    whop_refund_id = case when p->>'whopRefundId' is not null and not exists (
        select 1 from mc_private.refunds y where y.whop_refund_id = p->>'whopRefundId' and y.id <> x.id)
      then p->>'whopRefundId' else x.whop_refund_id end,
    updated_at = date_trunc('milliseconds', now())
  where x.id = (p->>'refundId')::uuid returning * into r;
  if not found then return null; end if;
  return mc_private.refund_json(r);
end $$;

create or replace function mc_api.get_refund(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select (select mc_private.refund_json(r) from mc_private.refunds r where r.id = (p->>'refundId')::uuid)
$$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: our own Idempotency-Key records, rate limits and blocks
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.idem_begin(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  r mc_private.idempotency_keys;
  now_ts timestamptz := to_timestamp((p->>'nowMs')::double precision / 1000);
  uid uuid := (p->>'userId')::uuid;
begin
  insert into mc_private.idempotency_keys (user_id, scope, key, request_sha256, state, started_at, expires_at)
  values (uid, p->>'scope', p->>'key', p->>'requestHash', 'in_progress', now_ts,
          now_ts + make_interval(secs => (p->>'ttlMs')::double precision / 1000))
  on conflict (user_id, scope, key) do nothing;
  if found then return jsonb_build_object('state', 'new'); end if;

  select * into r from mc_private.idempotency_keys where user_id = uid and scope = p->>'scope' and key = p->>'key' for update;
  if r.expires_at > now_ts then
    if r.request_sha256 <> p->>'requestHash' then return jsonb_build_object('state', 'mismatch'); end if;
    if r.state = 'done' then return jsonb_build_object('state', 'replay', 'status', r.status_code, 'body', r.response); end if;
    if r.state = 'in_progress' and now_ts - r.started_at < make_interval(secs => (p->>'staleMs')::double precision / 1000) then
      return jsonb_build_object('state', 'in_progress');
    end if;
    update mc_private.idempotency_keys set state = 'in_progress', started_at = now_ts
    where user_id = uid and scope = p->>'scope' and key = p->>'key';
  else
    update mc_private.idempotency_keys set request_sha256 = p->>'requestHash', state = 'in_progress', status_code = null,
      response = null, started_at = now_ts, expires_at = now_ts + make_interval(secs => (p->>'ttlMs')::double precision / 1000)
    where user_id = uid and scope = p->>'scope' and key = p->>'key';
  end if;
  return jsonb_build_object('state', 'new');
end $$;

create or replace function mc_api.idem_finish(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  update mc_private.idempotency_keys set state = 'done', status_code = (p->>'status')::integer, response = p->'body'
  where user_id = (p->>'userId')::uuid and scope = p->>'scope' and key = p->>'key';
  return null;
end $$;

create or replace function mc_api.idem_release(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  update mc_private.idempotency_keys set state = 'failed'
  where user_id = (p->>'userId')::uuid and scope = p->>'scope' and key = p->>'key' and state = 'in_progress';
  return null;
end $$;

create or replace function mc_api.rate_hit(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  win_ms bigint := (p->>'windowSeconds')::bigint * 1000;
  now_ms bigint := (p->>'nowMs')::bigint;
  start_ms bigint := (now_ms / win_ms) * win_ms;
  n integer;
begin
  insert into mc_private.rate_limits (bucket, window_start, hits)
  values (p->>'bucket', to_timestamp(start_ms / 1000.0), 1)
  on conflict (bucket, window_start) do update set hits = mc_private.rate_limits.hits + 1
  returning hits into n;
  return jsonb_build_object('allowed', n <= (p->>'limit')::integer,
                            'retryAfterSeconds', greatest(1, ceil((start_ms + win_ms - now_ms) / 1000.0))::integer);
end $$;

create or replace function mc_api.block_get(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select to_jsonb(coalesce((select greatest(0, ceil(extract(epoch from (b.until - to_timestamp((p->>'nowMs')::double precision / 1000)))))::integer
                            from mc_private.blocks b where b.key = p->>'key'
                              and b.until > to_timestamp((p->>'nowMs')::double precision / 1000)), 0))
$$;

create or replace function mc_api.block_set(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  insert into mc_private.blocks (key, until) values (p->>'key', to_timestamp((p->>'untilMs')::double precision / 1000))
  on conflict (key) do update set until = greatest(mc_private.blocks.until, excluded.until);
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- mc_api: audit
-- ---------------------------------------------------------------------------------------------------------
create or replace function mc_api.append_audit(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
begin
  return mc_private.audit(p->'entry');
end $$;

create or replace function mc_api.verify_audit_chain(p jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  a mc_private.audit_log;
  prev bytea := null;
  n integer := 0;
begin
  for a in select * from mc_private.audit_log order by id loop
    n := n + 1;
    if a.prev_hash is distinct from prev
       or a.row_hash <> pg_catalog.sha256(coalesce(prev, ''::bytea) || convert_to(mc_private.audit_canonical(a), 'UTF8')) then
      return jsonb_build_object('ok', false, 'brokenAt', a.id, 'rows', n);
    end if;
    prev := a.row_hash;
  end loop;
  return jsonb_build_object('ok', true, 'brokenAt', null, 'rows', n);
end $$;

-- Housekeeping, run by pg_cron (below) or by hand. The audit log is never deleted.
create or replace function mc_api.housekeeping(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare a integer; b integer; c integer; d integer;
begin
  delete from mc_private.idempotency_keys where expires_at < now(); get diagnostics a = row_count;
  delete from mc_private.rate_limits where window_start < now() - interval '1 day'; get diagnostics b = row_count;
  delete from mc_private.blocks where until < now(); get diagnostics c = row_count;
  -- processed_events keeps 90 days (Whop retries for far less); the delete needs the owner role.
  d := 0;
  return jsonb_build_object('idempotencyKeys', a, 'rateLimits', b, 'blocks', c, 'processedEvents', d);
end $$;

-- ---------------------------------------------------------------------------------------------------------
-- Function privileges: EXECUTE for service_role only (Postgres grants EXECUTE to PUBLIC by default).
-- ---------------------------------------------------------------------------------------------------------
revoke execute on all functions in schema mc_api from public;
revoke execute on all functions in schema mc_private from public;
do $$
begin
  execute 'revoke execute on all functions in schema mc_api from anon, authenticated';
  execute 'revoke execute on all functions in schema mc_private from anon, authenticated';
end $$;
grant execute on all functions in schema mc_api to service_role;
grant execute on all functions in schema mc_private to service_role;

commit;

-- ---------------------------------------------------------------------------------------------------------
-- Supabase only (skipped elsewhere): the PRIVATE bucket for product files, and the nightly housekeeping.
-- ---------------------------------------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('product-files', 'product-files', false, 209715200,
            array['application/pdf','application/zip','application/epub+zip','image/png','image/jpeg','audio/mpeg','video/mp4'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('mc-housekeeping', '17 3 * * *', 'select mc_api.housekeeping(''{}''::jsonb)');
    perform cron.schedule('mc-processed-events', '23 3 * * *',
      'delete from mc_private.processed_events where received_at < now() - interval ''90 days''');
  end if;
end $$;
