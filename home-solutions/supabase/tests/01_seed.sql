-- Seed exactness: the database starts with exactly the website's facts (src/config.js).
begin;
select plan(20);

select is((select count(*) from public.products), 36::bigint, '36 products');
select is((select count(*) from public.products where sell_price is not null), 10::bigint, 'exactly 10 priced products');
select results_eq(
  'select sell_price from public.products where sell_price is not null order by sell_price',
  $$values (25650.00::numeric(12,2)), (25650.00), (25650.00), (25650.00), (32969.00), (33850.00), (55200.00), (170000.00), (170000.00), (170000.00)$$,
  'priced amounts are exactly 25650.00 x4, 32969.00, 33850.00, 55200.00, 170000.00 x3');
select results_eq(
  'select slug from public.products where sell_price is not null order by slug',
  $$values ('steel-6p-32b'), ('steel-6p-32w'), ('steel-6p-36b'), ('steel-6p-36w'), ('steel-fanlight'), ('steel-oval'), ('steel-sidelite'), ('wi-french'), ('wi-texas'), ('wi-tuscany')$$,
  'only the 10 steel / wrought-iron doors are priced');
select is((select count(*) from public.products where sell_price is not null and price_source_note = 'archived Feb 2025'), 10::bigint, 'priced products note the archived Feb 2025 source');
select is((select count(*) from public.products where category = 'doors' and material in ('Steel', 'Wrought iron + mahogany') and sell_price is null), 0::bigint, 'no steel / wrought-iron door left unpriced');
select is((select count(*) from public.products where active and show_on_website), 36::bigint, 'all 36 shown on the website');
select is((select array_agg(distinct category::text order by category::text) from public.products), array['blinds','commercial','doors','railings','showers','windows'], 'six categories');

select is((select count(*) from public.branches), 9::bigint, '9 branches');
select results_eq('select name from public.branches order by sort_order',
  $$values ('Negril (Head Office)'), ('Savanna-la-Mar'), ('Montego Bay'), ('Lucea'), ('Green Island'), ('Falmouth'), ('Ocho Rios'), ('Mandeville'), ('Santa Cruz')$$,
  'branch names in order');
select is((select count(*) from public.branches where location_approximate), 8::bigint, '8 approximate map pins');
select is((select phones from public.branches where slug = 'negril'), array['+18769579360','+18768552590','+18763973383'], 'Negril phones');

select is((select count(*) from public.settings), 1::bigint, 'one settings row');
select is((select hours from public.settings),
  '{"mon":["09:00","17:00"],"tue":["09:00","17:00"],"wed":["09:00","17:00"],"thu":["09:00","17:00"],"fri":["09:00","17:00"],"sat":["09:00","15:30"],"sun":null}'::jsonb,
  'hours Mon-Fri 9:00-17:00, Sat 9:00-15:30, Sun closed');
select is((select email from public.settings), 'info@homesolutionsjm.com', 'business email');
select ok((select whatsapp is null and gct_registered is null and gct_rate is null and quote_validity_days is null
                  and quote_terms is null and receipt_footer is null and installation_rate_per_opening is null
                  and delivery_rate is null from public.settings), 'owner-to-fill-in settings are NULL');
select is((select sample_data_enabled from public.settings), false, 'sample data off by default');
select is((select count(*) from public.price_rules where rate_per_sq_ft is not null or finish_surcharge_per_sq_ft is not null or installation_per_opening is not null), 0::bigint, 'price rules all NULL');
select is((select count(*) from public.customers) + (select count(*) from public.quotes) + (select count(*) from public.stock_items)
          + (select count(*) from public.sales) + (select count(*) from public.staff where id not in (select id from auth.users)), 0::bigint,
          'no invented customers, quotes, stock or sales; staff only from real sign-ups');
select is((select count(*) from public.product_costs) + (select count(*) from public.stock_levels), 0::bigint, 'no invented costs or stock');

select * from finish();
rollback;
