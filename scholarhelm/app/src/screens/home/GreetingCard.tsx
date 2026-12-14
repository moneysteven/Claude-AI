// The greeting at the top of the parent and student home screens: the day
// and date, "Good afternoon, name", and how many things need attention.
// Plain and centred (owner, 14 December 2026: neutral, like X).
import type { ReactNode } from 'react';
import { greeting } from '../../lib/format';

export function GreetingCard({ name, dateLine, needs }: { name: string; dateLine?: ReactNode; needs: number | null }) {
  return (
    <div className="sh-hero relative mb-6 px-2 pb-2 pt-4 text-center text-ink">
      {dateLine && <p className="text-subhead font-medium text-ink-600">{dateLine}</p>}
      <h1 id="page-title" tabIndex={-1} className="mt-1 text-title font-extrabold tracking-tight">
        {greeting()}, {name}
      </h1>
      {needs != null && (
        <p className="mt-1 text-body text-ink-600">
          {needs === 0 ? 'Nothing needs you right now' : needs === 1 ? '1 thing needs your attention' : `${needs} things need your attention`}
        </p>
      )}
    </div>
  );
}
