// The life pass (owner, 28 December 2026: "it just needs a little more life ... It's bald").
// Which light the sky band at the top of Home shows, by the time in Jamaica: warm morning
// sun, a crisp midday sky, soft afternoon amber, and dusk (deep night in Dark Mode).
export type DayPart = 'morning' | 'midday' | 'afternoon' | 'evening';

export function dayPart(minutes: number): DayPart {
  if (minutes >= 5 * 60 && minutes < 11 * 60) return 'morning';
  if (minutes >= 11 * 60 && minutes < 14 * 60) return 'midday';
  if (minutes >= 14 * 60 && minutes < 17 * 60 + 30) return 'afternoon';
  return 'evening';
}
