import { describe, expect, it } from 'vitest';
import { waLink, waNumber } from './whatsapp';

describe('WhatsApp links', () => {
  it('turns Jamaican numbers into the international form', () => {
    expect(waNumber('+1 876-555-0101')).toBe('18765550101');
    expect(waNumber('876-555-0101')).toBe('18765550101');
    expect(waNumber('(658) 555 0101')).toBe('16585550101');
    expect(waNumber('555-0101')).toBeNull();
    expect(waNumber(null)).toBeNull();
  });
  it('links to a person with the text filled in', () => {
    expect(waLink('Hello & welcome', '+18765550101')).toBe('https://wa.me/18765550101?text=Hello%20%26%20welcome');
    expect(waLink('Hi', 'not a number')).toBeNull();
  });
  it('lets the person choose the chat or group when no number is given', () => {
    expect(waLink('School closes at noon')).toBe('https://wa.me/?text=School%20closes%20at%20noon');
  });
});
