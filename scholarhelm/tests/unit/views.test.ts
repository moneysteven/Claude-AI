/**
 * Every headline on the six screens is worked out from the demo rows, never typed in.
 * These tests pin the numbers the mockups show, so a change to the rows that breaks
 * a headline is caught here rather than on a screen.
 */
import { describe, expect, it } from 'vitest';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { adminToday, busEmptyLine, busView, busesForChild, childDetail, parentToday, registerCounts, registerRows, registerView } from '../../src/lib/views';
import { AALIYAH, KEMAR, TASHANA, buses, schools, students, studentStops, type Bus } from '../../src/lib/demo/data';
import { ParentBus } from '../../src/screens/ParentBus';
import { childCount, childPercent, demoSchoolTotals, ministryAttendance, ministryOverview, ministrySafety, ministryTransport } from '../../src/lib/demo/ministry';
import { guess } from '../../src/design/tokens';

describe('02 Parent Today', () => {
  const v = parentToday();
  it('greets the demo parent on Thursday 10 December', () => {
    expect(v.eyebrow).toBe('THURSDAY 10 DECEMBER');
    expect(v.title).toBe('Good morning, Andrea');
    expect(v.userInitials).toBe('AC');
  });
  it('shows two children, both at school', () => {
    expect(v.children.map((c) => c.firstName)).toEqual(['Kemar', 'Aaliyah']);
    expect(v.children[0]!.status.label).toBe('At school');
    expect(v.children[1]!.status.label).toBe('At school');
  });
  it('builds Kemar’s rows from his arrival, the lesson now and his bus home', () => {
    const text = v.children[0]!.rows.map((r) => r.parts.map((p) => p.text).join(''));
    expect(text).toEqual(['Arrived 7:42 am on Bus 12', 'Now: Mathematics until 11:35 am', 'Bus home leaves at 3:15 pm']);
  });
  it('asks for one signature, due Friday 11 December', () => {
    expect(v.needsYou).toHaveLength(1);
    expect(v.needsYou[0]!.title).toBe('Kemar’s field trip form');
    expect(v.needsYou[0]!.sub).toBe('Sign by Friday 11 December');
  });
  it('lists only events after today', () => {
    expect(v.comingUp.length).toBeGreaterThan(0);
    expect(v.comingUp.length).toBeLessThanOrEqual(3);
  });
});

describe('03 Child detail', () => {
  const v = childDetail();
  it('counts 48 of 50 days present (late counts as present)', () => {
    expect(v.attendance.present).toBe(48);
    expect(v.attendance.total).toBe(50);
    expect(v.attendance.percent).toBe(96);
    expect(v.attendance.caption).toBe('48 of 50 days this term');
  });
  it('works out the average from the subject marks', () => {
    expect(v.average.value).toBe(78);
    expect(v.average.caption).toBe('Up 3 since mid-term');
    expect(v.average.series).toHaveLength(5);
  });
  it('shows three subjects and links to all nine', () => {
    expect(v.subjectsShown).toHaveLength(3);
    expect(v.subjectsAll).toBe('All 9');
  });
  it('flags a subject below the GUESS threshold', () => {
    for (const s of v.subjects) expect(s.needsAttention).toBe(s.mark < guess.needsAttentionBelow);
  });
});

describe('04 Bus', () => {
  const v = busView()!;
  it('says Bus 12 is on time, six minutes from Kemar’s stop', () => {
    expect(v.bus).toBe('Bus 12');
    expect(v.status.label).toBe('On time');
    expect(v.etaMinutes).toBe(6);
    expect(v.etaLine).toBe('to Palm Avenue, Kemar’s stop');
    expect(v.updated).toBe('Updated 7:08 am');
  });
  it('marks stops before the bus as passed and Kemar’s as his', () => {
    const states = v.stops.map((s) => s.state);
    expect(states[0]).toBe('passed');
    expect(states.filter((s) => s === 'mine')).toHaveLength(1);
    expect(v.stops.find((s) => s.state === 'mine')!.sub).toBe('Kemar gets on here');
  });
});

describe('Bus parish rule: a parent sees only their child’s bus, in their school’s parish', () => {
  const parishOf = (schoolId: string) => schools.find((s) => s.id === schoolId)!.parish;
  const schoolOf = (childId: string) => students.find((s) => s.id === childId)!.schoolId;

  it('has buses in two parishes in the demo data, so the rule is really tested', () => {
    const parishes = new Set(buses.map((b) => parishOf(b.schoolId)));
    expect(parishes).toEqual(new Set(['St. Andrew', 'Westmoreland']));
  });

  it('shows Kemar (St. Andrew) only Bus 12, never a Westmoreland bus', () => {
    const seen = busesForChild(KEMAR);
    expect(seen.map((b) => b.label)).toEqual(['Bus 12']);
    for (const b of seen) for (const stop of b.morningStops) expect(stop.parish).toBe('St. Andrew');
  });

  it('shows Tashana (Westmoreland) only Bus 3, never a St. Andrew bus', () => {
    const seen = busesForChild(TASHANA);
    expect(seen.map((b) => b.label)).toEqual(['Bus 3']);
    for (const b of seen) for (const stop of b.morningStops) expect(stop.parish).toBe('Westmoreland');
    const v = busView(TASHANA)!;
    expect(v.bus).toBe('Bus 3');
    expect(v.schoolLabel).toBe('Demo Westmoreland');
    expect(v.etaLine).toBe('to River Lane, Tashana’s stop');
    expect(v.map.stops.every((s) => s.parish === 'Westmoreland')).toBe(true);
  });

  it('never shows any child a bus from another school or another parish', () => {
    for (const child of students) {
      for (const b of busesForChild(child.id)) {
        expect(b.schoolId).toBe(schoolOf(child.id));
        expect(b.morningStops.every((s) => s.parish === parishOf(child.schoolId))).toBe(true);
      }
    }
  });

  it('hides the child’s own bus if any stop is outside the school’s parish', () => {
    const bus12 = buses.find((b) => b.id === 'bus-12')!;
    const crossing: Bus = { ...bus12, morningStops: bus12.morningStops.map((s, i) => (i === 0 ? { ...s, parish: 'St. Catherine' } : s)) };
    expect(busesForChild(KEMAR, [crossing])).toEqual([]);
    expect(busEmptyLine(KEMAR)).toBe('Kemar’s bus isn’t shown yet. The school is checking that every stop on its route is in St. Andrew.');
  });

  it('hides a bus of another school even if the child is linked to it by mistake', () => {
    const bus3 = buses.find((b) => b.id === 'bus-3')!;
    expect(busesForChild(KEMAR, buses, { ...studentStops, [KEMAR]: { busId: bus3.id, stopId: 'stop-w-river' } })).toEqual([]);
  });

  it('shows no bus, and says why, for a child with no bus route', () => {
    expect(busesForChild(AALIYAH)).toEqual([]);
    expect(busView(AALIYAH)).toBeNull();
    expect(busEmptyLine(AALIYAH)).toBe('Aaliyah is not on a school bus route.');
    const html = renderToString(h(ParentBus, { childId: AALIYAH }));
    expect(html).toContain('Aaliyah is not on a school bus route.');
    expect(html).not.toContain('Bus 12');
  });

  it('only names a bus on Parent Today when the parent may see it', () => {
    const v = parentToday();
    const aaliyah = v.children.find((c) => c.firstName === 'Aaliyah')!;
    const text = aaliyah.rows.map((r) => r.parts.map((p) => p.text).join('')).join(' ');
    expect(text).not.toMatch(/Bus \d/);
  });
});

describe('05 Teacher register', () => {
  const rows = registerRows();
  it('lists the 28 students of 10B in surname order', () => {
    expect(rows).toHaveLength(28);
    const surnames = rows.map((r) => r.name.split(' ').at(-1)!);
    expect([...surnames].sort((a, b) => a.localeCompare(b))).toEqual(surnames);
  });
  it('counts 26 present, 1 late and 1 absent from the marks', () => {
    const c = registerCounts(rows.map((r) => r.mark));
    expect([c.present, c.late, c.absent]).toEqual([26, 1, 1]);
    expect(c.caption).toBe('Parents of the 2 late or absent students will be told');
    expect(c.toast).toBe('Register saved. 2 parents will be told.');
  });
  it('uses the right plural for one and none', () => {
    expect(registerCounts(['P', 'A']).caption).toBe('Parents of the 1 late or absent student will be told');
    expect(registerCounts(['P', 'A']).toast).toBe('Register saved. 1 parent will be told.');
    expect(registerCounts(['P', 'P']).caption).toBe('No parents need to be told');
  });
  it('heads the register with the date and session', () => {
    const v = registerView();
    expect(v.eyebrow).toBe('THURSDAY 10 DECEMBER · MORNING');
    expect(v.title).toBe('Form 10B');
  });
});

describe('06 Admin Today', () => {
  const v = adminToday();
  it('adds up 412 students and 387 present from the forms', () => {
    expect(v.attendance.total).toBe(412);
    expect(v.attendance.present).toBe(387);
    expect(v.attendance.percent).toBe(94);
    expect(v.attendance.line).toBe('387 of 412 present');
    expect(v.attendance.registers).toBe('All 14 registers taken');
    expect(v.line).toBe('St. Andrew · 412 students · 14 forms');
  });
  it('shows four days of the week with today last', () => {
    expect(v.attendance.week.map((d) => d.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu']);
    expect(v.attendance.week.at(-1)!.today).toBe(true);
    for (const d of v.attendance.week) expect(d.present).toBeLessThanOrEqual(d.total);
  });
  it('counts buses on time and staff away', () => {
    expect(v.buses.value).toBe('2 of 2');
    expect(v.staff.away).toBe(2);
    expect(v.staff.caption).toBe('1 lesson needs cover');
  });
  it('lists three things that need the admin', () => {
    expect(v.needsYou.map((n) => n.title)).toEqual(['Cover Period 4, 10A Spanish', 'Verify a guardian', 'Route 2 needs a parish check']);
    expect(v.needsYou[0]!.sub).toBe('Ms. Morgan is away today');
    expect(v.needsYou[1]!.sub).toBe('Kerry-Ann B. for Kemar C.');
    expect(v.needsYou[2]!.sub).toBe('1 stop is outside St. Andrew');
  });
});

describe('Ministry viewer (proposal, demo totals only)', () => {
  it('takes Demo High School’s totals from the same rows as Admin Today', () => {
    const high = demoSchoolTotals().find((s) => s.name === 'Demo High School')!;
    const admin = adminToday();
    expect(high.children).toBe(admin.attendance.total);
    expect(high.presentByDay[3]).toBe(admin.attendance.present);
  });
  it('adds the three demo schools to 966 children', () => {
    const o = ministryOverview();
    expect(o.line).toBe('3 demo schools · 966 children · totals only');
    expect(o.chronic.caption).toContain('GUESS');
  });
  it('never shows a count under the suppression threshold', () => {
    expect(guess.suppressBelow).toBe(5);
    expect(childCount(0)).toBe('fewer than 5');
    expect(childCount(3)).toBe('fewer than 5');
    expect(childCount(4)).toBe('fewer than 5');
    expect(childCount(5)).toBe('5');
    expect(childPercent(2, 4)).toBe('fewer than 5 children');
    expect(childPercent(45, 50)).toBe('90.0%');
  });
  it('suppresses small early-pickup counts per school', () => {
    const s = ministrySafety();
    for (const row of s.earlyBySchool) expect(row.value === 'fewer than 5' || Number(row.value) >= 5).toBe(true);
  });
  it('carries no names, ids or phone numbers in its output', () => {
    const out = JSON.stringify([ministryOverview(), ministryAttendance(), ministryTransport(), ministrySafety()]);
    for (const banned of ['Kemar', 'Campbell', 'Andrea', 'Kerry-Ann', 'stu-', 'gdn-', '876']) expect(out).not.toContain(banned);
  });
  it('totals the transport figures from the schools', () => {
    const t = ministryTransport();
    expect(t.delaysTotal).toBe(t.delays.reduce((n, d) => n + d.count, 0));
    expect(t.failing).toBe(1);
    expect(t.failingLine).toBe('1 route has a stop outside its school’s parish');
  });
});
