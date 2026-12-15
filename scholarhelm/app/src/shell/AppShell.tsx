// The frame around every signed-in screen, as in the original demo: grey
// page, frosted top bar, side menu (desktop) and a floating frosted tab bar
// (phones, at most 5 tabs).
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Bell, LogOut, Repeat } from 'lucide-react';
import { BrandMark } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { isActive, navFor } from '../lib/nav';
import { useSchoolKind } from '../lib/schoolKind';
import { ROLE_LABEL } from '../lib/types';
import { supabase } from '../lib/supabase';
import { DemoBanner } from './DemoBanner';
import { IdleWatcher } from './IdleWatcher';
import { OfflineStrip } from './OfflineStrip';
import { ErrorBoundary } from './ErrorBoundary';
import { CAN_REFRACT, GlassFilters, GlassTabBar } from './GlassTabBar';

// Which way the new screen comes in: deeper slides from the right, back from
// the left, another tab rises in place.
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
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null)
      .then(({ count }) => setN(count ?? 0));
  }, [userId, pathname]);
  return n;
}

export function AppShell() {
  const { active, ctx, signOut, session } = useAuth();
  const location = useLocation();
  const unread = useUnreadCount(session?.user.id, location.pathname);
  const dir = useDirection(location.pathname);
  const kind = useSchoolKind(active?.school?.id);

  // Move focus to the new screen's title so screen-reader users hear where they are.
  // A screen that is still loading has no title yet: wait for it (up to 5 s),
  // so the move happens however fast the phone is.
  useEffect(() => {
    window.scrollTo(0, 0);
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

  if (!active) return null;
  const tabs = navFor(active.role, kind);
  const many = (ctx?.memberships.length ?? 0) > 1;

  return (
    <div className="isolate min-h-dvh pb-28 lg:pb-0" data-shell="" data-refract={CAN_REFRACT ? '' : undefined}>
      <div className="sh-aurora sh-aurora-app" aria-hidden="true"><i /><i /><i /></div>
      <GlassFilters />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-white focus:p-3">
        Skip to main content
      </a>
      <DemoBanner />
      <OfflineStrip />
      <IdleWatcher />
      <header className="sh-glass sticky top-0 z-30 border-b border-line/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 lg:px-6">
          <Link to="/today" className="inline-flex min-h-11 items-center no-underline hover:no-underline" aria-label="ScholarHelm JA, go to Today">
            <BrandMark />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <div className="hidden text-right sm:block">
              <p className="text-caption font-semibold leading-tight">{active.school?.name ?? 'Ministry view'}</p>
              <p className="text-caption leading-tight text-ink-600">{ROLE_LABEL[active.role]}</p>
            </div>
            <Link
              to="/notifications"
              className="relative inline-flex min-h-12 min-w-12 items-center justify-center rounded-full text-helm hover:bg-fill"
              aria-label={unread ? `Alerts, ${unread > 9 ? '9+' : unread} unread` : 'Alerts'}
            >
              <Bell aria-hidden="true" className="size-6" />
              {unread > 0 && (
                <span className="absolute right-1.5 top-1.5 min-w-5 rounded-full bg-danger px-1 text-center text-caption font-bold leading-5 text-white" aria-hidden="true">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl">
        <nav aria-label="Main" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 flex-col gap-1 p-4 lg:flex">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={() =>
                `flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold no-underline hover:no-underline ${
                  isActive(t.to, location.pathname) ? 'bg-white text-helm shadow-card' : 'text-ink hover:bg-white/70'
                }`
              }
              aria-current={isActive(t.to, location.pathname) ? 'page' : undefined}
            >
              <t.icon aria-hidden="true" className="size-6" />
              {t.label}
            </NavLink>
          ))}
          <div className="mt-auto space-y-1 border-t border-line pt-4">
            {many && (
              <Link to="/switch-role" className="flex min-h-12 items-center gap-3 rounded-control px-3 text-ink no-underline hover:bg-page hover:no-underline">
                <Repeat aria-hidden="true" className="size-5" /> Switch role
              </Link>
            )}
            <button type="button" onClick={() => signOut('user')} className="flex min-h-12 w-full items-center gap-3 rounded-control px-3 text-ink hover:bg-page">
              <LogOut aria-hidden="true" className="size-5" /> Sign out
            </button>
          </div>
        </nav>

        <main id="main" className="relative z-[1] min-w-0 flex-1 px-4 py-5 lg:px-8">
          <ErrorBoundary resetKey={location.pathname}>
            <div key={location.pathname} className="sh-page" data-dir={dir}>
              <Outlet />
            </div>
          </ErrorBoundary>
        </main>
      </div>

      <GlassTabBar tabs={tabs} activeIndex={tabs.findIndex((t) => isActive(t.to, location.pathname))} />
    </div>
  );
}
