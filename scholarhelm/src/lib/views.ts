/**
 * Screen view models. Every headline, chip and count is computed here from the
 * same rows the screen lists under it (S1), so a headline can never disagree
 * with its rows. Tests in tests/unit/views.test.ts check each one.
 */
import {
  AALIYAH,
  DEMO_TODAY,
  KEMAR,
  TASHANA,
  MID_TERM_ROUND,
  ROUNDS,
  arrivals,
  busLive,
  buses,
  demoClock,
  events,
  forms,
  formsToSign,
  guardianVerifications,
  guardians,
  kemarHomework,
  kemarSubjects,
  kemarTerm,
  register10B,
  routeChecks,
  schools,
  staffAwayToday,
  studentStops,
  students,
  teacherClasses,
  thursday10B,
  type Bus,
  type Mark,
} from './demo/data';
import { lessonRosters } from './demo/more';
import { guess } from '../design/tokens';
import {
  firstNameLastInitial,
  formatDayMonth,
  formatTime,
  formatWeekdayShort,
  greeting,
  jamaicaTime,
  minutesBetween,
  percent,
  plural,
  possessive,
  initials,
  jamaicaHour,
} from './format';

export type Tone = 'ok' | 'warn' | 'danger' | 'neutral';

const at = (hhmm: string, date = DEMO_TODAY) => jamaicaTime(date, hhmm);
const noon = (date: string) => jamaicaTime(date, '12:00');
const studentById = (id: string) => students.find((s) => s.id === id)!;
const schoolById = (id: string) => schools.find((s) => s.id === id)!;
const fullName = (s: { firstName: string; lastName: string }) => `${s.firstName} ${s.lastName}`;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/* ------------------------------------------------------------------ */
/* 02 Parent Today                                                      */
/* ------------------------------------------------------------------ */

export function parentToday(now = at(demoClock.parentToday)) {
  const guardian = guardians[0]!;
  const children = guardian.childIds.map((id) => {
    const s = studentById(id);
    const school = schoolById(s.schoolId);
    const arrival = arrivals[id];
    // Only a bus this parent may see for this child is ever named (the parish rule, busesForChild).
    const visible = busesForChild(id);
    const bus = arrival?.busId ? visible.find((b) => b.id === arrival.busId) : undefined;
    const lesson = s.formId === 'form-10b' ? thursday10B.find((p) => now >= at(p.start) && now < at(p.end)) : undefined;
    const homeBus = visible[0];
    const rows: Array<{ icon: 'clock' | 'book' | 'bus'; parts: Array<{ text: string; strong?: boolean }> }> = [];
    if (arrival) {
      rows.push({
        icon: 'clock',
        parts: [{ text: 'Arrived ' }, { text: formatTime(at(arrival.time)), strong: true }, { text: bus ? ` on ${bus.label}` : '' }],
      });
    }
    if (lesson) rows.push({ icon: 'book', parts: [{ text: `Now: ${lesson.subject} until ${formatTime(at(lesson.end))}` }] });
    if (homeBus) rows.push({ icon: 'bus', parts: [{ text: `Bus home leaves at ${formatTime(at(homeBus.homeLeaves))}` }] });
    return {
      id,
      firstName: s.firstName,
      initials: initials(fullName(s)),
      line: `Grade ${s.grade} · ${school.shortName}`,
      status: arrival ? { tone: 'ok' as Tone, label: 'At school' } : { tone: 'neutral' as Tone, label: 'Not in yet' },
      rows,
    };
  });

  const needsYou = formsToSign
    .filter((f) => guardian.childIds.includes(f.childId))
    .map((f) => {
      const child = studentById(f.childId);
      return {
        id: f.id,
        title: `${possessive(child.firstName)} ${f.title}`,
        sub: `Sign by ${formatDayMonth(noon(f.signBy))}`,
        action: 'Review and Sign',
      };
    });

  const comingUp = events
    .filter((e) => e.childIds.some((c) => guardian.childIds.includes(c)) && e.date > DEMO_TODAY)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3)
    .map((e) => ({
      id: e.id,
      title: e.title,
      sub: `${formatDayMonth(noon(e.date))} · ${e.childIds
        .filter((c) => guardian.childIds.includes(c))
        .map((c) => studentById(c).firstName)
        .join(' and ')}`,
    }));

  return {
    eyebrow: formatDayMonth(now).toUpperCase(),
    title: `${greeting(now)}, ${guardian.firstName}`,
    userInitials: initials(`${guardian.firstName} ${guardian.lastName}`),
    children,
    needsYou,
    comingUp,
  };
}

/* ------------------------------------------------------------------ */
/* 03 Child detail                                                      */
/* ------------------------------------------------------------------ */

export function attendanceFrom(days: Mark[]) {
  const present = days.filter((d) => d === 'P' || d === 'L').length;
  const late = days.filter((d) => d === 'L').length;
  return { present, late, total: days.length, percent: percent(present, days.length) };
}

export function childDetail(childId = KEMAR) {
  const s = studentById(childId);
  const school = schoolById(s.schoolId);
  const attendance = attendanceFrom(kemarTerm);
  const roundAverages = ROUNDS.map((_, i) => avg(kemarSubjects.map((sub) => sub.marks[i]!)));
  const current = Math.round(roundAverages.at(-1)!);
  const midTerm = Math.round(roundAverages[MID_TERM_ROUND]!);
  const change = current - midTerm;
  const subjects = kemarSubjects.map((sub) => {
    const mark = sub.marks.at(-1)!;
    const needsAttention = mark < guess.needsAttentionBelow;
    return { id: sub.id, name: sub.name, teacher: sub.teacher, mark, needsAttention };
  });
  return {
    back: 'Children',
    name: fullName(s),
    line: `Grade ${s.grade} · ${s.className} · ${school.name}`,
    attendance: { ...attendance, caption: `${attendance.present} of ${plural(attendance.total, 'day')} this term` },
    average: {
      value: current,
      series: roundAverages.map((v, i) => ({ label: ROUNDS[i]!, value: Math.round(v * 10) / 10 })),
      caption:
        change === 0 ? 'Same as mid-term' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)} since mid-term`,
    },
    subjects,
    subjectsShown: subjects.slice(0, 3),
    subjectsAll: `All ${subjects.length}`,
    homework: kemarHomework.map((h) => ({
      id: h.id,
      title: `${h.title} · ${h.subject}`,
      sub: `Due ${formatDayMonth(noon(h.due))}`,
      status: h.status,
      tone: (h.status === 'Late' ? 'warn' : h.status === 'Marked' || h.status === 'Handed in' ? 'ok' : 'neutral') as Tone,
    })),
  };
}

/* ------------------------------------------------------------------ */
/* 04 Bus                                                               */
/* ------------------------------------------------------------------ */

/**
 * Which buses a parent may see for one child (owner's rule, 11 December 2026):
 * only the bus the child rides, only if it belongs to the child's school, and only
 * if every stop on its route is in that school's parish. A child at a Westmoreland
 * school never sees a St. Andrew bus, and the other way round, and no parent ever
 * sees another school's buses.
 *
 * Stage 0 applies this rule to the demo data on the phone (SIMULATED). From Stage 1
 * the database applies the same rule (RLS), so other buses never reach the phone.
 */
export function busesForChild(
  childId: string,
  allBuses: readonly Bus[] = buses,
  links: Readonly<Record<string, { busId: string; stopId: string }>> = studentStops,
): Bus[] {
  const child = studentById(childId);
  const school = schoolById(child.schoolId);
  const link = links[childId];
  if (!link) return [];
  return allBuses.filter(
    (b) => b.id === link.busId && b.schoolId === school.id && b.morningStops.length > 0 && b.morningStops.every((s) => s.parish === school.parish),
  );
}

/** What the Bus tab says when there is no bus to show for a child. */
export function busEmptyLine(childId: string): string {
  const child = studentById(childId);
  const school = schoolById(child.schoolId);
  return studentStops[childId]
    ? `${possessive(child.firstName)} bus isn’t shown yet. The school is checking that every stop on its route is in ${school.parish}.`
    : `${child.firstName} is not on a school bus route.`;
}

/** The Bus tab for one child, or null when the parish rule leaves no bus to show. */
export function busView(childId = KEMAR, now = at(demoClock.bus)) {
  const child = studentById(childId);
  const school = schoolById(child.schoolId);
  const bus = busesForChild(childId)[0];
  if (!bus) return null;
  const link = studentStops[childId]!;
  const live = busLive[bus.id]!;
  const myIndex = bus.morningStops.findIndex((s) => s.id === link.stopId);
  const myStop = bus.morningStops[myIndex]!;
  const lastIndex = bus.morningStops.length - 1;
  const eta = at(live.etaNextStop);
  const lateBy = minutesBetween(at(myStop.time), eta);
  const onTime = lateBy <= guess.busOnTimeMinutes;
  const stops = bus.morningStops.map((s, i) => ({
    id: s.id,
    name: s.name,
    time: formatTime(at(s.time)),
    state: (i <= live.passedIndex ? 'passed' : i === myIndex ? 'mine' : 'ahead') as 'passed' | 'mine' | 'ahead',
    sub: i === myIndex ? `${child.firstName} gets on here` : i === lastIndex ? s.parish : undefined,
  }));
  return {
    bus: bus.label,
    run: 'Morning run',
    onlySchoolChip: `Only ${possessive(child.firstName)} school`,
    schoolLabel: school.shortName,
    myStopLabel: `${possessive(child.firstName)} stop`,
    status: onTime ? { tone: 'ok' as Tone, label: 'On time' } : { tone: 'warn' as Tone, label: `${plural(lateBy, 'min')} late` },
    updated: `Updated ${formatTime(at(live.at))}`,
    etaMinutes: minutesBetween(now, eta),
    etaLine: `to ${myStop.name}, ${possessive(child.firstName)} stop`,
    stops,
    parish: school.parish,
    map: { stops: bus.morningStops, via: bus.via ?? [], bus: { x: live.x, y: live.y }, myStopId: myStop.id },
  };
}

/* ------------------------------------------------------------------ */
/* 05 Teacher register                                                  */
/* ------------------------------------------------------------------ */

export function registerRows(formId = 'form-10b') {
  return students
    .filter((s) => s.formId === formId)
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
    .map((s) => ({ id: s.id, name: fullName(s), initials: initials(fullName(s)), mark: register10B[s.id] ?? ('P' as Mark) }));
}

export function registerCounts(marks: Mark[]) {
  const present = marks.filter((m) => m === 'P').length;
  const late = marks.filter((m) => m === 'L').length;
  const absent = marks.filter((m) => m === 'A').length;
  const told = late + absent;
  return {
    present,
    late,
    absent,
    told,
    caption:
      told === 0
        ? 'No parents need to be told'
        : `Parents of the ${told === 1 ? '1 late or absent student' : `${told} late or absent students`} will be told`,
    toast: `Register saved. ${told === 0 ? 'No parents need to be told.' : `${plural(told, 'parent')} will be told.`}`,
  };
}

export function registerView(now = at(demoClock.register), classId = 'form-10b') {
  const form = forms.find((f) => f.id === classId) ?? forms.find((f) => f.id === 'form-10b')!;
  const session = jamaicaHour(now) < 12 ? 'MORNING' : 'AFTERNOON';
  if (form.id !== 'form-10b') {
    // A lesson register (Mathematics) for another class: a short demo list, everyone present to start.
    const c = teacherClasses.find((t) => t.id === form.id)!;
    const period = c.sub.split(' · ')[1] ?? '';
    return {
      eyebrow: `${formatDayMonth(now).toUpperCase()} · ${period.toUpperCase()}`,
      title: `${form.name} Mathematics`,
      classLabel: form.name,
      classes: teacherClasses,
      rows: (lessonRosters[form.id] ?? []).map((name) => ({ id: `${form.id}-${name}`, name, initials: initials(name), mark: 'P' as Mark })),
      note: 'Demo list: 6 invented students',
    };
  }
  return {
    eyebrow: `${formatDayMonth(now).toUpperCase()} · ${session}`,
    title: `Form ${form.name}`,
    classLabel: form.name,
    classes: teacherClasses,
    rows: registerRows(form.id),
    note: null as string | null,
  };
}

/* ------------------------------------------------------------------ */
/* 06 Admin Today                                                       */
/* ------------------------------------------------------------------ */

export function adminToday(now = at(demoClock.adminToday)) {
  const school = schools[0]!;
  const schoolForms = forms.filter((f) => f.schoolId === school.id);
  const students10B = registerRows('form-10b');
  const totalStudents = schoolForms.reduce((n, f) => n + f.size, 0);
  // Thursday (today) uses the real register rows for 10B; other forms use their saved totals.
  const absentToday = schoolForms.reduce(
    (n, f) => n + (f.id === 'form-10b' ? students10B.filter((r) => r.mark === 'A').length : f.absentByDay[3]),
    0,
  );
  const presentToday = totalStudents - absentToday;
  const registersTaken = schoolForms.filter((f) => f.registerTaken).length;
  const weekDates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'];
  const week = weekDates.map((d, i) => {
    const absent = i === 3 ? absentToday : schoolForms.reduce((n, f) => n + f.absentByDay[i]!, 0);
    const present = totalStudents - absent;
    return { label: formatWeekdayShort(noon(d)), date: d, present, total: totalStudents, value: (present / totalStudents) * 100, today: d === DEMO_TODAY };
  });

  const schoolBuses = buses.filter((b) => b.schoolId === school.id);
  const onTime = schoolBuses.filter((b) => {
    if (!b.arrivedSchoolAt) return false;
    const due = b.morningStops.at(-1)!.time;
    return minutesBetween(at(due), at(b.arrivedSchoolAt)) <= guess.busOnTimeMinutes;
  }).length;

  const uncovered = staffAwayToday.flatMap((s) => s.lessons.filter((l) => !l.coveredBy).map((l) => ({ ...l, teacher: s.name })));

  const needsYou = [
    ...uncovered.map((l) => ({
      id: `cover-${l.form}-${l.period}`,
      icon: 'clock' as const,
      tone: 'warn' as Tone,
      title: `Cover Period ${l.period}, ${l.form} ${l.subject}`,
      sub: `${l.teacher} is away today`,
    })),
    ...guardianVerifications.map((g) => ({
      id: `verify-${g.guardian}`,
      icon: 'shield' as const,
      tone: 'neutral' as Tone,
      title: 'Verify a guardian',
      sub: `${firstNameLastInitial(g.guardian)} for ${firstNameLastInitial(g.student)}`,
    })),
    ...routeChecks
      .filter((r) => !r.crossParishApproved && r.stopParishes.some((p) => p !== r.schoolParish))
      .map((r) => {
        const outside = r.stopParishes.filter((p) => p !== r.schoolParish).length;
        return {
          id: `route-${r.routeName}`,
          icon: 'map-pin' as const,
          tone: 'neutral' as Tone,
          title: `${r.routeName} needs a parish check`,
          sub: `${outside === 1 ? '1 stop is' : `${outside} stops are`} outside ${r.schoolParish}`,
        };
      }),
  ];

  return {
    eyebrow: formatDayMonth(now).toUpperCase(),
    title: school.name,
    line: `${school.parish} · ${plural(totalStudents, 'student')} · ${plural(schoolForms.length, 'form')}`,
    attendance: {
      percent: percent(presentToday, totalStudents),
      present: presentToday,
      total: totalStudents,
      line: `${presentToday} of ${totalStudents} present`,
      registers:
        registersTaken === schoolForms.length
          ? `All ${schoolForms.length} registers taken`
          : `${registersTaken} of ${plural(schoolForms.length, 'register')} taken`,
      week,
    },
    buses: { onTime, total: schoolBuses.length, value: `${onTime} of ${schoolBuses.length}`, caption: 'on time' },
    staff: {
      away: staffAwayToday.length,
      caption: uncovered.length === 0 ? 'All lessons covered' : `${plural(uncovered.length, 'lesson')} ${uncovered.length === 1 ? 'needs' : 'need'} cover`,
    },
    needsYou,
  };
}

export const demoChildren = { KEMAR, AALIYAH, TASHANA };
