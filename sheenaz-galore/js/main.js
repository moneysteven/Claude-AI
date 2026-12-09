/* Sheena’z Galore: entry point (loaded on every page as an ES module). */

import { bindConfig } from "./config-bind.js";
import { initHeader, initMenu } from "./nav.js";
import { initTransitions } from "./transitions.js";
import { initLoader, introDone } from "./loader.js";
import { initCursor, initMagnetic } from "./cursor.js";
import { initScroll } from "./scroll.js";
import { initReveals, releaseIntroReveals } from "./reveal.js";
import { initBag } from "./bag.js";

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
   enhance(ctx) adds scroll scenes once GSAP/Lenis are ready */
const pageModules = {
  home: () => import("./home.js"),
  shop: () => import("./shop.js"),
};
const page = document.body.dataset.page || "";
const pageModule = pageModules[page]
  ? pageModules[page]().catch((err) => { console.error(`[${page}]`, err); return null; })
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
if (config) run("config", () => bindConfig(config));
if (config) run("bag", () => initBag(config));
run("header", initHeader);
run("menu", initMenu);
run("transitions", initTransitions);
run("cursor", initCursor);
run("magnetic", () => initMagnetic());

const mod = await pageModule;
const ctx = { config, introDone };
if (mod?.render) run(`${page}:render`, () => mod.render(ctx));

run("reveals", () => initReveals());
introDone.then(() => run("reveals", releaseIntroReveals));
document.documentElement.classList.add("is-ready");

ctx.scroll = await initScroll().catch((err) => {
  console.error("[scroll]", err);
  return {};
});
if (mod?.enhance) run(`${page}:enhance`, () => mod.enhance(ctx));
