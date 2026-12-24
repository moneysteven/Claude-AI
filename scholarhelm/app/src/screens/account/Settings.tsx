// Display and data-saver choices, kept on this phone only; opening the
// app with Face ID or fingerprint; and the devices signed in.
import { useState } from 'react';
import { Card, PageHeader, Toggle } from '../../design';
import { UnlockSwitch } from '../../auth/UnlockScreens';
import { DevicesSignedIn } from './Devices';
import { applyPrefs, loadPrefs, savePrefs, type DisplayPrefs } from '../../lib/prefs';
import { t } from '../../lib/i18n';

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
        <UnlockSwitch />
        <DevicesSignedIn />
      </div>
    </>
  );
}
