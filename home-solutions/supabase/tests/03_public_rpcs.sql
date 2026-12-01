-- Public website RPCs: validation, honeypot, phone normalising, rate limit, server-side prices.
begin;
select plan(51);

-- Phone normalising ----------------------------------------------------------------
select is(app.normalise_phone('555-1234'), '+18765551234', '7 digits => +1876');
select is(app.normalise_phone('(876) 555-1234'), '+18765551234', '10 digits 876 => +1876');
select is(app.normalise_phone('658 555 1234'), '+16585551234', '10 digits 658 => +1658');
select is(app.normalise_phone('1-876-555-1234'), '+18765551234', '11 digits starting 1 => +1');
select is(app.normalise_phone('+1 876 555 1234'), '+18765551234', '+1 876 format');
select is(app.normalise_phone('212 555 1234'), null, '10 digits not 876/658 rejected');
select is(app.normalise_phone('555 123'), null, 'too short rejected');
select is(app.normalise_phone('+44 20 7946 0958'), null, 'other countries rejected');

set local role anon;

-- Reads -------------------------------------------------------------------------------
select is((select count(*) from public.public_products()), 36::bigint, 'public_products: 36');
select is((select sell_price from public.public_products() where slug = 'wi-french'), 170000.00::numeric, 'public_products shows the archived price');
select is((select sell_price from public.public_products() where slug = 'alu-picture'), null, 'public_products: Price on request = NULL');
select is((select count(*) from public.public_branches()), 9::bigint, 'public_branches: 9');
select is((select hours -> 'sat' from public.public_branches() where slug = 'negril'), '["09:00","15:30"]'::jsonb, 'branch hours fall back to business hours');
select is((public.public_settings() ->> 'email'), 'info@homesolutionsjm.com', 'public_settings email');
select ok((public.public_settings() ? 'whatsapp') and (public.public_settings() ->> 'whatsapp') is null, 'public_settings: WhatsApp NULL until the owner fills it in');
select ok(not (public.public_settings() ? 'sales_rep_max_discount_pct'), 'public_settings exposes no internal settings');

-- Honeypot ------------------------------------------------------------------------------
select is((public.submit_quote('{"honeypot":"http://spam","name":"Bot","phone":"8765550000","branch":"negril","lines":[{"product":"steel-6p-32w","quantity":1}]}') ->> 'ok'), 'true', 'honeypot: fake success');
select is((public.submit_site_visit(jsonb_build_object('honeypot','x','name','Bot','phone','8765550000','branch','negril','preferred_date', (app.jm_today() + 1)::text,'slot','morning')) ->> 'ok'), 'true', 'honeypot visit: fake success');
reset role;
select is((select count(*) from public.quotes) + (select count(*) from public.site_visit_requests) + (select count(*) from public.customers), 0::bigint, 'honeypot: nothing stored');
set local role anon;

-- Storage: the website may upload to quote-photos/incoming/ but never read or list
select is((select count(*) from storage.objects where bucket_id = 'quote-photos'), 0::bigint, 'anon cannot list quote photos');
reset role;
select ok((select not public and file_size_limit = 10485760 and allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif'] from storage.buckets where id = 'quote-photos'), 'quote-photos: private, 10 MB, photo types only (no SVG)');
select is((select count(*) from storage.buckets where id in ('quote-photos', 'visit-photos', 'job-signatures') and not public), 3::bigint, 'all three buckets private');
set local role anon;

-- submit_quote validation ------------------------------------------------------------------
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","lines":[]}')$$, 'P0001', 'Your quote is empty. Add at least one item first.', 'empty basket');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"nowhere","lines":[{"product":"steel-6p-32w"}]}')$$, 'P0001', 'Choose your nearest branch.', 'unknown branch');
select throws_ok($$select public.submit_quote('{"name":"A","phone":"8765550001","branch":"negril","lines":[{"product":"steel-6p-32w"}]}')$$, 'P0001', 'Enter your name.', 'name too short');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"12345","branch":"negril","lines":[{"product":"steel-6p-32w"}]}')$$, 'P0001', 'Enter a phone number we can call.', 'bad phone');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","email":"not-an-email","branch":"negril","lines":[{"product":"steel-6p-32w"}]}')$$, 'P0001', 'Check your email address, or leave it blank.', 'bad email');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","lines":[{"product":"steel-6p-32w","quantity":100}]}')$$, 'P0001', 'Enter a quantity between 1 and 99.', 'quantity over 99');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","lines":[{"product":"alu-picture","width_in":300,"height_in":48}]}')$$, 'P0001', 'Enter a width between 12 and 240 inches.', 'width out of range');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","lines":[{"product":"no-such-thing"}]}')$$, 'P0001', 'One of the items in your quote is no longer available. Please remove it and try again.', 'unknown product');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","lines":[{"product":"alu-picture","finish":"Gold"}]}')$$, 'P0001', 'The Gold finish is not available for Picture Window.', 'finish not allowed');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","photo_path":"other/x.jpg","lines":[{"product":"alu-picture"}]}')$$, 'P0001', 'Photos must be an image up to 10 MB.', 'photo outside incoming/');
select throws_ok($$select public.submit_quote('{"name":"Ann","phone":"8765550001","branch":"negril","photo_path":"incoming/missing.jpg","lines":[{"product":"alu-picture"}]}')$$, 'P0001', 'We could not find your photo. Please choose it again.', 'photo not uploaded');

-- A real submission, in the website basket's own shape (productId / w / h / qty / priceJMD)
select matches((public.submit_quote('{"name":"Marsha Test","phone":"876-555-0001","email":"m@example.com","branch":"mobay","notes":"Back door",
  "lines":[{"productId":"steel-6p-32w","name":"6-Panel Steel Door 32″×80″ (White)","material":"Steel","w":50,"h":50,"qty":2,"priceJMD":1},
           {"productId":"upvc-casement","w":"36","h":"48","qty":1,"finish":"White","priceJMD":99},
           {"productId":"alu-picture","qty":1}]}') ->> 'quote_number'), '^HS-Q-[0-9]{4,}$', 'returns a quote number like HS-Q-0001');
reset role;
select is((select unit_price from public.quote_lines where product_slug = 'steel-6p-32w'), 25650.00::numeric, 'price taken from the database, not the browser');
select is((select width_in::text || 'x' || height_in::text from public.quote_lines where product_slug = 'steel-6p-32w'), '32.00x80.00', 'fixed-size product keeps its listed size');
select is((select unit_price from public.quote_lines where product_slug = 'upvc-casement'), null, 'Price on request stays NULL even if the browser sends a price');
select ok((select size_to_confirm and width_in is null from public.quote_lines where product_slug = 'alu-picture'), 'no size => Size to confirm');
select is((select subtotal from public.quotes), null, 'subtotal TBC while a line is unpriced');
select results_eq($$select status::text, source::text, customer_phone, customer_email from public.quotes$$,
  $$values ('new', 'website', '+18765550001', 'm@example.com')$$, 'quote saved as a new website quote with normalised phone');
select is((select count(*) from public.customers where phone = '+18765550001'), 1::bigint, 'customer upserted by phone');
select is((select branch_id from public.quotes), (select id from public.branches where slug = 'mobay'), 'quote at the chosen branch');

-- Rate limit: 5 per phone per hour
set local role anon;
select public.submit_quote('{"name":"Marsha Test","phone":"8765550001","branch":"mobay","lines":[{"product":"steel-6p-32w"}]}') from generate_series(1, 4);
select throws_ok($$select public.submit_quote('{"name":"Marsha Test","phone":"(876) 555 0001","branch":"mobay","lines":[{"product":"steel-6p-32w"}]}')$$,
  'P0001', 'You have sent several quote requests in the last hour. Please call your branch instead.', '6th quote from the same phone in an hour is refused');

-- submit_site_visit ---------------------------------------------------------------------------
select throws_ok(format($$select public.submit_site_visit('{"name":"Ann","phone":"8765550002","branch":"negril","preferred_date":"%s","slot":"Morning"}')$$, app.jm_today() - 1),
  'P0001', 'Please choose today or a later date.', 'past date refused with the site message');
select throws_ok(format($$select public.submit_site_visit('{"name":"Ann","phone":"8765550002","branch":"negril","preferred_date":"%s","slot":"Morning"}')$$,
  app.jm_today() + (7 - extract(dow from app.jm_today())::int)),
  'P0001', 'We don''t do visits on Sundays, please pick another day.', 'Sunday refused with the site message');
select throws_ok($$select public.submit_site_visit('{"name":"Ann","phone":"8765550002","branch":"negril","slot":"Morning"}')$$,
  'P0001', 'Please fill in your name, phone, branch and a preferred date.', 'missing date');
select is((public.submit_site_visit(jsonb_build_object('name','Ann Visit','phone','8765550002','branch','negril',
  'preferred_date', (app.jm_today() + (8 - extract(dow from app.jm_today())::int))::text, 'slot','Afternoon',
  'needs', jsonb_build_array('Windows','Showers & glass','doors','bogus'), 'notes','Gate code 1')) ->> 'ok'), 'true', 'valid visit request accepted');
reset role;
select results_eq($$select slot::text, needs, status::text, phone from public.site_visit_requests$$,
  $$values ('afternoon', array['doors','showers','windows'], 'new', '+18765550002')$$, 'visit request stored with slot, needs and normalised phone');

-- log_site_event ---------------------------------------------------------------------------------
set local role anon;
select is(public.log_site_event('not_an_event', '{}'), false, 'unknown event ignored');
select is(public.log_site_event('call_tapped', '{"branch":"mobay","phone":"876 555 0003","customer_name":"Ann","email":"a@b.co","note":"x","step":3,"sid":"8b6f2c3e-1d2a-4b5c-9d8e-7f6a5b4c3d2e"}'), true, 'event stored');
reset role;
select results_eq($$select props, branch_slug, session_id::text from public.site_events$$,
  $$values ('{"step":3,"branch":"mobay"}'::jsonb, 'mobay', '8b6f2c3e-1d2a-4b5c-9d8e-7f6a5b4c3d2e')$$, 'personal-looking data stripped from event props');

select * from finish();
rollback;
