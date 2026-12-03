// #store · Storefront (Whop), the seller side. Owned by the Storefront builder. Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/store.css (.v-store). Spec: docs/CHANGES-2026-12-03.md §7 (+ §8 starter state: empty for a new business).
// STUB from the lead (round 2): the route, the sidebar link and this placeholder exist so the shell is complete.
// The builder replaces everything below. Fixed facts: Meet Conroy fee 8% per sale; minimum product price US$9.
export const meta = { title: 'Storefront' };

export function mount(el, ctx) {
  const biz = ctx.biz;
  const sample = ctx.business.isSample(biz);
  el.innerHTML = `
    <header class="st-hero stack stack--sm">
      <p class="eyebrow eyebrow--gold eyebrow--rule">Storefront · Whop</p>
      <h1 class="display display--h2" data-reveal><span class="mask"><span>Sell what</span></span><span class="mask"><span class="gold">you make.</span></span></h1>
      <p class="lede">Your products, payment links and checkout page, run on Whop. ${sample ? 'This is the sample store for the demo salon.' : 'Your store is empty for now.'}</p>
    </header>
    <section class="card st-facts" aria-labelledby="st-facts-h" data-reveal>
      <h2 id="st-facts-h">How each sale works</h2>
      <dl class="kv">
        <dt>Lowest price for a product</dt><dd>US$9</dd>
        <dt>Meet Conroy fee</dt><dd>8% of the price</dd>
        <dt>Whop's processing fee</dt><dd>[Owner to fill in]</dd>
      </dl>
      <p class="small muted">Products, payment links, sales and payouts arrive here soon.</p>
    </section>`;
}
