-- 20261201000100_core.sql
-- Core reference data: branches, business settings (single row), staff (linked to
-- Supabase Auth), customers, properties, the website catalogue (products), staff-only
-- product costs, price rules and suppliers. Also the private "app" schema that holds
-- helper and trigger functions (it is NOT exposed through the API).
--
-- Conventions used by every migration:
--   * money is numeric(12,2); timestamps are timestamptz; business dates use America/Jamaica
--   * NULL means "not known yet / [Owner to fill in]" - nothing is invented
--   * is_sample = true marks rows created by load_sample_data() (removed by clear_sample_data())

-- ---------------------------------------------------------------------------
-- Private helper schema (not in the API's exposed schemas)
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated, service_role;

-- Functions are not executable by everyone by default; each one is granted explicitly.
alter default privileges in schema app revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;
-- Anonymous visitors never get table or sequence access (website writes go through RPCs).
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
-- Signed-in users never get TRUNCATE / REFERENCES / TRIGGER (RLS cannot stop TRUNCATE).
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

-- pg_graphql is not used by the website or dashboard (both use the REST API). Removing it
-- keeps the schema from being discoverable via /graphql/v1 (advisor lints 0026/0027).
-- If your project does not allow this from SQL, the migration carries on and you can switch
-- it off in Dashboard > Database > Extensions instead.
do $$
begin
  drop extension if exists pg_graphql;
exception when others then
  raise notice 'pg_graphql left installed (%); disable it in Database > Extensions.', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- Enums
create type public.staff_role as enum ('owner', 'manager', 'branch_manager', 'sales_rep', 'installer');
create type public.product_category as enum ('windows', 'doors', 'showers', 'railings', 'blinds', 'commercial');
create type public.size_mode as enum ('fixed', 'made_to_measure');

-- ---------------------------------------------------------------------------
-- Generic helpers
create or replace function app.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Today's business date in Jamaica.
create or replace function app.jm_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Jamaica')::date
$$;

-- Jamaican phone normalising: 7 digits => +1876xxxxxxx; 10 digits starting 876/658 =>
-- +1xxxxxxxxxx; 11 digits starting 1 => +1xxxxxxxxxx; anything else => NULL (rejected).
create or replace function app.normalise_phone(p text) returns text
language sql immutable set search_path = '' as $$
  select case
    when d ~ '^[0-9]{7}$' then '+1876' || d
    when d ~ '^(876|658)[0-9]{7}$' then '+1' || d
    when d ~ '^1[0-9]{10}$' then '+' || d
    else null
  end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d) s
$$;

-- "HS-Q-" + 4-digit zero padded number (grows past 9999 without truncating).
create or replace function app.doc_number(prefix text, n bigint) returns text
language sql immutable set search_path = '' as $$
  select prefix || lpad(n::text, greatest(4, length(n::text)), '0')
$$;

grant execute on function app.jm_today() to anon, authenticated, service_role;
grant execute on function app.normalise_phone(text) to anon, authenticated, service_role;
grant execute on function app.doc_number(text, bigint) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Branches (9, from src/config.js via seed.sql)
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  address text not null,
  parish text,
  phones text[] not null default '{}',
  fax text,
  email text,
  lat numeric(9,6),
  lng numeric(9,6),
  location_approximate boolean not null default true,  -- 8 of 9 map pins are approximate [Owner to fill in]
  hours jsonb,                                          -- NULL = use business hours in settings
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.branches is 'The 9 Home Solutions branches. hours NULL = business hours from settings.';
create trigger branches_updated_at before update on public.branches for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Settings (exactly one row, id = 1)
create table public.settings (
  id int primary key default 1 check (id = 1),
  business_name text not null,
  legal_name text,
  tagline text,
  strapline text,
  founded_year int,
  mission text,
  vision text,
  email text,
  whatsapp text,                         -- [Owner to fill in: WhatsApp number]
  instagram_url text,
  facebook_url text,
  findyello_url text,
  timezone text not null default 'America/Jamaica',
  currency text not null default 'JMD',
  hours jsonb not null,                  -- {"mon":["09:00","17:00"],...,"sun":null}
  price_source text,
  also_stocks text[] not null default '{}',
  finishes jsonb,
  gct_registered boolean,                -- [Owner to fill in: GCT registered?]
  gct_number text,                       -- [Owner to fill in]
  gct_rate numeric(5,2) check (gct_rate between 0 and 100),  -- percent, e.g. 15.00 [Owner to fill in]
  quote_validity_days int check (quote_validity_days > 0),  -- [Owner to fill in]
  quote_terms text,                      -- [Owner to fill in]
  receipt_footer text,                   -- [Owner to fill in]
  installation_rate_per_opening numeric(12,2) check (installation_rate_per_opening >= 0), -- [Owner to fill in]
  delivery_rate numeric(12,2) check (delivery_rate >= 0),  -- [Owner to fill in]
  delivery_rate_note text,
  sales_rep_max_discount_pct numeric(5,2) check (sales_rep_max_discount_pct between 0 and 100), -- NULL = sales reps cannot discount
  reviews_permission boolean,            -- [Owner to fill in: review permission] NULL/false = the website keeps reviews hidden
  sample_data_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
comment on table public.settings is 'Single row of business settings. NULL fields are [Owner to fill in].';
create trigger settings_updated_at before update on public.settings for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Staff: one row per Supabase Auth user (created inactive by a trigger on auth.users)
create table public.staff (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.staff_role,                -- NULL until the owner activates the account
  active boolean not null default false,
  branch_id uuid references public.branches (id) on delete set null,
  name text,
  phone text,
  email text,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_active_needs_role check (not active or role is not null),
  constraint staff_branch_roles_need_branch check (not active or role not in ('branch_manager', 'sales_rep') or branch_id is not null)
);
comment on table public.staff is 'Dashboard users. role NULL / active false = waiting for the owner to activate.';
create index staff_branch_id_idx on public.staff (branch_id);
create trigger staff_updated_at before update on public.staff for each row execute function app.set_updated_at();

-- Counter-lock PIN, kept apart from staff so the hash is never readable through the API.
create table public.staff_pins (
  staff_id uuid primary key references public.staff (id) on delete cascade,
  pin_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
comment on table public.staff_pins is 'Counter screen PIN (bcrypt). Only reachable through set_my_pin / verify_my_pin.';

-- ---------------------------------------------------------------------------
-- Customers (unique normalised phone) and their properties / sites
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^\+1[0-9]{10}$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  parish text,
  branch_id uuid references public.branches (id) on delete set null,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_branch_id_idx on public.customers (branch_id);
create index customers_name_idx on public.customers (lower(name));
create index customers_is_sample_idx on public.customers (is_sample) where is_sample;
create trigger customers_updated_at before update on public.customers for each row execute function app.set_updated_at();

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  address text not null,
  parish text,
  lat numeric(9,6),
  lng numeric(9,6),
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index properties_customer_id_idx on public.properties (customer_id);
create trigger properties_updated_at before update on public.properties for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Catalogue: the 36 website products (seed.sql). sell_price NULL = "Price on request".
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  category public.product_category not null,
  material text,
  name text not null,
  spec text,
  finishes_allowed text[] not null default '{}',
  finish_kind text,
  size_mode public.size_mode not null default 'made_to_measure',
  fixed_width_in numeric(6,2) check (fixed_width_in > 0),
  fixed_height_in numeric(6,2) check (fixed_height_in > 0),
  sell_price numeric(12,2) check (sell_price >= 0),
  price_source_note text,
  image_path text,
  active boolean not null default true,
  show_on_website boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_fixed_size check (size_mode <> 'fixed' or (fixed_width_in is not null and fixed_height_in is not null))
);
comment on column public.products.sell_price is 'NULL = Price on request. Only the 10 steel / wrought-iron doors have prices (archived Feb 2025).';
create index products_category_idx on public.products (category, sort_order);
create trigger products_updated_at before update on public.products for each row execute function app.set_updated_at();

-- Staff-only cost prices (owner / manager). [Owner to fill in]
create table public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  unit_cost numeric(12,2) check (unit_cost >= 0),
  cost_note text,
  updated_at timestamptz not null default now()
);
create trigger product_costs_updated_at before update on public.product_costs for each row execute function app.set_updated_at();

-- Price rules for made-to-measure lines; every amount NULL until the owner fills it in.
create table public.price_rules (
  id uuid primary key default gen_random_uuid(),
  category public.product_category,       -- NULL = any category
  material text,                          -- NULL = any material
  finish text,                            -- NULL = any finish
  rate_per_sq_ft numeric(12,2) check (rate_per_sq_ft >= 0),
  finish_surcharge_per_sq_ft numeric(12,2) check (finish_surcharge_per_sq_ft >= 0),
  installation_per_opening numeric(12,2) check (installation_per_opening >= 0),
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint price_rules_scope_unique unique nulls not distinct (category, material, finish)
);
comment on table public.price_rules is 'Made-to-measure pricing: sq ft x rate + finish surcharge + installation per opening. All NULL = [Owner to fill in].';
create trigger price_rules_updated_at before update on public.price_rules for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  address text,
  notes text,
  active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger suppliers_updated_at before update on public.suppliers for each row execute function app.set_updated_at();
