// Client entry: fonts + styles (all section CSS is bundled statically so the
// page is styled without JS), then motion and each section's behaviour.
import "./styles/base-entry.js";
import "./styles/sections-entry.js";
import { BUSINESS } from "./config.js";
import * as motion from "./lib/motion.js";
import * as quote from "./lib/quote.js";
import * as backend from "./lib/backend.js";
import { initAnalytics } from "./lib/analytics.js";

const inits = import.meta.glob("./sections/*/index.js", { eager: true });

const ORDER = ["intro", "header", "hero", "catalogue", "finishes", "estimator", "why", "beforeafter", "gallery", "showers", "reviews", "branches", "faq", "cta", "footer", "booking", "mobilebar"];

const ctx = { B: BUSINESS, ...motion, quote };

// Catalogue images held back until now (media.js picture({ deferred:true })): never fetched before
// the first paint; loading="lazy" still applies once their real sources are in.
function releaseDeferredImages() {
  document.querySelectorAll("picture[data-defer]").forEach((pic) => {
    pic.querySelectorAll("source[data-srcset]").forEach((s) => { s.srcset = s.dataset.srcset; s.removeAttribute("data-srcset"); });
    const img = pic.querySelector("img[data-src]");
    if (img) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
    pic.removeAttribute("data-defer");
  });
}

function boot() {
  releaseDeferredImages();
  // Live data (prices, hours, branches) from the dashboard's database; the
  // static build stays as rendered when the backend is off or unreachable.
  if (backend.enabled) {
    import("./lib/live.js")
      .then((m) => m.load(BUSINESS, quote))
      .then((applied) => { if (applied) requestAnimationFrame(() => motion.ScrollTrigger.refresh()); })
      .catch((err) => console.warn("[live] using the built-in details", err));
  }
  motion.initMotion();
  motion.initCursorLight(document);
  for (const name of ORDER) {
    const mod = inits[`./sections/${name}/index.js`];
    if (!mod?.default) continue;
    try { mod.default(ctx); } catch (err) { console.error(`[${name}] init failed`, err); }
  }
  motion.ScrollTrigger.refresh();
  initAnalytics(BUSINESS);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
