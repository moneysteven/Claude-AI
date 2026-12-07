// Taps made with no signal are kept on the phone and sent when the
// signal returns. Each item carries its own client_event_id, so the
// server ignores a repeat if an item is sent twice.
import { supabase } from './supabase';

export interface OutboxItem {
  id: string;              // the client_event_id
  fn: string;              // server function name
  args: Record<string, unknown>;
  label: string;           // what the driver sees in "waiting to send"
  queuedAt: number;
}

const KEY = 'scholarhelm-outbox';
type Listener = (items: OutboxItem[]) => void;
const listeners = new Set<Listener>();
let flushing = false;

export function readOutbox(): OutboxItem[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as OutboxItem[];
  } catch {
    return [];
  }
}

function write(items: OutboxItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked: items stay in memory only for this page */
  }
  listeners.forEach((l) => l(items));
}

export function subscribeOutbox(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Errors that will never succeed on retry (the server refused it). */
export function isPermanent(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error?.code && /^PT4\d\d$/.test(error.code) && error.code !== 'PT429');
}

/** Sends now if possible; otherwise keeps it for later. Returns true when the server accepted it. */
export async function send(item: Omit<OutboxItem, 'queuedAt'>): Promise<{ sent: boolean; error?: string }> {
  const full: OutboxItem = { ...item, queuedAt: Date.now() };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    write([...readOutbox(), full]);
    return { sent: false };
  }
  const { error } = await supabase.rpc(item.fn, item.args);
  if (!error) return { sent: true };
  if (isPermanent(error)) return { sent: false, error: error.message };
  write([...readOutbox(), full]);
  return { sent: false };
}

/** Tries everything waiting, oldest first. Keeps what still fails. */
export async function flushOutbox(): Promise<void> {
  if (flushing || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  flushing = true;
  try {
    const left: OutboxItem[] = [];
    for (const item of readOutbox()) {
      const { error } = await supabase.rpc(item.fn, item.args);
      if (error && !isPermanent(error)) left.push(item);
    }
    write(left);
  } finally {
    flushing = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flushOutbox());
  window.setInterval(() => void flushOutbox(), 30_000);
}
