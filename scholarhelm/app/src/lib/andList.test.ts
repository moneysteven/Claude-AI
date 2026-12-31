import { describe, expect, it } from 'vitest';
import { andList, andListOfLine } from './andList';

describe('andList (Stage 1 Checkpoint 1, item 5)', () => {
  it('one name is just the name', () => {
    expect(andList(['Shanique'])).toBe('Shanique');
  });
  it('two names are joined by a single &', () => {
    expect(andList(['Shanique', 'Jaden'])).toBe('Shanique & Jaden');
  });
  it('three names: commas, then a single & before the last (no comma before &)', () => {
    expect(andList(['Shanique', 'Jaden', 'Tia'])).toBe('Shanique, Jaden & Tia');
    expect(`Parent of ${andList(['Shanique', 'Jaden', 'Tia'])}`).toBe('Parent of Shanique, Jaden & Tia');
  });
  it('never more than one &', () => {
    const out = andList(['A', 'B', 'C', 'D', 'E']);
    expect(out).toBe('A, B, C, D & E');
    expect(out.split('&')).toHaveLength(2);
  });
  it('no names is empty, and blank names are left out', () => {
    expect(andList([])).toBe('');
    expect(andList(['  ', null, 'Tia', undefined])).toBe('Tia');
  });
  it('a comma-separated line from the server reads the same way', () => {
    expect(andListOfLine('Ann Brown, Tia Brown, Jaden Brown')).toBe('Ann Brown, Tia Brown & Jaden Brown');
    expect(andListOfLine('Ann Brown')).toBe('Ann Brown');
    expect(andListOfLine(null)).toBe('');
  });
});
