// Vite config + a small build-time renderer: every section's markup is
// generated from src/config.js (BUSINESS) in Node and injected into
// index.html, so all content is real HTML (readable without JS, crawlable),
// while behaviour is progressively enhanced by each section's index.js.
import { defineConfig } from "vite";
import { pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

// Order = page order. Each entry is a folder in src/sections/ with markup.js
// (default export: (ctx) => html string). Missing folders are skipped so the
// site builds while sections are in progress.
export const SECTIONS = [
  "intro", "header", "hero", "catalogue", "finishes", "estimator", "why", "beforeafter",
  "gallery", "showers", "reviews", "branches", "faq", "cta", "footer", "booking", "mobilebar", "jsonld",
];

// Set from the resolved Vite env (respects envPrefix, so the Artifact demo
// build, which uses another prefix, always renders the backend-off copy).
let backendOn = false;

async function renderSections() {
  const bust = `?t=${Date.now()}`;
  const { BUSINESS } = await import(pathToFileURL(path.resolve("src/config.js")).href + bust);
  const media = await import(pathToFileURL(path.resolve("src/lib/media.js")).href);
  const ui = await import(pathToFileURL(path.resolve("src/lib/ui.js")).href + bust);
  const fmt = await import(pathToFileURL(path.resolve("src/lib/format.js")).href);
  const hours = await import(pathToFileURL(path.resolve("src/lib/hours.js")).href);
  const contact = await import(pathToFileURL(path.resolve("src/lib/contact.js")).href);
  const icons = await import(pathToFileURL(path.resolve("src/lib/icons.js")).href + bust);
  const ctx = { B: BUSINESS, ...media, ...ui, fmt, hours, contact, icons, year: new Date().getFullYear(), backend: backendOn };
  const out = { header: "", main: "", after: "" };
  for (const name of SECTIONS) {
    const file = path.resolve("src/sections", name, "markup.js");
    if (!fs.existsSync(file)) continue;
    const mod = await import(pathToFileURL(file).href + bust);
    const html = await mod.default(ctx);
    const slot = name === "header" || name === "intro" ? "header" : ["footer", "booking", "mobilebar", "jsonld"].includes(name) ? "after" : "main";
    out[slot] += `\n<!-- section:${name} -->\n${html}\n`;
  }
  return out;
}

const sectionsPlugin = () => ({
  name: "hs-sections",
  configResolved(config) {
    backendOn = !!(config.env?.VITE_SUPABASE_URL && config.env?.VITE_SUPABASE_ANON_KEY);
  },
  async transformIndexHtml(html) {
    const s = await renderSections();
    return html.replace("<!--@header-->", s.header).replace("<!--@main-->", s.main).replace("<!--@after-->", s.after);
  },
  handleHotUpdate({ file, server }) {
    if (/src[\\/](sections[\\/].+[\\/]markup|lib|config)/.test(file)) server.ws.send({ type: "full-reload" });
  },
});

// Production build: the app script (~90 kB gzipped, mostly GSAP) is requested once the page has
// loaded and painted instead of in parallel with the first paint, so on phones the first paint
// (FCP/LCP: the hero text and the reel's still) never waits behind it. Everything the first frame
// needs is HTML + CSS; the intro's inline script covers the page meanwhile. A 1.5 s timer starts it
// anyway on a slow connection or in a hidden tab (no animation frames there). The Artifact demo build (envPrefix HS_DEMO_) inlines its own script.
const deferEntryPlugin = () => {
  let skip = false;
  return {
    name: "hs-defer-entry",
    apply: "build",
    enforce: "post",
    configResolved(config) { skip = [].concat(config.envPrefix || []).includes("HS_DEMO_"); },
    transformIndexHtml: {
      order: "post",
      handler(html) {
        if (skip) return html;
        return html.replace(/<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/, (_m, src) =>
          `<script>(function(){var done=false;function go(){if(done)return;done=true;var s=document.createElement("script");s.type="module";s.crossOrigin="";s.src=${JSON.stringify(src)};document.head.appendChild(s)}` +
          `function soon(){requestAnimationFrame(function(){setTimeout(go,0)})}` +
          `if(document.readyState==="complete")soon();else addEventListener("load",soon);setTimeout(go,1500)})()</script>`);
      },
    },
  };
};

export default defineConfig({
  plugins: [sectionsPlugin(), deferEntryPlugin()],
  build: { target: "es2020", cssCodeSplit: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  server: { host: true },
});
