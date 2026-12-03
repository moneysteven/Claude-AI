// #brain · Conroy's Brain: what Conroy remembers about this business, in titled sections (CHANGES §10, §10b).
// Owned by the home builder this round. CSS: css/views/brain.css (.v-brain). Data: js/brain.js (frozen shared module).
// STUB from the lead (round 2): the route, the sidebar link and this placeholder exist so the shell is complete.
// The builder replaces everything below with the real screen (owner: "add the Brain instead of having the
// information in the notes": it is its own place, not a section of Smart Notes).
import * as brain from '../brain.js';

export const meta = { title: "Conroy's Brain" };

export function mount(el, ctx) {
  const { biz, esc } = ctx;
  const groups = brain.byTopic(biz.id);
  el.innerHTML = `
    <header class="stack stack--sm">
      <p class="eyebrow eyebrow--gold eyebrow--rule">Conroy's Brain</p>
      <h1 class="display display--h2"><span class="mask"><span>What I</span></span><span class="mask"><span class="gold">remember.</span></span></h1>
      <p class="lede">I keep the important things you tell me here, so I never forget them.</p>
    </header>
    ${groups.map(g => `<section class="card"><h2>${esc(g.title)}</h2><ul>${g.items.map(r => `<li><strong>${esc(r.title)}</strong>: ${esc(r.text)}</li>`).join('')}</ul></section>`).join('')}`;
}
