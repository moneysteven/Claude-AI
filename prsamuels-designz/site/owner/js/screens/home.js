import { getGrades, priceOf } from '../../../assets/js/core/catalog.js';
import { amount, getSettings, known, paused } from '../../../assets/js/core/settings.js';
import { money } from '../../../assets/js/core/format.js';
import { bankNow, commit, list, S } from '../data.js';
import { ask, attempt, esc, head, icon, to, toast } from '../ui.js';
import { orderRow } from './orders.js';
import { requestRow } from './requests.js';

const today = (r) => new Date(r.createdAt).toDateString() === new Date().toDateString();
const isNew = (r) => r.status === 'received';

/* First-time setup. Each step ticks itself when the real thing is done. */
export function setup() {
  const s = getSettings(), real = list('products').filter((p) => !p.sample);
  return [
    ['Add your first chart', real.length > 0, 'charts/new'],
    ['Add your bank account number', !!bankNow().accountNumber, 'website/payment'],
    ['Set your delivery fees', s.delivery.methods.filter((m) => !m.hidden).every((m) => amount(m.fee) !== null), 'website/delivery'],
    ['Add your pickup location', !!known(s.delivery.pickupLocation), 'website/delivery'],
    ['Set your personalization price', amount(s.pricing.personalization) !== null, 'website/payment'],
    ['Say if your number is on WhatsApp', typeof s.contact.whatsapp === 'boolean', 'website/contact'],
    ['Write your story for the About page', !!known(s.brand.story), 'website/about'],
    ['Remove the sample charts', !list('products').some((p) => p.sample), 'charts'],
    ['Add your business hours', !!known(s.contact.hours), 'website/contact'],
    ['Turn on order emails', s.alerts.email === true, 'settings'],
    ['Add your legal name', !!known(s.legal.legalName), 'website/legal'],
    ['Add your business address', !!known(s.legal.address), 'website/legal'],
    ['Say if your business name is registered', typeof s.legal.registered === 'boolean', 'website/legal'],
    ['Set the date your policies start', !!known(s.legal.effective), 'website/legal'],
    ['Write your cancellation rules', !!known(s.legal.cancellation), 'website/legal'],
    ['Write your return and refund rules', !!known(s.legal.refunds), 'website/legal'],
    ['Say how long you hold unpaid orders', amount(s.legal.unpaidDays) > 0, 'website/legal'],
    ['Say how long you keep old orders', amount(s.legal.keepMonths) > 0, 'website/legal'],
    ['Say if prices include GCT', !!known(s.legal.gct), 'website/legal'],
    ['Name your website host', !!known(s.legal.host), 'website/legal'],
  ];
}

/* Used here and on the Charts screen. */
export async function removeSamples() {
  const gone = new Set(list('products').filter((p) => p.sample).map((p) => p.id)), n = gone.size, mine = list('bundles').filter((b) => !b.sample), mixed = mine.some((b) => b.products.some((id) => gone.has(id)));
  if (!await ask('Remove all sample charts?', `This takes ${n} sample charts and the sample bundles off your website. Your own charts stay.${mixed ? ' Sample charts also come out of your own bundles, and a bundle left with fewer than two charts is unpublished.' : ''}`, 'Remove samples')) return false;
  return !!await attempt(async () => {
    const bundles = await commit('bundles', mine.map((b) => { const products = b.products.filter((id) => !gone.has(id)); return products.length === b.products.length ? b : { ...b, products, published: b.published && products.length > 1 }; })), products = await commit('products', list('products').filter((p) => !p.sample));
    toast('Sample charts removed', { undo: async () => { await commit('products', products); await commit('bundles', bundles); dispatchEvent(new Event('hashchange')); } });
    return true;
  });
}

export default function home() {
  const hour = new Date().getHours(), hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const waiting = S.orders.filter(isNew), custom = S.requests.filter((r) => r.kind === 'custom' && isNew(r)), school = S.requests.filter((r) => r.kind === 'school' && isNew(r));
  const tiles = [['New orders today', S.orders.filter(today).length, 'orders'], ['Waiting for you', waiting.length, 'orders/show/received'], ['Custom requests', custom.length, 'requests/show/custom'], ['School orders', school.length, 'requests/show/school']];
  const steps = setup(), done = steps.filter((s) => s[1]).length, next = [...waiting.map((o) => [o, orderRow]), ...[...custom, ...school].map((r) => [r, requestRow])].sort((a, b) => a[0].createdAt.localeCompare(b[0].createdAt)).slice(0, 5);
  const stop = paused(), quiet = !S.orders.length && !S.requests.length;
  return {
    html: `${head(`${hello}`, { sub: esc(new Date().toLocaleDateString('en-JM', { weekday: 'long', day: 'numeric', month: 'long' })), action: `<a class="btn" href="${to('charts/new')}">${icon('plus')}Add a chart</a>` })}
      ${stop ? `<p class="notice pausing">New orders are paused. Customers see: "${esc(stop)}" <a href="${to('website/orders')}">Change</a></p>` : ''}
      <ul class="tiles">${tiles.map(([t, n, h]) => `<li><a class="card-glass" href="${to(h)}"><strong>${n}</strong><span>${t}</span></a></li>`).join('')}</ul>
      <div class="cols"><section class="card-glass"><h2>${next.length ? 'Next for you' : quiet ? 'No orders yet' : 'All caught up'}</h2>${next.length ? `<ul class="rows">${next.map(([r, row]) => row(r)).join('')}</ul>` : `<p class="soft">${quiet ? 'Orders and requests from the website will appear here.' : 'Nothing is waiting for you right now.'}</p>`}</section>
      ${done < steps.length ? `<section class="card-glass"><h2>Get your shop ready</h2><p class="soft">${done} of ${steps.length} done</p><div class="meter" aria-hidden="true"><i data-done="${done / steps.length}"></i></div><ul class="todo">${steps.toSorted((a, b) => a[1] - b[1]).map(([t, ok, h]) => `<li class="${ok ? 'ok' : ''}"><a href="${to(h)}"><i>${ok ? icon('check') : ''}</i><span>${esc(t)}${ok ? '<span class="sr-only">, done</span>' : ''}</span></a></li>`).join('')}</ul></section>` : `<section class="card-glass"><h2>Your shop</h2><p class="soft">${list('products').filter((p) => p.status !== 'hidden').length} charts on show in ${getGrades().length} grades. Standard price ${money(priceOf({}))}.</p></section>`}</div>`,
    mount(root) { const m = root.querySelector('[data-done]'); if (m) m.style.transform = `scaleX(${m.dataset.done})`; },
  };
}
