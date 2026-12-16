// End-to-end tests against the local Supabase stack with the demo data
// loaded (./scripts/load-demo.sh). Run: npm run e2e
//
// The "phone" project runs every journey test. The six audit projects run
// only the check script (e2e/audit-all.spec.ts), each at one screen size in
// Day or Night, so a result reads like "contrast AA (computer night)".
// Run the audit alone with: npm run audit:screens
import { defineConfig, devices } from '@playwright/test';

// One id per run, so the audit never reads results left by an earlier run.
process.env.AUDIT_RUN_ID ??= String(Date.now());
// E2E_PORT lets two copies of the app be tested side by side without one
// run quietly reusing the other's server.
const PORT = Number(process.env.E2E_PORT ?? 4173);

const phoneBase = { ...devices['Pixel 7'] };
const audit = (width: number, height: number, mobile: boolean, colorScheme: 'light' | 'dark') => ({
  testMatch: /audit-all\.spec\.ts/,
  use: mobile
    ? { ...phoneBase, viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 2, colorScheme }
    : { ...devices['Desktop Chrome'], viewport: { width, height }, screen: { width, height }, colorScheme },
});

export default defineConfig({
  testDir: './e2e',
  // Hidden roles on for the run, off again afterwards (e2e/hidden-roles.ts).
  globalSetup: './e2e/hidden-roles.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    screenshot: 'off',
  },
  projects: [
    { name: 'phone', use: { ...phoneBase }, testIgnore: /audit-all\.spec\.ts/ },
    { name: 'small phone day', ...audit(375, 667, true, 'light') },
    { name: 'small phone night', ...audit(375, 667, true, 'dark') },
    { name: 'phone day', ...audit(390, 844, true, 'light') },
    { name: 'phone night', ...audit(390, 844, true, 'dark') },
    { name: 'computer day', ...audit(1440, 900, false, 'light') },
    { name: 'computer night', ...audit(1440, 900, false, 'dark') },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
