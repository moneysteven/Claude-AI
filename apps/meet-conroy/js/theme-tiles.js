// Night or Day: the two theme tiles, shared by Account > Appearance and Welcome step 1 "Make it yours"
// (docs/CHANGES-2026-12-16.md D6). One setting ('theme' through ui.setTheme), one look, one keyboard model.
// themeTilesHTML() gives the markup (a labelled radiogroup of two role="radio" buttons, data-theme="night|day");
// wireThemeTiles() wires it: roving tabindex (Tab lands on the checked tile), arrows move and choose (Left/Right swap
// in right-to-left), click chooses, the new theme wipes in as a circle from the tile (a plain swap under reduced
// motion or without View Transitions), it is announced, and the mini previews wear the chosen background live
// (mc:ground) and follow a theme change made anywhere else (mc:theme).
// CSS: css/components.css (.theme-tiles, .theme-opt*, html.theme-wipe).
import { icon } from './icons.js';
import { announce } from './ui.js';
import { getGround, groundColors } from './ground.js';
import { t } from './i18n.js';

function tile(id, label, ic, sub) {
  return `<button class="theme-opt theme-opt--${id}" type="button" role="radio" aria-checked="false" data-theme="${id}">
      <span class="theme-opt__prev" aria-hidden="true">
        <span class="theme-opt__bar"><span class="theme-opt__c"></span><span class="theme-opt__l theme-opt__l--s"></span></span>
        <span class="theme-opt__l"></span><span class="theme-opt__l theme-opt__l--m"></span>
        <span class="theme-opt__btn"></span>
      </span>
      <span class="theme-opt__lab"><span class="theme-opt__ic">${icon(ic)}</span><span class="theme-opt__txt"><strong>${label}</strong><span>${sub}</span></span><span class="theme-opt__tick">${icon('check', { stroke: 3 })}</span></span>
    </button>`;
}

/** The markup. `id` names the heading (`{id}-h`) that labels the radiogroup. */
export function themeTilesHTML({ id = 'theme', heading = 'Night or Day', headingTag = 'h3', headingClass = '', compact = false } = {}) {
  const tag = /^(h[2-6]|p|span|div)$/.test(headingTag) ? headingTag : 'h3';
  const hid = `${String(id).replace(/[^\w-]/g, '')}-h`;
  return `<div class="theme-tiles${compact ? ' theme-tiles--compact' : ''}" data-theme-tiles>
      <${tag} class="theme-tiles__h${headingClass ? ` ${headingClass}` : ''}" id="${hid}">${heading}</${tag}>
      <div class="theme-tiles__opts" role="radiogroup" aria-labelledby="${hid}">
        ${tile('night', 'Night', 'moon', 'Easy on the eyes')}
        ${tile('day', 'Day', 'sun', 'Clear in the sun')}
      </div>
    </div>`;
}

/** Wires a group made by themeTilesHTML (pass the [data-theme-tiles] element or anything inside it). */
export function wireThemeTiles(groupEl, { getTheme, setTheme, reduceMotion = false, signal } = {}) {
  const group = groupEl?.closest?.('[data-theme-tiles]') || groupEl?.querySelector?.('[data-theme-tiles]') || groupEl;
  if (!group) return { sync() {} };
  const tiles = [...group.querySelectorAll('[role="radio"][data-theme]')];
  const opts = signal ? { signal } : undefined;
  const sync = () => {
    const th = getTheme();
    tiles.forEach(b => { const on = b.dataset.theme === th; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  };
  // the mini previews are artwork: each always shows its own theme, on the ground the person picked
  const paint = g => {
    const { night, day } = groundColors(g || getGround());
    group.style.setProperty('--theme-night', night.ink); group.style.setProperty('--theme-night-2', night.char2);
    group.style.setProperty('--theme-day', day.ink);
  };
  const still = () => (typeof reduceMotion === 'function' ? reduceMotion() : !!reduceMotion);
  const apply = (th, from) => {
    if (th === getTheme()) return;
    const swap = () => { setTheme(th); sync(); };
    const say = () => announce(th === 'day' ? t('Day theme on') : t('Night theme on'));
    const R = document.documentElement, view = document.getElementById('view');
    if (still() || !document.startViewTransition) { swap(); say(); return; }
    const r = from.getBoundingClientRect();
    R.style.setProperty('--theme-wx', `${Math.round(r.left + r.width / 2)}px`);
    R.style.setProperty('--theme-wy', `${Math.round(r.top + r.height / 2)}px`);
    R.classList.add('theme-wipe');
    if (view) view.style.viewTransitionName = 'none';           // one snapshot (the whole page) so the circle wipes everything
    let vt;
    try { vt = document.startViewTransition(swap); } catch (e) { swap(); }
    const done = () => { R.classList.remove('theme-wipe'); if (view) view.style.viewTransitionName = ''; };
    if (vt) vt.finished.then(done, done); else done();
    say();
  };
  tiles.forEach((b, i) => {
    b.addEventListener('click', () => apply(b.dataset.theme, b), opts);
    b.addEventListener('keydown', e => {
      let k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && getComputedStyle(group).direction === 'rtl') k = -k;
      e.preventDefault();
      const n = tiles[(i + k + tiles.length) % tiles.length]; n.focus(); apply(n.dataset.theme, n);
    }, opts);
  });
  sync(); paint();
  document.addEventListener('mc:theme', sync, opts);
  document.addEventListener('mc:ground', e => paint(e.detail), opts);
  return { sync };
}
