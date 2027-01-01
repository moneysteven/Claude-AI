/* Search box with suggestions (ARIA combobox). Without JavaScript the
   form still submits to shop.html?q=... */
import { countLine, searchPlaces, searchProducts, normalise } from '../core/search.js';
import { allData, pic, placeOf, priceOf } from '../core/catalog.js';
import { esc, money } from '../core/format.js';
import { arrive } from './arrive.js';
import { icon } from './icon.js';

const WAITING = `<div aria-hidden="true">${'<div class="suggest-item sk"><i class="sh thumb-sh"></i><span><i class="sh w4"></i><small><i class="sh w3"></i></small></span></div>'.repeat(4)}</div>`;

/* Bold the start of each word that matches what was typed. */
function mark(text, q) {
  const parts = normalise(q).split(' ').filter(Boolean);
  return text.split(/(\s+)/).map((word) => {
    const hit = parts.filter((p) => word.toLowerCase().startsWith(p)).sort((a, b) => b.length - a.length)[0];
    return hit ? `<b>${esc(word.slice(0, hit.length))}</b>${esc(word.slice(hit.length))}` : esc(word);
  }).join('');
}

export function initSearch() {
  const form = document.querySelector('.search');
  const input = form.querySelector('input');
  const box = form.querySelector('.suggest');
  const clear = form.querySelector('.search-clear');
  const live = form.querySelector('[role=status]');
  let active = -1;
  let typed = '', waiting = false, timer;
  const finding = (on) => form.classList.toggle('finding', on);

  input.value = new URLSearchParams(location.search).get('q') || '';
  clear.hidden = !input.value;

  const options = () => [...box.querySelectorAll('[role=option]')];
  function close() {
    box.hidden = true;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function render() {
    clearTimeout(timer); timer = 0; finding(false);
    typed = input.value;
    clear.hidden = !typed;
    if (!normalise(typed)) { live.textContent = ''; return close(); }
    waiting = !allData();
    if (waiting) { finding(true); if (!box.querySelector('.sk')) box.innerHTML = WAITING; box.hidden = false; live.textContent = 'Searching'; return; }
    const found = searchProducts(typed);
    const charts = found.slice(0, 5);
    const places = searchPlaces(typed).slice(0, 4);
    const row = (href, inner) => `<a class="suggest-item" role="option" aria-selected="false" tabindex="-1" href="${esc(href)}">${inner}</a>`;
    const group = (title, rows) => (rows.length
      ? `<div role="group" aria-label="${title}"><div class="suggest-title" aria-hidden="true">${title}</div>${rows.join('')}</div>` : '');
    const count = found.length ? countLine(typed, found) : '';
    const head = count ? `<p class="suggest-count" aria-hidden="true">${esc(count)}</p>` : '';
    box.innerHTML = (head + group('Grades and subjects', places.map((p) => row(p.href, `${icon('wall')}<span>${mark(p.label, typed)}</span>`)))
      + group('Charts', charts.map((p) => row(`product.html?id=${encodeURIComponent(p.id)}`,
        `<img src="${esc(pic(p.previews.small))}" alt="" width="259" height="400" draggable="false"><span>${mark(p.title, typed)}<small>${esc(placeOf(p))}${p.sample ? ' (Sample)' : ''}</small></span><data value="${priceOf(p)}">${money(priceOf(p))}</data>`)))
      + (found.length > charts.length ? row(`shop.html?q=${encodeURIComponent(typed)}`, `${icon('search')}<span>See all ${found.length} results</span>`) : ''))
      || `<div role="group" aria-label="No matches"><p class="suggest-empty">No charts match "${esc(typed)}".</p>${row('custom.html', `${icon('message')}<span>Request a custom chart</span>`)}</div>`;
    options().forEach((o, i) => { o.id = `suggest-${i}`; });
    active = -1;
    input.removeAttribute('aria-activedescendant');
    box.hidden = false;
    box.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
    const n = options().length;
    live.textContent = count || (places.length) ? `${count ? `${count}. ` : ''}${n} suggestions` : 'No charts match. One suggestion: request a custom chart.';
  }

  function move(step) {
    const opts = options();
    active = (active + step + opts.length + 1) % (opts.length + 1);
    if (active === opts.length) active = -1; // back to the text box
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === active)));
    if (active < 0) return input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({ block: 'nearest' });
  }

  /* A short pause while typing, so the count is for the word and not for each letter. */
  input.addEventListener('input', () => { clear.hidden = !input.value; clearTimeout(timer); if (!normalise(input.value)) { render(); return; } finding(true); timer = setTimeout(render, 180); });
  input.addEventListener('focus', () => { if (input.value && input.value !== new URLSearchParams(location.search).get('q')) render(); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (box.hidden || timer) render();
      if (!box.hidden) {
        if (active === -1 && e.key === 'ArrowUp') active = options().length;
        move(e.key === 'ArrowDown' ? 1 : -1);
      }
    } else if (e.key === 'Enter' && active >= 0 && !timer) {
      e.preventDefault();
      options()[active].click();
    } else if (e.key === 'Escape' && !box.hidden) {
      e.preventDefault();
      close();
    }
  });
  form.addEventListener('submit', (e) => { if (!normalise(input.value)) { e.preventDefault(); input.focus(); } });
  clear.addEventListener('click', () => { input.value = ''; render(); input.focus(); });
  form.addEventListener('focusout', (e) => { if (!form.contains(e.relatedTarget)) { clearTimeout(timer); timer = 0; finding(false); close(); } });
  box.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the box while clicking
  /* Called once the charts are here: answers whatever was typed meanwhile. */
  return () => { if (waiting && !box.hidden) { render(); arrive(options()); } };
}
