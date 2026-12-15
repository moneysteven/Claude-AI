// ScholarHelm JA - `pin` Edge Function: the phone PIN (step 3).
// Contract: docs/API.md, "Phone PIN (Edge Function pin)".
//
//   set       (person's token)  register this phone's device key and a PIN
//   challenge (no token)        a one-time challenge for unlocking
//   unlock    (no token)        PIN + device signature -> the wrapping key
//   remove    (person's token)  forget the PIN of this phone (or all)
//
// The PIN is kept only as a scrypt hash with a random 256-bit wrapping
// key, in a table the browser cannot reach. Wrong PINs are counted per
// phone with growing waits; the fifth deletes the key and ends the sign-in.
import { bearer, fromB64, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { pinProblem } from '../_shared/pinrules.ts';
import { checkPin, hashPin } from '../_shared/slowhash.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NONCE = /^[0-9a-f]{64}$/;
const KEY = /^[A-Za-z0-9+/=_-]{80,400}$/;
const SIG = /^[A-Za-z0-9+/=_-]{40,200}$/;

/** Checks an ECDSA P-256 / SHA-256 signature (WebCrypto's format) made by the phone's device key. */
async function signedBy(publicKey: string, signature: string, message: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey('spki', fromB64(publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64(signature), new TextEncoder().encode(message));
  } catch {
    return false;
  }
}

export const setMessage = (publicKey: string) => `scholarhelm-pin-set\n${publicKey}`;
export const unlockMessage = (device: string, nonce: string) => `scholarhelm-pin-unlock\n${device}\n${nonce}`;

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const body = await readJson(req);
  if (!body) return reply(req, 400, { error: 'invalid_input' });

  switch (body.action) {
    case 'set': {
      const token = bearer(req);
      if (!token) return reply(req, 401, { error: 'not_signed_in' });
      // Signed in, a fresh sign-in (staff: the authenticator code), at most 10 a day.
      const begin = await rpc<{ user_id: string; session_id: string }>('pin_begin', {}, token);
      if (!begin.ok || !begin.data) {
        const code = begin.code ?? 'error';
        return reply(req, begin.status === 401 || code === 'JWT expired' ? 401 : begin.status, { error: code });
      }
      const problem = pinProblem(body.pin);
      if (problem) return reply(req, 400, { error: problem === 'easy' ? 'easy_pin' : 'invalid_input' });
      const publicKey = String(body.public_key ?? '');
      const signature = String(body.signature ?? '');
      if (!KEY.test(publicKey) || !SIG.test(signature) || !(await signedBy(publicKey, signature, setMessage(publicKey)))) {
        return reply(req, 400, { error: 'bad_device' });
      }
      const label = typeof body.label === 'string' ? body.label.slice(0, 120) : null;
      const saved = await rpc<{ device_id: string; wrapping_key: string }>('pin_save', {
        p_user: begin.data.user_id, p_session: begin.data.session_id, p_public_key: publicKey,
        p_pin_hash: await hashPin(body.pin as string), p_label: label,
      }, 'service');
      if (!saved.ok || !saved.data) return reply(req, saved.status === 401 ? 401 : 500, { error: saved.code ?? 'error' });
      return reply(req, 200, saved.data);
    }

    case 'challenge': {
      const device = String(body.device_id ?? '');
      if (!UUID.test(device)) return reply(req, 400, { error: 'invalid_input' });
      const ch = await rpc<{ nonce?: string; error?: string; wait_seconds?: number }>('pin_challenge', { p_device: device }, 'service');
      if (!ch.ok || !ch.data) return reply(req, 500, { error: 'error' });
      if (ch.data.error === 'wait') return reply(req, 429, { error: 'wait', wait_seconds: ch.data.wait_seconds });
      if (ch.data.error) return reply(req, 404, { error: 'pin_not_set' });
      return reply(req, 200, { nonce: ch.data.nonce });
    }

    case 'unlock': {
      const device = String(body.device_id ?? '');
      const nonce = String(body.nonce ?? '');
      const signature = String(body.signature ?? '');
      if (!UUID.test(device) || !NONCE.test(nonce) || !SIG.test(signature)) return reply(req, 400, { error: 'invalid_input' });
      const found = await rpc<{ public_key: string; pin_hash: string } | null>('pin_lookup', { p_device: device }, 'service');
      if (!found.ok) return reply(req, 500, { error: 'error' });
      if (!found.data) return reply(req, 404, { error: 'pin_not_set' });
      const deviceOk = await signedBy(found.data.public_key, signature, unlockMessage(device, nonce));
      // The slow hash runs only for the real phone (its signature), so a
      // stranger cannot make the server burn CPU.
      const pinOk = deviceOk && pinProblem(body.pin) !== 'format' && (await checkPin(body.pin as string, found.data.pin_hash));
      const fin = await rpc<{ ok?: boolean; error?: string; wrapping_key?: string; tries_left?: number; wait_seconds?: number }>(
        'pin_finish', { p_device: device, p_nonce: nonce, p_ok: pinOk, p_device_ok: deviceOk }, 'service');
      if (!fin.ok || !fin.data) return reply(req, 500, { error: 'error' });
      if (fin.data.error === 'challenge_expired') return reply(req, 409, { error: 'challenge_expired' });
      if (fin.data.ok) return reply(req, 200, { wrapping_key: fin.data.wrapping_key });
      if (fin.data.error === 'pin_reset') return reply(req, 401, { error: 'pin_reset', tries_left: 0 });
      // A wrong device key is not a PIN try (see migration 20261215000600).
      if (fin.data.error === 'bad_device') return reply(req, 401, { error: 'bad_device' });
      return reply(req, 401, {
        error: deviceOk ? 'pin_wrong' : 'bad_device',
        tries_left: fin.data.tries_left, wait_seconds: fin.data.wait_seconds,
      });
    }

    case 'remove': {
      const token = bearer(req);
      if (!token) return reply(req, 401, { error: 'not_signed_in' });
      const r = await rpc<number>('pin_remove', { p_all: body.all === true }, token);
      if (!r.ok) return reply(req, r.status, { error: r.code });
      return reply(req, 200, { removed: r.data });
    }

    default:
      return reply(req, 400, { error: 'invalid_input' });
  }
}

Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
