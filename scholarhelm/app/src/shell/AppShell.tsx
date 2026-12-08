// The frame around every signed-in screen: demo strip, offline strip, top
// bar (school on the left; alerts and the account menu with Sign out on the
// right), side menu (larger screens) and bottom tabs (phones, at most 5).
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Bell, ChevronDown, CircleUserRound, LogOut, Repeat, Settings } from 'lucide-react';
import { BrandMark } from '../design/v2';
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
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);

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
  const person = [ctx?.profile?.first_name, ctx?.profile?.last_name].filter(Boolean).join(' ');

  return (
    <div className="min-h-dvh pb-20 lg:pb-0" data-shell="">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-ctl focus:bg-surface focus:p-4">
        Skip to main content
      </a>
      <DemoBanner />
      <OfflineStrip />
      <IdleWatcher />
      <header className="sticky top-0 z-30 border-b border-rule bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 lg:px-6">
          <Link to="/today" className="min-w-0 no-underline hover:no-underline">
            <BrandMark school={active.school?.name ?? 'Ministry view'} />
            <span className="sr-only">, home screen</span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Link
              to="/notifications"
              className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-ctl px-2 text-fg no-underline hover:bg-surface-2 hover:no-underline"
              aria-label={unread ? `Alerts, ${unread} unread` : 'Alerts'}
            >
              <Bell aria-hidden="true" className="size-6" />
              {unread > 0 && <span aria-hidden="true" className="text-sec font-semibold text-ink-900 tabular-nums">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <details className="relative" onToggle={(e) => setMenuOpen(e.currentTarget.open)} open={menuOpen}>
              <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-1 rounded-ctl px-2 text-fg hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                <CircleUserRound aria-hidden="true" className="size-6" />
                <span className="hidden max-w-40 truncate text-sec font-semibold sm:inline">{person || ROLE_LABEL[active.role]}</span>
                <ChevronDown aria-hidden="true" className="size-4" />
                <span className="sr-only">Your account</span>
              </summary>
              <div className="absolute right-0 top-full z-40 mt-1 w-64 rounded-box border border-rule bg-surface py-2 shadow-float">
                <p className="px-4 pb-2 text-sec text-fg-2">
                  <span className="block font-semibold text-fg">{person}</span>
                  {ROLE_LABEL[active.role]}{active.school ? `, ${active.school.name}` : ''}
                </p>
                <div className="border-t border-rule pt-1">
                  <Link to="/settings" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center gap-2 px-4 text-fg no-underline hover:bg-surface-2 hover:no-underline">
                    <Settings aria-hidden="true" className="size-5" /> Settings
                  </Link>
                  {many && (
                    <Link to="/switch-role" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center gap-2 px-4 text-fg no-underline hover:bg-surface-2 hover:no-underline">
                      <Repeat aria-hidden="true" className="size-5" /> Switch role
                    </Link>
                  )}
                  <button type="button" onClick={() => signOut('user')} className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-fg hover:bg-surface-2">
                    <LogOut aria-hidden="true" className="size-5" /> Sign out
                  </button>
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl">
        <nav aria-label="Main" className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 flex-col border-r border-rule bg-surface py-4 lg:flex">
          {tabs.map((t) => {
            const on = isActive(t.to, location.pathname);
            return (
              <NavLink
                key={t.to}
                to={t.to}
                className={`flex min-h-12 items-center gap-2 border-l-2 px-4 no-underline hover:no-underline ${
                  on ? 'border-green-700 bg-green-050 font-semibold text-green-700' : 'border-transparent text-fg hover:bg-surface-2'
                }`}
                aria-current={on ? 'page' : undefined}
              >
                <t.icon aria-hidden="true" className="size-6" />
                {t.label}
              </NavLink>
            );
          })}
        </nav>

        <main id="main" className="min-w-0 max-w-[960px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)] shadow-float lg:hidden">
        <ul className="mx-auto flex max-w-md">
          {tabs.map((t) => {
            const on = isActive(t.to, location.pathname);
            return (
              <li key={t.to} className="flex-1">
                <NavLink
                  to={t.to}
                  aria-current={on ? 'page' : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 text-sec no-underline hover:no-underline ${
                    on ? 'border-green-700 font-semibold text-green-700' : 'border-transparent text-fg-2'
                  }`}
                >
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
