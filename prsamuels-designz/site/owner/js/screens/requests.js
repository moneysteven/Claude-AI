import { showPhone } from '../../../assets/js/core/format.js';
import { waitingDetail, waitingRows } from '../waiting.js';
import { REQUEST_STATUSES } from '../../../assets/js/core/orders.js';
import { customerPicture, eraseDetails, findOne, older, removeRecord, S, update } from '../data.js';
import { ask, attempt, chips, code, empty, esc, go, head, icon, personal, reach, tag, to, toast, when } from '../ui.js';

const filter = { q: '', kind: 'all' };
const label = (id) => REQUEST_STATUSES.find((s) => s.id === id).label;
const about = (r) => (r.kind === 'school' ? r.details.school : r.details.topic) || 'Request';
export const requestRow = (r) => `<li><a class="who" href="${to(`requests/${r.reference}`)}"><span><strong>${esc(about(r))}</strong><small>${r.kind === 'school' ? 'School order' : 'Custom chart'}, ${esc(r.customer.name)}, ${when(r.createdAt)}</small></span></a>${tag(r.status, r.status === 'received' ? 'New' : label(r.status))}</li>`;

export default function requests(kind) {
  if (kind) filter.kind = kind;
  return {
    live: true,
    html: `${head('Requests')}${S.requests.length ? `<div class="finder"><label class="find">${icon('search')}<input type="search" placeholder="Name, school, topic or phone" aria-label="Search requests" value="${esc(filter.q)}"></label></div>${chips('kind', [['all', 'All', S.more.requests ? 0 : S.requests.length], ['custom', 'Custom charts', S.more.requests ? 0 : S.requests.filter((r) => r.kind === 'custom').length], ['school', 'School orders', S.more.requests ? 0 : S.requests.filter((r) => r.kind === 'school').length]], filter.kind)}<ul class="rows card-glass" data-list></ul><p class="none-found soft" hidden>No requests here.</p><p class="foot-act"><button class="btn clear" type="button" data-older hidden>Show older requests</button></p>` : empty('No requests yet', 'Custom chart requests and school orders from the website appear here.')}`,
    mount(root) {
      const box = root.querySelector('[data-list]'); if (!box) return;
      const paint = () => { const l = S.requests.filter((r) => (filter.kind === 'all' || r.kind === filter.kind) && `${r.reference} ${r.customer.name} ${showPhone(r.customer.phone)} ${r.customer.phone.replace(/\D/g, '')} ${Object.values(r.details).join(' ')}`.toLowerCase().includes(filter.q.toLowerCase())); box.innerHTML = l.map(requestRow).join(''); box.hidden = !l.length; root.querySelector('.none-found').hidden = !!l.length; };
      root.querySelector('.find input').addEventListener('input', (e) => { filter.q = e.target.value; paint(); });
      root.addEventListener('change', (e) => { if (e.target.name === 'kind') { filter.kind = e.target.value; paint(); } });
      const more = root.querySelector('[data-older]');
      more.hidden = !S.more.requests;
      more.addEventListener('click', () => attempt(async () => { more.disabled = true; box.insertAdjacentHTML('beforeend', waitingRows()); try { await older('requests'); } finally { more.disabled = false; box.querySelectorAll('.sk').forEach((x) => x.remove()); } more.hidden = !S.more.requests; paint(); }));
      paint();
    },
  };
}
const LABELS = { topic: 'Topic', school: 'School', grade: 'Grade', grades: 'Grades', subject: 'Subject', quantity: 'How many', personalization: 'Personalization', delivery: 'Delivery', notes: 'Notes' };
export function request(ref) {
  const r = S.requests.find((x) => x.reference === ref);
  if (!r) return { html: waitingDetail(ref), mount: (root, again) => findOne('requests', ref).catch(() => false).then((ok) => { if (ok) again(); else { root.innerHTML = head('Request not found', { back: ['requests', 'Requests'] }); root.querySelector('h1').focus({ preventScroll: true }); } }) };
  return {
    live: true,
    html: `${head(about(r), { back: ['requests', 'Requests'], sub: `${r.kind === 'school' ? 'School order' : 'Custom chart'} ${code(r.reference)}, ${when(r.createdAt)}` })}
      <section class="card-glass stack"><h2>Status</h2>${chips('status', REQUEST_STATUSES.map((s) => [s.id, s.label]), r.status)}</section>
      <div class="cols"><section class="card-glass"><h2>What they need</h2><dl class="facts-list">${Object.entries(LABELS).filter(([k]) => r.details[k]).map(([k, t]) => `<div><dt>${t}</dt><dd>${esc(r.details[k])}</dd></div>`).join('')}</dl><div data-picture></div></section>
      <div class="stack"><section class="card-glass stack"><h2>Customer</h2><p><strong>${esc(r.customer.name)}</strong><br>${esc(showPhone(r.customer.phone))}${r.customer.email ? `<br>${esc(r.customer.email)}` : ''}</p>${reach(r.customer, `Hello ${r.customer.name.split(' ')[0]}, this is PRSamuels Designz about your request ${r.reference} (${about(r)}).`)}</section>
        <section class="card-glass"><form class="stack" data-note><div class="field float"><label for="note">Private note</label><textarea id="note" rows="4" maxlength="2000" placeholder=" ">${esc(r.ownerNote)}</textarea><small>Only you can see this.</small></div><button class="btn clear" type="submit">Save note</button></form></section>${personal(r, 'request')}</div></div>`,
    dirty: () => { const n = document.querySelector('#note'); return !!n && n.value.trim() !== r.ownerNote; },
    mount(root, again) {
      root.querySelector('[data-erase]')?.addEventListener('click', async () => { if (await ask('Remove personal details?', 'The name, phone, email, school, notes and picture are removed for good. The topic and quantity stay. This cannot be undone.', 'Remove details')) attempt(async () => { await eraseDetails('requests', ref); again(); toast('Personal details removed'); }); });
      root.querySelector('[data-destroy]').addEventListener('click', async () => { if (await ask(`Delete request ${ref}?`, 'The whole request and its picture are removed for good. This cannot be undone.', 'Delete request')) attempt(async () => { await removeRecord('requests', ref); go('requests'); toast('Request deleted'); }); });
      root.addEventListener('change', (e) => { if (e.target.name === 'status') attempt(async () => { await update('requests', ref, { status: e.target.value }); again(); toast(`Marked as ${label(e.target.value).toLowerCase()}`); }); });
      root.querySelector('[data-note]').addEventListener('submit', (e) => { e.preventDefault(); attempt(async () => { await update('requests', ref, { ownerNote: root.querySelector('#note').value.trim() }); again(); toast('Note saved'); }); });
      if (r.picture) root.querySelector('[data-picture]').innerHTML = '<div class="sk"><i class="sh pic-sh"></i></div>';
      if (r.picture) customerPicture(r.picture).then((u) => { if (!u) root.querySelector('[data-picture]').innerHTML = '<p class="soft">Their picture did not come through. Ask them to text or email it.</p>'; else root.querySelector('[data-picture]').innerHTML = `<p class="soft">Their picture</p><a href="${esc(u)}" target="_blank" rel="noopener"><img class="their-pic" src="${esc(u)}" alt="Picture sent by the customer"></a>`; });
    },
  };
}
