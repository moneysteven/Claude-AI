// The check script (docs/PHASES.md, step 1). It signs in as every demo
// role, opens every route in src/App.tsx that the role can reach, and on
// each screen checks: console errors, sideways scroll, tap targets, input
// text size, contrast (axe), visible keyboard focus, names for buttons and
// links, the "Demo data - not real" label, and the open time.
//
// It runs in six Playwright projects (small phone, phone, computer, each in
// Day and Night; see playwright.config.ts). "every screen" visits the
// screens and writes what it found to test-results/audit/<project>.json;
// each check test then reads that file and fails with the list of faults.
// A check test also fails if any screen it should cover was not visited,
// so a screen that did not open can never count as a pass.
//
// Run: npm run audit:screens   (then: npm run checks:report)
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { enterCode, getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';

type Role = 'student' | 'parent' | 'teacher' | 'school_admin' | 'ministry_viewer';
// The app's own list of what each role may open (src/lib/nav.ts), loaded by
// address so the test's TypeScript settings do not pull in the app's.
const NAV_FILE = '../src/lib/nav.ts';
const nav = (await import(NAV_FILE)) as {
  allowedPaths(role: Role): string[];
  navFor(role: Role, kind: 'primary' | 'secondary' | null): { to: string }[];
};
const { allowedPaths, navFor } = nav;

// axe as shipped, plus one setting for a second look: where a decorative
// layer (a CSS ::before or ::after) stops axe deciding the background, look
// past it. On these screens that layer only lightens the glass tab bar in
// Day, so looking past it gives a darker background: the stricter answer.
const AXE_SOURCE = readFileSync(path.join(import.meta.dirname, '../node_modules/axe-core/axe.min.js'), 'utf8');
const AXE_PAST_PSEUDO = `${AXE_SOURCE}\n;axe.configure({ checks: [{ id: 'color-contrast', options: { ignorePseudo: true } }] });`;

const PROBE = readFileSync(path.join(import.meta.dirname, 'audit-probe.js'), 'utf8');
const APP_TSX = readFileSync(path.join(import.meta.dirname, '../src/App.tsx'), 'utf8');
const RESULTS_DIR = path.join(import.meta.dirname, '../test-results/audit');
const RUN_ID = process.env.AUDIT_RUN_ID ?? '';
const DB_URL = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
// The test machine cannot reach the map tile server, so map tiles are
// answered with a blank tile; everything else is the real app and server.
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const OPEN_LIMIT_MS = 1500;
const MAX_TABS = 400;
// "Fast 3G" exactly as Chrome DevTools defines it, and a CPU 4 times slower.
const FAST_3G = { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1000 * 1000 / 8) * 0.9, uploadThroughput: (750 * 1000 / 8) * 0.9 };
const CPU_SLOWDOWN = 4;

/** Only for working on one screen; a filtered run can never pass. */
const ONLY = process.env.AUDIT_ONLY ?? '';

// Every route in App.tsx. "/design-check" exists only in development
// builds (the tests run the real build), so it cannot be opened here.
const ROUTES = [...APP_TSX.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]!);
const NOT_IN_BUILD = ['/design-check'];
// Every <Route ... path=...> must be one the line above could read, so a
// route written another way can never be skipped without notice.
const ROUTE_TAGS = [...APP_TSX.matchAll(/<Route\b[^>]*\bpath=/g)].length;

function routeOf(url: string): string | null {
  const p = url.split('?')[0]!;
  const exact = ROUTES.find((r) => r === p);
  if (exact) return exact;
  const match = ROUTES.filter((r) => r.includes(':')).find((r) => {
    const re = new RegExp(`^${r.replace(/:[^/]+/g, '[^/]+')}$`);
    return re.test(p) && !ROUTES.includes(p);
  });
  return match ?? (p.startsWith('/') ? '*' : null);
}

type Screen = {
  role: string;
  path: string; // what was opened
  route: string; // the App.tsx route it belongs to
  opened: boolean;
  openError?: string;
  title?: string;
  consoleErrors: string[];
  overflow?: { scrollWidth: number; viewportWidth: number; wide: string[] };
  smallTargets: string[];
  targets: number;
  inlineLinks: number;
  smallInputs: string[];
  inputs: number;
  contrast: string[];
  contrastIncomplete: number;
  contrastUnsure: string[];
  contrastChecked: boolean;
  focus: string[];
  focusStops: number;
  focusComplete: boolean;
  unnamed: string[];
  named: number;
  demoLabel: boolean;
  theme?: { dark: boolean; expectDark: boolean; bodyLuminance: number | null; bodyBackground: string };
  notFound: boolean;
  openTimes: number[];
  openTimeMs?: number;
  openTimeError?: string;
};

type Results = { runId: string; project: string; complete: boolean; only: string; screens: Screen[]; expected: string[]; missingRoutes: string[]; notes: string[] };

type RoleDef = {
  key: string;
  role: Role | null; // null: signed out
  signIn?: (p: Page) => Promise<void>;
  paths: () => string[];
  /** On a page whose address matches \`on\`, open the first link matching \`link\`. */
  follow?: { on: RegExp; link: RegExp }[];
};

let broadcastId = '';
const ACCOUNTS: RoleDef[] = [
  { key: 'signed out', role: null, paths: () => ['/sign-in', '/forgot-password', '/reset-password', '/set-up', '/privacy-policy'] },
  {
    // First, so the other roles can open the broadcast it finds.
    key: 'school_admin', role: 'school_admin',
    signIn: async (p) => { await signInWithEmail(p, 'demo.admin@demohigh.example'); await enterCode(p); },
    paths: () => allowedPaths('school_admin').filter((x) => x !== '/broadcast').concat(['/alerts/broadcast']),
    follow: [{ on: /^\/alerts$/, link: /^\/alerts\/broadcast\/[^/]+$/ }, { on: /^\/fees$/, link: /^\/fees\/[^/]+$/ },
      { on: /^\/buses$/, link: /^\/buses\/[^/]+$/ }, { on: /^\/buses\/[^/]+$/, link: /^\/buses\/[^/]+\/routes\/(?!new$)[^/]+$/ }],
  },
  {
    key: 'student', role: 'student',
    signIn: (p) => signInWithEmail(p, DEMO_STUDENT),
    paths: () => allowedPaths('student').filter((x) => x !== '/broadcast').concat([`/broadcast/${broadcastId}`, '/', '/no-such-page']),
  },
  {
    key: 'parent', role: 'parent',
    signIn: (p) => signInWithEmail(p, 'demo.parent@demohigh.example'),
    paths: () => allowedPaths('parent').filter((x) => x !== '/broadcast').concat([`/broadcast/${broadcastId}`, '/messages/new', '/switch-role']),
    follow: [{ on: /^\/messages$/, link: /^\/messages\/(?!new$)[^/]+$/ }],
  },
  {
    key: 'teacher', role: 'teacher',
    signIn: (p) => signInWithEmail(p, 'demo.teacher@demohigh.example'),
    paths: () => allowedPaths('teacher').filter((x) => x !== '/broadcast' && x !== '/sba/:id').concat([`/broadcast/${broadcastId}`, '/messages/new']),
    follow: [
      { on: /^\/register$/, link: /^\/register\/[^/]+$/ },
      { on: /^\/classes$/, link: /^\/classes\/[^/]+$/ },
      { on: /^\/classes\/[^/]+$/, link: /^\/classes\/[^/]+\/[^/]+$/ },
      { on: /^\/messages$/, link: /^\/messages\/(?!new$)[^/]+$/ },
      { on: /^\/sba$/, link: /^\/sba\/[^/]+$/ },
    ],
  },
  {
    key: 'ministry_viewer', role: 'ministry_viewer',
    signIn: async (p) => { await signInWithEmail(p, 'demo.ministry@ministry-demo.example'); await enterCode(p); },
    paths: () => allowedPaths('ministry_viewer').filter((x) => x !== '/broadcast'),
  },
  // Primary schools have their own tabs (Progress, Overview).
  {
    key: 'primary parent', role: 'parent',
    signIn: (p) => signInWithEmail(p, 'demo.primary.parent@demoprimary.example'),
    paths: () => navFor('parent', 'primary').map((n) => n.to),
  },
  {
    key: 'primary teacher', role: 'teacher',
    signIn: (p) => signInWithEmail(p, 'demo.primary.teacher@demoprimary.example'),
    paths: () => navFor('teacher', 'primary').map((n) => n.to),
  },
  {
    key: 'primary admin', role: 'school_admin',
    signIn: (p) => signInWithEmail(p, 'demo.primary.admin@demoprimary.example'),
    paths: () => navFor('school_admin', 'primary').map((n) => n.to),
  },
];

function resultsFile(info: TestInfo) {
  return path.join(RESULTS_DIR, `${info.project.name.replace(/\s+/g, '-')}.json`);
}

function contextOptions(info: TestInfo) {
  const u = info.project.use;
  return {
    baseURL: u.baseURL, viewport: u.viewport, screen: (u as { screen?: { width: number; height: number } }).screen, deviceScaleFactor: u.deviceScaleFactor,
    isMobile: u.isMobile, hasTouch: u.hasTouch, userAgent: u.userAgent, colorScheme: u.colorScheme,
  };
}

async function probe<T>(page: Page, call: string): Promise<T> {
  return (await page.evaluate(`${PROBE}\n;${call}`)) as T;
}

async function waitReady(page: Page, expectPath: string, timeout = 20_000) {
  await page.waitForFunction((p) => (globalThis as unknown as { document: { documentElement: { getAttribute(n: string): string | null } } }).document.documentElement.getAttribute('data-ready') === p, expectPath, { timeout });
}

async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  for (let i = 0; i < 30; i++) {
    if (await probe<boolean>(page, '__audit.settled()')) break;
    await page.waitForTimeout(100);
  }
}

async function axNames(page: Page, ctx: BrowserContext) {
  const cdp = await ctx.newCDPSession(page);
  const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as { nodes: { ignored: boolean; role?: { value: string }; name?: { value: string }; backendDOMNodeId?: number }[] };
  const unnamed: string[] = [];
  let named = 0;
  for (const n of nodes) {
    if (n.ignored) continue;
    const role = n.role?.value ?? '';
    if (!['button', 'link', 'menuitem', 'tab', 'switch', 'checkbox', 'radio'].includes(role)) continue;
    const name = (n.name?.value ?? '').trim();
    if (name) {
      named++;
      continue;
    }
    let desc = role;
    if (n.backendDOMNodeId) {
      const { outerHTML } = (await cdp.send('DOM.getOuterHTML', { backendNodeId: n.backendDOMNodeId }).catch(() => ({ outerHTML: '' }))) as { outerHTML: string };
      desc = `${role}: ${outerHTML.replace(/\s+/g, ' ').slice(0, 120)}`;
    }
    unnamed.push(desc);
  }
  await cdp.detach();
  return { unnamed, named };
}

async function focusWalk(page: Page) {
  await probe(page, '__audit.markControls()');
  const faults: string[] = [];
  const seen = new Set<string>();
  let stops = 0;
  let complete = false;
  let prev = '';
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press('Tab');
    const f = await probe<{ done: boolean; key?: string; desc?: string; visibleBox?: boolean; ring?: boolean; outline?: string }>(page, '__audit.focused()');
    // A date box takes several Tabs (day, month, year) on the same control.
    if (!f.done && f.key === prev) continue;
    if (f.done || seen.has(f.key!)) {
      complete = true;
      break;
    }
    prev = f.key!;
    seen.add(f.key!);
    stops++;
    if (!f.visibleBox) faults.push(`focus went to something you cannot see: ${f.desc}`);
    else if (!f.ring) faults.push(`no visible focus ring: ${f.desc} (outline ${f.outline})`);
  }
  if (complete) {
    const missed = await probe<string[]>(page, `__audit.unreached(${JSON.stringify([...seen])})`);
    for (const m of missed) faults.push(`Tab never reaches ${m}`);
  }
  await probe(page, '__audit.unmark()');
  return { faults, stops, complete };
}

async function throttle(page: Page, ctx: BrowserContext, on: boolean) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', on ? FAST_3G : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: on ? CPU_SLOWDOWN : 1 });
  return cdp;
}

async function openTime(page: Page, ctx: BrowserContext, url: string, expectPath: string) {
  const cdp = await throttle(page, ctx, true);
  const times: number[] = [];
  try {
    for (let run = 0; run < 3; run++) {
      await page.goto(url);
      await waitReady(page, expectPath, 30_000);
      const t = await page.evaluate((p) => {
        const perf = (globalThis as unknown as { performance: { getEntriesByName(n: string): { startTime: number; detail?: unknown }[] } }).performance;
        const m = perf.getEntriesByName('sh-ready').find((e) => e.detail === p);
        return m ? m.startTime : -1;
      }, expectPath);
      if (t < 0) throw new Error('no sh-ready mark');
      times.push(Math.round(t));
    }
  } finally {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => undefined);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => undefined);
    await cdp.detach().catch(() => undefined);
  }
  return times;
}

async function visitRole(browser: Browser, info: TestInfo, def: RoleDef, out: Results, timed: Set<string>) {
  const ctx = await browser.newContext(contextOptions(info));
  await ctx.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  const page = await ctx.newPage();
  const expectDark = info.project.use.colorScheme === 'dark';
  let current: Screen | null = null;
  const pending: string[] = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = `${m.text()}${m.location()?.url ? ` (${m.location().url.replace(/^https?:\/\/[^/]+/, '')})` : ''}`;
    (current ? current.consoleErrors : pending).push(text.slice(0, 300));
  });
  page.on('pageerror', (e) => (current ? current.consoleErrors : pending).push(`page error: ${e.message}`.slice(0, 300)));

  try {
    if (def.signIn) {
      await def.signIn(page);
      await getThrough(page);
      // Warm service worker: installed, controlling, files cached.
      await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
    }
    const queue: string[] = def.paths();
    const done = new Set<string>();
    const visit = async (url: string) => {
      if (done.has(url)) return;
      done.add(url);
      if (ONLY && !url.startsWith(ONLY)) return;
      const route = routeOf(url) ?? url;
      const expectPath = url === '/' ? '/today' : url;
      const s: Screen = {
        role: def.key, path: url, route, opened: false, consoleErrors: [...pending], smallTargets: [], targets: 0, inlineLinks: 0,
        smallInputs: [], inputs: 0, contrast: [], contrastIncomplete: 0, contrastUnsure: [], contrastChecked: false, focus: [], focusStops: 0,
        focusComplete: false, unnamed: [], named: 0, demoLabel: false, notFound: false, openTimes: [],
      };
      pending.length = 0;
      current = s;
      out.screens.push(s);
      try {
        await page.goto(url);
        await waitReady(page, expectPath);
        s.opened = true;
        await settle(page);
        const p = await probe<{ dark: boolean; expectDark: boolean; bodyLuminance: number | null; bodyBackground: string; scrollWidth: number; viewportWidth: number; wide: string[]; targets: number; smallTargets: string[]; inlineLinks: number; inputs: number; smallInputs: string[]; demoLabel: boolean; notFound: boolean; title: string }>(page, `__audit.page(${expectDark})`);
        s.title = p.title.trim();
        s.theme = { dark: p.dark, expectDark: p.expectDark, bodyLuminance: p.bodyLuminance, bodyBackground: p.bodyBackground };
        s.overflow = { scrollWidth: p.scrollWidth, viewportWidth: p.viewportWidth, wide: p.wide };
        s.smallTargets = p.smallTargets;
        s.targets = p.targets;
        s.inlineLinks = p.inlineLinks;
        s.smallInputs = p.smallInputs;
        s.inputs = p.inputs;
        s.demoLabel = p.demoLabel;
        s.notFound = p.notFound;
        if (process.env.AUDIT_SHOTS) {
          const dir = path.join(RESULTS_DIR, 'shots', info.project.name.replace(/\s+/g, '-'), def.key.replace(/\s+/g, '-'));
          mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: path.join(dir, `${url.replace(/\//g, '_') || '_root'}.png`), fullPage: true });
        }
        const names = await axNames(page, ctx);
        s.unnamed = names.unnamed;
        s.named = names.named;
        const axe = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
        // Every screen has text (at least its title), so axe must have looked at some.
        s.contrastChecked = [...axe.passes, ...axe.violations, ...axe.incomplete].reduce((a, v) => a + v.nodes.length, 0) > 0;
        s.contrast = axe.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${(n.any[0]?.message ?? v.help).slice(0, 200)}`));
        s.contrastIncomplete = axe.incomplete.reduce((a, v) => a + v.nodes.length, 0);
        s.contrastUnsure = axe.incomplete.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${(n.any[0]?.message ?? v.help).slice(0, 200)}`));
        if (axe.incomplete.length) {
          // Second look at the undecided ones, past decorative layers.
          const again = await new AxeBuilder({ page, axeSource: AXE_PAST_PSEUDO }).withRules(['color-contrast']).analyze();
          const known = new Set(s.contrast.map((c) => c.split(': ')[0]));
          for (const v of again.violations) {
            for (const n of v.nodes) {
              const t = n.target.join(' ');
              if (!known.has(t)) s.contrast.push(`${t}: ${(n.any[0]?.message ?? v.help).slice(0, 200)} (seen past a decorative layer)`);
            }
          }
          s.contrastUnsure = again.incomplete.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${(n.any[0]?.message ?? v.help).slice(0, 200)}`));
          s.contrastIncomplete = s.contrastUnsure.length;
        }
        // Links found here, to open next.
        for (const { on, link } of def.follow ?? []) {
          if (!on.test(url)) continue;
          const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => (a as unknown as { getAttribute(n: string): string | null }).getAttribute('href') ?? ''));
          const next = hrefs.find((h) => link.test(h) && !done.has(h));
          if (!next) {
            out.notes.push(`${def.key}: no link like ${link} on ${url}`);
            continue;
          }
          queue.push(next);
          if (next.startsWith('/alerts/broadcast/')) {
            broadcastId = next.split('/').pop()!;
            queue.push(`/broadcast/${broadcastId}`);
          }
        }
        const f = await focusWalk(page);
        s.focus = f.faults;
        s.focusStops = f.stops;
        s.focusComplete = f.complete;
        if (!timed.has(route)) {
          timed.add(route);
          try {
            s.openTimes = await openTime(page, ctx, url, expectPath);
            s.openTimeMs = [...s.openTimes].sort((a, b) => a - b)[1];
          } catch (e) {
            s.openTimeError = String((e as Error).message).split('\n')[0];
            const text = await page.evaluate(() => (document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 300)).catch(() => '');
            if (text) s.openTimeError += ` | shows: ${text}`;
          }
        }
      } catch (e) {
        s.openError = String((e as Error).message).split('\n')[0];
        // Say what the screen showed, so a screen that never opens can be fixed from the log alone.
        const seen = await page.evaluate(() => ({
          url: location.pathname,
          ready: document.documentElement.getAttribute('data-ready'),
          title: Boolean(document.getElementById('page-title')),
          loading: document.querySelectorAll('.sh-skeleton, [aria-busy="true"]').length,
          text: (document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400),
        })).catch(() => null);
        if (seen) s.openError += ` | at ${seen.url}, ready=${seen.ready ?? 'none'}, title=${seen.title}, loading parts=${seen.loading}, shows: ${seen.text}`;
      }
      current = null;
    };
    while (queue.length) await visit(queue.shift()!);
    // Every screen this role may open must have been opened.
    if (def.role) {
      for (const a of allowedPaths(def.role)) {
        if (def.key.startsWith('primary')) break;
        if (def.role === 'ministry_viewer' && a === '/broadcast') continue; // no school, so no school broadcast to open
        const re = new RegExp(`^${(a === '/broadcast' ? '/broadcast/:id' : a).replace(/:[^/]+/g, '[^/]+')}$`);
        out.expected.push(`${def.key} ${a}`);
        if (!out.screens.some((s) => s.role === def.key && re.test(s.path))) {
          out.screens.push({ role: def.key, path: a, route: a, opened: false, openError: 'never opened (no link to it was found)', consoleErrors: [], smallTargets: [], targets: 0, inlineLinks: 0, smallInputs: [], inputs: 0, contrast: [], contrastIncomplete: 0, contrastUnsure: [], contrastChecked: false, focus: [], focusStops: 0, focusComplete: false, unnamed: [], named: 0, demoLabel: false, notFound: false, openTimes: [] });
        }
      }
    }
  } catch (e) {
    out.screens.push({ role: def.key, path: '(sign in)', route: '(sign in)', opened: false, openError: `could not sign in: ${String((e as Error).message).split('\n')[0]}`, consoleErrors: pending.splice(0), smallTargets: [], targets: 0, inlineLinks: 0, smallInputs: [], inputs: 0, contrast: [], contrastIncomplete: 0, contrastUnsure: [], contrastChecked: false, focus: [], focusStops: 0, focusComplete: false, unnamed: [], named: 0, demoLabel: false, notFound: false, openTimes: [] });
  } finally {
    await ctx.close();
  }
}

function load(info: TestInfo): Results {
  const file = resultsFile(info);
  expect(existsSync(file), `"every screen" did not write ${file}: run the whole audit-all file in this project`).toBe(true);
  const r = JSON.parse(readFileSync(file, 'utf8')) as Results;
  expect(r.runId, 'results are from an earlier run').toBe(RUN_ID);
  expect(r.only, 'AUDIT_ONLY was set: a filtered run never passes').toBe('');
  expect(r.complete, '"every screen" stopped before the end').toBe(true);
  return r;
}

/** Fails with the faults, and with any screen that never opened. */
function verdict(r: Results, faults: (s: Screen) => string[]) {
  const lines: string[] = [];
  for (const s of r.screens) {
    if (!s.opened) {
      lines.push(`${s.role} ${s.path}: NOT CHECKED, ${s.openError ?? 'did not open'}`);
      continue;
    }
    for (const f of faults(s)) lines.push(`${s.role} ${s.path}: ${f}`);
  }
  for (const m of r.missingRoutes) lines.push(`route ${m}: NOT CHECKED, no role opened it`);
  expect(lines, `${lines.length} fault(s):\n${lines.join('\n')}`).toEqual([]);
}

test.describe('audit-all', () => {
  test.describe.configure({ mode: 'default' });

  test('every screen', async ({ browser }, info) => {
    test.setTimeout(3 * 60 * 60 * 1000);
    expect(RUN_ID, 'AUDIT_RUN_ID is set by playwright.config.ts').not.toBe('');
    expect(ROUTES.length, 'some <Route path=...> in App.tsx could not be read').toBe(ROUTE_TAGS);
    const out: Results = { runId: RUN_ID, project: info.project.name, complete: false, only: ONLY, screens: [], expected: [], missingRoutes: [], notes: [] };
    mkdirSync(RESULTS_DIR, { recursive: true });
    // One conversation, one school alert and a running route, so the detail
    // screens have something to open (local demo only; see the SQL file).
    if (!/127\.0\.0\.1|localhost/.test(DB_URL)) throw new Error('the check script only runs against the local demo database');
    const extras = () => {
      const fx = spawnSync('psql', ['-X', '-q', DB_URL, '-f', path.join(import.meta.dirname, 'fixtures/audit-extra.sql')], { encoding: 'utf8' });
      expect(fx.status, `demo extras could not be added:\n${fx.stderr}`).toBe(0);
    };
    const timed = new Set<string>();
    try {
      for (const def of ACCOUNTS) {
        // Before each role, in case the demo was loaded again meanwhile
        // (it removes the extras). If signing in fails, try once more after
        // 20 seconds; a second failure is reported as a fault.
        extras();
        const before = out.screens.length;
        await visitRole(browser, info, def, out, timed);
        const failed = out.screens.slice(before).find((s) => s.path === '(sign in)');
        if (failed) {
          out.notes.push(`${def.key}: signing in failed once (${failed.openError}); tried again after 20 seconds`);
          out.screens.splice(before);
          timed.clear();
          for (const s of out.screens) if (s.openTimeMs !== undefined || s.openTimeError) timed.add(s.route);
          await new Promise((r) => setTimeout(r, 20_000));
          extras();
          await visitRole(browser, info, def, out, timed);
        }
      }
      // Every route in App.tsx was opened by at least one role.
      const opened = new Set(out.screens.filter((s) => s.opened).map((s) => s.route));
      out.missingRoutes = ROUTES.filter((r) => !NOT_IN_BUILD.includes(r) && !opened.has(r));
      out.notes.push(`Not checked: ${NOT_IN_BUILD.join(', ')} (development builds only; the checks run the real build).`);
      out.complete = true;
    } finally {
      writeFileSync(resultsFile(info), JSON.stringify(out, null, 1));
    }
    expect(ONLY, 'AUDIT_ONLY was set: a filtered run never passes').toBe('');
    verdict(out, (s) => {
      const f: string[] = [];
      if (s.notFound && s.path !== '/no-such-page') f.push('shows "Page not found"');
      if (!s.notFound && s.path === '/no-such-page') f.push('an unknown address did not show "Page not found"');
      if (!s.theme || s.theme.dark !== s.theme.expectDark) f.push(`wrong theme: dark=${s.theme?.dark}, expected ${s.theme?.expectDark}`);
      else if (s.theme.bodyLuminance !== null && (s.theme.expectDark ? s.theme.bodyLuminance > 0.3 : s.theme.bodyLuminance < 0.7)) f.push(`page colour ${s.theme.bodyBackground} does not match ${s.theme.expectDark ? 'Night' : 'Day'}`);
      return f;
    });
  });

  test('no console errors', async ({}, info) => {
    verdict(load(info), (s) => s.consoleErrors);
  });

  test('no sideways scroll', async ({}, info) => {
    verdict(load(info), (s) => (s.overflow && s.overflow.scrollWidth > s.overflow.viewportWidth
      ? [`page is ${s.overflow.scrollWidth}px wide on a ${s.overflow.viewportWidth}px screen; ${s.overflow.wide.join('; ')}`] : []));
  });

  test('tap targets 44px', async ({}, info) => {
    verdict(load(info), (s) => s.smallTargets.map((t) => `small tap target ${t}`));
  });

  test('input text 16px', async ({}, info) => {
    verdict(load(info), (s) => s.smallInputs.map((t) => `input text below 16px: ${t}`));
  });

  test('contrast AA', async ({}, info) => {
    verdict(load(info), (s) => [
      ...(s.contrastChecked ? [] : ['axe did not run']),
      ...(s.theme && s.theme.dark === s.theme.expectDark ? [] : ['checked in the wrong theme']),
      ...s.contrast.map((c) => `contrast: ${c}`),
    ]);
  });

  test('keyboard focus visible', async ({}, info) => {
    verdict(load(info), (s) => [
      ...s.focus,
      ...(s.focusComplete ? [] : [`tabbed ${MAX_TABS} times without going round the page; not every control was checked`]),
      ...(s.focusStops === 0 && s.targets > 0 ? ['Tab never reached any control'] : []),
    ]);
  });

  test('every button and link has a name', async ({}, info) => {
    verdict(load(info), (s) => s.unnamed.map((u) => `no name: ${u}`));
  });

  test('demo label on every screen', async ({}, info) => {
    verdict(load(info), (s) => (s.demoLabel ? [] : ['"Demo data - not real" is not on screen']));
  });

  test('open time under 1.5s', async ({}, info) => {
    const r = load(info);
    const routes = new Set(r.screens.filter((s) => s.opened).map((s) => s.route));
    const timedRoutes = new Set(r.screens.filter((s) => s.openTimeMs !== undefined).map((s) => s.route));
    const untimed = [...routes].filter((x) => !timedRoutes.has(x));
    verdict(r, (s) => [
      ...(s.openTimeError ? [`open time not measured: ${s.openTimeError}`] : []),
      ...(s.openTimeMs !== undefined && s.openTimeMs > OPEN_LIMIT_MS ? [`opens in ${(s.openTimeMs / 1000).toFixed(2)} s (runs ${s.openTimes.join(', ')} ms), limit 1.5 s`] : []),
    ]);
    expect(untimed, 'routes with no open time').toEqual([]);
  });
});
