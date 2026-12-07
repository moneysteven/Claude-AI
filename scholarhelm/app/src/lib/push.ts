// Lock-screen alerts (web push). Free: the browser makers' push services
// carry them; no SMS. SWITCHED OFF until the owner creates the key pair
// (see docs/stage-6/OWNER-ANSWERS.md): the app needs only the PUBLIC key,
// in VITE_VAPID_PUBLIC_KEY. The private key stays in Supabase's secret
// store, used by the send-push Edge Function, never in the app.
import { supabase } from './supabase';

const PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? '';

/** Set up by the owner, and this browser can show lock-screen alerts. */
export function pushConfigured(): boolean {
  return /^[A-Za-z0-9_-]{80,100}$/.test(PUBLIC_KEY);
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

/** Asks the person, then saves this device. Returns a plain-words problem, or null when it worked. */
export async function turnOnPush(): Promise<string | null> {
  if (!pushConfigured()) return 'Lock-screen alerts are not set up yet.';
  if (!pushSupported()) return 'This browser cannot show lock-screen alerts. On iPhone, add the app to the Home Screen first.';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'Alerts are blocked for this app in the browser settings.';
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY) }));
  const j = sub.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
  return error ? 'This device could not be set up for alerts. Try again later.' : null;
}

export async function turnOffPush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase.rpc('remove_push_subscription', { p_endpoint: sub.endpoint }).then(() => undefined, () => undefined);
  await sub.unsubscribe();
}
