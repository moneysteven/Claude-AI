// Step 4c: the WhatsApp message for a set-up code carries the first name,
// the code, the set-up address and the last day, and nothing else about
// the person.
import { describe, expect, it } from 'vitest';
import { whatsAppText } from '../screens/people/Codes';

describe('set-up code by WhatsApp', () => {
  const base = { ok: true, code: 'ABCDE-23456', expires_at: '2026-12-23T15:00:00Z' };
  it('codes › WhatsApp message has the first name and code, no surname or email', () => {
    const text = whatsAppText({ ...base, name: 'Opal Demofamily', kind: 'parent', login: 'opal@example.test', phone: '8765550101' }, 'DHS');
    expect(text).toContain('Hello Opal,');
    expect(text).toContain('ABCDE-23456');
    expect(text).toContain('/set-up');
    expect(text).toContain('Wednesday 23 December 2026');
    expect(text).not.toContain('Demofamily');
    expect(text).not.toContain('opal@example.test');
    expect(text).not.toContain('8765550101');
  });
  it('codes › a student message names the school code, not the student number', () => {
    const text = whatsAppText({ ...base, name: 'Kemar Demofamily', kind: 'student', student_number: 'DHS-0001' }, 'DHS');
    expect(text).toContain('school code DHS');
    expect(text).not.toContain('DHS-0001');
    expect(text).not.toContain('Demofamily');
  });
});
