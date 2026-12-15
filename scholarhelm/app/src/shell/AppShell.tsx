// The frame around every signed-in screen (step 2b, "B and C mixed"):
// a flat top bar with the account initials and the school crest on the
// left, the school name or a child switcher in the middle and the bell on
// the right; the demo label under it; a side bar on computers and a flat
// tab bar on phones (at most 5 tabs). No glass.
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Bell, LogOut, Repeat } from 'lucide-react';
import { BrandMark } from '../design';
import { Crest, Initials } from '../design/bold';
import { t, tn } from '../lib/i18n';
import { useAuth } from '../auth/AuthProvider';
import { isActive, navFor } from '../lib/nav';
import { whenScreenReady } from '../lib/ready';
import { useSchoolKind } from '../lib/schoolKind';
import { ROLE_LABEL } from '../lib/types';
import { supabase } from '../lib/supabase';
import { LockScreen, usePhoneLock } from '../auth/PhoneLock';
import { AppStatusContext, DemoBanner } from './DemoBanner';
import { IdleWatcher } from './IdleWatcher';
import { OfflineStrip } from './OfflineStrip';
import { ErrorBoundary } from './ErrorBoundary';
import { TabBar } from './TabBar';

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
    let live = true;
    // The bell's number waits until the screen shows its content, so it never slows a screen down.
    void whenScreenReady(1500).then(() => supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null)
      .then(({ count }) => {
        if (live) setN(count ?? 0);
      }));
    return () => {
      live = false;
    };
  }, [userId, pathname]);
  return n;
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
  const lock = usePhoneLock();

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
  // Phones: after 5 minutes away, nothing is shown until Face ID, the PIN or the password (step 3).
  // The family time limit still applies under the lock.
  if (lock.locked) return <><IdleWatcher /><LockScreen cold={false} onOpen={lock.open} /></>;
  const tabs = navFor(active.role, kind);
  const many = (ctx?.memberships.length ?? 0) > 1;
  const p = ctx?.profile;
  const fullName = p ? `${p.first_name} ${p.last_name}` : '';
  const account = active.role === 'student' ? '/me' : '/more';
  const schoolName = active.school?.name ?? t('shell.ministryView');

  return (
    <div className="isolate min-h-dvh pb-28 lg:pb-0" data-shell="">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-white focus:p-3">
        {t('shell.skip')}
      </a>
      <OfflineStrip />
      <IdleWatcher />
      <header className="sh-topbar sticky top-0 z-30" data-scrolled={scrolled ? '' : undefined}>
        <div className="sh-shell-row mx-auto flex h-[60px] max-w-6xl items-center gap-2 px-5 lg:px-8">
          <Link to={account} className="inline-flex min-h-11 min-w-11 items-center no-underline hover:no-underline lg:hidden">
            <Initials name={fullName} />
            <span className="sr-only">{t('shell.account', { name: fullName })}</span>
          </Link>
          <Link to="/today" className="hidden min-h-11 items-center no-underline hover:no-underline lg:inline-flex" aria-label={t('shell.brandHome')}>
            <BrandMark />
          </Link>
          <span className="lg:hidden"><Crest school={active.school} size={24} /></span>
          <div id="sh-topbar-centre" className="sh-centre flex min-w-0 flex-1 items-center gap-2">
            <span className="sh-centre-default flex min-w-0 items-center gap-2 lg:ml-auto">
              <span className="hidden lg:inline"><Crest school={active.school} size={24} /></span>
              <span className="truncate text-subhead font-semibold" data-school-name="">{schoolName}</span>
              <span className="hidden text-caption text-ink-600 lg:inline">· {ROLE_LABEL[active.role]}</span>
            </span>
          </div>
          <Link
            to="/notifications"
            className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-ink hover:bg-fill"
            aria-label={unread ? tn('shell.alertsUnread', unread > 9 ? 10 : unread, { count: unread > 9 ? '9+' : unread }) : t('shell.alerts')}
          >
            <Bell aria-hidden="true" className="size-[22px]" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 min-w-5 rounded-full bg-danger px-1 text-center text-caption font-semibold leading-5 text-white" aria-hidden="true">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Link>
        </div>
      </header>

      <div className="sh-shell-row mx-auto flex max-w-6xl">
        <nav aria-label={t('shell.mainNav')} className="sticky top-[60px] hidden h-[calc(100dvh-60px)] w-64 shrink-0 flex-col gap-1 px-4 pb-4 pt-3 lg:flex">
          {tabs.map((tab) => {
            const on = isActive(tab.to, location.pathname);
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={() =>
                  `flex min-h-12 items-center gap-3 rounded-2xl border-[1.5px] px-3 font-semibold no-underline hover:no-underline ${
                    on ? 'sh-chunky border-line text-ink' : 'border-transparent text-ink-600 hover:bg-white hover:text-ink'
                  }`
                }
                aria-current={on ? 'page' : undefined}
              >
                <span aria-hidden="true" className={`grid size-9 place-items-center rounded-xl ${on ? 'bg-ink text-page' : 'bg-fill text-ink'}`}>
                  <tab.icon className="size-5" />
                </span>
                {tab.label}
              </NavLink>
            );
          })}
          <div className="mt-auto space-y-1 border-t border-line pt-4">
            <Link to={account} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-ink no-underline hover:bg-white hover:no-underline">
              <Initials name={fullName} /> <span className="min-w-0 truncate font-semibold">{fullName}</span>
            </Link>
            {many && (
              <Link to="/switch-role" className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-ink no-underline hover:bg-white hover:no-underline">
                <Repeat aria-hidden="true" className="size-5" /> {t('shell.switchRole')}
              </Link>
            )}
            <button type="button" onClick={() => signOut('user')} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-ink hover:bg-white">
              <LogOut aria-hidden="true" className="size-5" /> {t('shell.signOut')}
            </button>
          </div>
        </nav>

        <main id="main" className="relative z-[1] min-w-0 flex-1 px-5 pb-8 lg:px-8">
          <AppStatusContext.Provider value={ctx?.app ?? null}>
            <DemoBanner />
          </AppStatusContext.Provider>
          <ErrorBoundary resetKey={location.pathname}>
            <div key={location.pathname} className="sh-page" data-dir={dir}>
              <Outlet />
            </div>
          </ErrorBoundary>
        </main>
      </div>

      <TabBar tabs={tabs} activeIndex={tabs.findIndex((tab) => isActive(tab.to, location.pathname))} />
    </div>
  );
}
