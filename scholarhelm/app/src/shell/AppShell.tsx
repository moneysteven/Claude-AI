// The frame around every signed-in screen: demo banner, offline strip,
// top bar, side menu (desktop) and bottom tabs (phones, at most 5).
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Bell, LogOut, Repeat } from 'lucide-react';
import { BrandMark } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { NAV, isActive } from '../lib/nav';
import { ROLE_LABEL } from '../lib/types';
import { supabase } from '../lib/supabase';
import { DemoBanner } from './DemoBanner';
import { IdleWatcher } from './IdleWatcher';
import { OfflineStrip } from './OfflineStrip';
import { ErrorBoundary } from './ErrorBoundary';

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
  const tabs = NAV[active.role];
  const many = (ctx?.memberships.length ?? 0) > 1;

  return (
    <div className="min-h-dvh pb-20 lg:pb-0" data-shell="">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-white focus:p-3">
        Skip to main content
      </a>
      <DemoBanner />
      <OfflineStrip />
      <IdleWatcher />
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 lg:px-6">
          <Link to="/today" className="no-underline hover:no-underline" aria-label="ScholarHelm JA, go to Today">
            <BrandMark />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <div className="hidden text-right sm:block">
              <p className="text-caption font-semibold leading-tight">{active.school?.name ?? 'Ministry view'}</p>
              <p className="text-caption leading-tight text-ink-600">{ROLE_LABEL[active.role]}</p>
            </div>
            <Link
              to="/notifications"
              className="relative inline-flex min-h-12 min-w-12 items-center justify-center rounded-control text-ink hover:bg-page"
              aria-label={unread ? `Alerts, ${unread} unread` : 'Alerts'}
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
        <nav aria-label="Main" className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 flex-col gap-1 border-r border-line bg-white p-4 lg:flex">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={() =>
                `flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold no-underline hover:no-underline ${
                  isActive(t.to, location.pathname) ? 'bg-ok-50 text-helm' : 'text-ink hover:bg-page'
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

        <main id="main" className="min-w-0 flex-1 px-4 py-6 lg:px-8">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-md">
          {tabs.map((t) => {
            const on = isActive(t.to, location.pathname);
            return (
              <li key={t.to} className="flex-1">
                <NavLink
                  to={t.to}
                  aria-current={on ? 'page' : undefined}
                  className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-caption no-underline hover:no-underline ${
                    on ? 'font-bold text-helm' : 'text-ink-600'
                  }`}
                >
                  {on && <span aria-hidden="true" className="absolute inset-x-4 top-0 h-1 rounded-b bg-helm" />}
                  <t.icon aria-hidden="true" className="size-6" />
                  {t.label}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
