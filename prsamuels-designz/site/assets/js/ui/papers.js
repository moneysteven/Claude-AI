/* The policies open in a sheet from any form, so nobody loses their place. The
   text comes from the policy pages themselves: there is only one copy of it. */
import { esc } from '../core/format.js';
import { fillLegal } from '../pages/legal.js';
import { fillSite } from './fill.js';
import { icon } from './icon.js';
import { setupSheet } from './sheet.js';

const PAPERS = { terms: 'Terms of sale', privacy: 'Privacy policy', 'delivery-returns': 'Delivery and returns', copyright: 'Copyright' };
const nameOf = (a) => { const n = new URL(a.href, document.baseURI).pathname.split('/').pop().replace('.html', ''); return PAPERS[n] ? n : null; };
let dialog;

async function show(name) {
  const body = dialog.querySelector('.paper-body');
  dialog.querySelector('h2').textContent = PAPERS[name];
  dialog.querySelectorAll('.seg-nav a').forEach((a) => { if (nameOf(a) === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  body.setAttribute('aria-busy', 'true');
  try {
    const answer = await fetch(`${name}.html`);
    if (!answer.ok) throw new Error();
    const page = new DOMParser().parseFromString(await answer.text(), 'text/html').querySelector('.legal');
    page.querySelectorAll('.toc, .seg-nav').forEach((x) => x.remove());
    page.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    page.querySelectorAll('details').forEach((d, i) => { d.open = !i; });
    page.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; });
    page.classList.add('ready');
    body.replaceChildren(document.adoptNode(page));
    fillSite(body); fillLegal(body);
  } catch { body.innerHTML = `<p class="notice">This could not be opened here just now. <a href="${name}.html" target="_blank" rel="noopener">Open the ${esc(PAPERS[name].toLowerCase())} in a new tab</a></p>`; }
  body.removeAttribute('aria-busy'); dialog.scrollTop = 0;
}
export function initPapers() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-paper], #paper a[href]'), name = a && nameOf(a);
    if (!name || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!dialog) {
      document.body.insertAdjacentHTML('beforeend', `<dialog class="panel sheet modal" id="paper" aria-labelledby="paper-t"><div class="panel-head"><h2 id="paper-t"></h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div><nav class="seg-nav" aria-label="Policies"><a href="terms.html">Terms</a><a href="privacy.html">Privacy</a><a href="delivery-returns.html">Delivery</a><a href="copyright.html">Copyright</a></nav><div class="paper-body"></div></dialog>`);
      dialog = setupSheet(document.querySelector('#paper'));
      dialog.getBoundingClientRect();
    }
    show(name);
    if (!dialog.open) dialog.showModal();
  });
}
