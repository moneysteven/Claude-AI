// Build for the claude.ai Artifact preview (scripts/make-demo.mjs). The preview
// runs inside a sandboxed frame with an opaque ("null") origin, where module
// scripts and crossorigin stylesheets/fonts are blocked by CORS. So this build
// emits ONE classic (IIFE) script with every dynamic import inlined and fonts
// inlined as data URIs; make-demo then inlines the CSS and JS into the page.
// The demo never talks to the backend: a different envPrefix keeps
// VITE_SUPABASE_* (e.g. from .env.local) out of the bundle, so both forms keep
// the mailto / call fallbacks and nothing is fetched from the sandbox.
import base from "./vite.config.js";
export default {
  ...base,
  envPrefix: "HS_DEMO_",
  build: {
    ...base.build,
    outDir: "dist-demo",
    emptyOutDir: true,
    modulePreload: false,
    assetsInlineLimit: 400000,
    rollupOptions: { output: { format: "iife", inlineDynamicImports: true } },
  },
};
