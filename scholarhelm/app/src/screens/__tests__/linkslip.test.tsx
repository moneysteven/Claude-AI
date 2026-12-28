// Checkpoint 6 (owner, 28 December 2026): the school admin's printed parent link slip for one
// student. The server answer is faked (no network); the database's own checks (who may ask, the
// audit row) are pgTAP test 34.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { readFileSync } from 'node:fs';
import path from 'node:path';

afterEach(() => cleanup());

const calls = vi.hoisted(() => ({ list: [] as { fn: string; args: unknown }[], answer: null as unknown, error: null as unknown }));
vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: async (fn: string, args: unknown) => { calls.list.push({ fn, args }); return { data: calls.answer, error: calls.error }; } },
  friendlyError: () => 'You are not allowed to do that.',
}));

import LinkSlip from '../people/LinkSlip';
import { allowedPaths } from '../../lib/nav';

const SLIP = { student_id: 'kid-1', school: 'First Test Primary', first_name: 'Ana', last_name: 'Smith', class: 'K2', code: 'SH-8K4M-92QX-7P' };
const STEPS = "Open ScholarHelm JA, go to My Children, tap + Add child, scan this code and confirm your child's date of birth. Keep this slip private.";

async function openSlip(student = 'kid-1') {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const print = vi.fn();
  window.print = print;
  render(<MemoryRouter initialEntries={[`/people/link-slip?student=${student}`]}><LinkSlip /></MemoryRouter>);
  await act(async () => { await vi.advanceTimersByTimeAsync(600); });
  return print;
}

describe('Parent link slip (Checkpoint 6)', () => {
  it('asks the server for one student, shows the slip and opens the print dialog', async () => {
    calls.list = []; calls.answer = SLIP; calls.error = null;
    const print = await openSlip();
    expect(calls.list).toEqual([{ fn: 'admin_student_link_slip', args: { p_student: 'kid-1' } }]);
    const slip = screen.getByRole('region', { name: 'Parent link slip' });
    expect(slip.textContent).toContain('First Test Primary');
    expect(slip.textContent).toContain('Ana Smith');
    expect(slip.textContent).toContain('K2');
    expect(slip.textContent).toContain('SH-8K4M-92QX-7P');
    expect(slip.textContent).toContain(STEPS);
    expect(print).toHaveBeenCalledTimes(1);
    // Printing again asks the server again, so every print request is checked and logged.
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(calls.list).toHaveLength(2);
    expect(print).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
  it('never shows a date of birth, and nothing is downloaded', async () => {
    calls.list = []; calls.answer = { ...SLIP, date_of_birth: '2019-03-03' }; calls.error = null;
    await openSlip();
    const slip = screen.getByRole('region', { name: 'Parent link slip' });
    expect(slip.textContent).not.toMatch(/2019|born|Date of birth:/);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(screen.queryByRole('button', { name: /download|export|csv|spreadsheet/i })).toBeNull();
    vi.useRealTimers();
  });
  it('a refusal shows the error and no slip, and the print dialog does not open', async () => {
    calls.list = []; calls.answer = null; calls.error = { code: 'PT403', message: 'not_allowed' };
    const print = await openSlip();
    expect(screen.queryByRole('region', { name: 'Parent link slip' })).toBeNull();
    expect(screen.getByText('You are not allowed to do that.')).toBeTruthy();
    expect(print).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
  it('only the school admin can open the slip page', () => {
    expect(allowedPaths('school_admin')).toContain('/people/link-slip');
    for (const role of ['parent', 'student', 'teacher', 'ministry_viewer'] as const) expect(allowedPaths(role)).not.toContain('/people/link-slip');
  });
  it('one student per slip: the page takes one student and there is no class batch', () => {
    const src = readFileSync(path.resolve(__dirname, '../people/LinkSlip.tsx'), 'utf8');
    expect(src).toContain("params.get('student')");
    const code = src.replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/p_class|class_id|students\.map|download|Blob|createObjectURL/);
  });
});
