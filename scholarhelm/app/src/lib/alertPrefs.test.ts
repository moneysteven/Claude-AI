import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, alertCategory, inQuietHours, wanted } from './alertPrefs';

describe('alert choices (Stage 2, Checkpoint 3)', () => {
  it('sorts alerts the same way as the database', () => {
    expect(alertCategory('attendance_absent')).toBe('attendance');
    expect(alertCategory('absence_note_reviewed')).toBe('attendance');
    expect(alertCategory('marks_released')).toBe('grades');
    expect(alertCategory('term_report')).toBe('grades');
    expect(alertCategory('homework_graded')).toBe('homework');
    expect(alertCategory('emergency')).toBe('urgent');
    expect(alertCategory('sos')).toBe('urgent');
    expect(alertCategory('message')).toBe('other');
  });
  it('quiet hours wrap midnight', () => {
    expect(inQuietHours('22:30', '21:00', '06:00')).toBe(true);
    expect(inQuietHours('05:59', '21:00', '06:00')).toBe(true);
    expect(inQuietHours('06:00', '21:00', '06:00')).toBe(false);
    expect(inQuietHours('12:00', '21:00', '06:00')).toBe(false);
    expect(inQuietHours('13:00', '12:00', '14:00')).toBe(true);
  });
  it('urgent alerts always come through', () => {
    const off = { ...DEFAULT_PREFS, attendance: false, grades: false, homework: false };
    expect(wanted('emergency', off)).toBe(true);
    expect(wanted('attendance_absent', off)).toBe(false);
    expect(wanted('message', off)).toBe(true);
    expect(wanted('marks_released', DEFAULT_PREFS)).toBe(true);
  });
});
