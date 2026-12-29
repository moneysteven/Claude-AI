import { commit, list } from '../data.js';
import { ask, attempt, esc, grip, head, icon, reorder, slug, sortable, tag, toast, uid } from '../ui.js';

const used = (g, s) => list('products').filter((p) => p.grades.includes(g) && (!s || p.subject === s)).length;
const line = (r, n, kind) => `${grip(r.name)}<input type="text" value="${esc(r.name)}" maxlength="80" data-name aria-label="${kind} name">${r.hidden ? tag('hidden', 'Hidden') : ''}<small class="soft">${n} ${n === 1 ? 'chart' : 'charts'}</small>
  <button class="icon-btn" type="button" data-eye aria-pressed="${!r.hidden}" aria-label="${esc(r.name)} on the website">${icon(r.hidden ? 'unseen' : 'eye')}</button>${n ? '' : `<button class="icon-btn" type="button" data-off aria-label="Delete ${esc(r.name)}">${icon('trash')}</button>`}`;

export default function grades() {
  let open = new Set();
  const block = (g) => `<li data-id="${g.id}" class="card-glass grade${g.hidden ? ' off' : ''}"><div class="row-edit">${line(g, used(g.id), 'Grade')}</div>
    <details${open.has(g.id) ? ' open' : ''}><summary>Subjects <span class="soft">${list('subjects').filter((s) => s.grade === g.id).length}</span></summary>
      <ul class="subs" data-grade="${g.id}">${list('subjects').filter((s) => s.grade === g.id).map((s) => `<li data-id="${esc(s.id)}" class="row-edit${s.hidden ? ' off' : ''}">${line(s, used(g.id, s.slug), 'Subject')}</li>`).join('')}</ul>
      <form data-add-sub="${g.id}" class="adder"><input type="text" required maxlength="80" placeholder="New subject" aria-label="New subject in ${esc(g.name)}"><button class="btn clear">Add</button></form></details></li>`;
  return {
    html: `${head('Grades and subjects', { sub: 'Names save as you leave the box. The eye shows or hides one on the website.' })}<ul class="stack" data-grades></ul><form class="adder card-glass" data-add-grade><input type="text" required maxlength="80" placeholder="New grade" aria-label="New grade"><button class="btn">Add grade</button></form>`,
    mount(root) {
      const box = root.querySelector('[data-grades]');
      const paint = () => { open = new Set([...box.querySelectorAll('details[open]')].map((d) => d.closest('.grade').dataset.id)); box.innerHTML = list('grades').map(block).join(''); box.querySelectorAll('.subs').forEach((u) => sortable(u, (ids) => save('subjects', reorder(list('subjects'), ids), 'New order saved'))); };
      const save = (table, next, text) => attempt(async () => { const was = await commit(table, next); paint(); toast(text, { undo: async () => { await commit(table, was); paint(); } }); });
      const find = (el) => { const id = el.closest('[data-id]').dataset.id, table = el.closest('.subs') ? 'subjects' : 'grades'; return { id, table, row: list(table).find((r) => r.id === id) }; };
      paint();
      sortable(box, (ids) => save('grades', reorder(list('grades'), ids), 'New order saved'));
      box.addEventListener('change', (e) => { if (!e.target.matches('[data-name]')) return; const { id, table, row } = find(e.target), name = e.target.value.trim(); if (!name || name === row.name) { e.target.value = row.name; return; } save(table, list(table).map((r) => (r.id === id ? { ...r, name, sample: false } : r)), 'Name saved'); });
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-name]')) e.target.blur(); });
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-eye], [data-off]'); if (!b) return;
        const { id, table, row } = find(b);
        if (b.matches('[data-eye]')) return save(table, list(table).map((r) => (r.id === id ? { ...r, hidden: !r.hidden } : r)), row.hidden ? `${row.name} is on the website` : `${row.name} is hidden, with its charts`);
        if (!await ask(`Delete ${row.name}?`, 'No charts use it.')) return undefined;
        if (table === 'subjects') return save(table, list(table).filter((r) => r.id !== id), `${row.name} deleted`);
        return attempt(async () => { const subs = await commit('subjects', list('subjects').filter((s) => s.grade !== id)), was = await commit('grades', list('grades').filter((r) => r.id !== id)); paint(); toast(`${row.name} deleted`, { undo: async () => { await commit('grades', was); await commit('subjects', subs); paint(); } }); });
      });
      root.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = e.target.querySelector('input'), name = input.value.trim(), g = e.target.dataset.addSub;
        if (!name) return;
        if (g) { const s = slug(name); if (list('subjects').some((x) => x.grade === g && x.slug === s)) { toast(`${name} is already there`); return; } save('subjects', [...list('subjects'), { id: `${g}-${s}`, grade: g, slug: s, name, hidden: false, sample: false }], `${name} added`); } else { input.value = ''; save('grades', [...list('grades'), { id: `${slug(name)}-${uid().slice(0, 4)}`, name, note: null, hidden: false }], `${name} added`); }
      });
    },
  };
}
