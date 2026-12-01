-- 20261201000400_stock.sql
-- Counter stock: items (tiles, bathroom fixtures, kitchen supplies, hardware, glass,
-- profiles), staff-only costs, quantity per branch with reorder levels, a movement row for
-- EVERY stock change, sale items (a sale item automatically takes stock out of the sale's
-- branch), transfers between branches, and purchase orders from suppliers.
-- No stock is seeded: quantities start at zero / empty until the owner enters them.

create type public.stock_category as enum ('tiles', 'bathroom_fixtures', 'kitchen_supplies', 'hardware', 'glass', 'profiles');
create type public.stock_reason as enum ('opening', 'receive', 'sale', 'sale_void', 'transfer_out', 'transfer_in', 'adjustment', 'stock_take', 'return', 'damage');
create type public.transfer_status as enum ('draft', 'sent', 'received', 'cancelled');
create type public.po_status as enum ('draft', 'ordered', 'partly_received', 'received', 'cancelled');

create sequence public.transfer_number_seq;
create sequence public.po_number_seq;

create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  barcode text unique,
  name text not null,
  category public.stock_category not null,
  unit text not null default 'each',
  sell_price numeric(12,2) check (sell_price >= 0),   -- NULL = not priced yet
  supplier_id uuid references public.suppliers (id) on delete set null,
  active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index stock_items_category_idx on public.stock_items (category, name);
create index stock_items_supplier_id_idx on public.stock_items (supplier_id);
create index stock_items_name_idx on public.stock_items (lower(name));
create index stock_items_is_sample_idx on public.stock_items (is_sample) where is_sample;
create trigger stock_items_updated_at before update on public.stock_items for each row execute function app.set_updated_at();

create table public.stock_item_costs (
  stock_item_id uuid primary key references public.stock_items (id) on delete cascade,
  unit_cost numeric(12,2) check (unit_cost >= 0),
  updated_at timestamptz not null default now()
);
create trigger stock_item_costs_updated_at before update on public.stock_item_costs for each row execute function app.set_updated_at();

create table public.stock_levels (
  stock_item_id uuid not null references public.stock_items (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete cascade,
  qty numeric(12,3) not null default 0,   -- may go negative (offline sales); dashboard flags it
  reorder_level numeric(12,3) check (reorder_level >= 0),
  updated_at timestamptz not null default now(),
  primary key (stock_item_id, branch_id)
);
create index stock_levels_branch_id_idx on public.stock_levels (branch_id);
create trigger stock_levels_updated_at before update on public.stock_levels for each row execute function app.set_updated_at();

create table public.stock_transfers (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.doc_number('HS-TR-', nextval('public.transfer_number_seq')),
  from_branch_id uuid not null references public.branches (id),
  to_branch_id uuid not null references public.branches (id),
  status public.transfer_status not null default 'draft',
  sent_at timestamptz,
  received_at timestamptz,
  created_by uuid references public.staff (id) on delete set null,
  received_by uuid references public.staff (id) on delete set null,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stock_transfers_different_branches check (from_branch_id <> to_branch_id)
);
create index stock_transfers_from_idx on public.stock_transfers (from_branch_id, status);
create index stock_transfers_to_idx on public.stock_transfers (to_branch_id, status);
create index stock_transfers_created_by_idx on public.stock_transfers (created_by);
create index stock_transfers_received_by_idx on public.stock_transfers (received_by);
create trigger stock_transfers_updated_at before update on public.stock_transfers for each row execute function app.set_updated_at();

create table public.stock_transfer_lines (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null references public.stock_transfers (id) on delete cascade,
  stock_item_id uuid not null references public.stock_items (id),
  quantity numeric(12,3) not null check (quantity > 0)
);
create index stock_transfer_lines_transfer_idx on public.stock_transfer_lines (transfer_id);
create index stock_transfer_lines_item_idx on public.stock_transfer_lines (stock_item_id);

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.doc_number('HS-PO-', nextval('public.po_number_seq')),
  supplier_id uuid references public.suppliers (id) on delete set null,
  branch_id uuid not null references public.branches (id),
  status public.po_status not null default 'draft',
  ordered_at timestamptz,
  expected_date date,
  total numeric(12,2),
  notes text,
  created_by uuid references public.staff (id) on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index purchase_orders_branch_status_idx on public.purchase_orders (branch_id, status);
create index purchase_orders_supplier_id_idx on public.purchase_orders (supplier_id);
create index purchase_orders_created_by_idx on public.purchase_orders (created_by);
create trigger purchase_orders_updated_at before update on public.purchase_orders for each row execute function app.set_updated_at();

create table public.purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  stock_item_id uuid references public.stock_items (id) on delete set null,
  description text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  quantity_received numeric(12,3) not null default 0 check (quantity_received >= 0),
  unit_cost numeric(12,2) check (unit_cost >= 0),
  line_total numeric(12,2) generated always as (round(unit_cost * quantity, 2)) stored
);
create index purchase_order_lines_po_idx on public.purchase_order_lines (purchase_order_id);
create index purchase_order_lines_item_idx on public.purchase_order_lines (stock_item_id);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id) on delete cascade,
  stock_item_id uuid references public.stock_items (id) on delete set null,
  description text not null,              -- name snapshot
  sku text,
  quantity numeric(12,3) not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) generated always as (round(unit_price * quantity, 2)) stored,
  created_at timestamptz not null default now()
);
create index sale_items_sale_id_idx on public.sale_items (sale_id);
create index sale_items_stock_item_id_idx on public.sale_items (stock_item_id);

-- Every change to stock is a movement; levels are derived from movements.
-- Lock order: every function that writes several movements inserts them ordered by
-- stock_item_id, so a sale, a transfer and a stock-take at the same branch lock stock_levels
-- rows in the same order and cannot deadlock each other.
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  stock_item_id uuid not null references public.stock_items (id) on delete cascade,
  branch_id uuid not null references public.branches (id),
  delta numeric(12,3) not null check (delta <> 0),
  reason public.stock_reason not null,
  sale_item_id uuid references public.sale_items (id) on delete set null,
  transfer_id uuid references public.stock_transfers (id) on delete set null,
  purchase_order_id uuid references public.purchase_orders (id) on delete set null,
  note text,
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now()
);
create index stock_movements_item_branch_idx on public.stock_movements (stock_item_id, branch_id, created_at desc);
create index stock_movements_branch_created_idx on public.stock_movements (branch_id, created_at desc);
create index stock_movements_sale_item_id_idx on public.stock_movements (sale_item_id);
create index stock_movements_transfer_id_idx on public.stock_movements (transfer_id);
create index stock_movements_po_id_idx on public.stock_movements (purchase_order_id);
create index stock_movements_created_by_idx on public.stock_movements (created_by);

-- ---------------------------------------------------------------------------
-- Triggers

-- A movement updates the branch level (creating it at 0 first if needed).
create or replace function app.apply_stock_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stock_levels as l (stock_item_id, branch_id, qty)
  values (new.stock_item_id, new.branch_id, new.delta)
  on conflict (stock_item_id, branch_id) do update set qty = l.qty + excluded.qty;
  return null;
end $$;
create trigger stock_movements_apply after insert on public.stock_movements for each row execute function app.apply_stock_movement();

-- Movements are history: never changed or deleted (except sample rows by clear_sample_data()).
create or replace function app.forbid_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- clear_sample_data() removes sample rows (and rows cascading from them) in one transaction.
  if current_setting('app.clearing_sample_data', true) = 'on' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception '% rows cannot be changed or deleted.', tg_table_name using errcode = '42501';
end $$;
create trigger stock_movements_immutable before update or delete on public.stock_movements for each row execute function app.forbid_change();

-- A sale item takes stock out at the SALE's branch.
create or replace function app.sale_item_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_branch uuid;
begin
  if new.stock_item_id is null then return null; end if;
  select s.branch_id into v_branch from public.sales s where s.id = new.sale_id;
  insert into public.stock_movements (stock_item_id, branch_id, delta, reason, sale_item_id, created_by)
  values (new.stock_item_id, v_branch, -new.quantity, 'sale', new.id, (select auth.uid()));
  return null;
end $$;
create trigger sale_items_stock after insert on public.sale_items for each row execute function app.sale_item_stock();
create trigger sale_items_immutable before update on public.sale_items for each row execute function app.forbid_change();

-- Voiding a sale puts its stock back.
create or replace function app.sale_void_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'voided' and old.status <> 'voided' then
    insert into public.stock_movements (stock_item_id, branch_id, delta, reason, sale_item_id, created_by, note)
    select si.stock_item_id, new.branch_id, si.quantity, 'sale_void', si.id, (select auth.uid()), new.void_reason
    from public.sale_items si where si.sale_id = new.id and si.stock_item_id is not null order by si.stock_item_id;
  elsif old.status = 'voided' and new.status <> 'voided' then
    raise exception 'A voided sale cannot be reopened.' using errcode = '42501';
  end if;
  return null;
end $$;
create trigger sales_void_stock after update of status on public.sales for each row execute function app.sale_void_stock();

-- Transfers: "sent" takes stock out of the sending branch, "received" adds it at the receiver.
create or replace function app.transfer_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return null; end if;
  if new.status = 'sent' and old.status = 'draft' then
    insert into public.stock_movements (stock_item_id, branch_id, delta, reason, transfer_id, created_by)
    select l.stock_item_id, new.from_branch_id, -l.quantity, 'transfer_out', new.id, (select auth.uid())
    from public.stock_transfer_lines l where l.transfer_id = new.id order by l.stock_item_id;
  elsif new.status = 'received' and old.status = 'sent' then
    insert into public.stock_movements (stock_item_id, branch_id, delta, reason, transfer_id, created_by)
    select l.stock_item_id, new.to_branch_id, l.quantity, 'transfer_in', new.id, (select auth.uid())
    from public.stock_transfer_lines l where l.transfer_id = new.id order by l.stock_item_id;
  elsif new.status = 'cancelled' and old.status = 'sent' then
    insert into public.stock_movements (stock_item_id, branch_id, delta, reason, transfer_id, created_by, note)
    select l.stock_item_id, new.from_branch_id, l.quantity, 'transfer_in', new.id, (select auth.uid()), 'Transfer cancelled'
    from public.stock_transfer_lines l where l.transfer_id = new.id order by l.stock_item_id;
  elsif not (new.status = 'cancelled' and old.status = 'draft') then
    raise exception 'A transfer cannot go from % to %.', old.status, new.status using errcode = '22023';
  end if;
  return null;
end $$;
create trigger stock_transfers_stock after update of status on public.stock_transfers for each row execute function app.transfer_stock();

create or replace function app.set_transfer_dates() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'sent' and old.status <> 'sent' then new.sent_at := coalesce(new.sent_at, now()); end if;
  if new.status = 'received' and old.status <> 'received' then
    new.received_at := coalesce(new.received_at, now());
    new.received_by := coalesce(new.received_by, (select auth.uid()));
  end if;
  return new;
end $$;
create trigger stock_transfers_dates before update of status on public.stock_transfers for each row execute function app.set_transfer_dates();
