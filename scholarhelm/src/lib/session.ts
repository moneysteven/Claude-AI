/**
 * Who is signed in, for the demo build.
 *
 * SIMULATED: the demo build has no server, so signing in picks one of the
 * invented accounts below with one tap. No PIN, password or code is ever shown
 * or stored. The session lives in memory only: reloading the page signs out.
 * Real sign-in (Apple, Google, email and phone one-time codes, school ID)
 * needs the app's server and comes in Stage 1.
 */
import { useEffect, useState } from 'preact/hooks';

export type Role = 'parent' | 'student' | 'teacher' | 'admin' | 'driver';

export interface Account {
  id: string;
  role: Role;
  name: string;
  /** Shown under the name in the account picker. */
  sub: string;
  /** Where the app opens for this account. */
  home: string;
}

export const DEMO_ACCOUNTS: Account[] = [
  { id: 'acct-parent', role: 'parent', name: 'Andrea Campbell', sub: 'Parent of Kemar (Demo High) and Aaliyah (Demo Primary)', home: '#/s/parent-today' },
  { id: 'acct-student', role: 'student', name: 'Kemar Campbell', sub: 'Student, Form 10B, Demo High', home: '#/s/student-today' },
  { id: 'acct-teacher', role: 'teacher', name: 'Mr. Reid', sub: 'Form teacher of 10B and Mathematics teacher, Demo High', home: '#/s/teacher-register' },
  { id: 'acct-admin', role: 'admin', name: 'Mrs. Chambers', sub: 'Principal, Demo High', home: '#/s/admin-today' },
  { id: 'acct-driver', role: 'driver', name: 'Mr. Whyte', sub: 'Driver, Bus 12, Demo High', home: '#/s/driver' },
];

export const ROLE_LABEL: Record<Role, string> = {
  parent: 'Parent',
  student: 'Student',
  teacher: 'Teacher',
  admin: 'School admin',
  driver: 'Bus driver',
};

let current: Account | null = null;
const listeners = new Set<() => void>();

export function currentAccount(): Account | null {
  return current;
}

/** The account to show for a role when a screen is opened without signing in (screenshots, the design page). */
export function accountFor(role: Role): Account {
  return current?.role === role ? current : DEMO_ACCOUNTS.find((a) => a.role === role)!;
}

export function signIn(id: string): Account {
  const a = DEMO_ACCOUNTS.find((x) => x.id === id);
  if (!a) throw new Error(`No demo account ${id}`);
  current = a;
  listeners.forEach((l) => l());
  return a;
}

export function signOut(): void {
  current = null;
  listeners.forEach((l) => l());
}

export function useSession(): Account | null {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return current;
}
