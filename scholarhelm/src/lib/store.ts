/**
 * What the person has done in the demo: forms signed, messages written,
 * notices sent, registers saved, requests made. SIMULATED: it lives in memory
 * on this device only, nothing is sent anywhere, and reloading starts again.
 * In Stage 1 each of these becomes a row in the database.
 */
import { useEffect, useState } from 'preact/hooks';

export interface LogEntry {
  /** Which tool or screen made it, for example "early-pickup". */
  kind: string;
  title: string;
  sub: string;
  at: number;
}

export interface ChatMessage {
  threadId: string;
  from: 'me' | 'them';
  text: string;
  time: string;
}

interface State {
  signedForms: string[];
  log: LogEntry[];
  messages: ChatMessage[];
  /** Small per-screen values: switches, choices, ticks. */
  values: Record<string, unknown>;
}

const state: State = { signedForms: [], log: [], messages: [], values: {} };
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

export function addLog(entry: Omit<LogEntry, 'at'>): void {
  state.log = [{ ...entry, at: state.log.length + 1 }, ...state.log];
  emit();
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

/** Clears everything, for signing out. */
export function resetStore(): void {
  state.signedForms = [];
  state.log = [];
  state.messages = [];
  state.values = {};
  emit();
}
