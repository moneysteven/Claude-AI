/* Where the shop's data lives. With Supabase keys in site.config.js everything
   goes there; with `demo: true` instead, everything stays in this browser, for testing.
   The public pages need just this small fetch helper. The private side uses the
   full Supabase library, for signing in, uploads and live updates. */
import { config } from '../../../site.config.js';

const { url, anonKey } = config.supabase;
export const connected = !!(url && anonKey);
export const demo = !connected && config.demo === true;
const base = url.replace(/\/+$/, '');
const headers = () => ({ apikey: anonKey, ...(anonKey.startsWith('eyJ') ? { Authorization: `Bearer ${anonKey}` } : {}) });

/* The messages the database sends back are written for customers. */
export async function rpc(fn, args = {}) {
  let res;
  try {
    res = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(args), cache: 'no-store' });
  } catch { throw new Error('The shop could not be reached. Check your connection and try again.'); }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(body?.code === 'P0001' ? body.message : 'Something went wrong. Please try again, or call PRSamuels Designz.'), { hint: body?.hint });
  return body;
}

/* Customers may add a reference picture, but nobody except the owner can open it. */
export async function sendPrivate(path, blob) {
  const res = await fetch(`${base}/storage/v1/object/references/${path}`, { method: 'POST', headers: { ...headers(), 'Content-Type': blob.type }, body: blob });
  if (!res.ok) throw new Error('The picture could not be sent.');
}
/* Trades a finished "I am human" check for a pass the database accepts once. */
export async function humanPass(token) {
  const sorry = new Error('The "I am human" check did not work. Please try it again.');
  const res = await fetch(`${base}/functions/v1/human-check`, { method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => { throw sorry; });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.pass) throw sorry;
  return body.pass;
}
