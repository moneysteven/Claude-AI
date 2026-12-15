// Display and data-saver choices, kept on this phone only.
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button, Card, Dialog, PageHeader, Toggle } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { applyPrefs, loadPrefs, savePrefs, type DisplayPrefs } from '../../lib/prefs';

/** Step 3: "Sign out everywhere" ends every sign-in of this account on the server (Supabase global sign-out). */
export function SignOutEverywhere() {
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card title={t('session.everywhereTitle')}>
      <p className="mb-4">{t('session.everywhereBody')}</p>
      <Button variant="danger" icon={LogOut} onClick={() => setOpen(true)}>{t('session.everywhereButton')}</Button>
      <Dialog open={open} title={`${t('session.everywhereTitle')}?`} onClose={() => setOpen(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t('session.cancel')}</Button>
            <Button variant="danger" busy={busy} onClick={() => { setBusy(true); void signOut('everywhere'); }}>{t('session.everywhereButton')}</Button>
          </>
        }>
        <p>{t('session.everywhereConfirm')}</p>
      </Dialog>
    </Card>
  );
}

export default function Settings() {
  const [prefs, setPrefs] = useState<DisplayPrefs>(loadPrefs);
  const change = (patch: Partial<DisplayPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
    applyPrefs(next);
  };
  return (
    <>
      <PageHeader title="Display and data saver" subtitle="These choices are saved on this phone or computer only." />
      <Card>
        <div className="divide-y divide-line">
          <Toggle label="Larger text" help="Makes all writing about a quarter bigger." checked={prefs.largeText} onChange={(v) => change({ largeText: v })} />
          <Toggle label="High contrast" help="Stronger colours and borders, easier to read in bright sun." checked={prefs.highContrast} onChange={(v) => change({ highContrast: v })} />
          <Toggle label="Data saver" help="Does not load photos until you tap them, and checks for updates less often." checked={prefs.lite} onChange={(v) => change({ lite: v })} />
        </div>
      </Card>
      <div className="mt-6">
        <SignOutEverywhere />
      </div>
    </>
  );
}
