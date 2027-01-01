// Display and data-saver choices, kept on this phone only; opening the
// app with Face ID or fingerprint; and the devices signed in.
// Checkpoint 4 (27 December 2026): the owner's iOS switch "School Bus
// Tracking & Zone Alerts" for parents and students. Off turns off bus and
// zone alerts, hides the bus row on Home and the buses on the Map. It is
// kept on the account (set_bus_tracking), so it follows the family to every
// phone, and copied to this phone for the Home row (prefs.setBusOnHome).
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Alert } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { busOnHome, setBusOnHome } from '../../lib/prefs';
import { friendlyError, supabase } from '../../lib/supabase';
import { Card, PageHeader, Toggle } from '../../design';
import { UnlockSwitch } from '../../auth/UnlockScreens';
import { QuickLockCard } from '../../auth/QuickLock';
import { DevicesSignedIn } from './Devices';
import { DeleteAccountCard } from './DeleteAccount';
import { applyPrefs, loadPrefs, savePrefs, type DisplayPrefs } from '../../lib/prefs';
import { t } from '../../lib/i18n';

function BusSwitch() {
  const [on, setOn] = useState(busOnHome);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void supabase.rpc('my_bus_settings').then(({ data }) => {
      const d = data as { tracking_on?: boolean } | null;
      if (d && typeof d.tracking_on === 'boolean') {
        setOn(d.tracking_on);
        setBusOnHome(d.tracking_on);
      }
    });
  }, []);
  async function change(v: boolean) {
    setError(null);
    setOn(v);
    setBusOnHome(v);
    const { error: e } = await supabase.rpc('set_bus_tracking', { p_on: v });
    if (e) {
      setOn(!v);
      setBusOnHome(!v);
      setError(friendlyError(e));
    }
  }
  return (
    <Card>
      <div data-testid="bus-switch" id="bus">
        <Toggle label={t('settings.busTitle')} help={t('settings.busHelp')} checked={on} onChange={(v) => void change(v)} />
        {error && <Alert tone="error" title={t('sSecurity.somethingWentWrong')}>{error}</Alert>}
      </div>
    </Card>
  );
}

export default function Settings() {
  const { active } = useAuth();
  const location = useLocation();
  // "/bus-settings" for a family lands here, at their bus switch.
  useEffect(() => {
    if (location.hash === '#bus') document.getElementById('bus')?.scrollIntoView({ block: 'center' });
    if (location.hash === '#delete-account') document.getElementById('delete-account')?.scrollIntoView({ block: 'center' });
  }, [location.hash]);
  const family = active?.role === 'parent' || active?.role === 'student';
  const [prefs, setPrefs] = useState<DisplayPrefs>(loadPrefs);
  const change = (patch: Partial<DisplayPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
    applyPrefs(next);
  };
  return (
    <>
      <PageHeader title={t('sSettings.displayAndDataSaver')} subtitle="These choices are saved on this phone or computer only." />
      <Card>
        <div className="divide-y divide-line">
          <Toggle label={t('sSettings.largerText')} help="Makes all writing about a quarter bigger." checked={prefs.largeText} onChange={(v) => change({ largeText: v })} />
          <Toggle label={t('sSettings.highContrast')} help="Stronger colours and borders, easier to read in bright sun." checked={prefs.highContrast} onChange={(v) => change({ highContrast: v })} />
          <Toggle label={t('sSettings.dataSaver')} help="Does not load photos until you tap them, and checks for updates less often." checked={prefs.lite} onChange={(v) => change({ lite: v })} />
          <Toggle label={t('sSettings.reduceMotion')} help={t('sSettings.reduceMotionHelp')} checked={prefs.reduceMotion} onChange={(v) => change({ reduceMotion: v })} />
        </div>
      </Card>
      {/* Owner, 15 December 2026: Face ID or fingerprint, and the devices signed in. */}
      <div className="mt-6 space-y-6">
        {family && <BusSwitch />}
        <UnlockSwitch />
        <QuickLockCard />
        <DevicesSignedIn />
        {/* Checkpoint 7: Delete my account (Apple requires it), for every role. */}
        <DeleteAccountCard />
      </div>
    </>
  );
}
