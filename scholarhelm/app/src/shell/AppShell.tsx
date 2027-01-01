// The frame around every signed-in screen (step 2b, "B and C mixed"):
// a flat top bar with the account initials and the school mark (a small
// school building, 28 December 2026) on the
// left, the school name or a child switcher in the middle and the bell on
// the right; the demo label under it; a side bar on computers and a flat
// tab bar on phones (at most 5 tabs). No glass.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router';
import { Bell, LogOut, Repeat } from 'lucide-react';
import { BrandMark, SchoolBadge } from '../design';
import { Avatar } from '../design/Avatar';
import { activeSchoolName } from '../lib/schoolName';
import { dayPart } from '../lib/life';
import { nowMinutesJm } from '../lib/lessons';
import { t, tn } from '../lib/i18n';
import { useAuth } from '../auth/AuthProvider';
import { areaOf } from '../lib/area';
import { allowedPaths, isActive, navFor } from '../lib/nav';
import { whenScreenReady } from '../lib/ready';
import { useSchoolKind } from '../lib/schoolKind';
import { ROLE_LABEL } from '../lib/types';
import { supabase } from '../lib/supabase';
import { AppStatusContext, DemoBanner } from './DemoBanner';
import { OfflineStrip } from './OfflineStrip';
import { ErrorBoundary } from './ErrorBoundary';
import { TabBar } from './TabBar';
import { useActiveSchoolCutoffs } from '../lib/cutoffs';
import { BackButton } from './BackButton';
import { createZoomNav, isTabRoot, parentOf, type ZoomNav } from './zoomNav';
import { attachEdgeSwipe, inSidewaysScroller } from './edgeSwipe';
import { setAndroidBackFrame } from './androidBack';
import { markScreenSeen, screenSeen } from '../lib/motion';
import { prefersReducedMotion } from '../lib/prefs';

// Which way the new screen comes in. Stage 3: a new screen fades and rises in;
// going back up ("pop", or the browser's back) it settles down instead.
function useDirection(pathname: string): 'push' | 'pop' | 'fade' {
  const prev = useRef(pathname);
  const dir = useRef<'push' | 'pop' | 'fade'>('fade');
  if (prev.current !== pathname) {
    const depth = (p: string) => p.split('/').filter(Boolean).length;
    const a = depth(prev.current);
    const b = depth(pathname);
    const sameRoot = prev.current.split('/')[1] === pathname.split('/')[1];
    dir.current = sameRoot && b > a ? 'push' : sameRoot && b < a ? 'pop' : 'fade';
    prev.current = pathname;
  }
  return dir.current;
}

function useUnreadCount(userId: string | undefined, pathname: string): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    // The bell's number waits until the screen shows its content, so it never slows a screen down.
    // Stage 2, Checkpoint 3: my_alert_count respects the person's alert choices and quiet hours (urgent
    // alerts always count). If it is not there yet (an older server), count every unread alert as before.
    void whenScreenReady(1500).then(async () => {
      const r = await supabase.rpc('my_alert_count');
      if (!r.error && typeof r.data === 'number') {
        if (live) setN(r.data);
        return;
      }
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
      if (live) setN(count ?? 0);
    });
    return () => {
      live = false;
    };
  }, [userId, pathname]);
  return n;
}

/**
 * Stage 3: one screen. It fades and rises in (or, going back, settles down); its parts arrive 50 ms
 * apart. Once that is over the delays go (data-entered), so a later tap never waits. Bars, rings and
 * numbers draw only the first time a screen shows in this visit (data-seen next time).
 */
function Page({ path, back, children }: { path: string; back: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen] = useState(() => screenSeen(path));
  useEffect(() => {
    const t = window.setTimeout(() => ref.current?.setAttribute('data-entered', ''), 600);
    return () => { window.clearTimeout(t); markScreenSeen(path); };
  }, [path]);
  return (
    <div ref={ref} className="sh-page" data-dir={back ? 'back' : 'new'} data-seen={seen ? '' : undefined}>
      {children}
    </div>
  );
}

export function AppShell() {
  // V14: the top bar frosts once the page has scrolled, as in iOS.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const { active, ctx, signOut, session } = useAuth();
  const location = useLocation();
  const unread = useUnreadCount(session?.user.id, location.pathname);
  const dir = useDirection(location.pathname);
  const kind = useSchoolKind(active?.school?.id);
  const navigate = useNavigate();
  const navType = useNavigationType();
  const tabPaths = active ? navFor(active.role, kind).map((tab) => tab.to) : [];
  const inner = !!active && !isTabRoot(location.pathname, tabPaths);

  // V20: screens open out of the card you tapped and close back into it (zoomNav.ts).
  const zoom = useRef<ZoomNav | null>(null);
  const depth = useRef(0);
  // The screens behind this one in this visit (for the swipe back's peek: decision 366).
  const trail = useRef<string[]>([]);
  const lastPath = useRef(location.pathname);
  useLayoutEffect(() => {
    const z = createZoomNav({
      page: () => document.querySelector<HTMLElement>('#main .sh-page'),
      layerParent: () => document.getElementById('main'),
    }, location.pathname, { popstate: true });
    zoom.current = z;
    const onTap = (e: Event) => z.onTap(e);
    document.addEventListener('click', onTap, true);
    return () => {
      document.removeEventListener('click', onTap, true);
      z.dispose();
      zoom.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    // How many screens deep this visit is, so "back" never leaves the app.
    if (navType === 'PUSH') depth.current += 1;
    else if (navType === 'POP') depth.current = Math.max(0, depth.current - 1);
    if (navType === 'PUSH') trail.current = [...trail.current, lastPath.current].slice(-30);
    else if (navType === 'POP') trail.current = trail.current.slice(0, -1);
    lastPath.current = location.pathname;
    zoom.current?.changed(location.pathname, isTabRoot(location.pathname, tabPaths));
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The round back button: the screen's own back if it has one, else the last screen, else the page above. */
  function goBack(zoomOut = true) {
    if (zoomOut) zoom.current?.leaving();
    const own = document.querySelector<HTMLElement>('#main .sh-page [data-page-back]');
    if (own) { own.click(); return; }
    if (depth.current > 0) { navigate(-1); return; }
    if (!active) return;
    const account = active.role === 'student' ? '/me' : '/more';
    navigate(parentOf(location.pathname, tabPaths, allowedPaths(active.role), account), { replace: true });
  }

  // The swipe back from the left edge and Android's back use the same "back" as the round button.
  const live = useRef({ goBack, inner, home: tabPaths[0] ?? '/today', path: location.pathname });
  live.current = { goBack, inner, home: tabPaths[0] ?? '/today', path: location.pathname };

  // V47 (decision 366): on an inner screen, a finger from the 20 px strip at the left edge drags the screen
  // back, as on an iPhone (edgeSwipe.ts). The strip is only there on touch screens (styles.css).
  const edge = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = edge.current;
    if (!strip || !inner) return;
    return attachEdgeSwipe(strip, {
      page: () => document.getElementById('main'),
      layerParent: () => document.querySelector<HTMLElement>('[data-shell]'),
      peek: () => {
        const prev = trail.current[trail.current.length - 1];
        return prev && depth.current > 0 ? zoom.current?.peekFor(prev) ?? null : null;
      },
      blocked: (under) => !!document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]') || !!zoom.current?.busy()
        || !!(under && (under.closest('.sh-map, [data-live-map], [data-testid="bus-map"], .maplibregl-map, canvas, input, textarea, select, [data-no-edge-swipe]')
          || inSidewaysScroller(under))),
      reduced: () => prefersReducedMotion(),
      back: () => live.current.goBack(false),
    });
  }, [inner]);

  // V47 (decision 367): Android's back button and back gesture (androidBack.ts; the store app only).
  useEffect(() => setAndroidBackFrame({
    inner: () => live.current.inner,
    onHome: () => live.current.path === live.current.home,
    back: () => live.current.goBack(),
    home: () => navigate(live.current.home),
  }), [navigate]);

  // Move focus to the new screen's title so screen-reader users hear where they are.
  // A screen that is still loading has no title yet: wait for it (up to 5 s),
  // so the move happens however fast the phone is.
  // (The move to the top of a new screen, or back to where you were, is in zoomNav.ts.)
  useEffect(() => {
    const focusTitle = () => {
      const h = document.getElementById('page-title');
      if (!h) return false;
      if (document.activeElement !== h) h.focus({ preventScroll: true });
      return true;
    };
    if (focusTitle()) return;
    const watch = new MutationObserver(() => {
      if (focusTitle()) watch.disconnect();
    });
    watch.observe(document.body, { childList: true, subtree: true });
    const stop = window.setTimeout(() => watch.disconnect(), 5000);
    return () => {
      watch.disconnect();
      window.clearTimeout(stop);
    };
  }, [location.pathname]);

  useActiveSchoolCutoffs(active?.school?.id);
  if (!active) return null;
  const tabs = navFor(active.role, kind);
  const many = (ctx?.memberships.length ?? 0) > 1;
  const p = ctx?.profile;
  const fullName = p ? `${p.first_name} ${p.last_name}` : '';
  const account = active.role === 'student' ? '/me' : '/more';
  const schoolName = activeSchoolName(active, t('shell.ministryView'));

  return (
    <div className={`relative isolate min-h-dvh pb-28 lg:pb-0 ${inner ? 'sh-has-back' : ''}`} data-shell=""
      data-sky={active.role === 'parent' && location.pathname === '/today' ? '' : undefined}
      data-fullmap={location.pathname === '/bus' && !inner ? '' : undefined}
      data-progress-page={active.role === 'parent' && location.pathname === '/marks' ? '' : undefined}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-white focus:p-4">
        {t('shell.skip')}
      </a>
      {/* 28 December 2026 (owner: "It's bald. It needs some more season to it"): soft light behind the
          screens, and on Home a sky band that follows the time of day. CSS only, behind everything. */}
      <div className="sh-ambient" aria-hidden="true" data-role={active.role} data-daypart={dayPart(nowMinutesJm())}
        data-home={location.pathname === '/today' ? '' : undefined} />
      <OfflineStrip />
      <header className="sh-topbar sticky top-0 z-30" data-scrolled={scrolled ? '' : undefined}>
        <div className="sh-shell-row mx-auto flex h-[60px] max-w-6xl items-center gap-2 px-6 lg:px-8">
          {inner && <BackButton onBack={() => goBack()} />}
          <Link to={account} className={`${inner ? 'hidden' : 'inline-flex'} min-h-11 min-w-11 items-center no-underline hover:no-underline lg:hidden`}>
            <Avatar name={fullName} size={36} />
            <span className="sr-only">{t('shell.account', { name: fullName })}</span>
          </Link>
          <Link to="/today" className="hidden min-h-11 items-center no-underline hover:no-underline lg:inline-flex" aria-label={t('shell.brandHome')}>
            <BrandMark />
          </Link>
          {!inner && active.school && <span className="inline-flex lg:hidden"><SchoolBadge name={schoolName} size={26} /></span>}
          <div id="sh-topbar-centre" className="sh-centre flex min-w-0 flex-1 items-center gap-2">
            <span className="sh-centre-default flex min-w-0 items-center gap-2 lg:ml-auto">
              {active.school && <span className="hidden lg:inline-flex"><SchoolBadge name={schoolName} size={26} /></span>}
              <span className="truncate text-subhead font-semibold" data-school-name="">{schoolName}</span>
              <span className="hidden text-caption text-ink-600 lg:inline">· {ROLE_LABEL[active.role]}</span>
            </span>
          </div>
          {/* Stage 1 Checkpoint 1 (31 December 2026): the Helm AI pill sits here, in the top bar, so it never
              covers a screen (helm/HelmLauncher.tsx renders into this slot). */}
          <div data-helm-slot="bar" className="flex shrink-0 items-center empty:hidden" />
          <Link
            to="/notifications"
            className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-ink hover:bg-fill"
            aria-label={unread ? tn('shell.alertsUnread', unread > 9 ? 10 : unread, { count: unread > 9 ? '9+' : unread }) : t('shell.alerts')}
          >
            <Bell aria-hidden="true" className="size-[22px]" />
            {unread > 0 && (
              <span data-centre="text" className="absolute right-1 top-1 h-5 min-w-5 rounded-full bg-danger px-1 text-caption font-semibold text-white" aria-hidden="true">
                <span className="sh-cap">{unread > 9 ? '9+' : unread}</span>
              </span>
            )}
          </Link>
        </div>
      </header>
      {/* A screen that hides the top bar on phones (the parent's Progress): the Helm AI button sits at the
          top right of the page instead, and scrolls away with it. */}
      <div data-helm-slot="page" className="sh-helm-page-slot empty:hidden" />

      <div className="sh-shell-row mx-auto flex max-w-6xl">
        <nav aria-label={t('shell.mainNav')} className="sticky top-[60px] hidden h-[calc(100dvh-60px)] w-64 shrink-0 flex-col gap-1 px-4 pb-4 pt-4 lg:flex">
          {tabs.map((tab) => {
            const on = isActive(tab.to, location.pathname);
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={() =>
                  `flex min-h-12 items-center gap-4 rounded-2xl border-[1.5px] px-4 font-semibold no-underline hover:no-underline ${
                    on ? 'sh-chunky border-line text-ink' : 'border-transparent text-ink-600 hover:bg-white hover:text-ink'
                  }`
                }
                aria-current={on ? 'page' : undefined}
              >
                <span aria-hidden="true" data-centre="icon" className={`grid size-9 place-items-center rounded-xl ${on ? 'bg-ink text-page' : 'bg-fill text-ink'}`}>
                  <tab.icon className="size-5" />
                </span>
                {tab.label}
              </NavLink>
            );
          })}
          <div className="mt-auto space-y-1 border-t border-line pt-4">
            <Link to={account} className="flex min-h-12 items-center gap-4 rounded-2xl px-4 text-ink no-underline hover:bg-white hover:no-underline">
              <Avatar name={fullName} size={36} /> <span className="min-w-0 truncate font-semibold">{fullName}</span>
            </Link>
            {many && (
              <Link to="/switch-role" className="flex min-h-12 items-center gap-4 rounded-2xl px-4 text-ink no-underline hover:bg-white hover:no-underline">
                <Repeat aria-hidden="true" className="size-5" /> {t('shell.switchRole')}
              </Link>
            )}
            <button type="button" onClick={() => signOut('user')} className="flex min-h-12 w-full items-center gap-4 rounded-2xl px-4 text-ink hover:bg-white">
              <LogOut aria-hidden="true" className="size-5" /> {t('shell.signOut')}
            </button>
          </div>
        </nav>

        <main id="main" data-area={areaOf(location.pathname)} className="relative z-[1] min-w-0 flex-1 px-6 pb-8 lg:px-8">
          <AppStatusContext.Provider value={ctx?.app ?? null}>
            <DemoBanner />
          </AppStatusContext.Provider>
          <ErrorBoundary resetKey={location.pathname}>
            <Page key={location.pathname} path={location.pathname} back={dir === 'pop' || navType === 'POP'}>
              <Outlet />
            </Page>
          </ErrorBoundary>
        </main>
      </div>

      <TabBar tabs={tabs} activeIndex={tabs.findIndex((tab) => isActive(tab.to, location.pathname))} />
      {inner && <div ref={edge} className="sh-edge" aria-hidden="true" data-edge-swipe="" />}
    </div>
  );
}
