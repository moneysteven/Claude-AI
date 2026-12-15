// ScholarHelm JA - `unlock` Edge Function: open the app with Face ID,
// Touch ID, fingerprint or the phone's own screen lock (sign-in v2, step B).
// Contract: docs/API.md, "Unlock (Edge Function unlock)".
//
//   register  (person's token)  store this device's passkey public key; returns the wrapping key once
//   challenge (no token)        a one-time challenge for this device
//   unlock    (no token)        a checked WebAuthn assertion -> the wrapping key
//   remove    (person's token)  turn unlock off on this device (or every device)
//
// The wrapping key is kept only on the server, in a table the browser
// cannot reach. The app keeps its saved sign-in encrypted with it, so
// the saved sign-in opens only after the phone has checked the person.
// No face or fingerprint data is stored or sent: the phone only signs.
import { bearer, env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { hexBytes, verifyAssertion } from '../_shared/webauthn.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NONCE = /^[0-9a-f]{64}$/;
const KEY = /^[A-Za-z0-9+/=]{80,400}$/;
const B64URL = (min: number, max: number) => new RegExp(`^[A-Za-z0-9_-]{${min},${max}}$`);
const CRED = B64URL(16, 1400);

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const body = await readJson(req);
  if (!body) return reply(req, 400, { error: 'invalid_input' });

  switch (body.action) {
    case 'register': {
      const token = bearer(req);
      if (!token) return reply(req, 401, { error: 'not_signed_in' });
      const begin = await rpc<{ user_id: string; session_id: string }>('unlock_begin', {}, token);
      if (!begin.ok || !begin.data) {
        const code = begin.code ?? 'error';
        return reply(req, begin.status === 401 || code === 'JWT expired' ? 401 : begin.status, { error: code });
      }
      const credentialId = String(body.credential_id ?? '');
      const publicKey = String(body.public_key ?? '');
      const alg = Number(body.alg);
      if (!CRED.test(credentialId) || !KEY.test(publicKey) || (alg !== -7 && alg !== -257)) {
        return reply(req, 400, { error: 'invalid_input' });
      }
      // The key must be one WebCrypto can read.
      try {
        await crypto.subtle.importKey('spki', Uint8Array.from(atob(publicKey), (c) => c.charCodeAt(0)),
          alg === -7 ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      } catch {
        return reply(req, 400, { error: 'bad_key' });
      }
      const label = typeof body.label === 'string' ? body.label.slice(0, 120) : null;
      const saved = await rpc<{ device_id: string; wrapping_key: string }>('unlock_save', {
        p_user: begin.data.user_id, p_session: begin.data.session_id, p_credential_id: credentialId,
        p_public_key: publicKey, p_alg: alg, p_label: label,
      }, 'service');
      if (!saved.ok || !saved.data) return reply(req, saved.status === 401 ? 401 : 500, { error: saved.code ?? 'error' });
      return reply(req, 200, saved.data);
    }

    case 'challenge': {
      const device = String(body.device_id ?? '');
      if (!UUID.test(device)) return reply(req, 400, { error: 'invalid_input' });
      const ch = await rpc<{ nonce?: string; credential_id?: string; error?: string; wait_seconds?: number }>(
        'unlock_challenge', { p_device: device }, 'service');
      if (!ch.ok || !ch.data) return reply(req, 500, { error: 'error' });
      if (ch.data.error === 'wait') return reply(req, 429, { error: 'wait', wait_seconds: ch.data.wait_seconds });
      if (ch.data.error) return reply(req, 404, { error: 'unlock_off' });
      return reply(req, 200, { nonce: ch.data.nonce, credential_id: ch.data.credential_id });
    }

    case 'unlock': {
      const device = String(body.device_id ?? '');
      const nonce = String(body.nonce ?? '');
      const a = {
        credentialId: String(body.credential_id ?? ''),
        authenticatorData: String(body.authenticator_data ?? ''),
        clientDataJSON: String(body.client_data_json ?? ''),
        signature: String(body.signature ?? ''),
      };
      if (!UUID.test(device) || !NONCE.test(nonce) || !CRED.test(a.credentialId) || !B64URL(50, 4000).test(a.authenticatorData)
          || !B64URL(40, 4000).test(a.clientDataJSON) || !B64URL(40, 800).test(a.signature)) {
        return reply(req, 400, { error: 'invalid_input' });
      }
      const found = await rpc<{ public_key: string; credential_id: string; alg: number } | null>('unlock_lookup', { p_device: device }, 'service');
      if (!found.ok) return reply(req, 500, { error: 'error' });
      if (!found.data) return reply(req, 404, { error: 'unlock_off' });
      const origins = env('APP_ORIGINS').split(',').map((s) => s.trim()).filter(Boolean);
      const verdict = await verifyAssertion(a, {
        challenge: hexBytes(nonce), origins, publicKey: found.data.public_key, alg: found.data.alg, credentialId: found.data.credential_id,
      });
      const fin = await rpc<{ ok?: boolean; error?: string; wrapping_key?: string; wait_seconds?: number }>(
        'unlock_finish', { p_device: device, p_nonce: nonce, p_ok: verdict.ok }, 'service');
      if (!fin.ok || !fin.data) return reply(req, 500, { error: 'error' });
      if (fin.data.error === 'challenge_expired') return reply(req, 409, { error: 'challenge_expired' });
      if (fin.data.ok) return reply(req, 200, { wrapping_key: fin.data.wrapping_key });
      if (fin.data.error === 'unlock_off') return reply(req, 401, { error: 'unlock_off' });
      return reply(req, 401, { error: 'not_verified', wait_seconds: fin.data.wait_seconds });
    }

    case 'remove': {
      const token = bearer(req);
      if (!token) return reply(req, 401, { error: 'not_signed_in' });
      const r = await rpc<number>('unlock_remove', { p_all: body.all === true }, token);
      if (!r.ok) return reply(req, r.status, { error: r.code });
      return reply(req, 200, { removed: r.data });
    }

    default:
      return reply(req, 400, { error: 'invalid_input' });
  }
}

Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
