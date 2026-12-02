import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "node:url";

// The dashboard lives inside the website repo and reads business facts (branches)
// from the website's single source of truth, ../src/config.js.
// Production build, /sign-in only: index.html paints a static copy of the sign-in brand panel
// (window.__hsShell), and the app's script + its preloads are requested once that first paint is on
// screen (load event + one frame; 1.5 s at the latest) instead of competing with it. Every other
// URL loads the app straight away, as before.
function deferEntryOnShell(): Plugin {
  return {
    name: "hs-defer-entry-on-shell",
    apply: "build",
    enforce: "post",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const entry = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>\s*/);
        if (!entry) return html;
        const preloads = [...html.matchAll(/<link rel="modulepreload" crossorigin href="([^"]+)">\s*/g)];
        let out = html.replace(entry[0], "");
        for (const m of preloads) out = out.replace(m[0], "");
        const loader =
          `<script>(function(){var done=false,pre=${JSON.stringify(preloads.map((m) => m[1]))};` +
          `function go(){if(done)return;done=true;pre.forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="";l.href=h;document.head.appendChild(l)});` +
          `var s=document.createElement("script");s.type="module";s.crossOrigin="";s.src=${JSON.stringify(entry[1])};document.head.appendChild(s)}` +
          `if(!window.__hsShell){go();return}function soon(){requestAnimationFrame(function(){setTimeout(go,0)})}` +
          `if(document.readyState==="complete")soon();else addEventListener("load",soon);setTimeout(go,1500)})()</script>`;
        return out.replace("</body>", `  ${loader}\n  </body>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    deferEntryOnShell(),
    VitePWA({
      registerType: "autoUpdate",
      // Deferred service-worker registration: the default <script src="/registerSW.js"> in <head> is
      // render-blocking and delayed the first paint of /sign-in.
      injectRegister: "script-defer",
      includeAssets: ["favicon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        id: "/",
        name: "Home Solutions Command Centre",
        short_name: "HS Command",
        description: "Staff and owner dashboard for Home Solutions & Hardware Ltd.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        background_color: "#FFFFFF",
        theme_color: "#182333",
        lang: "en-JM",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "favicon.svg", sizes: "any", type: "image/svg+xml" }
        ]
      },
      workbox: {
        // Offline shell: precache the app; every route falls back to index.html.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/auth\//, /^\/rest\//, /^\/realtime\//, /^\/storage\//],
        // Never cache Supabase API responses in the service worker (data is live + RLS-scoped).
        runtimeCaching: []
      },
      devOptions: { enabled: false }
    })
  ],
  resolve: {
    alias: {
      "@website/config": fileURLToPath(new URL("../src/config.js", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  },
  server: { port: 5174, fs: { allow: [".."] } },
  preview: { port: 4174 },
  build: {
    target: "es2022",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-dom/client", "react-router-dom"],
          supabase: ["@supabase/supabase-js"],
          motion: ["motion/react"],
          query: ["@tanstack/react-query"]
        }
      }
    }
  }
});
