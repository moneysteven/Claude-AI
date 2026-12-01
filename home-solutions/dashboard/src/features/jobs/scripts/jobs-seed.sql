-- Screenshot-only sample rows for the Jobs screen (is_sample = true, "Sample data" in names). Removed by jobs-unseed.sql.
do $$
declare
  spec record; c uuid; p uuid; q uuid; j uuid; inv uuid; v_total numeric; b uuid; inst uuid;
  today date := app.jm_today();
begin
  select id into inst from public.staff where email = 'foundation-installer@test.local';
  for spec in select * from (values
    (1, 'negril',   'deposit',           'steel-6p-36w', 2, null::numeric, null::int, null::int, 0),
    (2, 'negril',   'deposit',           'steel-oval',   1, 20000,  null, null, 0),
    (3, 'mobay',    'production',        'wi-french',    1, 85000,  null, 10,   1),
    (4, 'mobay',    'ready',             'steel-fanlight',2, 30000, 2,    null, 2),
    (5, 'ochorios', 'install_scheduled', 'wi-texas',     1, 85000,  1,    null, 1),
    (6, 'negril',   'installed',         'steel-sidelite',2, 40000, -2,   null, 3),
    (7, 'mobay',    'snagging',          'steel-6p-32w', 3, 40000,  -5,   null, 2),
    (8, 'negril',   'closed',            'steel-6p-32b', 1, 25650,  -12,  null, 3)
  ) as t(n, br, stage, prod, qty, dep, inst_off, prod_off, ntasks) loop
    select id into b from public.branches where slug = spec.br;
    insert into public.customers (phone, name, parish, branch_id, notes, is_sample)
    values ('+187655507' || lpad(spec.n::text, 2, '0'), 'Sample data · Customer J' || spec.n,
            case spec.br when 'negril' then 'Westmoreland' when 'mobay' then 'St. James' else 'St. Ann' end, b, 'Sample data', true) returning id into c;
    insert into public.properties (customer_id, address, parish, notes, is_sample)
    values (c, 'Sample data · ' || spec.n || ' Demo Road', case spec.br when 'negril' then 'Westmoreland' when 'mobay' then 'St. James' else 'St. Ann' end, 'Sample data', true) returning id into p;
    insert into public.quotes (number, branch_id, customer_id, property_id, status, source, customer_name, customer_phone, notes, is_sample)
    values (app.doc_number('HS-QS-', nextval('public.sample_quote_number_seq')), b, c, p, 'sent', 'phone',
            'Sample data · Customer J' || spec.n, '+187655507' || lpad(spec.n::text, 2, '0'), 'Sample data', true) returning id into q;
    insert into public.quote_lines (quote_id, position, product_id, product_slug, product_name, category, material, width_in, height_in, quantity, unit_price)
    select q, 1, pr.id, pr.slug, pr.name, pr.category, pr.material, pr.fixed_width_in, pr.fixed_height_in, spec.qty, pr.sell_price
    from public.products pr where pr.slug = spec.prod;
    update public.quotes set status = 'accepted' where id = q;
    select total into v_total from public.quotes where id = q;
    insert into public.jobs (number, quote_id, branch_id, customer_id, property_id, contract_total, stage, assigned_installer, install_date, production_due,
                             ready_at, installed_at, closed_at, notes, is_sample, created_at)
    values ('HS-JS-07' || lpad(spec.n::text, 2, '0'), q, b, c, p, v_total, spec.stage::public.job_stage,
            case when spec.br = 'mobay' then inst end,
            case when spec.inst_off is not null then today + spec.inst_off end,
            case when spec.prod_off is not null then today + spec.prod_off end,
            case when spec.n >= 4 then now() - interval '3 days' end,
            case when spec.n >= 6 then now() - interval '1 day' end,
            case when spec.n = 8 then now() end,
            'Sample data', true, now() - (spec.n || ' days')::interval) returning id into j;
    insert into public.invoices (number, job_id, quote_id, branch_id, customer_id, status, subtotal, discount, gct_rate, gct_amount, total, issued_at, is_sample)
    select 'HS-INVS-07' || lpad(spec.n::text, 2, '0'), j, q, b, c, 'issued', qq.subtotal, qq.discount, qq.gct_rate, qq.gct_amount, qq.total, now(), true
    from public.quotes qq where qq.id = q returning id into inv;
    if spec.dep is not null then
      insert into public.payments (branch_id, kind, method, amount, quote_id, job_id, invoice_id, customer_id, reference, notes, is_sample)
      values (b, 'deposit', 'bank_transfer', least(spec.dep, v_total), q, j, inv, c, 'SAMPLE', 'Sample data', true);
    end if;
    if spec.n = 8 and v_total > spec.dep then
      insert into public.payments (branch_id, kind, method, amount, quote_id, job_id, invoice_id, customer_id, notes, is_sample)
      values (b, 'balance', 'cash', v_total - spec.dep, q, j, inv, c, 'Sample data', true);
    end if;
    if spec.ntasks >= 1 then insert into public.job_tasks (job_id, position, title, done_at, due_date) values (j, 1, 'Sample data · Order the glass and frames', case when spec.n > 3 then now() end, today + 3); end if;
    if spec.ntasks >= 2 then insert into public.job_tasks (job_id, position, title, done_at) values (j, 2, 'Sample data · Confirm install date with the customer', case when spec.n > 4 then now() end); end if;
    if spec.ntasks >= 3 then insert into public.job_tasks (job_id, position, title) values (j, 3, 'Sample data · Load the van'); end if;
  end loop;
end $$;
