// Stage 2, Checkpoint 3 (Friday 1 January 2027): alert choices and quiet hours. The same rules as the
// database (public.alert_category, public.in_quiet_hours, public.my_alert_count in migration
// 20270101000400): an alert is Attendance, Grades, Homework, Urgent or Other; Urgent always comes through;
// in quiet hours only Urgent alerts count. Web push stays off for launch, so these choices shape the
// in-app alerts list and the bell.
export type AlertCategory = 'attendance' | 'grades' | 'homework' | 'urgent' | 'other';

export interface AlertPrefs {
  attendance: boolean;
  grades: boolean;
  homework: boolean;
  quiet_hours: boolean;
  quiet_start: string; // "21:00"
  quiet_end: string; // "06:00"
}

export const DEFAULT_PREFS: AlertPrefs = { attendance: true, grades: true, homework: true, quiet_hours: false, quiet_start: '21:00', quiet_end: '06:00' };

export function alertCategory(kind: string): AlertCategory {
  if (['emergency', 'sos', 'security_alert', 'urgent_notice'].includes(kind) || kind.startsWith('emergency')) return 'urgent';
  if (kind.startsWith('attendance') || kind.startsWith('absence') || kind.startsWith('late')) return 'attendance';
  if (['marks_released', 'progress_report', 'term_report', 'sba_stage_done'].includes(kind)) return 'grades';
  if (kind.startsWith('homework')) return 'homework';
  return 'other';
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Is "HH:MM" inside the quiet window? An overnight window (21:00 to 06:00) wraps midnight. */
export function inQuietHours(at: string, start: string, end: string): boolean {
  const a = minutes(at), s = minutes(start), e = minutes(end);
  return s < e ? a >= s && a < e : a >= s || a < e;
}

/** The time now in Jamaica as "HH:MM". */
export function jamaicaClock(now: Date = new Date()): string {
  return now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Jamaica' });
}

/** Does this alert show in the list with these choices? (Urgent and Other always do.) */
export function wanted(kind: string, prefs: AlertPrefs): boolean {
  const c = alertCategory(kind);
  return c === 'urgent' || c === 'other' || prefs[c];
}
