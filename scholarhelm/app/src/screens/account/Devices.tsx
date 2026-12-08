// Every place this account is signed in, with a way to end each one.
import { useState } from 'react';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { Alert, Badge, Button, Card, Dialog, Loadable, PageHeader } from '../../design/v2';
import { useAuth } from '../../auth/AuthProvider';
import { relativeTime } from '../../lib/format';

/** "Just now" reads "just now" in the middle of a sentence. */
const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0]!.toLowerCase() + t.slice(1) : t);
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';

interface SessionRow {
  session_id: string;
  signed_in_at: string;
  last_active_at: string | null;
  device: string | null;
  ip: string | null;
  mfa: boolean;
  is_this_device: boolean;
}

/** Turns a browser's long "user agent" into words like "Chrome on Android". */
export function describeDevice(ua: string | null): string {
  if (!ua) return 'Unknown device';
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iOS/i.test(ua) ? 'iPhone or iPad' : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : null;
  if (browser && os) return `${browser} on ${os}`;
  return browser ?? os ?? 'Other device';
}

export default function Devices() {
  const { signOut } = useAuth();
  const state = useRpc<SessionRow[]>('list_my_sessions');
  const [error, setError] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function end(id: string) {
    setBusy(id);
    const { error: e } = await supabase.rpc('end_my_session', { p_session_id: id });
    setBusy(null);
    if (e) setError(friendlyError(e));
    else state.reload();
  }

  return (
    <>
      <PageHeader title="Where you're signed in" subtitle="If you see a place you don't recognise, sign it out and change your password." />
      {error && <div className="mb-4"><Alert tone="error" title="Not done">{error}</Alert></div>}
      <Loadable state={state}>
        {(rows) => (
          <Card>
            <ul className="divide-y divide-rule">
              {rows.map((r) => (
                <li key={r.session_id} className="flex flex-wrap items-center gap-4 py-4">
                  <MonitorSmartphone aria-hidden="true" className="size-5 text-fg-2" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {describeDevice(r.device)} {r.is_this_device && <Badge kind="approved">This device</Badge>}
                    </p>
                    <p className="text-sec text-fg-2">
                      Signed in {lower(relativeTime(r.signed_in_at))}
                      {r.last_active_at ? ` · last used ${lower(relativeTime(r.last_active_at))}` : ''}
                      {r.mfa ? ' · with code' : ''}
                    </p>
                  </div>
                  {!r.is_this_device && (
                    <Button variant="secondary" busy={busy === r.session_id} onClick={() => end(r.session_id)}>Sign out</Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Loadable>
      <div className="mt-4">
        <Button variant="danger" icon={LogOut} onClick={() => setConfirmAll(true)}>Sign out everywhere</Button>
      </div>
      <Dialog open={confirmAll} title="Sign out everywhere?" onClose={() => setConfirmAll(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmAll(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => signOut('everywhere')}>Sign out everywhere</Button>
          </>
        }>
        <p>Every phone and computer using your account will be signed out, including this one.</p>
      </Dialog>
    </>
  );
}
