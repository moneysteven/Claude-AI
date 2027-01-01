import { describe, expect, it } from 'vitest';
import { filterPath, type PathRow } from './PathWatchlist';
import { groupCharges } from '../fees/Fees';

const row = (id: string, band: PathRow['band'], class_id: string): PathRow =>
  ({ student_id: id, name: id, class_id, class: class_id, percent: band === 'below' ? 80 : 87, days: 20, missed: 3, band });

describe('PATH watchlist filters', () => {
  const rows = [row('a', 'below', 'c1'), row('b', 'approaching', 'c1'), row('c', 'below', 'c2')];
  it('by band', () => expect(filterPath(rows, 'below', '').map((r) => r.student_id)).toEqual(['a', 'c']));
  it('by class', () => expect(filterPath(rows, 'all', 'c1').map((r) => r.student_id)).toEqual(['a', 'b']));
  it('both', () => expect(filterPath(rows, 'approaching', 'c2')).toEqual([]));
});

describe('fee kinds', () => {
  it('groups charges in a fixed order and leaves out empty kinds', () => {
    const g = groupCharges([
      { id: '1', name: 'Exam', amount_jmd: 1, due_on: null, category: 'exam' },
      { id: '2', name: 'Aux', amount_jmd: 1, due_on: null, category: 'auxiliary' },
      { id: '3', name: 'Old', amount_jmd: 1, due_on: null },
    ]);
    expect(g.map((x) => x.category)).toEqual(['auxiliary', 'exam', 'other']);
  });
});
