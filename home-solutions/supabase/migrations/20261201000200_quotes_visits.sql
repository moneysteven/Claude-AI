-- 20261201000200_quotes_visits.sql
-- Quotes (HS-Q-0001...), their lines exactly as the website basket holds them, a version
-- snapshot for every re-price, site-visit requests from the website, scheduled site visits,
-- per-opening measurements and visit photos.

create type public.quote_status as enum ('new', 'measuring', 'pricing', 'sent', 'accepted', 'lost', 'expired');
create type public.quote_source as enum ('website', 'phone', 'walk_in', 'whatsapp', 'email');
create type public.visit_slot as enum ('morning', 'afternoon');
create type public.visit_request_status as enum ('new', 'contacted', 'scheduled', 'cancelled');
create type public.site_visit_status as enum ('requested', 'confirmed', 'done', 'no_show', 'cancelled');

create sequence public.quote_number_seq;
create sequence public.sample_quote_number_seq;

-- ---------------------------------------------------------------------------
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default app.doc_number('HS-Q-', nextval('public.quote_number_seq')),
  branch_id uuid not null references public.branches (id),
  customer_id uuid references public.customers (id) on delete set null,
  property_id uuid references public.properties (id) on delete set null,
  status public.quote_status not null default 'new',
  lost_reason text,
  valid_until date,
  source public.quote_source not null default 'phone',
  assigned_to uuid references public.staff (id) on delete set null,
  gct_rate numeric(5,2) check (gct_rate between 0 and 100),       -- percent
  discount numeric(12,2) not null default 0 check (discount >= 0),
  subtotal numeric(12,2),                                          -- NULL while any line is unpriced ("TBC")
  gct_amount numeric(12,2),
  total numeric(12,2),
  photo_path text,                                                 -- storage: quote-photos bucket
  customer_name text,                                              -- snapshot as submitted
  customer_phone text,
  customer_email text,
  notes text,
  bulk_flagged boolean not null default false,                     -- arrived during an unusual burst of website requests: check before calling
  is_sample boolean not null default false,
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  first_response_at timestamptz,
  sent_at timestamptz,
  accepted_at timestamptz,
  lost_at timestamptz
);
create index quotes_branch_status_idx on public.quotes (branch_id, status, created_at desc);
create index quotes_customer_id_idx on public.quotes (customer_id);
create index quotes_property_id_idx on public.quotes (property_id);
create index quotes_assigned_to_idx on public.quotes (assigned_to);
create index quotes_created_by_idx on public.quotes (created_by);
create index quotes_status_created_idx on public.quotes (status, created_at desc);
create index quotes_phone_created_idx on public.quotes (customer_phone, created_at desc);
create index quotes_source_created_idx on public.quotes (source, created_at desc);
create unique index quotes_photo_path_key on public.quotes (photo_path) where photo_path is not null;
create index quotes_is_sample_idx on public.quotes (is_sample) where is_sample;
create trigger quotes_updated_at before update on public.quotes for each row execute function app.set_updated_at();

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  position int not null default 0,
  product_id uuid references public.products (id) on delete set null,
  product_slug text,
  product_name text not null,            -- snapshot
  category public.product_category,
  material text,
  model text,
  finish text,
  width_in numeric(6,2) check (width_in > 0),
  height_in numeric(6,2) check (height_in > 0),
  quantity int not null default 1 check (quantity between 1 and 9999),
  unit_price numeric(12,2) check (unit_price >= 0),               -- NULL = Price on request / TBC
  size_to_confirm boolean not null default false,
  line_total numeric(12,2) generated always as (round(unit_price * quantity, 2)) stored,
  price_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quote_lines_quote_id_idx on public.quote_lines (quote_id, position);
create index quote_lines_product_id_idx on public.quote_lines (product_id);
create trigger quote_lines_updated_at before update on public.quote_lines for each row execute function app.set_updated_at();

create table public.quote_versions (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  subtotal numeric(12,2),
  total numeric(12,2),
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (quote_id, version)
);
create index quote_versions_created_by_idx on public.quote_versions (created_by);

-- ---------------------------------------------------------------------------
create table public.site_visit_requests (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  customer_id uuid references public.customers (id) on delete set null,
  name text not null,
  phone text not null,
  preferred_date date not null,
  slot public.visit_slot not null,
  needs text[] not null default '{}',
  notes text,
  status public.visit_request_status not null default 'new',
  source public.quote_source not null default 'website',
  handled_by uuid references public.staff (id) on delete set null,
  first_response_at timestamptz,
  bulk_flagged boolean not null default false,  -- arrived during an unusual burst of website requests: check before calling
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index site_visit_requests_branch_status_idx on public.site_visit_requests (branch_id, status, created_at desc);
create index site_visit_requests_customer_id_idx on public.site_visit_requests (customer_id);
create index site_visit_requests_handled_by_idx on public.site_visit_requests (handled_by);
create index site_visit_requests_phone_created_idx on public.site_visit_requests (phone, created_at desc);
create index site_visit_requests_created_idx on public.site_visit_requests (created_at desc);
create index site_visit_requests_is_sample_idx on public.site_visit_requests (is_sample) where is_sample;
create trigger site_visit_requests_updated_at before update on public.site_visit_requests for each row execute function app.set_updated_at();

create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  request_id uuid references public.site_visit_requests (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  property_id uuid references public.properties (id) on delete set null,
  quote_id uuid references public.quotes (id) on delete set null,
  scheduled_date date not null,
  slot public.visit_slot not null,
  assigned_to uuid references public.staff (id) on delete set null,  -- installer or rep
  status public.site_visit_status not null default 'requested',
  address text,
  notes text,
  completed_at timestamptz,
  is_sample boolean not null default false,
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index site_visits_branch_date_idx on public.site_visits (branch_id, scheduled_date, slot);
create index site_visits_assigned_date_idx on public.site_visits (assigned_to, scheduled_date);
create index site_visits_request_id_idx on public.site_visits (request_id);
create index site_visits_customer_id_idx on public.site_visits (customer_id);
create index site_visits_property_id_idx on public.site_visits (property_id);
create index site_visits_quote_id_idx on public.site_visits (quote_id);
create index site_visits_created_by_idx on public.site_visits (created_by);
create index site_visits_is_sample_idx on public.site_visits (is_sample) where is_sample;
create trigger site_visits_updated_at before update on public.site_visits for each row execute function app.set_updated_at();

create table public.visit_measurements (
  id uuid primary key default gen_random_uuid(),
  site_visit_id uuid not null references public.site_visits (id) on delete cascade,
  position int not null default 0,
  label text not null,                   -- e.g. "Kitchen window"
  width_in numeric(6,2) check (width_in > 0),
  height_in numeric(6,2) check (height_in > 0),
  quantity int not null default 1 check (quantity between 1 and 9999),
  product_id uuid references public.products (id) on delete set null,
  finish text,
  notes text,
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index visit_measurements_visit_idx on public.visit_measurements (site_visit_id, position);
create index visit_measurements_product_id_idx on public.visit_measurements (product_id);
create index visit_measurements_created_by_idx on public.visit_measurements (created_by);
create trigger visit_measurements_updated_at before update on public.visit_measurements for each row execute function app.set_updated_at();

create table public.visit_photos (
  id uuid primary key default gen_random_uuid(),
  site_visit_id uuid not null references public.site_visits (id) on delete cascade,
  measurement_id uuid references public.visit_measurements (id) on delete set null,
  storage_path text not null unique,     -- storage: visit-photos bucket, always "<site_visit_id>/<file>"
  caption text,
  created_by uuid references public.staff (id) on delete set null,
  created_at timestamptz not null default now(),
  -- A row can only point at files under its own visit's folder, so pointing a row at someone
  -- else's file path never grants read access to it (storage policy hs_staff_select).
  constraint visit_photos_path_in_own_folder check (storage_path like site_visit_id::text || '/%' and storage_path not like '%..%')
);
create index visit_photos_visit_idx on public.visit_photos (site_visit_id);
create index visit_photos_measurement_id_idx on public.visit_photos (measurement_id);
create index visit_photos_created_by_idx on public.visit_photos (created_by);
