/* Sheena’z Galore: entry point (loaded on every page as an ES module). */

import { bindConfig } from "./config-bind.js";
import { initHeader, initMenu } from "./nav.js";
import { initTransitions } from "./transitions.js";
import { initLoader, introDone } from "./loader.js";
import { initCursor, initMagnetic } from "./cursor.js";
import { initScroll } from "./scroll.js";
import { initReveals, releaseIntroReveals } from "./reveal.js";

// Run each part on its own so one failure never takes the others down
const run = (name, fn) => {
  try {
    return fn();
  } catch (err) {
    console.error(`[${name}]`, err);
    return undefined;
  }
};

// The owner edits site.config.js by hand. If it ever has a typo, the site
// still works (menus, links, transitions) and the problem is reported here.
let config = null;
try {
  config = (await import("../site.config.js")).default;
} catch (err) {
  console.error("site.config.js could not be read. Check it for a missing comma or quote mark.", err);
}

const page = document.body.dataset.page || "";

run("loader", initLoader);
if (config) run("config", () => bindConfig(config));
run("header", initHeader);
run("menu", initMenu);
run("transitions", initTransitions);
run("cursor", initCursor);
run("magnetic", () => initMagnetic());

const scroll = await initScroll().catch((err) => {
  console.error("[scroll]", err);
  return {};
});

run("reveals", () => initReveals());
introDone.then(() => run("reveals", releaseIntroReveals));
document.documentElement.classList.add("is-ready");

/* Page-specific code (added in later stages) */
const pages = {};
if (pages[page]) {
  try {
    const mod = await pages[page]();
    await mod.default({ config, scroll, introDone });
  } catch (err) {
    console.error(`[${page}]`, err);
  }
}
