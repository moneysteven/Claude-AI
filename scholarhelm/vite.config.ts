import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { colours, tokensToCss } from './src/design/tokens.ts';

/**
 * Serves the tokens file as CSS. src/design/tokens.ts is the only place the
 * values live; this plugin turns them into custom properties at build time.
 */
function tokensCss(): Plugin {
  const id = 'virtual:tokens.css';
  const resolved = '\0' + id;
  return {
    name: 'scholarhelm-tokens',
    resolveId(source) {
      return source === id ? resolved : null;
    },
    load(source) {
      return source === resolved ? tokensToCss() : null;
    },
  };
}

/**
 * The web app manifest, built from the same tokens so its colours are not a second copy.
 * Install icons: only the 152-point stand-in crop exists until the original logo file arrives.
 */
function manifest(): Plugin {
  const body = () =>
    JSON.stringify(
      {
        name: 'ScholarHelm JA',
        short_name: 'ScholarHelm',
        description: 'ScholarHelm JA demo build. All names and data are invented.',
        lang: 'en-JM',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: colours.light.page,
        theme_color: colours.light.page,
        icons: [{ src: 'brand/app-icon-mockup-crop.png', sizes: '152x152', type: 'image/png' }],
      },
      null,
      2,
    );
  return {
    name: 'scholarhelm-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(body());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: body() });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Two single-file builds: 'export' (the design page) and 'app' (the app alone, opening on Sign In).
  const single = mode === 'export' || mode === 'app';
  return {
    base: './',
    plugins: [tokensCss(), manifest(), preact({ prerender: { enabled: false } })],
    build: {
      target: 'es2020',
      outDir: mode === 'export' ? 'dist-export' : mode === 'app' ? 'dist-app' : 'dist',
      // A single-file build is one self-contained HTML file, so inline everything.
      assetsInlineLimit: single ? Number.MAX_SAFE_INTEGER : 4096,
      cssCodeSplit: !single,
      rollupOptions: single ? { output: { inlineDynamicImports: true } } : {},
    },
    test: {
      environment: 'node',
      include: ['tests/unit/**/*.test.{ts,tsx}'],
    },
  };
});
