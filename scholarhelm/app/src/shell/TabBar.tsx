// The phone tab bar (at most 5 tabs): frosted like iOS with a hairline on
// top, the active tab in the green accent (V14) with a whisper of it behind
// its icon (V16). Computers use the side bar.
import { NavLink } from 'react-router';
import type { NavItem } from '../lib/nav';
import { t } from '../lib/i18n';

export function TabBar({ tabs, activeIndex }: { tabs: NavItem[]; activeIndex: number }) {
  return (
    <nav aria-label={t('shell.mainNav')} className="sh-tabbar fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex max-w-xl px-2 pt-1.5">
        {tabs.map((tab, i) => {
          const on = i === activeIndex;
          return (
            <li key={tab.to} className="flex-1">
              <NavLink
                to={tab.to}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-[3px] rounded-control text-footnote tracking-[0.01em] no-underline hover:no-underline ${
                  on ? 'font-semibold text-accent' : 'text-ink-600'
                }`}
              >
                <span aria-hidden="true" className="sh-tab-icon">
                  <tab.icon className="size-[26px]" strokeWidth={on ? 2 : 1.75} />
                </span>
                {tab.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
