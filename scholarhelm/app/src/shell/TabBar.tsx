// The phone tab bar (at most 5 tabs), Checkpoint 2 of the owner's final
// locked design prompt: a floating Liquid Glass pill above the home
// indicator, thin outline icons over small labels, the active tab in a soft
// translucent emerald capsule with its label emerald and bold, the others
// grey. A light haptic on each tab change. Computers use the side bar.
// (The tab sets are unchanged for now; parents move to Home, Map, Progress,
// Notes in later checkpoints, with their screens.)
import { NavLink } from 'react-router';
import type { NavItem } from '../lib/nav';
import { t } from '../lib/i18n';
import { tap } from '../lib/haptics';

export function TabBar({ tabs, activeIndex }: { tabs: NavItem[]; activeIndex: number }) {
  return (
    <nav aria-label={t('shell.mainNav')} className="sh-dock-wrap fixed inset-x-0 bottom-0 z-30 lg:hidden">
      <ul className="sh-tabbar sh-dock sh-glass mx-auto flex">
        {tabs.map((tab, i) => {
          const on = i === activeIndex;
          return (
            <li key={tab.to} className="min-w-0 flex-1">
              <NavLink
                to={tab.to}
                aria-current={on ? 'page' : undefined}
                onClick={() => { if (!on) void tap('tab'); }}
                className={`sh-dock-tab flex min-h-[56px] flex-col items-center justify-center gap-[3px] text-footnote no-underline hover:no-underline ${
                  on ? 'font-semibold text-accent' : 'font-medium text-ink-600'
                }`}
              >
                <span aria-hidden="true" className="sh-tab-icon">
                  <tab.icon className="size-[24px]" strokeWidth={1.75} />
                </span>
                <span className="max-w-full truncate px-0.5 text-center">{tab.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
