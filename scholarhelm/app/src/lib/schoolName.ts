// Which school's name to show at the top of the app, in Settings and on sheets (owner, 28
// December 2026: "make sure that ... whatever school that they have selected, that's the school
// that shows. So even if it's primary school, it shouldn't show high school").
// One source for every place: the school of the membership the person is using now (their own
// account's school, from the server), never a fixed name. A Ministry viewer has no one school.
import type { Membership } from './types';

export function activeSchoolName(active: Pick<Membership, 'school'> | null | undefined, ministryLabel: string): string {
  const name = active?.school?.name?.trim();
  return name ? name : ministryLabel;
}
