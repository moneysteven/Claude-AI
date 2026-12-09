/* Sheena’z Galore: entry point (loaded on every page as an ES module). */

import { bindConfig } from "./config-bind.js";
import { initHeader, initMenu, initToTop } from "./nav.js";
import { initTransitions } from "./transitions.js";
import { initLoader, introDone } from "./loader.js";
import { initScroll } from "./scroll.js";
import { initDrift } from "./drift.js";
import { initReveals, releaseIntroReveals } from "./reveal.js";
import { initBag } from "./bag.js";
import { landOnHash } from "./utils.js";

// Run each part on its own so one failure never takes the others down
const run = (name, fn) => {
  try {
    return fn();
  } catch (err) {
    console.error(`[${name}]`, err);
    return undefined;
  }
};

/* Page-specific code. Each module may export:
   render(ctx)  builds the page's sections from site.config.js
   enhance(ctx) adds scroll-linked motion once smooth scrolling is ready */
const pageModules = {
  home: () => import("./home.js"),
  shop: () => import("./shop.js"),
  about: () => import("./about.js"),
  lookbook: () => import("./lookbook.js"),
  product: () => import("./product.js"),
};
const page = document.body.dataset.page || "";
const pageModule = pageModules[page]
  ? pageModules[page]().catch((err) => { console.error(`[${page}]`, err); return null; })
  : Promise.resolve(null);

// Reviews, the Instagram grid and the FAQ, on whichever pages have them
const trustModule = document.querySelector("[data-reviews], [data-instagram]")
  ? import("./trust.js").catch((err) => { console.error("[trust]", err); return null; })
  : Promise.resolve(null);
const faqModule = document.querySelector("[data-faq]")
  ? import("./faq.js").catch((err) => { console.error("[faq]", err); return null; })
  : Promise.resolve(null);

// The owner edits site.config.js by hand. If it ever has a typo, the site
// still works (menus, links, transitions) and the problem is reported here.
let config = null;
try {
  config = (await import("../site.config.js")).default;
} catch (err) {
  console.error("site.config.js could not be read. Check it for a missing comma or quote mark.", err);
}

run("loader", initLoader);
if (config?.SHOW_MISSING_DETAILS === true) document.documentElement.classList.add("show-missing");
if (config) run("config", () => bindConfig(config));
// A group (her story, the hours) waits until at least one of its details is filled in
if (config?.SHOW_MISSING_DETAILS !== true) run("optional", () => {
  document.querySelectorAll("[data-optional-group]").forEach((group) => {
    const items = [...group.querySelectorAll("[data-optional]")];
    if (items.length && items.every((el) => el.querySelector(".ph"))) group.hidden = true;
  });
});
if (config) run("bag", () => initBag(config));
run("header", initHeader);
run("menu", initMenu);
run("to-top", initToTop);
run("transitions", initTransitions);

const [mod, trust, faq] = await Promise.all([pageModule, trustModule, faqModule]);
const ctx = { config, introDone };
if (mod?.render) run(`${page}:render`, () => mod.render(ctx));
if (trust && config) run("trust", () => trust.renderTrust(config));
if (faq) run("faq", () => faq.initAllFaqs());

run("reveals", () => initReveals());
introDone.then(() => run("reveals", releaseIntroReveals));
document.documentElement.classList.add("is-ready");

ctx.scroll = await initScroll().catch((err) => {
  console.error("[scroll]", err);
  return {};
});
if (mod?.enhance) run(`${page}:enhance`, () => mod.enhance(ctx));
if (page !== "home") run("drift", initDrift);
if (location.hash) run("hash", landOnHash);
