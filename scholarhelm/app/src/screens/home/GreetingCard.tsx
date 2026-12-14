// The greeting at the top of the parent and student home screens: the day
// and date, "Good afternoon, name", and how many things need attention.
// Plain and centred (owner, 14 December 2026: neutral, like X).
import type { ReactNode } from 'react';
import { greeting } from '../../lib/format';

export function GreetingCard({ name, dateLine, needs }: { name: string; dateLine?: ReactNode; needs: number | null }) {
  return (
    <div className="sh-hero relative mb-8 px-2 pt-6 text-center text-ink">
      {dateLine && <p className="text-meta text-ink-600">{dateLine}</p>}
      <h1 id="page-title" tabIndex={-1} className="sh-display mt-1 text-large">
        {greeting()}, {name}
      </h1>
      {needs != null && (
        <p className="mt-1 text-meta text-ink-600">
          {needs === 0 ? 'Nothing needs you right now' : needs === 1 ? '1 thing needs your attention' : `${needs} things need your attention`}
        </p>
      )}
    </div>
  );
}
