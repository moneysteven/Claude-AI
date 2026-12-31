// Today's term state for the school (lib/termState.ts), from the phone's own date in Jamaica,
// as the parent's Home reads it (public.family_day). Kept apart from termState.ts so the wording
// can be unit tested without the server client.
import { todayJm } from './format';
import type { TermState } from './termState';
import { useRpc } from './useRpc';

export function useTermState(school: string | null | undefined, date: string = todayJm()) {
  return useRpc<TermState>(school ? 'school_day' : null, { p_school: school ?? '', p_date: date });
}
