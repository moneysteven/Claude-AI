// Devices signed in (owner, 15 December 2026: "lost phone"). Every phone
// and computer where this account is signed in, with its name (from the
// browser, never an internet address or place), the day it was last
// used, and a "Sign out" button. Signing a device out ends its sign-in on
// the server, forgets it as a trusted device and deletes its unlock key.
import { useState } from 'react';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { Alert, Badge, Button, Card, Dialog, Loadable, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { deviceName } from '../../lib/deviceName';
import { formatDay } from '../../lib/format';
import { t } from '../../lib/i18n';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';

interface DeviceRow {
  id: string;
  user_agent: string | null;
  signed_in_at: string;
  last_used_at: string | null;
  this_device: boolean;
  unlock: boolean;
}

/** The older name, kept for the screens that still use it. */
export const describeDevice = deviceName;

/** The most devices the server lists (migration 20261229000400). */
export const DEVICE_LIMIT = 50;

export function DevicesSignedIn() {
  const { signOut } = useAuth();
  const state = useRpc<DeviceRow[]>('my_devices');
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<DeviceRow | 'all' | null>(null);
  const [busy, setBusy] = useState(false);

  async function signOutDevice(row: DeviceRow) {
    if (row.this_device) {
      setBusy(true);
      await signOut('user');
      return;
    }
    setBusy(true);
    const { error: e } = await supabase.rpc('sign_out_device', { p_session: row.id });
    setBusy(false);
    setConfirm(null);
    if (e) setError(friendlyError(e));
    else state.reload();
  }

  return (
    <Card title={t('devices.title')}>
      <p className="mb-2 text-ink-600">{t('devices.intro')}</p>
      {error && <div className="mb-4"><Alert tone="error" title={t('devices.notDone')}>{error}</Alert></div>}
      <Loadable state={state}>
        {(rows) => (
          <ul className="divide-y divide-line" aria-label={t('devices.title')}>
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <MonitorSmartphone aria-hidden="true" className="size-6 shrink-0 text-ink-600" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {deviceName(r.user_agent)} {r.this_device && <Badge kind="approved">{t('devices.thisDevice')}</Badge>}
                  </p>
                  <p className="text-caption text-ink-600">
                    {t('devices.lastUsed', { day: formatDay(r.last_used_at ?? r.signed_in_at) })}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setConfirm(r)}
                  aria-label={t('devices.signOutNamed', { name: deviceName(r.user_agent) })}>
                  {t('devices.signOut')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      {/* 29 December 2026: the server lists at most the 50 most recent devices. */}
      {(state.data?.length ?? 0) >= DEVICE_LIMIT && <p className="mt-2 text-caption text-ink-600" data-devices-limit="">{t('devices.mostRecent')}</p>}
      <div className="mt-4">
        <Button variant="danger" icon={LogOut} onClick={() => setConfirm('all')}>{t('devices.signOutAll')}</Button>
      </div>
      <Dialog open={confirm !== null}
        title={confirm === 'all' ? `${t('devices.signOutAll')}?` : t('devices.confirmOneTitle', { name: confirm ? deviceName(confirm.user_agent) : '' })}
        onClose={() => setConfirm(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>{t('session.cancel')}</Button>
            <Button variant="danger" busy={busy}
              onClick={() => (confirm === 'all' ? (setBusy(true), void signOut('everywhere')) : confirm && void signOutDevice(confirm))}>
              {confirm === 'all' ? t('devices.signOutAll') : t('devices.signOut')}
            </Button>
          </>
        }>
        <p>{confirm === 'all' ? t('devices.confirmAll') : confirm?.this_device ? t('devices.confirmThis') : t('devices.confirmOne')}</p>
      </Dialog>
    </Card>
  );
}

export default function Devices() {
  return (
    <>
      <PageHeader title={t('devices.title')} subtitle={t('devices.subtitle')} />
      <DevicesSignedIn />
    </>
  );
}
