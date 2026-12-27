// V11 Academics: SBA stages, What to study, merit points, early warning.
// The helpers are tested directly; each screen is rendered with the
// server answer faked (no network).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

afterEach(() => cleanup());
import { MemoryRouter, Route, Routes } from 'react-router';

const auth = vi.hoisted(() => ({ active: { role: 'student', school: { id: 'school-1' }, capabilities: [] } as Record<string, unknown> }));
const rpc = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));

vi.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ active: auth.active, ctx: null, signOut: vi.fn() }) }));
vi.mock('../../lib/useRpc', () => ({
  useRpc: (fn: string) => ({ data: rpc.data[fn] ?? null, error: null, loading: false, reload: vi.fn(), savedAt: null }),
}));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn(async () => ({ data: null, error: null })) }, friendlyError: () => 'error' }));

import { StageBar, currentStage, kidTitle, pointsLabel, revisedLine, stageLine, stageStates, topicsFrom } from '../academics/shared';
import Sba, { SbaGrid, classStageLine } from '../academics/Sba';
import Study from '../academics/Study';
import Merits from '../academics/Merits';
import EarlyWarning from '../academics/EarlyWarning';
import { academicRows } from '../account/More';
import { allowedPaths, NAV } from '../../lib/nav';

const stages = [
  { id: 'a', seq: 1, title: 'Plan and topic', due_on: '2026-12-04', done: true },
  { id: 'b', seq: 2, title: 'Collect information', due_on: '2027-01-11', done: false },
  { id: 'c', seq: 3, title: 'First draft', due_on: '2027-02-08', done: false },
  { id: 'd', seq: 4, title: 'Final copy', due_on: '2027-03-08', done: false },
];

describe('SBA stage words', () => {
  it('says which stage a student is on', () => {
    expect(currentStage(stages)).toBe(1);
    expect(stageLine(stages)).toBe('Stage 2 of 4: Collect information, due Monday 11 January 2027');
    expect(stageLine(stages.map((s) => ({ ...s, done: true })))).toBe('All 4 stages done');
    expect(stageLine([])).toBe('No stages set yet');
  });
  it('colours each step: done, now, late or later', () => {
    expect(stageStates(stages, '2026-12-14')).toEqual(['done', 'now', 'later', 'later']);
    expect(stageStates(stages, '2027-01-12')).toEqual(['done', 'late', 'later', 'later']);
  });
  it('draws a 4-step bar with a label', () => {
    render(<StageBar stages={stages} today="2026-12-14" />);
    const bar = screen.getByRole('img', { name: 'Stage 2 of 4' });
    expect(bar.querySelectorAll('[data-state]')).toHaveLength(4);
  });
  it('sums up a class for the teacher', () => {
    const row = { students: 10, stages: [{ seq: 1, title: 'Plan and topic', due_on: '2026-12-04', done: 8 }, { seq: 2, title: 'Collect information', due_on: '2027-01-11', done: 0 }] };
    expect(classStageLine(row)).toBe('Stage 1 of 2, Plan and topic: 8 of 10 done');
  });
});

describe('study, merits and family words', () => {
  it('reads topics one per line', () => {
    expect(topicsFrom(' Fractions \n\n Decimals\n  \nPercentages')).toEqual(['Fractions', 'Decimals', 'Percentages']);
  });
  it('counts revised topics', () => {
    expect(revisedLine(2, 5)).toBe('2 of 5 topics revised');
    expect(revisedLine(5, 5)).toBe('All 5 topics revised');
  });
  it('says points in plain words', () => {
    expect(pointsLabel(1)).toBe('1 point');
    expect(pointsLabel(3)).toBe('3 points');
  });
  it('adds the school only when children are in different schools', () => {
    const a = { name: 'Kemar', school: 'Demo High School' };
    const b = { name: 'Zaria', school: 'Demo Primary School' };
    expect(kidTitle(a, [a, { ...a, name: 'Jaheim' }])).toBe('Kemar');
    expect(kidTitle(a, [a, b])).toBe('Kemar · Demo High School');
  });
});

describe('Academics rows and routes', () => {
  it('shows each role only the rows it can use', () => {
    expect(academicRows('student').map((r) => r.to)).toEqual(['/sba', '/study', '/merits']);
    expect(academicRows('parent').map((r) => r.to)).toEqual(['/sba', '/study', '/merits']);
    expect(academicRows('teacher').map((r) => r.to)).toEqual(['/sba', '/study', '/merits', '/early-warning']);
    expect(academicRows('school_admin').map((r) => r.to)).toEqual(['/merits', '/early-warning']);
    expect(academicRows('ministry_viewer')).toEqual([]);
    expect(academicRows('teacher', true).map((r) => r.to)).not.toContain('/sba');
  });
  it('lets each role open its pages, and no one else', () => {
    expect(allowedPaths('teacher')).toEqual(expect.arrayContaining(['/sba', '/sba/:id', '/study', '/merits', '/early-warning']));
    expect(allowedPaths('parent')).not.toContain('/early-warning');
    expect(allowedPaths('student')).not.toContain('/early-warning');
    expect(allowedPaths('ministry_viewer')).not.toContain('/merits');
  });
  it('leaves the bottom tabs alone', () => {
    expect(NAV.teacher.map((n) => n.to)).toEqual(['/today', '/register', '/classes', '/messages', '/more']);
    expect(NAV.student.map((n) => n.to)).toEqual(['/today', '/timetable', '/homework', '/notices', '/me']);
  });
});

const page = (el: React.ReactNode, path = '/x', route = '/x') =>
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>);

describe('Academics screens', () => {
  beforeEach(() => {
    rpc.data = {};
  });

  it('SBA progress: the student sees the stage line and bar', () => {
    auth.active = { role: 'student', school: { id: 's' }, capabilities: [] };
    rpc.data.sba_family = [{ student_id: 'k', name: 'Kemar Demofamily', school: 'Demo High School',
      sbas: [{ id: 'x', title: 'Our school survey', subject: 'Mathematics', stages }] }];
    page(<Sba />);
    expect(screen.getByRole('heading', { level: 1, name: 'SBA progress' })).toBeInTheDocument();
    expect(screen.getByText('Stage 2 of 4: Collect information, due Monday 11 January 2027')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Stage 2 of 4' })).toBeInTheDocument();
  });

  it('SBA grid: the teacher sees students and a tick button', () => {
    auth.active = { role: 'teacher', school: { id: 's' }, capabilities: [] };
    rpc.data.sba_grid = { id: 'x', title: 'Our school survey', class: '7A', subject: 'Mathematics',
      stages: stages.map(({ done: _d, ...s }) => s), students: [{ id: 'k', name: 'Kemar Demofamily', done: [1] }, { id: 't', name: 'Tyrese Mockley', done: [] }] };
    page(<SbaGrid />, '/sba/x', '/sba/:id');
    expect(screen.getByText('Due Friday 4 December 2026 · 1 of 2 done')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Done: Kemar Demofamily' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Mark done: Tyrese Mockley' })).toBeInTheDocument();
  });

  it('What to study: the parent sees how many topics are ticked, with no tick buttons', () => {
    auth.active = { role: 'parent', school: { id: 's' }, capabilities: [] };
    rpc.data.study_family = [{ student_id: 'k', name: 'Kemar Demofamily', school: 'Demo High School',
      lists: [{ id: 'l', subject: 'Mathematics', test_on: '2026-12-18', note: null,
        topics: [{ id: '1', seq: 1, topic: 'Fractions', done: true }, { id: '2', seq: 2, topic: 'Decimals', done: false }] }] }];
    page(<Study />);
    expect(screen.getByText('Kemar has revised 1 of 2 topics')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tick|Revised/ })).toBeNull();
  });

  it('What to study: the teacher sees how many revised everything', () => {
    auth.active = { role: 'teacher', school: { id: 's' }, capabilities: [] };
    rpc.data.study_teacher = { subjects: [], lists: [{ id: 'l', class: '7A', subject: 'Mathematics', test_on: '2026-12-18', note: null,
      topics: ['Fractions', 'Decimals'], students: 10, revised_all: 3 }] };
    page(<Study />);
    expect(screen.getByText('3 of 10 students revised all 2 topics')).toBeInTheDocument();
  });

  it('Merit points: the family sees the total and the list', () => {
    auth.active = { role: 'parent', school: { id: 's' }, capabilities: [] };
    rpc.data.merits_family = [{ student_id: 'k', name: 'Kemar Demofamily', school: 'Demo High School', term: 'Christmas term', total: 5,
      items: [{ id: 'm', points: 3, reason_label: 'Excellent work', given_at: '2026-12-12T15:00:00Z', given_by: 'Marcia Democampbell' }] }];
    page(<Merits />);
    expect(screen.getByText('5 points')).toBeInTheDocument();
    expect(screen.getByText('3 points: Excellent work')).toBeInTheDocument();
  });

  it('Merit points: the admin sees totals by class', () => {
    auth.active = { role: 'school_admin', school: { id: 's' }, capabilities: [] };
    rpc.data.merit_totals_by_class = { term: 'Christmas term', classes: [{ class_id: 'c', class: '7A', students: 10, points: 20, students_with_points: 7 }] };
    page(<Merits />);
    expect(screen.getByText('7 of 10 students have points')).toBeInTheDocument();
    expect(screen.getByText('20 points')).toBeInTheDocument();
  });

  it('Early warning: shows each student with the reasons', () => {
    auth.active = { role: 'teacher', school: { id: 's' }, capabilities: [] };
    rpc.data.early_warning = { scope: 'form', term: { name: 'Christmas term', starts_on: '2026-09-07', ends_on: '2026-12-18' }, threshold: 90,
      students: [{ student_id: 't', name: 'Tyrese Mockley', class: '7A', attendance_percent: 100, subjects_down: 2,
        reasons: ['Marks down in 2 subjects: English Language 76% to 56%, Integrated Science 70% to 50%.'] }] };
    page(<EarlyWarning />);
    expect(screen.getByRole('heading', { name: 'Your form class · Christmas term' })).toBeInTheDocument();
    expect(screen.getByText('Down in 2 subjects')).toBeInTheDocument();
    expect(screen.getByText(/English Language 76% to 56%/)).toBeInTheDocument();
  });
});
