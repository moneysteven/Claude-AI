// Locked accounts (security v3, feature 4): accounts of this school locked
// for 15 minutes after 5 wrong passwords. The school admin can unlock one
// at once; the server checks the admin and the school, and logs it.
// Shown only while at least one account is locked.
import { useState } from 'react';
import { Lock } from 'lucide-react';
import { Alert, Button, Card, ListRow } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { formatTime } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { t } from '../../lib/i18n';

interface Locked { user_id: string; name: string; role: string; locked_at: string; locked_until: string }

export function LockedAccounts({ school }: { school: string }) {
  const state = useRpc<Locked[]>('locked_accounts', { p_school: school });
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null);

  async function unlock(p: Locked) {
    setBusy(p.user_id);
    const { error } = await supabase.rpc('unlock_account', { p_school: school, p_user: p.user_id });
    setBusy(null);
    setDone(error ? { ok: false, text: `${t('locks.failed')} ${friendlyError(error)}` } : { ok: true, text: t('locks.unlocked', { name: p.name }) });
    state.reload();
  }

  const rows = state.data ?? [];
  if (!rows.length && !done) return null;
  return (
    <div data-locked-accounts="">
    <Card title={t('locks.title')}>
      <p className="text-caption text-ink-600">{t('locks.intro')}</p>
      {done && <div className="mt-3"><Alert tone={done.ok ? 'success' : 'error'} title={t('locks.title')}>{done.text}</Alert></div>}
      {rows.length === 0 ? (
        <p className="mt-3">{t('locks.none')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line" aria-label={t('locks.title')}>
          {rows.map((p) => (
            <li key={p.user_id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <ListRow icon={Lock} title={p.name} detail={t('locks.until', { time: formatTime(p.locked_until) })} />
              </div>
              <Button variant="secondary" busy={busy === p.user_id} onClick={() => void unlock(p)} aria-label={t('locks.unlockName', { name: p.name })}>
                {t('locks.unlock')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
    </div>
  );
}
