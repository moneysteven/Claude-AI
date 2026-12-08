// The compact greeting card at the top of the parent and student home
// screens, as in the original demo: the day and date, "Good afternoon,
// name", and how many things need attention, on a blue sky with a slim
// strip of hills drawn in code (no photo to download).
import type { ReactNode } from 'react';
import { greeting } from '../../lib/format';

export function GreetingCard({ name, dateLine, needs }: { name: string; dateLine?: ReactNode; needs: number | null }) {
  return (
    <div className="sh-hero relative mb-6 overflow-hidden rounded-sheet px-5 pb-8 pt-4 text-white shadow-card">
      {dateLine && <p className="text-caption font-semibold uppercase tracking-wide text-white/90">{dateLine}</p>}
      <h1 id="page-title" tabIndex={-1} className="mt-1 text-title font-extrabold tracking-tight">
        {greeting()}, {name}
      </h1>
      {needs != null && (
        <p className="mt-1 text-body font-medium">
          {needs === 0 ? 'Nothing needs you right now' : needs === 1 ? '1 thing needs your attention' : `${needs} things need your attention`}
        </p>
      )}
      <svg aria-hidden="true" viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-6 w-full">
        <path d="M0 24 C70 8 120 14 190 20 C250 26 300 6 400 14 V40 H0 Z" fill="#6d9a83" />
        <path d="M0 32 C80 22 140 30 210 30 C270 30 320 22 400 28 V40 H0 Z" fill="#3f6f55" />
      </svg>
    </div>
  );
}
