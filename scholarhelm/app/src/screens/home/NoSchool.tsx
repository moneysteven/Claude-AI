// A day with no school (owner's all-in-one prompt, Stage 1 Checkpoint 1, item 2; 31 December 2026):
// the calm hero on the student, teacher and admin Home, and the note on the Register. The words come
// from the one shared term state (lib/termState.ts), so every screen says the same thing: "No school
// today", why (the weekend, the holiday's name, between terms) and when school is back. Never a live
// class, never a register to take, never a grade word or grade colour.
import type { ReactNode } from 'react';
import { CalendarDays } from 'lucide-react';
import { Hero, HeroButton } from '../../design/bold';
import { t } from '../../lib/i18n';
import { noSchoolWords, type TermState } from '../../lib/termState';

export function NoSchoolHero({ day, aside, children }: { day: TermState; aside?: ReactNode; children?: ReactNode }) {
  const w = noSchoolWords(day);
  if (!w) return null;
  return (
    <Hero title={w.headline} label={w.why} aside={aside}>
      <p className="sh-display mb-1 mt-4 text-large" data-no-school="">{w.headline}</p>
      {w.back && <p className="sh-hero-sub mb-6 text-subhead" data-back-on="">{w.back}</p>}
      {children ?? <HeroButton to="/calendar" icon={CalendarDays}>{t('term.seeCalendar')}</HeroButton>}
    </Hero>
  );
}

/** The Register's note on a day with no school (neutral colours, no reminder). */
export function NoSchoolNote({ day }: { day: TermState | null | undefined }) {
  const w = noSchoolWords(day);
  if (!w) return null;
  return (
    <div role="status" className="sh-chunky px-4 py-4" data-no-school="">
      <p className="text-row font-semibold text-ink">{w.headline}</p>
      <p className="text-meta text-ink-600">{[w.why, w.back].filter(Boolean).join(' · ')}</p>
      <p className="text-meta text-ink-600">{t('term.registerNoSchool')}</p>
    </div>
  );
}
