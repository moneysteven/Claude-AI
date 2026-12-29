import { describe, expect, it } from 'vitest';
import { activeSchoolName } from './schoolName';

const school = (name: string) => ({ school: { id: 'x', name, short_code: 'X', parish: 'st_andrew', is_demo: true, dpo_name: null, dpo_email: null, dpo_phone: null } });

describe('activeSchoolName', () => {
  it('shows the school the person belongs to, whatever kind it is', () => {
    expect(activeSchoolName(school('Demo Primary School'), 'Ministry view')).toBe('Demo Primary School');
    expect(activeSchoolName(school('Demo High School'), 'Ministry view')).toBe('Demo High School');
  });
  it('never turns a primary school into a high school', () => {
    expect(activeSchoolName(school('Demo Primary School'), 'Ministry view')).not.toMatch(/High/);
  });
  it('falls back to the Ministry label when there is no one school', () => {
    expect(activeSchoolName({ school: null }, 'Ministry view')).toBe('Ministry view');
    expect(activeSchoolName(null, 'Ministry view')).toBe('Ministry view');
    expect(activeSchoolName(school('   '), 'Ministry view')).toBe('Ministry view');
  });
});
