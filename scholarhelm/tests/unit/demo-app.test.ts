/**
 * The working demo (owner's request, 11 December 2026: "make everything
 * functional"): demo sign-in, the tools in each More list, form checks and
 * the in-memory store.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { TOOLS, findTool, toolsFor } from '../../src/tools/tools';
import { DEMO_ACCOUNTS, accountFor, currentAccount, signIn, signOut, type Role } from '../../src/lib/session';
import { validate } from '../../src/components/form';
import { emailError, phoneError } from '../../src/screens/SignIn';
import { addLog, getValue, resetStore, setValue, signForm, useStore } from '../../src/lib/store';
import { SCREENS } from '../../src/screens/registry';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

afterEach(() => {
  signOut();
  resetStore();
});

describe('nothing says "not built yet"', () => {
  it('no app source file has the Stage 0 placeholder text', () => {
    const src = files(join(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(`${join('src', 'design')}`));
    for (const f of src) expect(readFileSync(f, 'utf8'), f).not.toMatch(/not built yet|Stage 0 shows the design only/i);
  });
});

describe('demo accounts', () => {
  it('one account for each role, each opening on a screen that exists', () => {
    const roles: Role[] = ['parent', 'student', 'teacher', 'admin', 'driver'];
    for (const r of roles) {
      const a = accountFor(r);
      const id = a.home.replace('#/s/', '') as keyof typeof SCREENS;
      expect(SCREENS[id], a.home).toBeDefined();
    }
    expect(DEMO_ACCOUNTS).toHaveLength(roles.length);
  });

  it('signing in and out', () => {
    expect(currentAccount()).toBeNull();
    signIn('acct-teacher');
    expect(currentAccount()?.name).toBe('Mr. Reid');
    signOut();
    expect(currentAccount()).toBeNull();
  });
});

describe('More tools', () => {
  it('every tool has a unique id and at least one role', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TOOLS) expect(t.roles.length, t.id).toBeGreaterThan(0);
  });

  it('each role has its list (the counts in DECISIONS.md, decisions 4 and 5)', () => {
    expect(toolsFor('parent')).toHaveLength(16);
    expect(toolsFor('student')).toHaveLength(11);
    expect(toolsFor('teacher')).toHaveLength(19);
    expect(toolsFor('admin')).toHaveLength(25);
    expect(toolsFor('driver')).toHaveLength(0);
  });

  it('staff-only tools never reach parents or students', () => {
    const familyTools = [...toolsFor('parent'), ...toolsFor('student')].map((t) => t.id);
    for (const staffOnly of ['staff-room', 'refer', 'report-student', 'ieps', 'audit', 'fees-ledger', 'child-protection', 'guidance', 'set-work', 'roles-permissions', 'report-cards-admin', 'timetables', 'admin-messages']) expect(familyTools).not.toContain(staffOnly);
  });

  it('every tool id is used once', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('finds a tool by id', () => {
    expect(findTool('fees')?.title).toBe('Fees and receipts');
    expect(findTool('nope')).toBeUndefined();
  });
});

describe('form checks', () => {
  it('names the field that is missing', () => {
    const errors = validate(
      [
        { id: 'child', label: 'Child', type: 'select', options: ['Kemar'] },
        { id: 'note', label: 'Note', type: 'textarea' },
        { id: 'file', label: 'Photo', type: 'file' },
        { id: 'extra', label: 'Extra', type: 'text', optional: true },
      ],
      {},
    );
    expect(errors).toEqual({ child: 'Child: choose one.', note: 'Note: fill this in.', file: 'Add a photo or file.' });
  });

  it('runs the field’s own check once it is filled in', () => {
    const spec = [{ id: 'm', label: 'Mark', type: 'number' as const, check: (v: string) => (Number(v) <= 100 ? null : 'Enter a mark from 0 to 100.') }];
    expect(validate(spec, { m: '140' })).toEqual({ m: 'Enter a mark from 0 to 100.' });
    expect(validate(spec, { m: '61' })).toEqual({});
  });

  it('phone and email on Sign In', () => {
    expect(phoneError('555 0142')).toBeNull();
    expect(phoneError('555-014')).not.toBeNull();
    expect(emailError('name@school.example')).toBeNull();
    expect(emailError('not-an-email')).not.toBeNull();
  });
});

describe('the in-memory store', () => {
  it('keeps actions until it is reset ("Start the Demo Again"), and never uses browser storage', () => {
    signForm('form-field-trip');
    addLog({ kind: 'notice', title: 'Sports day moved', sub: 'Parents only' });
    setValue('driver.state', 'running');
    expect(getValue('driver.state', 'ready')).toBe('running');
    resetStore();
    expect(getValue('driver.state', 'ready')).toBe('ready');
    expect(typeof useStore).toBe('function');
    expect(readFileSync(join(root, 'src/lib/store.ts'), 'utf8')).not.toMatch(/localStorage|sessionStorage|indexedDB/);
  });
});
