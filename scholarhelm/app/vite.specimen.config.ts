// Builds the design v2 component sheet (specimen.html) on its own, outside
// the app: no service worker, no security headers file, no app code.
// Run: npm run build:sheet   (output: dist-sheet/)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  resolve: {
    alias: [
      { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
      { find: /^react-dom$/, replacement: 'preact/compat' },
      { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' },
      { find: /^react\/jsx-dev-runtime$/, replacement: 'preact/jsx-dev-runtime' },
      { find: /^react$/, replacement: 'preact/compat' },
    ],
  },
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist-sheet',
    emptyOutDir: true,
    assetsInlineLimit: 100000,
    rollupOptions: { input: 'specimen.html' },
  },
});
