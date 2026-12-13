// Statements signed by the server for the database entry points that take no cookie (PHASE-1-BRIEF.md §2):
//   HMAC-SHA256(CRM_DB_ASSERT_KEY, "<purpose>|<payload>|<backend pid>|<unix minute>")
// sent as bind parameters (never in SQL text). crm_log.check_assertion accepts it for 2 minutes either way, on that
// one connection only (the backend pid), so a copied statement is useless anywhere else.
import { createHmac } from 'node:crypto';

export const PURPOSES = Object.freeze([
  'signup', 'session', 'signin', 'signin_failure', 'reset', 'credentials', 'step_up', 'email_change', 'job',
  'pending', 'code_failure', 'two_step', 'reset_two_step',
]);

export function unixMinute(nowMs = Date.now()) {
  return Math.floor(nowMs / 60000);
}

// The exact message the database rebuilds in crm_log.check_assertion.
export function assertionMessage(purpose, payload, pid, minute) {
  return `${purpose}|${payload}|${pid}|${minute}`;
}

export function sign(key, purpose, payload, pid, minute) {
  return createHmac('sha256', key).update(assertionMessage(purpose, payload, pid, minute), 'utf8').digest();
}

// createAssert(key, clock) -> assertion(client, purpose, payload) -> [minute, mac]
export function createAssert(key, clock = { now: () => Date.now() }) {
  if (!Buffer.isBuffer(key) || key.length < 32) throw new Error('CRM_DB_ASSERT_KEY must be at least 32 bytes');
  return function assertion(client, purpose, payload) {
    if (!PURPOSES.includes(purpose)) throw new Error(`unknown statement purpose: ${purpose}`);
    if (typeof payload !== 'string' || payload.length === 0 || payload.length > 1024 || /[\r\n]/.test(payload)) {
      throw new Error('statement payload must be one line of text');
    }
    const pid = client && client.processID;
    if (!Number.isInteger(pid) || pid <= 0) throw new Error('statements are signed for one open connection');
    const minute = unixMinute(clock.now());
    return [minute, sign(key, purpose, payload, pid, minute)];
  };
}
