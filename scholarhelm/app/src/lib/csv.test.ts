import { describe, expect, it } from 'vitest';
import { guardCell, parseCsv, rowsToPeople, toCsvLine } from './csv';

describe('csv', () => {
  it('csv › export guard neutralises formula cells', () => {
    for (const bad of ['=SUM(A1:A2)', '+1876', '-2+3', '@cmd', '\t=1', '\r=1']) expect(guardCell(bad)).toBe(`'${bad}`);
    for (const ok of ['Brown', '1 Blue', 'DHS-0001', "O'Neil", '', ' =1']) expect(guardCell(ok)).toBe(ok);
    expect(guardCell(null)).toBe('');
    expect(guardCell(-5)).toBe("'-5");
    expect(toCsvLine(['=HYPERLINK("x")', 'a,b', 'plain'])).toBe(`"'=HYPERLINK(""x"")","a,b",plain`);
  });

  it('csv › reads quoted cells, tabs and headings', () => {
    expect(parseCsv('﻿a,"b, c","d ""e"""\r\n\r\n1,2,3\n')).toEqual([['a', 'b, c', 'd "e"'], ['1', '2', '3']]);
    expect(parseCsv('First name\tLast name\nAnn\tLee')).toEqual([['First name', 'Last name'], ['Ann', 'Lee']]);
    const { people, unknown } = rowsToPeople(parseCsv('Kind,First name,Surname,Class,Student number,Shoe size\nstudent,Ann,Lee,1 Blue,DPS-0101,4\n'));
    expect(people).toEqual([{ kind: 'student', first_name: 'Ann', last_name: 'Lee', class: '1 Blue', student_number: 'DPS-0101' }]);
    expect(unknown).toEqual(['Shoe size']);
  });
});
