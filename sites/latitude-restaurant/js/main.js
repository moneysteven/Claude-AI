/* Latitude Restaurant & Lounge · main.js (vanilla, deferred, no libraries)
   DEFAULT_DATA is the menu, specials, hours and WhatsApp number. It is generated from content/site-data.json by
   tools/build.py. The owner dashboard (admin/) edits that same data; the page loads the live copy on start. */
const DEFAULT_DATA = /*data:start*/{"version":1,"updated":"2026-12-08T15:00:00.000Z","settings":{"whatsapp":"18765828898","phone":"(876) 582-8898","currency":"JMD $","announcement":{"on":true,"text":"Seafood Boil & Taco Tuesday, every Tuesday. Happy hour at the bar."},"promo":{"eyebrow":"Every Tuesday","line1":"Seafood boil","line2":"& taco Tuesday.","text":"Crab, shrimp and soft tacos piled high, with happy hour at the bar. Get your order in early."},"orderTypes":["Delivery","Pick-up","Dine-in"],"priceNote":"Prices on request: message us on WhatsApp and we'll confirm your total."},"hours":{"mon":[],"tue":[],"wed":[],"thu":[],"fri":[],"sat":[],"sun":[]},"specials":[{"id":"sp1","on":true,"day":"Every Tuesday","title":"Seafood Boil","desc":"Crab, shrimp and all the trimmings, by the potful."},{"id":"sp2","on":true,"day":"Every Tuesday","title":"Taco Tuesday","desc":"Soft tacos piled high, with guac and sour cream on the side."},{"id":"sp3","on":true,"day":"Tuesday","title":"Happy Hour","desc":"Happy hour at the bar on Tuesdays."}],"categories":[{"name":"Seafood","menu":"food"},{"name":"Tacos & More","menu":"food"},{"name":"Island Plates","menu":"food"},{"name":"Breakfast","menu":"food"},{"name":"Rum","menu":"bar","image":"stock-rum"},{"name":"Whisky, Cognac & Brandy","menu":"bar","image":"stock-whisky"},{"name":"Vodka, Gin & Tequila","menu":"bar","image":"stock-gin-lime"},{"name":"Liqueurs & Aperitifs","menu":"bar","image":"stock-spritz"},{"name":"Beer & Stout","menu":"bar","image":"stock-beer"},{"name":"Tonic Wine & Ready-to-Drink","menu":"bar","image":"stock-dark-drink"},{"name":"Cocktails","menu":"bar","image":"stock-cocktails"},{"name":"Sodas","menu":"soft","image":"stock-7up"},{"name":"Juice & Malt","menu":"soft","image":"stock-juice"},{"name":"Water & Energy","menu":"soft","image":"stock-water"}],"items":[{"id":"seafood-boil","name":"Seafood Boil","desc":"Crab, shrimp and all the trimmings. Packed to go or served at the table.","price":"","category":"Seafood","tag":"Tuesdays","image":"seafood-boil","featured":true,"available":true},{"id":"curry-shrimp","name":"Curry Shrimp","desc":"Shrimp in a rich curry sauce with white rice and fresh cabbage salad.","price":"","category":"Seafood","tag":"","image":"curry-shrimp","featured":true,"available":true},{"id":"steamed-fish","name":"Steamed Fish","desc":"Fish fillet steamed with okra, carrots, peppers and onions, with tomato and cucumber.","price":"","category":"Seafood","tag":"","image":"steamed-fish","featured":true,"available":true},{"id":"shrimp-pasta","name":"Shrimp Pasta","desc":"Penne in a creamy sauce with shrimp, sweet peppers and parsley.","price":"","category":"Seafood","tag":"","image":"shrimp-pasta","featured":true,"available":true},{"id":"tacos","name":"Taco Tuesday","desc":"Soft tortillas loaded with lettuce, cheddar and fresh salsa. Guac and sour cream on the side.","price":"","category":"Tacos & More","tag":"Every Tuesday","image":"tacos","featured":true,"available":true},{"id":"quesadillas","name":"Quesadillas","desc":"Golden, crispy and cheesy, cut and packed for the road.","price":"","category":"Tacos & More","tag":"","image":"quesadilla","featured":true,"available":true},{"id":"wings","name":"Wings","desc":"Sticky glazed wings, finished with fresh herbs.","price":"","category":"Tacos & More","tag":"","image":"wings","featured":false,"available":true},{"id":"pizza","name":"Pizza","desc":"Loaded with toppings, out of the oven.","price":"","category":"Tacos & More","tag":"","image":"pizza","featured":false,"available":true},{"id":"chicken-rice-peas","name":"Chicken with Rice & Peas","desc":"Saucy chicken with rice and peas and fresh slaw.","price":"","category":"Island Plates","tag":"","image":"jerk-chicken-plate","featured":false,"available":true},{"id":"omelette-pancakes","name":"Omelette & Pancakes","desc":"A loaded omelette with mini pancakes and syrup, tomato and lettuce.","price":"","category":"Breakfast","tag":"","image":"omelette-pancakes","featured":false,"available":true},{"id":"wray-nephew","name":"Wray & Nephew White Overproof","desc":"Jamaica's white rum, poured over ice.","price":"","category":"Rum","tag":"","image":"wray-nephew","featured":false,"available":true},{"id":"appleton-signature","name":"Appleton Estate Signature","desc":"Smooth Jamaican gold rum. Neat, on the rocks or with Coke.","price":"","category":"Rum","tag":"","image":"","featured":false,"available":true},{"id":"appleton-8","name":"Appleton Estate 8 Year Reserve","desc":"Aged Jamaican rum for sipping.","price":"","category":"Rum","tag":"","image":"","featured":false,"available":true},{"id":"appleton-12","name":"Appleton Estate 12 Year Rare Casks","desc":"Rich, oaky, aged rum to take slow.","price":"","category":"Rum","tag":"","image":"","featured":false,"available":true},{"id":"worthy-park-overproof","name":"Worthy Park Overproof","desc":"White overproof rum from Worthy Park Estate.","price":"","category":"Rum","tag":"","image":"","featured":false,"available":true},{"id":"kingston-62","name":"Kingston 62 Gold","desc":"Jamaican gold rum, by the shot or the flask.","price":"","category":"Rum","tag":"","image":"","featured":false,"available":true},{"id":"hennessy","name":"Hennessy VS","desc":"By the flask, with cups of ice for the table.","price":"","category":"Whisky, Cognac & Brandy","tag":"","image":"hennessy","featured":false,"available":true},{"id":"jack-daniels","name":"Jack Daniel's Old No. 7","desc":"Tennessee whiskey, neat or with Coke.","price":"","category":"Whisky, Cognac & Brandy","tag":"","image":"","featured":false,"available":true},{"id":"johnnie-walker-black","name":"Johnnie Walker Black Label","desc":"Blended Scotch whisky, 12 years old.","price":"","category":"Whisky, Cognac & Brandy","tag":"","image":"","featured":false,"available":true},{"id":"beehive-vsop","name":"Beehive Brandy VSOP","desc":"Brandy by the flask, with cups of ice.","price":"","category":"Whisky, Cognac & Brandy","tag":"","image":"","featured":false,"available":true},{"id":"smirnoff","name":"Smirnoff Vodka","desc":"Over ice, with juice or your mix of choice.","price":"","category":"Vodka, Gin & Tequila","tag":"","image":"","featured":false,"available":true},{"id":"gordons-gin","name":"Gordon's London Dry Gin","desc":"With tonic and lime.","price":"","category":"Vodka, Gin & Tequila","tag":"","image":"","featured":false,"available":true},{"id":"old-tom-gin","name":"Old Tom Gin","desc":"The Jamaican gin, with Ting or tonic.","price":"","category":"Vodka, Gin & Tequila","tag":"","image":"","featured":false,"available":true},{"id":"don-julio","name":"Don Julio Blanco","desc":"Tequila by the shot, with salt and lime.","price":"","category":"Vodka, Gin & Tequila","tag":"","image":"","featured":false,"available":true},{"id":"patron","name":"Patrón Silver","desc":"Tequila by the shot, with salt and lime.","price":"","category":"Vodka, Gin & Tequila","tag":"","image":"","featured":false,"available":true},{"id":"campari","name":"Campari","desc":"With soda or orange juice.","price":"","category":"Liqueurs & Aperitifs","tag":"","image":"","featured":false,"available":true},{"id":"aperol","name":"Aperol","desc":"Bright and bitter-sweet, with soda.","price":"","category":"Liqueurs & Aperitifs","tag":"","image":"","featured":false,"available":true},{"id":"malibu","name":"Malibu","desc":"Coconut rum liqueur, with pineapple juice.","price":"","category":"Liqueurs & Aperitifs","tag":"","image":"","featured":false,"available":true},{"id":"tia-maria","name":"Tia Maria","desc":"Jamaican-born coffee liqueur, over ice or in a cocktail.","price":"","category":"Liqueurs & Aperitifs","tag":"","image":"","featured":false,"available":true},{"id":"stones-ginger-wine","name":"Stone's Ginger Wine","desc":"Warm and gingery, on its own or with rum.","price":"","category":"Liqueurs & Aperitifs","tag":"","image":"","featured":false,"available":true},{"id":"rum-cream","name":"Jamaican Rum Cream","desc":"Creamy rum liqueur, served cold.","price":"","category":"Liqueurs & Aperitifs","tag":"","image":"","featured":false,"available":true},{"id":"red-stripe","name":"Red Stripe","desc":"Jamaica's lager, ice-cold from the cooler.","price":"","category":"Beer & Stout","tag":"","image":"","featured":false,"available":true},{"id":"legend-lager","name":"Legend Jamaican Lager","desc":"Ice-cold from the cooler.","price":"","category":"Beer & Stout","tag":"","image":"","featured":false,"available":true},{"id":"heineken","name":"Heineken","desc":"Ice-cold lager.","price":"","category":"Beer & Stout","tag":"","image":"","featured":false,"available":true},{"id":"guinness","name":"Guinness Foreign Extra Stout","desc":"The strong, rich stout.","price":"","category":"Beer & Stout","tag":"","image":"","featured":false,"available":true},{"id":"dragon-stout","name":"Dragon Stout","desc":"Jamaica's sweet, strong stout.","price":"","category":"Beer & Stout","tag":"","image":"","featured":false,"available":true},{"id":"magnum-tonic-wine","name":"Magnum Tonic Wine","desc":"The Jamaican tonic wine, served cold.","price":"","category":"Tonic Wine & Ready-to-Drink","tag":"","image":"","featured":false,"available":true},{"id":"rum-strip-cranberry","name":"Rum Strip Cranberry","desc":"Red Stripe's rum and cranberry in a can.","price":"","category":"Tonic Wine & Ready-to-Drink","tag":"","image":"","featured":false,"available":true},{"id":"smirnoff-ice","name":"Smirnoff Ice","desc":"Ready to drink, ice-cold.","price":"","category":"Tonic Wine & Ready-to-Drink","tag":"","image":"","featured":false,"available":true},{"id":"frozen-cocktails","name":"Frozen Cocktails","desc":"Blended and frosty: bright blue, or chocolate with a drizzle and a cherry on top.","price":"","category":"Cocktails","tag":"","image":"blue-cocktail","featured":false,"available":true},{"id":"rum-punch","name":"Rum Punch","desc":"Jamaica's classic: rum shaken with fruit juice.","price":"","category":"Cocktails","tag":"","image":"","featured":false,"available":true},{"id":"wray-and-ting","name":"Wray & Ting","desc":"Wray & Nephew White Overproof topped with ice-cold Ting.","price":"","category":"Cocktails","tag":"","image":"","featured":false,"available":true},{"id":"ting","name":"Ting Grapefruit","desc":"Jamaica's sparkling grapefruit soda.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"ting-pink","name":"Ting Pink","desc":"Sparkling pink grapefruit.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"bigga","name":"Bigga","desc":"Big Jamaican sodas: pineapple, fruit punch, grape, kola and more.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"kola-champagne","name":"D&G Kola Champagne","desc":"The classic Jamaican kola soda.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"pepsi","name":"Pepsi","desc":"Ice-cold, in the can.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"diet-pepsi","name":"Diet Pepsi","desc":"No sugar, ice-cold.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"7up","name":"7UP","desc":"Lemon-lime soda.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"crush","name":"Crush","desc":"Grape, cream soda or orange.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"mug-root-beer","name":"Mug Root Beer","desc":"Creamy root beer.","price":"","category":"Sodas","tag":"","image":"","featured":false,"available":true},{"id":"tropical-rhythms","name":"Tropical Rhythms","desc":"Jamaican fruit juice drinks in a few flavours. Ask what's in the cooler.","price":"","category":"Juice & Malt","tag":"","image":"","featured":false,"available":true},{"id":"coconut-water","name":"Coconut Water","desc":"Chilled and refreshing.","price":"","category":"Juice & Malt","tag":"","image":"","featured":false,"available":true},{"id":"malta","name":"D&G Malta","desc":"Non-alcoholic malt drink.","price":"","category":"Juice & Malt","tag":"","image":"","featured":false,"available":true},{"id":"wata","name":"Wata","desc":"Purified drinking water, 500 ml.","price":"","category":"Water & Energy","tag":"","image":"","featured":false,"available":true},{"id":"wata-flavoured","name":"Wata Flavoured","desc":"Flavoured water drink, like grape.","price":"","category":"Water & Energy","tag":"","image":"","featured":false,"available":true},{"id":"boom-energy","name":"Boom Energy","desc":"Jamaican energy drink.","price":"","category":"Water & Energy","tag":"","image":"","featured":false,"available":true}]}/*data:end*/;
const IMG = /*img:start*/{"bar-night":[1320,1319,[480,960]],"bar-shelf":[1812,900,[480,960,1600]],"bar-tv":[2160,2500,[480,960,1600]],"blue-cocktail":[1234,1951,[480,960]],"curry-shrimp":[1320,1316,[480,960]],"facade":[2160,2160,[480,960,1600]],"fish-pot":[1234,1845,[480,960]],"fried-plate":[1236,1382,[480,960]],"frozen-cocktail":[1320,1312,[480,960]],"hennessy":[1320,1193,[480,960]],"jerk-chicken-plate":[1238,1385,[480,960]],"logo-wall":[2160,2400,[480,960,1600]],"lounge-room":[2160,3200,[480,960,1600]],"omelette-pancakes":[1320,988,[480,960]],"pizza":[1236,1382,[480,960]],"quesadilla":[1308,1652,[480,960]],"seafood-boil":[1800,1800,[480,960,1600]],"shrimp-corn-plate":[1234,2460,[480,960]],"shrimp-pasta":[1320,1315,[480,960]],"sign-dine-in":[2000,2000,[480,960,1600]],"steamed-fish":[1320,1313,[480,960]],"stew-plate":[1234,736,[480,960]],"taco-spread":[1320,1758,[480,960]],"tacos":[1320,1755,[480,960]],"wings":[1235,1380,[480,960]],"wray-nephew":[1320,1646,[480,960]],"bar-full":[1932,1288,[480,960,1600]],"stock-beer":[1600,1200,[480,960,1600]],"stock-cocktails":[1600,1200,[480,960,1600]],"stock-dark-drink":[1600,1200,[480,960,1600]],"stock-gin-lime":[1600,1200,[480,960,1600]],"stock-juice":[1600,1200,[480,960,1600]],"stock-rum":[1600,1200,[480,960,1600]],"stock-spritz":[1600,1200,[480,960,1600]],"stock-water":[1600,1200,[480,960,1600]],"stock-whisky":[1600,1200,[480,960,1600]],"stock-7up":[1600,1200,[480,960,1600]]}/*img:end*/;

/* ---------- opening intro ---------- */
const op = document.getElementById('opener'), R = document.documentElement;
if (op && R.classList.contains('opener-on')) {
  const v = op.querySelector('video'); let stage = 0;
  const reveal = () => {
    if (stage === 2) return; stage = 2;
    try { sessionStorage.setItem('opener-seen', '1'); } catch (e) {}
    op.classList.add('is-out'); R.classList.remove('opener-on');
    setTimeout(() => { v.pause(); op.remove(); }, 1100);
  };
  const logo = () => { if (stage) return; stage = 1; op.classList.add('is-logo'); setTimeout(reveal, 1250); };
  const started = () => { op.classList.add('is-playing'); v.classList.add('is-playing'); };
  if (!v.paused && v.readyState > 2) started(); else v.addEventListener('playing', started, { once: true });
  v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration - .45) logo(); });
  v.addEventListener('ended', logo);
  v.addEventListener('error', logo, true);
  setTimeout(() => { if (!op.classList.contains('is-playing')) logo(); }, 2200);
  setTimeout(logo, Math.max(0, 6500 - performance.now()));
  op.querySelector('[data-opener-skip]').addEventListener('click', reveal);
  addEventListener('keydown', e => { if (e.key === 'Escape' && stage < 2) reveal(); });
}

{
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, saveData = !!(navigator.connection && navigator.connection.saveData);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
let D = DEFAULT_DATA;
const byId = id => D.items.find(i => i.id === id);
const digits = s => String(s || '').replace(/\D/g, '');
const wa = () => digits(D.settings.whatsapp) || '18765828898';
const waLink = t => `https://wa.me/${wa()}?text=${encodeURIComponent(t)}`;
const tel = () => { const d = digits(D.settings.phone) || wa(); return 'tel:+' + (d.length === 10 ? '1' + d : d); };
const money = p => { const s = String(p ?? '').trim(); return /^\d+(\.\d+)?$/.test(s) ? (D.settings.currency || '') + Number(s).toLocaleString('en-US', { maximumFractionDigits: 2 }) : s; };
const toast = (() => { const t = $('#toast'); let h; return msg => { t.textContent = msg; t.classList.add('is-on'); clearTimeout(h); h = setTimeout(() => t.classList.remove('is-on'), 2400); }; })();

/* ---------- reveals ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .15 });
const watch = root => $$('[data-reveal], .hero, h2.lines', root).forEach(el => io.observe(el));
watch(document);

/* ---------- nav, drawer, active link ---------- */
const nav = $('#nav'), fab = $('#fab');
const onScroll = () => { nav.classList.toggle('is-scrolled', scrollY > 80); fab.classList.toggle('is-shown', scrollY > innerHeight * .8); };
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const links = $$('.nav__links a');
const secIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-active', a.hash === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
['top', 'menu', 'tuesdays', 'gallery', 'visit'].forEach(id => { const s = document.getElementById(id); s && secIO.observe(s); });

/* ---------- layers: drawer, modal, tray, lightbox (focus trap, Esc, scroll lock, focus return) ---------- */
const layers = [];
const focusables = el => $$('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])', el).filter(x => x.getClientRects().length);
function openLayer(el, opener, focusEl) {
  if (layers.some(l => l.el === el)) return;
  layers.push({ el, opener: opener || document.activeElement }); el.hidden = false; R.style.overflow = 'hidden';
  (focusEl || focusables(el)[0])?.focus();
}
function closeLayer(el) {
  const i = layers.findIndex(l => l.el === el); if (i < 0) return;
  const [{ opener }] = layers.splice(i, 1); el.hidden = true;
  if (!layers.length) R.style.overflow = '';
  el.dispatchEvent(new Event('closed')); opener && opener.focus && opener.focus({ preventScroll: true });
}
addEventListener('keydown', e => {
  const top = layers[layers.length - 1]; if (!top) return;
  if (e.key === 'Escape') { e.preventDefault(); closeLayer(top.el); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(top.el); if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!top.el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
});
document.addEventListener('click', e => {
  const c = e.target.closest('[data-close]'); if (!c) return;
  const layer = layers.slice().reverse().find(l => l.el.contains(c)); if (!layer) return;
  closeLayer(layer.el);
});

const drawer = $('#drawer'), burger = $('.nav__burger');
burger.addEventListener('click', () => { burger.setAttribute('aria-expanded', 'true'); openLayer(drawer, burger); });
drawer.addEventListener('closed', () => burger.setAttribute('aria-expanded', 'false'));
$$('nav a', drawer).forEach(a => a.addEventListener('click', () => { const h = a.hash; closeLayer(drawer); setTimeout(() => document.querySelector(h)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }), 30); }));

/* ---------- action modal + table request ---------- */
const modal = $('#actionModal'), tForm = $('#tableForm');
const view = name => { $$('.modal__view', modal).forEach(v => { v.hidden = v.dataset.view !== name; }); focusables($(`[data-view="${name}"]`, modal))[0]?.focus(); };
function openModal(name, opener) { openLayer(modal, opener); view(name || 'main'); }
document.addEventListener('click', e => {
  const a = e.target.closest('[data-action]');
  if (a) { if (drawer && !drawer.hidden) closeLayer(drawer); openModal(a.dataset.action, a); return; }
  const g = e.target.closest('[data-go]');
  if (g) {
    if (g.dataset.go !== 'order') return view(g.dataset.go);
    closeLayer(modal);
    if (count()) openTray(); else { document.getElementById('menu').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); toast('Tap "Add" on any dish to build your order'); }
    return;
  }
  const add = e.target.closest('[data-add]');
  if (add) { const it = byId(add.dataset.add); if (it && it.available !== false) addItem(it.id); else openModal('main', add); }
});
const today = new Date(), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
tForm.date.min = iso(today);
const fmtDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-JM', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
const fmtTime = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
function tableMsg() {
  const f = tForm;
  return ['Hi Latitude! I\'d like to request a table:', `Name: ${f.name.value.trim()}`, `People: ${f.guests.value}`, f.date.value && `Date: ${fmtDate(f.date.value)}`,
    f.time.value && `Time: ${fmtTime(f.time.value)}`, f.notes.value.trim() && `Notes: ${f.notes.value.trim()}`, '(Sent from the Latitude website)'].filter(Boolean).join('\n');
}
function check(form, fields) {
  let bad = null; $$('[aria-invalid]', form).forEach(x => x.removeAttribute('aria-invalid'));
  for (const [el, ok, msg] of fields) if (!ok) { el.setAttribute('aria-invalid', 'true'); if (!bad) bad = [el, msg]; }
  $('.form__err', form).textContent = bad ? bad[1] : ''; if (bad) bad[0].focus();
  return !bad;
}
const tSend = $('[data-send="table"]', tForm);
tForm.addEventListener('input', () => { tSend.href = waLink(tableMsg()); });
tForm.addEventListener('submit', e => e.preventDefault());
tSend.addEventListener('click', e => {
  const f = tForm; tSend.href = waLink(tableMsg());
  if (!check(f, [[f.name, f.name.value.trim(), 'Please add your name.'], [f.guests, +f.guests.value > 0, 'How many people are coming?'],
    [f.date, f.date.value, 'Pick a date.'], [f.time, f.time.value, 'Pick a time.']])) e.preventDefault();
  else toast('Opening WhatsApp…');
});

/* ---------- order builder → WhatsApp ---------- */
let cart = {}; try { cart = JSON.parse(store.get('latitude-cart')) || {}; } catch (e) { cart = {}; }
const tray = $('#tray'), oForm = $('#orderForm'), oSend = $('[data-send="order"]', oForm);
const count = () => Object.entries(cart).reduce((n, [id, q]) => n + (byId(id) ? q : 0), 0);
function saveCart() { store.set('latitude-cart', JSON.stringify(cart)); updateFab(); }
function updateFab() {
  const n = count(); fab.classList.toggle('has-order', n > 0); $('#fabCount').textContent = n;
  fab.setAttribute('aria-label', n ? `Your order, ${n} item${n > 1 ? 's' : ''}` : 'Chat with Latitude on WhatsApp');
}
fab.addEventListener('click', e => { if (count()) { e.preventDefault(); openTray(fab); } });
function addItem(id) { cart[id] = (cart[id] || 0) + 1; saveCart(); toast(`Added ${byId(id).name} to your order`); if (!tray.hidden) renderTray(); }
function orderMsg() {
  const f = oForm, type = (f.querySelector('input[name="type"]:checked') || {}).value || '';
  const lines = Object.entries(cart).filter(([id]) => byId(id)).map(([id, q]) => { const it = byId(id), p = money(it.price); return `• ${q} × ${it.name}${p ? ` (${p})` : ''}`; });
  return ['Hi Latitude! I\'d like to place an order:', ...lines, type && `Order type: ${type}`, `Name: ${f.name.value.trim()}`,
    type === 'Delivery' && f.address.value.trim() && `Address: ${f.address.value.trim()}`, `When: ${f.when.value}`,
    f.notes.value.trim() && `Notes: ${f.notes.value.trim()}`, '(Sent from the Latitude website)'].filter(Boolean).join('\n');
}
function renderTray() {
  const rows = Object.entries(cart).filter(([id, q]) => byId(id) && q > 0);
  $('#trayItems').innerHTML = rows.map(([id, q]) => { const it = byId(id), p = money(it.price);
    return `<li><span class="nm">${esc(it.name)}${p ? `<small>${esc(p)}</small>` : ''}</span><span class="qty"><button type="button" data-q="${esc(id)}" data-d="-1" aria-label="One less ${esc(it.name)}">−</button><output aria-label="Quantity">${q}</output><button type="button" data-q="${esc(id)}" data-d="1" aria-label="One more ${esc(it.name)}">+</button></span></li>`; }).join('');
  $('#trayEmpty').hidden = rows.length > 0;
  $('#trayNote').textContent = rows.some(([id]) => money(byId(id).price)) ? 'Prices shown are from our menu. We\'ll confirm your total on WhatsApp.' : (D.settings.priceNote || '');
  syncType(); oSend.href = waLink(orderMsg());
}
function renderTypes() {
  const types = D.settings.orderTypes && D.settings.orderTypes.length ? D.settings.orderTypes : ['Delivery', 'Pick-up', 'Dine-in'];
  $('#orderTypes').innerHTML = '<legend>How do you want it?</legend>' + types.map((t, i) => `<label><input type="radio" name="type" value="${esc(t)}"${i ? '' : ' checked'}>${esc(t)}</label>`).join('');
}
function syncType() { const t = (oForm.querySelector('input[name="type"]:checked') || {}).value; $$('[data-when]', oForm).forEach(l => { l.hidden = l.dataset.when !== t; }); }
function openTray(opener) { renderTray(); openLayer(tray, opener, $('.tray__head .icon-btn', tray)); }
oForm.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; const id = b.dataset.q; cart[id] = (cart[id] || 0) + +b.dataset.d; if (cart[id] <= 0) delete cart[id]; saveCart(); renderTray(); focusables(tray)[0]?.focus(); });
oForm.addEventListener('input', () => { syncType(); oSend.href = waLink(orderMsg()); });
oForm.addEventListener('change', () => { syncType(); oSend.href = waLink(orderMsg()); });
oForm.addEventListener('submit', e => e.preventDefault());
$('#clearOrder').addEventListener('click', () => { cart = {}; saveCart(); renderTray(); toast('Order cleared'); });
oSend.addEventListener('click', e => {
  const f = oForm, type = (f.querySelector('input[name="type"]:checked') || {}).value; oSend.href = waLink(orderMsg());
  if (!check(f, [[f.name, f.name.value.trim(), 'Please add your name so we know who the order is for.'],
    [f.address, type !== 'Delivery' || f.address.value.trim(), 'Where should we deliver to?'],
    [f.notes, count() || f.notes.value.trim(), 'Add a dish from the menu, or write what you\'d like in the notes.']])) e.preventDefault();
  else toast('Opening WhatsApp…');
});

/* ---------- menu search + chips ---------- */
const search = $('#menuSearch'); let cat = '';
function filterMenu() {
  const q = search.value.trim().toLowerCase(); let n = 0;
  $$('#menuList .mi').forEach(li => { const ok = (!cat || li.dataset.cat === cat) && (!q || li.textContent.toLowerCase().includes(q)); li.hidden = !ok; n += ok; });
  $('#menuCount').textContent = q || cat ? `${n} ${n === 1 ? 'dish' : 'dishes'} found${q ? ` for "${search.value.trim()}"` : ''}${cat ? ` in ${cat}` : ''}` : `${n} dishes and drinks on the menu`;
  $('#menuEmpty').hidden = n > 0;
  const ask = $('#menuEmpty [data-wa]'); ask.dataset.wa = `Hi Latitude! Do you have ${search.value.trim() || 'something'}?`; ask.href = waLink(ask.dataset.wa);
}
search.addEventListener('input', filterMenu);
$('#chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; cat = c.dataset.cat;
  $$('.chip').forEach(x => { const on = x === c; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }); filterMenu(); });

/* ---------- tabs: the vibe spotlight and the drinks menus (arrow keys, Home, End) ---------- */
function tabset(list, onSelect) {
  const tabs = $$('[role="tab"]', list);
  function select(t, focus) {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    onSelect && onSelect(t); focus && t.focus();
  }
  tabs.forEach((t, i) => { t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); select(tabs[e.key === 'Home' ? 0 : tabs.length - 1], true); } }); });
  return select;
}
tabset($('#vibe [role="tablist"]'), t => $$('.spot__img').forEach(i => i.classList.toggle('is-on', i.dataset.panel === t.dataset.tab)));
const selectDrinks = tabset($('#drinks [role="tablist"]'));
document.addEventListener('click', e => { const l = e.target.closest('[data-drinks]'); if (l) selectDrinks($(`#drinks [data-dmenu="${l.dataset.drinks}"]`)); });

/* ---------- parallax ---------- */
const px = $('[data-parallax]');
if (px && !reduce) addEventListener('scroll', () => requestAnimationFrame(() => {
  const r = px.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  px.style.transform = `translate3d(0,${(r.top * -0.15).toFixed(1)}px,0) scale(1.15)`;
}), { passive: true });

/* ---------- gallery: in-view video loops + lightbox ---------- */
const tiles = $$('.tile'), lb = $('#lightbox'); let li = 0;
const vIO = new IntersectionObserver(es => es.forEach(e => { const v = $('video', e.target);
  if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().then(() => e.target.classList.add('is-playing')).catch(() => {}); } else v.pause(); }), { threshold: .5 });
if (!reduce && !saveData) $$('.tile--video').forEach(t => vIO.observe(t));
function showLb(i) {
  li = (i + tiles.length) % tiles.length; const t = tiles[li], m = $('#lbMedia');
  m.innerHTML = t.dataset.kind === 'video'
    ? `<video src="${esc(t.dataset.full)}" poster="${esc(t.dataset.poster)}" controls autoplay muted loop playsinline aria-label="${esc(t.dataset.cap)}"></video>`
    : `<img src="${esc(t.dataset.full)}" alt="${esc(t.dataset.cap)}">`;
  const img = $('img', m); img && img.addEventListener('error', () => { img.src = t.dataset.fallback; }, { once: true });
  $('#lbCap').textContent = t.dataset.cap; $('#lbCount').textContent = `${li + 1} / ${tiles.length}`;
}
tiles.forEach((t, i) => t.addEventListener('click', () => { showLb(i); openLayer(lb, t, $('.lightbox__close', lb)); }));
lb.addEventListener('click', e => { const b = e.target.closest('[data-lb]'); b && showLb(li + +b.dataset.lb); });
lb.addEventListener('closed', () => { $('#lbMedia').innerHTML = ''; });
addEventListener('keydown', e => { if (lb.hidden) return; if (e.key === 'ArrowLeft') showLb(li - 1); if (e.key === 'ArrowRight') showLb(li + 1); });
let sx = null;
lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) showLb(li + (dx < 0 ? 1 : -1)); sx = null; });

/* ---------- hours + open now (in the restaurant's own time zone) ---------- */
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
function nowIn(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { day: p.weekday.toLowerCase().slice(0, 3), now: `${p.hour.replace('24', '00')}:${p.minute}` };
}
function openNow(hours, tz) {
  const { day, now } = nowIn(tz), prev = DAYS[(DAYS.indexOf(day) + 6) % 7];
  return (hours[day] || []).some(([a, b]) => b > a ? now >= a && now < b : now >= a) || (hours[prev] || []).some(([a, b]) => b <= a && now < b);
}
const span = rs => rs.length ? rs.map(([a, b]) => `${fmtTime(a)} – ${fmtTime(b)}`).join(', ') : 'Closed';
function renderHours() {
  const h = D.hours || {}, any = Object.values(h).some(r => r && r.length), order = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  $('#hoursTable').hidden = !any; $('#hoursEmpty').hidden = any; const badge = $('#openBadge'); badge.hidden = !any;
  if (!any) { $('#footHours').innerHTML = '<li>Coming soon. WhatsApp us to check.</li>'; return; }
  const { day } = nowIn('America/Jamaica');
  $('#hoursTable tbody').innerHTML = order.map(d => `<tr${d === day ? ' class="is-today"' : ''}><td>${NAMES[d]}${d === day ? ' (today)' : ''}</td><td>${esc(span(h[d] || []))}</td></tr>`).join('');
  $('#footHours').innerHTML = order.map(d => `<li>${NAMES[d].slice(0, 3)} · ${esc(span(h[d] || []))}</li>`).join('');
  const open = openNow(h, 'America/Jamaica'); badge.textContent = open ? 'Open now' : 'Closed now'; badge.className = 'badge ' + (open ? 'is-open' : 'is-closed');
}

/* ---------- render from data (live copy, owner-dashboard preview or the built-in default) ---------- */
function pic(key, alt, sizes) {
  if (!IMG[key]) return key && /^uploads\/[\w.-]+$/.test(key) ? `<img src="${esc(key)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : '';
  const [w, h, ws] = IMG[key];
  return `<picture><source type="image/webp" srcset="${ws.map(x => `assets/img/${key}-${x}.webp ${Math.min(x, w)}w`).join(', ')}" sizes="${sizes}"><img src="assets/img/${key}.jpg" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></picture>`;
}
function drinkGroup(c, its) {
  const ph = c.image ? pic(c.image, '', '(min-width:1240px) 380px, (min-width:1130px) 31vw, (min-width:700px) 46vw, 92vw') : '', title = `<h3 class="dgroup__title">${esc(c.name)}</h3>`;
  return `<div class="dgroup${ph ? ' has-img' : ''}">${ph ? `<div class="dgroup__head">${ph}${title}</div>` : title}<ul>${its.map(it => { const ok = it.available !== false, p = money(it.price);
    return `<li class="di${ok ? '' : ' is-out'}"><div class="di__main"><span class="di__name">${esc(it.name)}</span>${it.desc ? `<span class="di__desc">${esc(it.desc)}</span>` : ''}</div>${p ? `<span class="di__price">${esc(p)}</span>` : ''}${ok ? `<button class="di__add" type="button" data-add="${esc(it.id)}" aria-label="Add ${esc(it.name)} to your order"><span aria-hidden="true">+</span></button>` : '<span class="tag tag--out">Sold out</span>'}</li>`; }).join('')}</ul></div>`;
}
function renderContent() {
  const items = D.items || [], catsOf = m => D.categories.filter(c => c.menu === m && items.some(i => i.category === c.name)).map(c => c.name), cats = catsOf('food');
  $('#cards').innerHTML = items.filter(i => i.featured && i.image && i.available !== false).slice(0, 6).map(it =>
    `<article class="card" data-reveal><div class="card__img">${pic(it.image, it.name, '(min-width:1000px) 30vw, (min-width:640px) 45vw, 92vw')}</div><div class="card__body"><h3>${esc(it.name)}</h3><p>${esc(it.desc)}</p><button class="card__add" type="button" data-add="${esc(it.id)}">Add to order <span aria-hidden="true">+</span></button></div></article>`).join('');
  $('#menuList').innerHTML = cats.map(c => items.filter(i => i.category === c).map(it => { const ok = it.available !== false, p = money(it.price);
    return `<li class="mi${ok ? '' : ' is-out'}" data-cat="${esc(c)}"><div class="mi__row"><h3 class="mi__name">${esc(it.name)}</h3><span class="mi__dots" aria-hidden="true"></span>${p ? `<span class="mi__price">${esc(p)}</span>` : ''}</div><p class="mi__desc">${esc(it.desc)}</p><div class="mi__foot">${it.tag ? `<span class="tag">${esc(it.tag)}</span>` : ''}${ok ? `<button class="mi__add" type="button" data-add="${esc(it.id)}" aria-label="Add ${esc(it.name)} to your order">Add <span aria-hidden="true">+</span></button>` : '<span class="tag tag--out">Sold out today</span>'}</div></li>`; }).join('')).join('');
  if (cat && !cats.includes(cat)) cat = '';
  $('#chips').innerHTML = `<button type="button" class="chip${cat ? '' : ' is-on'}" data-cat="" aria-pressed="${!cat}">All</button>` + cats.map(c => `<button type="button" class="chip${c === cat ? ' is-on' : ''}" data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`).join('');
  ['bar', 'soft'].forEach(m => { $(`#${m}List`).innerHTML = D.categories.filter(c => c.menu === m && items.some(i => i.category === c.name)).map(c => drinkGroup(c, items.filter(i => i.category === c.name))).join('') ||
    '<p class="dempty">Ask us on WhatsApp what\'s cold today.</p>'; });
  $('#specials').innerHTML = (D.specials || []).filter(s => s.on).map(s => `<li><span class="sp__day">${esc(s.day)}</span><strong>${esc(s.title)}</strong><span class="sp__desc">${esc(s.desc)}</span></li>`).join('');
  watch($('#cards'));
}
function renderSettings() {
  const s = D.settings || {}, a = s.announcement || {}, pr = s.promo;
  $('#heroPill').hidden = !(a.on && a.text); $('#announceText').textContent = a.text || '';
  if (pr) { $('#promoEyebrow').textContent = pr.eyebrow || ''; $('#promoL1').textContent = pr.line1 || ''; $('#promoL2').textContent = pr.line2 || ''; $('#promoText').textContent = pr.text || ''; }
  $('#priceNote').textContent = s.priceNote || ''; $('#priceNote').hidden = !s.priceNote;
  $$('[data-wa]').forEach(l => { l.href = waLink(l.dataset.wa); });
  $$('[data-tel]').forEach(l => { l.href = tel(); }); $$('[data-phone]').forEach(l => { l.textContent = s.phone || ''; });
  renderTypes(); renderHours(); updateFab();
}
/* Categories are {name, menu, image}: menu is food, bar or soft (soft drinks); image is the photo at the top of a drinks group.
   Older data (plain names) still loads. */
function norm(d) {
  const guess = n => /\b(sodas?|soft|juices?|waters?|malts?|energy|coconut|smoothies?|teas?|coffees?)\b/i.test(n) ? 'soft' : /bar|drink|rum|beer|wine|whisk|vodka|gin|liqueur|cocktail|stout|spirit/i.test(n) ? 'bar' : 'food';
  d.categories = (Array.isArray(d.categories) ? d.categories : []).map(c => typeof c === 'string' ? { name: c, menu: guess(c) } : { name: String(c.name || ''), menu: ['food', 'bar', 'soft'].includes(c.menu) ? c.menu : 'food', image: typeof c.image === 'string' ? c.image : '' });
  d.items.forEach(i => { if (!d.categories.some(c => c.name === i.category)) d.categories.push({ name: i.category, menu: guess(i.category) }); });
  return d;
}
function apply(data, initial) {
  if (!data || !Array.isArray(data.items) || !data.settings) return;
  data = norm(data);
  const changed = JSON.stringify(data) !== JSON.stringify(D); D = data;
  if (changed || initial) { if (changed) renderContent(); renderSettings(); filterMenu(); }
}
$('#year').textContent = new Date().getFullYear();
let draft = null;
if (store.get('latitude-preview') === '1') { try { draft = JSON.parse(store.get('latitude-draft')); } catch (e) {} }
if (draft) {
  apply(draft, true); $('#previewBar').hidden = false;
  $('#exitPreview').addEventListener('click', () => { store.del('latitude-preview'); location.reload(); });
} else {
  apply(DEFAULT_DATA, true);
  fetch('content/site-data.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(d => apply(d)).catch(() => {});
}
}
