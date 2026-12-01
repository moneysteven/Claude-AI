-- 20261201000700_staff_rpcs.sql
-- Business rules and dashboard actions for signed-in staff.
--   * quote totals are always recalculated in the database (lines -> subtotal -> discount -> GCT -> total)
--   * discount limits by role; status timestamps (first response, sent, accepted, lost)
--   * price_quote()        re-price a quote; every re-price saves a quote_versions snapshot
--   * convert_quote_to_job() accepted quote -> job + invoice (safe to press twice)
--   * record_payment()     deposit / balance against a job, invoice or quote (idempotent with client_id);
--                          the only way (with record_counter_sale) a payment row is written
--   * void_payment(), refund_payment(), void_sale(), void_invoice()  (owner / manager / branch manager; never deletes)
--   * record_counter_sale() idempotent offline counter sale (same client_id twice = one sale)
--   * adjust_stock(), stock_take(), receive_purchase_order(), expire_quotes()
--   * open_cash_drawer(), close_cash_drawer() (the only way a drawer session is written)
--   * measurements_to_quote() installer measurements -> quote lines
--   * whoami(), set_my_pin(), verify_my_pin() (5 wrong tries = 5-minute lock)
-- Functions in "public" that need to bypass RLS are thin SECURITY INVOKER wrappers around
-- SECURITY DEFINER functions in the private "app" schema (which the API does not expose);
-- each of those checks the caller's role itself.

-- ---------------------------------------------------------------------------
-- Quote totals
create or replace function app.recalc_quote_subtotal(p_quote_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.quotes q
     set subtotal = s.subtotal
    from (
      select case when count(*) = 0 or bool_or(l.unit_price is null) then null else sum(l.line_total) end as subtotal
      from public.quote_lines l where l.quote_id = p_quote_id
    ) s
   where q.id = p_quote_id and q.subtotal is distinct from s.subtotal
$$;

create or replace function app.quote_lines_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform app.recalc_quote_subtotal(old.quote_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.quote_id <> old.quote_id) then
    perform app.recalc_quote_subtotal(new.quote_id);
  end if;
  return null;
end $$;
create trigger quote_lines_recalc after insert or update or delete on public.quote_lines
  for each row execute function app.quote_lines_changed();

create or replace function app.quote_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_net numeric;
  v_max numeric;
  v_role public.staff_role := app.staff_role();
  v_days int;
begin
  -- the subtotal is always the sum of the lines (NULL while any line is unpriced), never typed in
  select case when count(*) = 0 or bool_or(l.unit_price is null) then null else sum(l.line_total) end
    into new.subtotal
  from public.quote_lines l where l.quote_id = new.id;

  -- discount limits (sales reps: settings.sales_rep_max_discount_pct; NULL = no discounts)
  if new.discount > 0 and (tg_op = 'INSERT' or new.discount is distinct from old.discount) and v_role = 'sales_rep' then
    select s.sales_rep_max_discount_pct into v_max from public.settings s where s.id = 1;
    if v_max is null then
      raise exception 'Your role cannot give discounts.' using errcode = '42501';
    elsif new.subtotal is null or new.discount > round(new.subtotal * v_max / 100, 2) then
      raise exception 'That discount is above your limit (% percent of the subtotal).', v_max using errcode = '42501';
    end if;
  end if;
  if new.subtotal is not null and new.discount > new.subtotal then
    raise exception 'The discount cannot be more than the subtotal.' using errcode = '22023';
  end if;

  -- totals
  if new.subtotal is null then
    new.gct_amount := null;
    new.total := null;
  else
    v_net := new.subtotal - new.discount;
    new.gct_amount := case when new.gct_rate is null then 0 else round(v_net * new.gct_rate / 100, 2) end;
    new.total := v_net + new.gct_amount;
  end if;

  -- status bookkeeping
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if old.status = 'new' and new.first_response_at is null then new.first_response_at := now(); end if;
    if new.status = 'sent' then
      new.sent_at := now();
      if new.valid_until is null then
        select s.quote_validity_days into v_days from public.settings s where s.id = 1;
        if v_days is not null then new.valid_until := app.jm_today() + v_days; end if;
      end if;
    elsif new.status = 'accepted' then
      new.accepted_at := now();
    elsif new.status = 'lost' then
      if nullif(btrim(coalesce(new.lost_reason, '')), '') is null then
        raise exception 'Choose a reason the quote was lost.' using errcode = '22023';
      end if;
      new.lost_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger quotes_before_write before insert or update on public.quotes
  for each row execute function app.quote_before_write();

-- Snapshot of a quote and its lines (for quote_versions).
create or replace function app.quote_snapshot(p_quote_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select to_jsonb(q) || jsonb_build_object('lines', coalesce((
    select jsonb_agg(to_jsonb(l) order by l.position, l.created_at) from public.quote_lines l where l.quote_id = q.id), '[]'::jsonb))
  from public.quotes q where q.id = p_quote_id
$$;

-- Save the quote as it stands now as its next version. The ONLY writer of quote_versions
-- (staff cannot insert versions themselves, so the history cannot be forged).
create or replace function app.save_quote_version(p_quote_id uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare q public.quotes; v int;
begin
  select * into q from public.quotes where id = p_quote_id;
  if not found or not app.can_access_branch(q.branch_id) then raise exception 'Quote not found.' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('quote_version:' || q.id::text, 0));
  select coalesce(max(version), 0) + 1 into v from public.quote_versions where quote_id = q.id;
  insert into public.quote_versions (quote_id, version, snapshot, subtotal, total, created_by)
  values (q.id, v, app.quote_snapshot(q.id), q.subtotal, q.total, app.active_uid());
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- price_quote(quote_id, payload)
-- payload: {
--   "lines": [ {"id": uuid, "unit_price": 12345.00, "quantity": 2, "width_in": 36, "height_in": 48,
--               "finish": "White", "model": "...", "size_to_confirm": false, "price_note": "12 sq ft x rate"},
--              {"product": "alu-picture", "product_name": "...", ... }  -- no id = new line ],
--   "remove_line_ids": [uuid], "gct_rate": 15, "discount": 0, "valid_until": "2027-01-31",
--   "notes": "...", "status": "pricing" | "sent" | ... , "assigned_to": uuid }
-- Runs with the caller's rights (RLS decides which quotes they may price).
create or replace function public.price_quote(p_quote_id uuid, p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  q public.quotes;
  l jsonb;
  p public.products;
  v_version int;
  v_pos int;
begin
  if not app.is_active_staff() then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  select * into q from public.quotes where id = p_quote_id for update;
  if not found then raise exception 'Quote not found.' using errcode = 'P0002'; end if;
  if q.status in ('accepted', 'lost', 'expired') and not (p_payload ? 'status') then
    raise exception 'This quote is % and can no longer be re-priced.', q.status using errcode = '22023';
  end if;

  if jsonb_typeof(p_payload -> 'remove_line_ids') = 'array' then
    delete from public.quote_lines
     where quote_id = q.id and id in (select (x #>> '{}')::uuid from jsonb_array_elements(p_payload -> 'remove_line_ids') x);
  end if;

  select coalesce(max(position), 0) into v_pos from public.quote_lines where quote_id = q.id;
  for l in select * from jsonb_array_elements(case when jsonb_typeof(p_payload -> 'lines') = 'array' then p_payload -> 'lines' else '[]'::jsonb end) loop
    if l ? 'id' then
      update public.quote_lines ql set
        unit_price      = case when l ? 'unit_price' then (l ->> 'unit_price')::numeric else ql.unit_price end,
        quantity        = case when l ? 'quantity' then (l ->> 'quantity')::int else ql.quantity end,
        width_in        = case when l ? 'width_in' then (l ->> 'width_in')::numeric else ql.width_in end,
        height_in       = case when l ? 'height_in' then (l ->> 'height_in')::numeric else ql.height_in end,
        finish          = case when l ? 'finish' then nullif(l ->> 'finish', '') else ql.finish end,
        model           = case when l ? 'model' then nullif(l ->> 'model', '') else ql.model end,
        size_to_confirm = case when l ? 'size_to_confirm' then (l ->> 'size_to_confirm')::boolean else ql.size_to_confirm end,
        price_note      = case when l ? 'price_note' then nullif(l ->> 'price_note', '') else ql.price_note end
      where ql.id = (l ->> 'id')::uuid and ql.quote_id = q.id;
      if not found then raise exception 'Quote line not found.' using errcode = 'P0002'; end if;
    else
      p := null;
      if nullif(l ->> 'product', '') is not null then
        select * into p from public.products where slug = l ->> 'product';
        if not found then raise exception 'Unknown product %.', l ->> 'product' using errcode = '22023'; end if;
      end if;
      v_pos := v_pos + 1;
      insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, model, finish,
                                      width_in, height_in, quantity, unit_price, size_to_confirm, price_note)
      values (q.id, v_pos, p.id, p.slug, coalesce(nullif(l ->> 'product_name', ''), p.name, 'Item'), p.category,
              coalesce(nullif(l ->> 'material', ''), p.material), nullif(l ->> 'model', ''), nullif(l ->> 'finish', ''),
              (l ->> 'width_in')::numeric, (l ->> 'height_in')::numeric, coalesce((l ->> 'quantity')::int, 1),
              coalesce((l ->> 'unit_price')::numeric, p.sell_price),
              coalesce((l ->> 'size_to_confirm')::boolean, (l ->> 'width_in') is null or (l ->> 'height_in') is null),
              nullif(l ->> 'price_note', ''));
    end if;
  end loop;

  update public.quotes set
    gct_rate    = case when p_payload ? 'gct_rate' then (p_payload ->> 'gct_rate')::numeric else gct_rate end,
    discount    = case when p_payload ? 'discount' then coalesce((p_payload ->> 'discount')::numeric, 0) else discount end,
    valid_until = case when p_payload ? 'valid_until' then (p_payload ->> 'valid_until')::date else valid_until end,
    notes       = case when p_payload ? 'notes' then p_payload ->> 'notes' else notes end,
    lost_reason = case when p_payload ? 'lost_reason' then p_payload ->> 'lost_reason' else lost_reason end,
    assigned_to = case when p_payload ? 'assigned_to' then (p_payload ->> 'assigned_to')::uuid else assigned_to end,
    status      = case when p_payload ? 'status' then (p_payload ->> 'status')::public.quote_status
                       when status in ('new', 'measuring') then 'pricing'::public.quote_status else status end
  where id = q.id;

  v_version := app.save_quote_version(q.id);

  return app.quote_snapshot(q.id) || jsonb_build_object('version', v_version);
end $$;

-- ---------------------------------------------------------------------------
-- convert_quote_to_job(quote_id) -> {job_id, job_number, invoice_id, invoice_number, created}
-- SECURITY DEFINER (staff cannot write jobs' money columns or invoices directly); checks the
-- caller works at the quote's branch (owner / manager: any branch).
create or replace function app.convert_quote_to_job(p_quote_id uuid, p_assigned_installer uuid default null, p_install_date date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  q public.quotes;
  j public.jobs;
  i public.invoices;
begin
  if not app.is_active_staff() then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  select * into q from public.quotes where id = p_quote_id for update;
  if not found or not app.can_access_branch(q.branch_id) then raise exception 'Quote not found.' using errcode = 'P0002'; end if;
  if p_assigned_installer is not null and not app.is_assignable(p_assigned_installer, q.branch_id) then
    raise exception 'Choose an active staff member at this branch.' using errcode = '22023';
  end if;

  select * into j from public.jobs where quote_id = q.id;
  if found then
    select * into i from public.invoices where job_id = j.id and status <> 'void' order by created_at limit 1;
    return jsonb_build_object('job_id', j.id, 'job_number', j.number, 'invoice_id', i.id, 'invoice_number', i.number, 'created', false);
  end if;

  if q.status <> 'accepted' then raise exception 'Only an accepted quote can become a job.' using errcode = '22023'; end if;
  if q.total is null then raise exception 'Price every line before converting this quote to a job.' using errcode = '22023'; end if;

  insert into public.jobs (quote_id, branch_id, customer_id, property_id, contract_total, assigned_installer, install_date, created_by, is_sample)
  values (q.id, q.branch_id, q.customer_id, q.property_id, q.total, p_assigned_installer, p_install_date, app.active_uid(), q.is_sample)
  returning * into j;

  insert into public.invoices (job_id, quote_id, branch_id, customer_id, status, subtotal, discount, gct_rate, gct_amount, total, issued_at, is_sample)
  values (j.id, q.id, q.branch_id, q.customer_id, 'issued', q.subtotal, q.discount, q.gct_rate, q.gct_amount, q.total, now(), q.is_sample)
  returning * into i;

  return jsonb_build_object('job_id', j.id, 'job_number', j.number, 'invoice_id', i.id, 'invoice_number', i.number, 'created', true);
end $$;

-- ---------------------------------------------------------------------------
-- record_payment(payload) -> the payment row (jsonb) + "duplicate"
-- payload: {"client_id": uuid?, "kind": "deposit"|"balance"|"counter", "method": "cash"|"card_terminal"|
--           "bank_transfer"|"lynk"|"cheque", "amount": 10000.00, "job_id"|"invoice_id"|"quote_id"|"sale_id": uuid,
--           "reference": "...", "tendered": 12000.00, "notes": "..."}
-- SECURITY DEFINER: staff cannot insert payments directly. Checks that every linked invoice,
-- job, quote and sale exists, belongs together (same branch, same customer, same job / quote)
-- and is at a branch the caller works at. "Received by" is the caller and "received at" is now.
create or replace function app.record_payment(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me public.staff := app.current_staff();
  v public.payments;
  v_client uuid;
  v_kind public.payment_kind;
  v_method public.payment_method;
  v_amount numeric(12,2);
  v_tendered numeric(12,2);
  v_job public.jobs;
  v_inv public.invoices;
  v_quote public.quotes;
  v_sale public.sales;
  v_branches uuid[];
  v_customers uuid[];
  v_quotes uuid[];
  v_branch uuid;
  v_customer uuid;
  v_total numeric(12,2);
  v_paid numeric(12,2);
begin
  if me.id is null then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Payment details are missing.' using errcode = '22023'; end if;

  begin
    v_client := nullif(p_payload ->> 'client_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'client_id must be a uuid.' using errcode = '22023';
  end;
  if v_client is not null then
    -- the same payment sent twice at the same moment waits here, then takes the early return
    perform pg_advisory_xact_lock(hashtextextended('payment:' || v_client::text, 0));
    select * into v from public.payments where client_id = v_client;
    if found then
      if not app.can_access_branch(v.branch_id) then raise exception 'You can only take payments at your own branch.' using errcode = '42501'; end if;
      return to_jsonb(v) || jsonb_build_object('duplicate', true);
    end if;
  end if;

  begin
    v_kind := (p_payload ->> 'kind')::public.payment_kind;
    v_method := (p_payload ->> 'method')::public.payment_method;
  exception when invalid_text_representation then
    raise exception 'Choose a payment type and method.' using errcode = '22023';
  end;
  if v_kind is null or v_method is null then raise exception 'Choose a payment type and method.' using errcode = '22023'; end if;
  v_amount := round((p_payload ->> 'amount')::numeric, 2);
  if v_amount is null or v_amount <= 0 then raise exception 'Enter an amount greater than zero.' using errcode = '22023'; end if;
  v_tendered := round((p_payload ->> 'tendered')::numeric, 2);
  if v_tendered is not null and v_method = 'cash' and v_tendered < v_amount then
    raise exception 'Cash handed over is less than the amount.' using errcode = '22023';
  end if;

  if nullif(p_payload ->> 'invoice_id', '') is not null then
    select * into v_inv from public.invoices where id = (p_payload ->> 'invoice_id')::uuid;
    if not found or not app.can_access_branch(v_inv.branch_id) then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
    if v_inv.status = 'void' then raise exception 'This invoice is void.' using errcode = '22023'; end if;
  end if;
  if nullif(p_payload ->> 'job_id', '') is not null then
    select * into v_job from public.jobs where id = (p_payload ->> 'job_id')::uuid;
    if not found or not app.can_access_branch(v_job.branch_id) then raise exception 'Job not found.' using errcode = 'P0002'; end if;
  elsif v_inv.job_id is not null then
    select * into v_job from public.jobs where id = v_inv.job_id;
  end if;
  if v_inv.id is null and v_job.id is not null then
    select * into v_inv from public.invoices where job_id = v_job.id and status <> 'void' order by created_at limit 1;
  end if;
  if nullif(p_payload ->> 'quote_id', '') is not null then
    select * into v_quote from public.quotes where id = (p_payload ->> 'quote_id')::uuid;
    if not found or not app.can_access_branch(v_quote.branch_id) then raise exception 'Quote not found.' using errcode = 'P0002'; end if;
  end if;
  if nullif(p_payload ->> 'sale_id', '') is not null then
    select * into v_sale from public.sales where id = (p_payload ->> 'sale_id')::uuid;
    if not found or not app.can_access_branch(v_sale.branch_id) then raise exception 'Sale not found.' using errcode = 'P0002'; end if;
    if v_sale.status = 'voided' then raise exception 'This sale is void.' using errcode = '22023'; end if;
  end if;

  -- everything on one payment must belong together
  if v_inv.id is not null and v_job.id is not null and v_inv.job_id is distinct from v_job.id then
    raise exception 'That invoice belongs to a different job.' using errcode = '22023';
  end if;
  select array_agg(distinct x) filter (where x is not null) into v_quotes
  from unnest(array[v_quote.id, v_job.quote_id, v_inv.quote_id]) x;
  if cardinality(v_quotes) > 1 then raise exception 'That quote belongs to a different job or invoice.' using errcode = '22023'; end if;
  select array_agg(distinct x) filter (where x is not null) into v_branches
  from unnest(array[v_inv.branch_id, v_job.branch_id, v_quote.branch_id, v_sale.branch_id]) x;
  if v_branches is null then raise exception 'Choose the job, invoice, quote or sale this payment is for.' using errcode = '22023'; end if;
  if cardinality(v_branches) > 1 then raise exception 'Everything on one payment must be at the same branch.' using errcode = '22023'; end if;
  select array_agg(distinct x) filter (where x is not null) into v_customers
  from unnest(array[v_inv.customer_id, v_job.customer_id, v_quote.customer_id, v_sale.customer_id]) x;
  if cardinality(v_customers) > 1 then raise exception 'Everything on one payment must be for the same customer.' using errcode = '22023'; end if;
  v_branch := v_branches[1];
  v_customer := v_customers[1];
  if not app.can_access_branch(v_branch) then raise exception 'You can only take payments at your own branch.' using errcode = '42501'; end if;

  -- No more than the balance owing (invoice total, else job contract total, else quote total,
  -- else sale total, minus what is already paid net of refunds). Owner / manager and the
  -- branch's manager may take more (e.g. an agreed extra); a sales rep may not.
  if not app.can_void_at(v_branch) then
    v_total := coalesce(v_inv.total, v_job.contract_total, v_quote.total, v_sale.total);
    if v_total is null then
      raise exception 'Price the quote before taking a payment, or ask a manager.' using errcode = '22023';
    end if;
    select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) into v_paid
    from public.payments p
    where p.voided_at is null
      and ((v_quotes[1] is not null and p.quote_id = v_quotes[1]) or (v_job.id is not null and p.job_id = v_job.id)
           or (v_inv.id is not null and p.invoice_id = v_inv.id) or (v_sale.id is not null and p.sale_id = v_sale.id));
    if v_amount > v_total - v_paid then
      raise exception 'That is more than the balance owing (%). Ask a manager.', greatest(v_total - v_paid, 0) using errcode = '22023';
    end if;
  end if;

  insert into public.payments (branch_id, kind, method, amount, quote_id, job_id, invoice_id, sale_id, customer_id,
                               reference, tendered, change_given, client_id, received_by, received_at, notes, is_sample)
  values (v_branch, v_kind, v_method, v_amount, v_quotes[1], v_job.id, v_inv.id, v_sale.id, v_customer,
          nullif(p_payload ->> 'reference', ''), v_tendered,
          case when v_tendered is not null and v_method = 'cash' then v_tendered - v_amount end,
          v_client, me.id, now(), nullif(p_payload ->> 'notes', ''),
          coalesce(v_job.is_sample, v_inv.is_sample, v_quote.is_sample, v_sale.is_sample, false))
  returning * into v;
  return to_jsonb(v) || jsonb_build_object('duplicate', false);
end $$;

-- ---------------------------------------------------------------------------
-- Voids and refunds: owner / manager anywhere, branch manager at own branch.
create or replace function app.can_void_at(p_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.is_all_branch() or (p_branch is not null and p_branch = app.managed_branch()), false)
$$;

create or replace function app.void_payment(p_payment_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.payments;
begin
  select * into v from public.payments where id = p_payment_id for update;
  if not found or not app.can_void_at(v.branch_id) then
    raise exception 'Only the owner, a manager or the branch manager can void payments.' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'Give a reason for the void.' using errcode = '22023'; end if;
  if v.voided_at is not null then return to_jsonb(v); end if;
  update public.payments set voided_at = now(), voided_by = app.active_uid(), void_reason = p_reason
  where id = v.id returning * into v;
  return to_jsonb(v);
end $$;

create or replace function app.refund_payment(p_payment_id uuid, p_amount numeric, p_reason text, p_method public.payment_method default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.payments; r public.payments; v_left numeric;
begin
  select * into v from public.payments where id = p_payment_id for update;
  if not found or not app.can_void_at(v.branch_id) then
    raise exception 'Only the owner, a manager or the branch manager can give refunds.' using errcode = '42501';
  end if;
  if v.is_refund or v.voided_at is not null then raise exception 'This payment cannot be refunded.' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'Give a reason for the refund.' using errcode = '22023'; end if;
  select v.amount - coalesce(sum(x.amount), 0) into v_left from public.payments x where x.refund_of = v.id and x.voided_at is null;
  if p_amount is null or p_amount <= 0 or round(p_amount, 2) > v_left then
    raise exception 'Refund must be more than zero and no more than %.', v_left using errcode = '22023';
  end if;
  insert into public.payments (branch_id, kind, method, amount, is_refund, refund_of, quote_id, job_id, invoice_id, sale_id,
                               customer_id, received_by, notes, is_sample)
  values (v.branch_id, v.kind, coalesce(p_method, v.method), round(p_amount, 2), true, v.id, v.quote_id, v.job_id, v.invoice_id, v.sale_id,
          v.customer_id, app.active_uid(), p_reason, v.is_sample)
  returning * into r;
  return to_jsonb(r);
end $$;

create or replace function app.void_sale(p_sale_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.sales;
begin
  select * into s from public.sales where id = p_sale_id for update;
  if not found or not app.can_void_at(s.branch_id) then
    raise exception 'Only the owner, a manager or the branch manager can void sales.' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'Give a reason for the void.' using errcode = '22023'; end if;
  if s.status = 'voided' then return to_jsonb(s); end if;
  update public.sales set status = 'voided', voided_at = now(), voided_by = app.active_uid(), void_reason = p_reason
  where id = s.id returning * into s;
  update public.payments set voided_at = now(), voided_by = app.active_uid(), void_reason = 'Sale voided: ' || p_reason
  where sale_id = s.id and voided_at is null;
  return to_jsonb(s);
end $$;

-- An invoice with money on it cannot be voided: refund or void its payments first.
create or replace function app.void_invoice(p_invoice_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.invoices;
begin
  select * into i from public.invoices where id = p_invoice_id for update;
  if not found or not app.can_void_at(i.branch_id) then
    raise exception 'Only the owner, a manager or the branch manager can void invoices.' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'Give a reason for the void.' using errcode = '22023'; end if;
  if i.status = 'void' then return to_jsonb(i); end if;
  if i.amount_paid <> 0 then raise exception 'Refund or void this invoice''s payments first.' using errcode = '22023'; end if;
  update public.invoices set status = 'void', voided_at = now(), void_reason = p_reason where id = i.id returning * into i;
  return to_jsonb(i);
end $$;

-- ---------------------------------------------------------------------------
-- Counter sale (idempotent). payload:
-- {"client_id": uuid, "branch_id": uuid | "branch": "negril", "sold_at": "2026-12-01T15:04:05Z",
--  "customer": {"phone": "876 555 0100", "name": "..."} (optional),
--  "items": [{"stock_item_id": uuid, "quantity": 2, "unit_price": 1500.00 (optional; managers only if different)}],
--  "discount": 0, "notes": "...",
--  "payments": [{"method": "cash", "amount": 3000.00, "tendered": 5000.00}, {"method": "card_terminal", "amount": 0, "reference": "..."}]}
-- -> {"sale_id", "receipt_no", "branch_id", "total", "duplicate"}
create or replace function app.record_counter_sale(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.staff := app.current_staff();
  v_client uuid;
  s public.sales;
  v_branch uuid;
  it jsonb;
  si public.stock_items;
  v_qty numeric;
  v_price numeric(12,2);
  v_items jsonb := '[]'::jsonb;
  v_sub numeric(12,2) := 0;
  v_disc numeric(12,2);
  v_total numeric(12,2);
  v_paid numeric(12,2) := 0;
  pm jsonb;
  v_method public.payment_method;
  v_cust uuid;
  v_phone text;
  v_name text;
  v_existing_name text;
  v_sold_at timestamptz;
  v_max numeric;
  v_cust_branch uuid;
begin
  if me.id is null then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  begin
    v_client := (p_payload ->> 'client_id')::uuid;
  exception when invalid_text_representation then v_client := null;
  end;
  if v_client is null then raise exception 'client_id (uuid) is required.' using errcode = '22023'; end if;

  -- The same sale sent twice at the same moment (offline queue retry) waits here and then takes
  -- the early return below, so it never reaches the insert and never uses up a receipt number.
  perform pg_advisory_xact_lock(hashtextextended('sale:' || v_client::text, 0));
  select * into s from public.sales where client_id = v_client;
  if found then
    if not app.can_access_branch(s.branch_id) then raise exception 'You can only sell at your own branch.' using errcode = '42501'; end if;
    return jsonb_build_object('sale_id', s.id, 'receipt_no', s.receipt_no, 'branch_id', s.branch_id, 'total', s.total, 'duplicate', true);
  end if;

  if nullif(p_payload ->> 'branch_id', '') is not null then
    select b.id into v_branch from public.branches b where b.id = (p_payload ->> 'branch_id')::uuid;
  elsif nullif(p_payload ->> 'branch', '') is not null then
    select b.id into v_branch from public.branches b where b.slug = p_payload ->> 'branch';
  else
    v_branch := me.branch_id;
  end if;
  if v_branch is null then raise exception 'Choose the branch for this sale.' using errcode = '22023'; end if;
  if not app.can_access_branch(v_branch) then raise exception 'You can only sell at your own branch.' using errcode = '42501'; end if;

  if jsonb_typeof(p_payload -> 'items') <> 'array' or jsonb_array_length(p_payload -> 'items') = 0 then
    raise exception 'Add at least one item.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_payload -> 'items') > 200 then raise exception 'Too many items in one sale.' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(p_payload -> 'items') loop
    select * into si from public.stock_items where id = (it ->> 'stock_item_id')::uuid;
    if not found then raise exception 'Item not found.' using errcode = 'P0002'; end if;
    v_qty := (it ->> 'quantity')::numeric;
    if v_qty is null or v_qty <= 0 or v_qty > 100000 then raise exception 'Check the quantity for %.', si.name using errcode = '22023'; end if;
    v_price := round(coalesce((it ->> 'unit_price')::numeric, si.sell_price), 2);
    if v_price is null then raise exception '% has no price yet.', si.name using errcode = '22023'; end if;
    if v_price < 0 then raise exception 'Check the price for %.', si.name using errcode = '22023'; end if;
    if v_price is distinct from si.sell_price and me.role = 'sales_rep' then
      raise exception 'Only a manager can change the price of %.', si.name using errcode = '42501';
    end if;
    v_sub := v_sub + round(v_qty * v_price, 2);
    v_items := v_items || jsonb_build_object('id', si.id, 'name', si.name, 'sku', si.sku, 'qty', v_qty, 'price', v_price);
  end loop;

  v_disc := round(coalesce((p_payload ->> 'discount')::numeric, 0), 2);
  if v_disc < 0 or v_disc > v_sub then raise exception 'Check the discount.' using errcode = '22023'; end if;
  if v_disc > 0 and me.role = 'sales_rep' then
    select st.sales_rep_max_discount_pct into v_max from public.settings st where st.id = 1;
    if v_max is null then raise exception 'Your role cannot give discounts.' using errcode = '42501'; end if;
    if v_disc > round(v_sub * v_max / 100, 2) then raise exception 'That discount is above your limit (% percent of the subtotal).', v_max using errcode = '42501'; end if;
  end if;
  v_total := v_sub - v_disc;

  if jsonb_typeof(p_payload -> 'payments') <> 'array' or jsonb_array_length(p_payload -> 'payments') = 0 then
    raise exception 'Add how the customer paid.' using errcode = '22023';
  end if;
  for pm in select * from jsonb_array_elements(p_payload -> 'payments') loop
    begin
      v_method := (pm ->> 'method')::public.payment_method;
    exception when invalid_text_representation then v_method := null;
    end;
    if v_method is null then raise exception 'Choose a payment method.' using errcode = '22023'; end if;
    if (pm ->> 'amount')::numeric is null or (pm ->> 'amount')::numeric < 0 then raise exception 'Check the payment amounts.' using errcode = '22023'; end if;
    v_paid := v_paid + round((pm ->> 'amount')::numeric, 2);
  end loop;
  if v_paid <> v_total then
    raise exception 'Payments (%) must add up to the total (%).', v_paid, v_total using errcode = '22023';
  end if;

  -- sold_at is when the sale happened on the device (an offline sale syncs later). It is kept on
  -- the sale only; the payments are dated when they reach the database, so the cash always
  -- lands in the drawer session that is open now. More than 7 days back needs a manager.
  v_sold_at := coalesce(nullif(p_payload ->> 'sold_at', '')::timestamptz, now());
  if v_sold_at > now() + interval '10 minutes' then v_sold_at := now(); end if;
  if v_sold_at < now() - interval '7 days' and not app.can_void_at(v_branch) then
    raise exception 'This sale is dated more than 7 days ago. Ask a manager to record it.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_payload -> 'customer') = 'object' and nullif(p_payload #>> '{customer,phone}', '') is not null then
    v_phone := app.normalise_phone(p_payload #>> '{customer,phone}');
    if v_phone is null then raise exception 'Enter a phone number we can call.' using errcode = '22023'; end if;
    v_name := nullif(btrim(coalesce(p_payload #>> '{customer,name}', '')), '');
    -- An existing customer is linked only if they belong to this branch (or to none) or the
    -- seller works at every branch: linking would show them to this branch. Otherwise the sale
    -- keeps just the name and phone typed at the counter.
    select c.id, c.name, c.branch_id into v_cust, v_existing_name, v_cust_branch from public.customers c where c.phone = v_phone;
    if v_cust is not null then
      if v_cust_branch is not null and v_cust_branch <> v_branch and not app.is_all_branch() then
        v_cust := null;
        if v_name is null then raise exception 'Enter the customer''s name.' using errcode = '22023'; end if;
      else
        v_name := coalesce(v_name, v_existing_name);
      end if;
    else
      if v_name is null then raise exception 'Enter the customer''s name.' using errcode = '22023'; end if;
      insert into public.customers (phone, name, branch_id) values (v_phone, left(v_name, 120), v_branch)
      on conflict (phone) do update set updated_at = now()
      returning id into v_cust;
    end if;
  end if;

  insert into public.sales (branch_id, client_id, customer_id, customer_name, customer_phone, subtotal, discount, total,
                            sold_by, sold_at, notes)
  values (v_branch, v_client, v_cust, v_name, v_phone, v_sub, v_disc, v_total, me.id, v_sold_at, nullif(p_payload ->> 'notes', ''))
  on conflict (client_id) do nothing
  returning * into s;
  if s.id is null then  -- the same sale arrived twice at the same moment
    select * into s from public.sales where client_id = v_client;
    return jsonb_build_object('sale_id', s.id, 'receipt_no', s.receipt_no, 'branch_id', s.branch_id, 'total', s.total, 'duplicate', true);
  end if;

  insert into public.sale_items (sale_id, stock_item_id, description, sku, quantity, unit_price)
  select s.id, (x ->> 'id')::uuid, x ->> 'name', x ->> 'sku', (x ->> 'qty')::numeric, (x ->> 'price')::numeric
  from jsonb_array_elements(v_items) x
  order by (x ->> 'id')::uuid;  -- same lock order as transfers / stock-takes (no deadlocks)

  insert into public.payments (branch_id, kind, method, amount, sale_id, customer_id, reference, tendered, change_given, received_by, received_at)
  select v_branch, 'counter', (x ->> 'method')::public.payment_method, round((x ->> 'amount')::numeric, 2), s.id, v_cust,
         nullif(x ->> 'reference', ''), round((x ->> 'tendered')::numeric, 2),
         case when x ->> 'method' = 'cash' and (x ->> 'tendered') is not null
              then greatest(round((x ->> 'tendered')::numeric, 2) - round((x ->> 'amount')::numeric, 2), 0) end,
         me.id, now()
  from jsonb_array_elements(p_payload -> 'payments') x
  where round((x ->> 'amount')::numeric, 2) > 0;

  return jsonb_build_object('sale_id', s.id, 'receipt_no', s.receipt_no, 'branch_id', s.branch_id, 'total', s.total, 'duplicate', false);
end $$;

-- ---------------------------------------------------------------------------
-- Stock actions (run with the caller's rights: owner/manager, or branch manager at own branch)
create or replace function public.adjust_stock(p_stock_item_id uuid, p_branch_id uuid, p_delta numeric, p_reason public.stock_reason default 'adjustment', p_note text default null)
returns public.stock_movements language plpgsql security invoker set search_path = '' as $$
declare m public.stock_movements;
begin
  if p_delta is null or p_delta = 0 then raise exception 'Enter a quantity to add or remove.' using errcode = '22023'; end if;
  insert into public.stock_movements (stock_item_id, branch_id, delta, reason, note, created_by)
  values (p_stock_item_id, p_branch_id, p_delta, p_reason, p_note, app.active_uid())
  returning * into m;
  return m;
end $$;

-- counts: [{"stock_item_id": uuid, "counted": 12}]  -> number of items changed
create or replace function public.stock_take(p_branch_id uuid, p_counts jsonb, p_note text default null)
returns int language plpgsql security invoker set search_path = '' as $$
declare c jsonb; v_cur numeric; v_n int := 0;
begin
  for c in select * from jsonb_array_elements(p_counts) x order by x ->> 'stock_item_id' loop
    select l.qty into v_cur from public.stock_levels l
     where l.stock_item_id = (c ->> 'stock_item_id')::uuid and l.branch_id = p_branch_id;
    if (c ->> 'counted')::numeric - coalesce(v_cur, 0) <> 0 then
      insert into public.stock_movements (stock_item_id, branch_id, delta, reason, note, created_by)
      values ((c ->> 'stock_item_id')::uuid, p_branch_id, (c ->> 'counted')::numeric - coalesce(v_cur, 0), 'stock_take', p_note, app.active_uid());
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- lines: [{"line_id": uuid, "quantity": 10}]
-- SECURITY DEFINER: staff cannot write quantity_received or the received statuses themselves
-- (column grant + app.guard_purchase_orders), so stock is received once per delivered unit.
-- Owner / manager anywhere, branch manager at their own branch.
create or replace function app.receive_purchase_order(p_po_id uuid, p_lines jsonb)
returns public.purchase_orders language plpgsql security definer set search_path = '' as $$
declare po public.purchase_orders; x jsonb; ln public.purchase_order_lines; v_qty numeric;
begin
  select * into po from public.purchase_orders where id = p_po_id for update;
  if not found or not app.can_void_at(po.branch_id) then raise exception 'Purchase order not found.' using errcode = 'P0002'; end if;
  if po.status in ('received', 'cancelled') then raise exception 'This purchase order is %.', po.status using errcode = '22023'; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Enter the quantities received.' using errcode = '22023';
  end if;
  for x in select e from jsonb_array_elements(p_lines) e
            left join public.purchase_order_lines pl on pl.id = (e ->> 'line_id')::uuid
            order by pl.stock_item_id loop
    v_qty := (x ->> 'quantity')::numeric;
    if v_qty is null or v_qty < 0 then raise exception 'Check the quantities received.' using errcode = '22023'; end if;
    ln := null;
    update public.purchase_order_lines set quantity_received = quantity_received + v_qty
     where id = (x ->> 'line_id')::uuid and purchase_order_id = po.id
    returning * into ln;
    if ln.id is null then raise exception 'Purchase order line not found.' using errcode = 'P0002'; end if;
    if ln.stock_item_id is not null and v_qty > 0 then
      insert into public.stock_movements (stock_item_id, branch_id, delta, reason, purchase_order_id, created_by)
      values (ln.stock_item_id, po.branch_id, v_qty, 'receive', po.id, app.active_uid());
    end if;
  end loop;
  update public.purchase_orders set status = case
      when not exists (select 1 from public.purchase_order_lines l where l.purchase_order_id = po.id and l.quantity_received < l.quantity)
      then 'received'::public.po_status else 'partly_received'::public.po_status end
  where id = po.id returning * into po;
  return po;
end $$;

-- Cash drawer. SECURITY DEFINER: staff cannot write drawer sessions directly (only their notes),
-- so the float, who opened / closed it, when, and the expected cash are set here.
-- Open: one open drawer per branch; branch staff at their branch, owner / manager anywhere.
create or replace function app.open_cash_drawer(p_branch_id uuid, p_opening_float numeric, p_notes text default null)
returns public.cash_drawer_sessions language plpgsql security definer set search_path = '' as $$
declare me public.staff := app.current_staff(); d public.cash_drawer_sessions; v_branch uuid;
begin
  if me.id is null then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  v_branch := coalesce(p_branch_id, me.branch_id);
  if v_branch is null or not app.can_access_branch(v_branch) then
    raise exception 'You can only open the drawer at your own branch.' using errcode = '42501';
  end if;
  if p_opening_float is null or p_opening_float < 0 then raise exception 'Enter the opening float.' using errcode = '22023'; end if;
  begin
    insert into public.cash_drawer_sessions (branch_id, opened_by, opened_at, opening_float, notes)
    values (v_branch, me.id, now(), round(p_opening_float, 2), nullif(btrim(coalesce(p_notes, '')), ''))
    returning * into d;
  exception when unique_violation then
    raise exception 'The drawer at this branch is already open. Close it first.' using errcode = '22023';
  end;
  return d;
end $$;

-- Close: expected = float + cash taken - cash refunds since it opened (payments are dated when
-- they reach the database, see record_counter_sale). A closed drawer stays closed.
create or replace function app.close_cash_drawer(p_session_id uuid, p_counted_cash numeric, p_notes text default null)
returns public.cash_drawer_sessions language plpgsql security definer set search_path = '' as $$
declare me uuid := app.active_uid(); d public.cash_drawer_sessions; v_cash numeric;
begin
  if me is null then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  select * into d from public.cash_drawer_sessions where id = p_session_id for update;
  if not found or not app.can_access_branch(d.branch_id) then raise exception 'Cash drawer session not found.' using errcode = 'P0002'; end if;
  if d.closed_at is not null then raise exception 'This drawer is already closed.' using errcode = '22023'; end if;
  if p_counted_cash is null or p_counted_cash < 0 then raise exception 'Enter the cash counted.' using errcode = '22023'; end if;
  select coalesce(sum(case when p.is_refund then -p.amount else p.amount end), 0) into v_cash
  from public.payments p
  where p.branch_id = d.branch_id and p.method = 'cash' and p.voided_at is null
    and p.created_at >= d.opened_at and p.created_at <= now() and p.is_sample = d.is_sample;
  update public.cash_drawer_sessions
     set closed_at = now(), closed_by = me, expected_cash = d.opening_float + v_cash,
         counted_cash = round(p_counted_cash, 2), notes = coalesce(nullif(btrim(coalesce(p_notes, '')), ''), notes)
   where id = d.id returning * into d;
  return d;
end $$;

-- Mark sent quotes past their valid-until date as expired (the dashboard calls this on load).
create or replace function public.expire_quotes() returns int
language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  update public.quotes set status = 'expired' where status = 'sent' and valid_until < app.jm_today();
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Installer measurements -> quote lines (creates the quote for the visit if needed).
create or replace function app.measurements_to_quote(p_site_visit_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.site_visits; q public.quotes; v_src public.quote_source; v_pos int; n int;
begin
  select * into v from public.site_visits where id = p_site_visit_id for update;
  if not found or not coalesce(app.is_all_branch() or v.branch_id = app.scoped_branch() or v.assigned_to = app.active_uid(), false) then
    raise exception 'Site visit not found.' using errcode = 'P0002';
  end if;
  if v.quote_id is not null then select * into q from public.quotes where id = v.quote_id for update; end if;
  if q.status in ('accepted', 'lost', 'expired') then
    raise exception 'The quote for this visit is % and can no longer change.', q.status using errcode = '22023';
  end if;
  if q.id is null then
    select r.source into v_src from public.site_visit_requests r where r.id = v.request_id;
    insert into public.quotes (branch_id, customer_id, property_id, source, status, customer_name, customer_phone, customer_email, created_by, is_sample)
    select v.branch_id, v.customer_id, v.property_id, coalesce(v_src, 'phone'), 'measuring', c.name, c.phone, c.email, app.active_uid(), v.is_sample
    from (select 1) one left join public.customers c on c.id = v.customer_id
    returning * into q;
    update public.site_visits set quote_id = q.id where id = v.id;
  end if;
  select coalesce(max(position), 0) into v_pos from public.quote_lines where quote_id = q.id;
  insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, finish,
                                  width_in, height_in, quantity, unit_price, size_to_confirm, price_note)
  select q.id, v_pos + row_number() over (order by m.position, m.created_at), p.id, p.slug,
         coalesce(p.name, m.label), p.category, p.material, m.finish, m.width_in, m.height_in, m.quantity,
         case when p.size_mode = 'fixed' then p.sell_price end,
         m.width_in is null or m.height_in is null, 'Measured: ' || m.label
  from public.visit_measurements m left join public.products p on p.id = m.product_id
  where m.site_visit_id = v.id;
  get diagnostics n = row_count;
  if q.status in ('new', 'measuring') then update public.quotes set status = 'pricing' where id = q.id; end if;
  return jsonb_build_object('quote_id', q.id, 'quote_number', q.number, 'lines_added', n);
end $$;

-- ---------------------------------------------------------------------------
-- whoami(): works for inactive accounts too, so the dashboard can show the waiting message.
create or replace function app.whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'id', s.id, 'email', s.email, 'name', s.name, 'role', s.role, 'active', s.active,
      'branch_id', s.branch_id, 'branch_slug', b.slug,
      'status', case when s.active and s.role is not null then 'active' else 'waiting' end,
      'message', case when s.active and s.role is not null then null else 'Your account is waiting for the owner to activate it' end)
    from public.staff s left join public.branches b on b.id = s.branch_id
    where s.id = (select auth.uid())),
    jsonb_build_object('status', 'signed_out'))
$$;

-- Counter-lock PIN (4-6 digits). 5 wrong tries = locked for 5 minutes.
create or replace function app.set_my_pin(p_pin text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.active_uid();
begin
  if me is null then raise exception 'Your account is waiting for the owner to activate it.' using errcode = '42501'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then raise exception 'Your PIN must be 4 to 6 digits.' using errcode = '22023'; end if;
  insert into public.staff_pins (staff_id, pin_hash) values (me, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (staff_id) do update set pin_hash = excluded.pin_hash, failed_attempts = 0, locked_until = null, updated_at = now();
  return true;
end $$;

create or replace function app.verify_my_pin(p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.active_uid(); r public.staff_pins;
begin
  if me is null then return jsonb_build_object('ok', false, 'reason', 'inactive'); end if;
  select * into r from public.staff_pins where staff_id = me for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_pin'); end if;
  if r.locked_until is not null and r.locked_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'locked_until', r.locked_until);
  end if;
  if r.pin_hash = extensions.crypt(coalesce(p_pin, ''), r.pin_hash) then
    update public.staff_pins set failed_attempts = 0, locked_until = null, updated_at = now() where staff_id = me;
    return jsonb_build_object('ok', true);
  end if;
  if r.failed_attempts + 1 >= 5 then
    update public.staff_pins set failed_attempts = 0, locked_until = now() + interval '5 minutes', updated_at = now()
     where staff_id = me returning * into r;
    return jsonb_build_object('ok', false, 'reason', 'locked', 'locked_until', r.locked_until);
  end if;
  update public.staff_pins set failed_attempts = failed_attempts + 1, locked_until = null, updated_at = now()
   where staff_id = me returning * into r;
  return jsonb_build_object('ok', false, 'reason', 'wrong_pin', 'attempts_left', 5 - r.failed_attempts);
end $$;

-- ---------------------------------------------------------------------------
-- Public (API) wrappers for the app.* functions above: SECURITY INVOKER, no logic of their own.
create or replace function public.whoami() returns jsonb language sql stable security invoker set search_path = '' as $$ select app.whoami() $$;
create or replace function public.set_my_pin(p_pin text) returns boolean language sql security invoker set search_path = '' as $$ select app.set_my_pin(p_pin) $$;
create or replace function public.verify_my_pin(p_pin text) returns jsonb language sql security invoker set search_path = '' as $$ select app.verify_my_pin(p_pin) $$;
create or replace function public.void_payment(p_payment_id uuid, p_reason text) returns jsonb language sql security invoker set search_path = '' as $$ select app.void_payment(p_payment_id, p_reason) $$;
create or replace function public.refund_payment(p_payment_id uuid, p_amount numeric, p_reason text, p_method public.payment_method default null) returns jsonb
  language sql security invoker set search_path = '' as $$ select app.refund_payment(p_payment_id, p_amount, p_reason, p_method) $$;
create or replace function public.void_sale(p_sale_id uuid, p_reason text) returns jsonb language sql security invoker set search_path = '' as $$ select app.void_sale(p_sale_id, p_reason) $$;
create or replace function public.record_counter_sale(p_payload jsonb) returns jsonb language sql security invoker set search_path = '' as $$ select app.record_counter_sale(p_payload) $$;
create or replace function public.measurements_to_quote(p_site_visit_id uuid) returns jsonb language sql security invoker set search_path = '' as $$ select app.measurements_to_quote(p_site_visit_id) $$;
create or replace function public.convert_quote_to_job(p_quote_id uuid, p_assigned_installer uuid default null, p_install_date date default null) returns jsonb
  language sql security invoker set search_path = '' as $$ select app.convert_quote_to_job(p_quote_id, p_assigned_installer, p_install_date) $$;
create or replace function public.record_payment(p_payload jsonb) returns jsonb language sql security invoker set search_path = '' as $$ select app.record_payment(p_payload) $$;
create or replace function public.void_invoice(p_invoice_id uuid, p_reason text) returns jsonb language sql security invoker set search_path = '' as $$ select app.void_invoice(p_invoice_id, p_reason) $$;
create or replace function public.receive_purchase_order(p_po_id uuid, p_lines jsonb) returns public.purchase_orders
  language sql security invoker set search_path = '' as $$ select app.receive_purchase_order(p_po_id, p_lines) $$;
create or replace function public.open_cash_drawer(p_branch_id uuid, p_opening_float numeric, p_notes text default null) returns public.cash_drawer_sessions
  language sql security invoker set search_path = '' as $$ select app.open_cash_drawer(p_branch_id, p_opening_float, p_notes) $$;
create or replace function public.close_cash_drawer(p_session_id uuid, p_counted_cash numeric, p_notes text default null) returns public.cash_drawer_sessions
  language sql security invoker set search_path = '' as $$ select app.close_cash_drawer(p_session_id, p_counted_cash, p_notes) $$;

-- ---------------------------------------------------------------------------
-- Execute rights: signed-in users only (each function checks the role itself / RLS applies).
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.whoami(), public.set_my_pin(text), public.verify_my_pin(text),
  public.void_payment(uuid, text), public.refund_payment(uuid, numeric, text, public.payment_method), public.void_sale(uuid, text),
  public.void_invoice(uuid, text), public.record_counter_sale(jsonb), public.measurements_to_quote(uuid),
  public.price_quote(uuid, jsonb), public.convert_quote_to_job(uuid, uuid, date), public.record_payment(jsonb),
  public.adjust_stock(uuid, uuid, numeric, public.stock_reason, text), public.stock_take(uuid, jsonb, text),
  public.receive_purchase_order(uuid, jsonb), public.open_cash_drawer(uuid, numeric, text),
  public.close_cash_drawer(uuid, numeric, text), public.expire_quotes()
to authenticated, service_role;
grant execute on function
  app.whoami(), app.set_my_pin(text), app.verify_my_pin(text),
  app.void_payment(uuid, text), app.refund_payment(uuid, numeric, text, public.payment_method), app.void_sale(uuid, text),
  app.record_counter_sale(jsonb), app.measurements_to_quote(uuid), app.can_void_at(uuid), app.quote_snapshot(uuid),
  app.save_quote_version(uuid), app.convert_quote_to_job(uuid, uuid, date), app.record_payment(jsonb), app.void_invoice(uuid, text),
  app.receive_purchase_order(uuid, jsonb), app.open_cash_drawer(uuid, numeric, text), app.close_cash_drawer(uuid, numeric, text)
to authenticated, service_role;
