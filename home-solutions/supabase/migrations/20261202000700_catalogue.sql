-- 2026120207_catalogue.sql
-- Catalogue & stock screen (DASHBOARD-BRIEF §4 "Catalogue & stock"). Idempotent; safe to re-run.
--
-- 1. product-photos bucket: the owner / a manager uploads a new photo for one of the 36 website
--    products from the dashboard. The bucket is PUBLIC-READ (the website shows product photos to
--    everyone, like the photos it already ships), accepts only JPEG / PNG / WebP up to 5 MB (no
--    SVG or other types that can carry script), and only owner / manager may upload or remove
--    files, only as products/<product slug>/<file>.<jpg|jpeg|png|webp>. Nobody else can write.
-- 2. create_stock_transfer(payload) and create_purchase_order(payload): create a transfer / a
--    purchase order WITH its lines in one transaction (no half-made drafts). SECURITY INVOKER: the
--    caller's Row Level Security and the existing guards decide everything (owner / manager
--    anywhere, branch manager from / at their own branch; sales reps and installers cannot).

-- ---------------------------------------------------------------------------------------------
-- 1. Product photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists hs_product_photos_insert on storage.objects;
create policy hs_product_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-photos'
    and (select app.is_all_branch())
    and name ~ '^products/[a-z0-9-]+/[A-Za-z0-9][A-Za-z0-9._-]*\.(jpe?g|png|webp)$'
    and name not like '%..%'
  );

-- Staff list / read their own bucket through the API (removing a file needs read access too; the public
-- URL serves everyone without this policy).
drop policy if exists hs_product_photos_select on storage.objects;
create policy hs_product_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'product-photos' and (select app.is_all_branch()));

drop policy if exists hs_product_photos_delete on storage.objects;
create policy hs_product_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-photos' and (select app.is_all_branch()));

-- ---------------------------------------------------------------------------------------------
-- 2a. Transfer with lines in one go.
-- payload: {"from_branch_id": uuid, "to_branch_id": uuid, "notes": text,
--           "lines": [{"stock_item_id": uuid, "quantity": 3}], "send": true|false}
create or replace function public.create_stock_transfer(p_payload jsonb)
returns public.stock_transfers language plpgsql security invoker set search_path = '' as $$
declare t public.stock_transfers; x jsonb; v_qty numeric; v_n int := 0;
begin
  if (p_payload ->> 'from_branch_id') is null or (p_payload ->> 'to_branch_id') is null then
    raise exception 'Choose the branch sending and the branch receiving.' using errcode = '22023';
  end if;
  if (p_payload ->> 'from_branch_id') = (p_payload ->> 'to_branch_id') then
    raise exception 'Choose two different branches.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_payload -> 'lines') is distinct from 'array' or jsonb_array_length(p_payload -> 'lines') = 0 then
    raise exception 'Add at least one item to the transfer.' using errcode = '22023';
  end if;
  insert into public.stock_transfers (from_branch_id, to_branch_id, status, notes)
  values ((p_payload ->> 'from_branch_id')::uuid, (p_payload ->> 'to_branch_id')::uuid, 'draft',
          nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''))
  returning * into t;
  for x in select e from jsonb_array_elements(p_payload -> 'lines') e order by e ->> 'stock_item_id' loop
    v_qty := nullif(x ->> 'quantity', '')::numeric;
    if v_qty is null or v_qty <= 0 then raise exception 'Enter a quantity above 0 for every item.' using errcode = '22023'; end if;
    insert into public.stock_transfer_lines (transfer_id, stock_item_id, quantity)
    values (t.id, (x ->> 'stock_item_id')::uuid, v_qty);
    v_n := v_n + 1;
  end loop;
  if coalesce((p_payload ->> 'send')::boolean, false) then
    update public.stock_transfers set status = 'sent' where id = t.id returning * into t;
  end if;
  return t;
end $$;

-- 2b. Purchase order with lines in one go.
-- payload: {"branch_id": uuid, "supplier_id": uuid|null, "expected_date": "YYYY-MM-DD"|null,
--           "notes": text, "status": "draft"|"ordered",
--           "lines": [{"stock_item_id": uuid|null, "description": text, "quantity": 10, "unit_cost": 450.00|null}]}
create or replace function public.create_purchase_order(p_payload jsonb)
returns public.purchase_orders language plpgsql security invoker set search_path = '' as $$
declare po public.purchase_orders; x jsonb; v_qty numeric; v_cost numeric; v_desc text; v_item uuid; v_status public.po_status;
begin
  if (p_payload ->> 'branch_id') is null then raise exception 'Choose the branch receiving the order.' using errcode = '22023'; end if;
  if jsonb_typeof(p_payload -> 'lines') is distinct from 'array' or jsonb_array_length(p_payload -> 'lines') = 0 then
    raise exception 'Add at least one line to the purchase order.' using errcode = '22023';
  end if;
  v_status := coalesce(nullif(p_payload ->> 'status', ''), 'draft')::public.po_status;
  if v_status not in ('draft', 'ordered') then raise exception 'A new purchase order is a draft or ordered.' using errcode = '22023'; end if;
  insert into public.purchase_orders (branch_id, supplier_id, status, ordered_at, expected_date, notes)
  values ((p_payload ->> 'branch_id')::uuid, nullif(p_payload ->> 'supplier_id', '')::uuid, v_status,
          case when v_status = 'ordered' then now() end,
          nullif(p_payload ->> 'expected_date', '')::date, nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''))
  returning * into po;
  for x in select e from jsonb_array_elements(p_payload -> 'lines') e loop
    v_qty := nullif(x ->> 'quantity', '')::numeric;
    v_cost := nullif(x ->> 'unit_cost', '')::numeric;
    v_item := nullif(x ->> 'stock_item_id', '')::uuid;
    v_desc := nullif(btrim(coalesce(x ->> 'description', '')), '');
    if v_desc is null and v_item is not null then select i.name into v_desc from public.stock_items i where i.id = v_item; end if;
    if v_desc is null then raise exception 'Describe every line, or pick a stock item.' using errcode = '22023'; end if;
    if v_qty is null or v_qty <= 0 then raise exception 'Enter a quantity above 0 for every line.' using errcode = '22023'; end if;
    if v_cost is not null and v_cost < 0 then raise exception 'A unit cost cannot be negative.' using errcode = '22023'; end if;
    insert into public.purchase_order_lines (purchase_order_id, stock_item_id, description, quantity, unit_cost)
    values (po.id, v_item, v_desc, v_qty, round(v_cost, 2));
  end loop;
  update public.purchase_orders p
     set total = (select sum(l.line_total) from public.purchase_order_lines l where l.purchase_order_id = p.id
                  having count(*) = count(l.line_total))
   where p.id = po.id returning * into po;
  return po;
end $$;

revoke execute on function public.create_stock_transfer(jsonb), public.create_purchase_order(jsonb) from public, anon;
grant execute on function public.create_stock_transfer(jsonb), public.create_purchase_order(jsonb) to authenticated, service_role;
