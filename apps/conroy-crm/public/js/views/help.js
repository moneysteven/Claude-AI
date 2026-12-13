// Help (UI.md §16; PHASE-1-BRIEF.md §1.7, §6): the written guide and a plain search over it that needs no assistant.
// At the top, "Search the guide" (results as you type: the part's title and a line from it, each a link to that
// place); then the topics; then every section with its numbered steps, lists and tips. The guide arrives as data
// (GET /api/help/guide) and is drawn with DOM calls only: text, bold words and links to other places in the guide.
// /help#<id> opens at that place (each screen's small "?" link points to its part).
import { h } from '../dom.js';
import { api } from '../api.js';
import { renderShell } from '../shell.js';
import { field, textInput } from '../form.js';
import { WORDS } from '../../shared/plain-words.js';

const W = WORDS.help;
const ID = /^[a-z0-9-]{1,80}$/;

let timer = null;
let ask = 0;

function parts(list) {
  return list.map((p) => {
    if (p.t === 'bold') return h('strong', {}, p.v);
    if (p.t === 'link' && ID.test(p.to)) return h('a', { href: `#${p.to}` }, p.v);
    return p.v;
  });
}

function block(b) {
  if (b.type === 'h3' && ID.test(b.id)) return h('h3', { id: b.id, tabindex: '-1' }, b.text);
  if (b.type === 'steps') return h('ol', { class: 'guide-steps' }, b.items.map((it) => h('li', {}, parts(it))));
  if (b.type === 'list') return h('ul', { class: 'guide-list' }, b.items.map((it) => h('li', {}, parts(it))));
  if (b.type === 'tip') return h('p', { class: 'guide-tip' }, parts(b.parts));
  if (b.type === 'p') return h('p', {}, parts(b.parts));
  return null;
}

// Moves to the place named after # (an id from the guide), as a jump would.
function goToPlace() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!ID.test(id)) return;
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: 'start' });
  const target = el.matches('h2, h3') ? el : el.querySelector('h2');
  target?.focus({ preventScroll: true });
}

export async function render(root, params, app) {
  const main = renderShell(root, app, { page: W.title, active: '/help' });
  const guide = await api('GET', '/api/help/guide');

  // ---- Search ----
  const box = field({ label: W.search, help: W.searchHelp, name: 'q', input: textInput({ type: 'search', maxlength: '100', enterkeyhint: 'search', autocomplete: 'off' }) });
  const go = h('button', { type: 'submit', class: 'btn btn-main' }, W.searchButton);
  const clearBtn = h('button', { type: 'button', class: 'btn btn-plain', hidden: true, dataset: { action: 'clear' } }, W.clear);
  const results = h('div', { class: 'guide-results', role: 'region', 'aria-live': 'polite', 'aria-label': W.resultsLabel, dataset: { block: 'results' } });
  const form = h('form', { class: 'form guide-search', role: 'search', novalidate: true, dataset: { form: 'help-search' } },
    box.el, h('div', { class: 'actions actions-row' }, go, clearBtn));

  async function find() {
    clearTimeout(timer);
    const q = box.input.value.trim().slice(0, 100);
    clearBtn.hidden = !q;
    const mine = ++ask;
    if (!q) { results.replaceChildren(); return; }
    let r;
    try {
      r = await api('GET', `/api/help/search?q=${encodeURIComponent(q)}`);
    } catch (e) {
      if (mine === ask) results.replaceChildren(h('p', { class: 'notice notice-bad' }, e.message || W.loadProblem));
      return;
    }
    if (mine !== ask) return;   // a newer search is on its way
    if (!r.items.length) { results.replaceChildren(h('p', { class: 'guide-none' }, W.noResults(q))); return; }
    results.replaceChildren(
      h('p', { class: 'field-help' }, W.results(r.items.length)),
      h('ul', { class: 'guide-hits' }, r.items.filter((i) => ID.test(i.id)).map((i) => h('li', {},
        h('a', { href: `#${i.id}`, class: 'guide-hit' }, h('span', { class: 'guide-hit-title' }, i.title), h('span', { class: 'guide-hit-text' }, i.snippet))))));
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); find(); });
  box.input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 250); });
  clearBtn.addEventListener('click', () => { box.input.value = ''; find(); box.input.focus(); });

  // ---- Topics and the guide ----
  const topics = h('nav', { class: 'card guide-topics', id: 'topics', 'aria-labelledby': 'topics-h' },
    h('h2', { id: 'topics-h', tabindex: '-1' }, W.contents),
    h('ul', {}, guide.sections.filter((s) => ID.test(s.id)).map((s) => h('li', {}, h('a', { href: `#${s.id}` }, s.title)))));
  const sections = guide.sections.filter((s) => ID.test(s.id)).map((s) => h('section', { class: 'card guide-section', id: s.id, 'aria-labelledby': `${s.id}-h` },
    h('h2', { id: `${s.id}-h`, tabindex: '-1' }, s.title),
    s.blocks.map(block),
    h('p', { class: 'guide-top' }, h('a', { href: '#topics' }, W.top))));

  main.append(
    h('h1', {}, W.heading),
    h('p', { class: 'page-intro' }, W.intro),
    h('section', { class: 'card', dataset: { section: 'search' } }, form, results),
    topics,
    ...sections);
  if (location.hash) requestAnimationFrame(goToPlace);
}

// Its #part names a place in the guide (router.js keeps the screen when only that changes).
export const hashPlaces = true;

export function dispose() { clearTimeout(timer); ask++; }
