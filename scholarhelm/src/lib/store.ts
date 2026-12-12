/**
 * What people have done in the demo: forms signed, messages written, notices
 * sent, registers saved, requests made. SIMULATED: it lives in memory on this
 * device only, nothing is sent anywhere, and reloading starts again. It is
 * shared by every demo account on this device, so what one person does (a
 * teacher marks a student late) shows up for the others (the parent is told).
 * In Stage 1 each of these becomes a row in the database.
 */
import { useEffect, useState } from 'preact/hooks';
import { currentAccount } from './session';

export interface LogEntry {
  /** Which tool or screen made it, for example "early-pickup". */
  kind: string;
  title: string;
  sub: string;
  at: number;
  /** Who did it (the signed-in demo account). */
  by: string;
}

export interface ChatMessage {
  threadId: string;
  /** The demo account that wrote it. */
  from: string;
  text: string;
  time: string;
}

interface State {
  signedForms: string[];
  log: LogEntry[];
  messages: ChatMessage[];
  /** Small per-screen values: switches, choices, ticks. */
  values: Record<string, unknown>;
  /** Rows people add: homework set, notes uploaded, notices, notifications (see lib/school.ts). */
  lists: Record<string, unknown[]>;
}

const state: State = { signedForms: [], log: [], messages: [], values: {}, lists: {} };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function useStore<T>(read: (s: State) => T): T {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return read(state);
}

export function signForm(id: string): void {
  if (!state.signedForms.includes(id)) state.signedForms = [...state.signedForms, id];
  emit();
}

export function addLog(entry: Omit<LogEntry, 'at' | 'by'>): void {
  state.log = [{ ...entry, at: state.log.length + 1, by: currentAccount()?.name ?? 'Demo' }, ...state.log];
  emit();
}

/** Adds a row to a named list (newest first). */
export function pushItem<T>(list: string, item: T): void {
  state.lists = { ...state.lists, [list]: [item, ...(state.lists[list] ?? [])] };
  emit();
}

/** Changes the rows of a named list that match. */
export function updateItems<T>(list: string, match: (item: T) => boolean, change: (item: T) => T): void {
  state.lists = { ...state.lists, [list]: ((state.lists[list] ?? []) as T[]).map((x) => (match(x) ? change(x) : x)) };
  emit();
}

export function readList<T>(list: string): T[] {
  return (state.lists[list] ?? []) as T[];
}

export function useList<T>(list: string): T[] {
  return useStore((s) => (s.lists[list] ?? []) as T[]);
}

export function logFor(kind: string): LogEntry[] {
  return state.log.filter((e) => e.kind === kind);
}

export function sendMessage(m: ChatMessage): void {
  state.messages = [...state.messages, m];
  emit();
}

export function setValue(key: string, v: unknown): void {
  state.values = { ...state.values, [key]: v };
  emit();
}

export function getValue<T>(key: string, fallback: T): T {
  return key in state.values ? (state.values[key] as T) : fallback;
}

/** A persistent-for-this-visit useState, keyed so it survives moving between screens. */
export function useValue<T>(key: string, fallback: T): [T, (v: T) => void] {
  const v = useStore((s) => (key in s.values ? (s.values[key] as T) : fallback));
  return [v, (next: T) => setValue(key, next)];
}

/** Clears everything: "Start the Demo Again" in Settings, and the tests. */
export function resetStore(): void {
  state.signedForms = [];
  state.log = [];
  state.messages = [];
  state.values = {};
  state.lists = {};
  emit();
}
