import { describe, it, expect } from 'vitest';
import { validateQuote, quoteEmail, MAX_FILE_BYTES } from '../src/js/form-rules.js';

const ok = {
  name: 'Pat Builder', company: 'Island Framing', phone: '508 555 0100', email: 'pat@example.com',
  handoff: 'Delivery', site_address: '12 Main St, Nantucket', needed_by: '2026-12-01', materials: '20 2x6x12 PT', file: null,
};
const today = '2026-11-28';

describe('quote validation', () => {
  it('accepts a complete request', () => {
    expect(validateQuote(ok, today)).toEqual({});
  });

  it('requires name, phone, email, delivery choice and a list', () => {
    const e = validateQuote({}, today);
    expect(Object.keys(e).sort()).toEqual(['email', 'handoff', 'materials', 'name', 'phone']);
  });

  it('needs an address only for delivery', () => {
    expect(validateQuote({ ...ok, site_address: '' }, today).site_address).toBeTruthy();
    expect(validateQuote({ ...ok, handoff: 'Pickup', site_address: '' }, today)).toEqual({});
  });

  it('checks phone length and email shape', () => {
    expect(validateQuote({ ...ok, phone: '228-2600' }, today).phone).toMatch(/area code/);
    expect(validateQuote({ ...ok, email: 'pat@' }, today).email).toBeTruthy();
  });

  it('rejects a needed-by date in the past (New York date)', () => {
    expect(validateQuote({ ...ok, needed_by: '2026-11-27' }, today).needed_by).toBeTruthy();
    expect(validateQuote({ ...ok, needed_by: '2026-11-28' }, today).needed_by).toBeUndefined();
  });

  it('accepts an attached list instead of typed materials', () => {
    const file = { name: 'takeoff.pdf', type: 'application/pdf', size: 200_000 };
    expect(validateQuote({ ...ok, materials: '', file }, today)).toEqual({});
  });

  it('only takes PDF or JPG up to 10 MB', () => {
    expect(validateQuote({ ...ok, file: { name: 'plan.png', type: 'image/png', size: 1000 } }, today).file).toMatch(/PDF or JPG/);
    expect(validateQuote({ ...ok, file: { name: 'plan.jpg', type: 'image/jpeg', size: MAX_FILE_BYTES + 1 } }, today).file).toMatch(/10 MB/);
    expect(validateQuote({ ...ok, file: { name: 'plan.JPG', type: '', size: 1000 } }, today)).toEqual({});
  });
});

describe('email fallback', () => {
  it('builds a subject and a readable body', () => {
    const { subject, body } = quoteEmail({ ...ok, file: { name: 'takeoff.pdf' } });
    expect(subject).toBe('Quote request: Pat Builder, Island Framing');
    expect(body).toContain('Materials:\n20 2x6x12 PT');
    expect(body).toContain('Attachment to add: takeoff.pdf');
  });
});
