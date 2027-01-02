// Display and data-saver choices, kept on this phone only; opening the
// app with Face ID or fingerprint; and the devices signed in.
// Checkpoint 4 (27 December 2026): the owner's iOS switch "School Bus
// Tracking & Zone Alerts" for parents and students. Off turns off bus and
// zone alerts, hides the bus row on Home and the buses on the Map. It is
// kept on the account (set_bus_tracking), so it follows the family to every
// phone, and copied to this phone for the Home row (prefs.setBusOnHome).
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Bell, Bus, Contrast, Feather, MoveHorizontal, SunMoon, Type } from 'lucide-react';
import { Alert, Group, HowItWorks, IconBadge, ListRow, Segmented } from '../../design';
import { loadAppearance, setAppearance, type Appearance } from '../../lib/theme';
import { useAuth } from '../../auth/AuthProvider';
import { busOnHome, setBusOnHome } from '../../lib/prefs';
import { friendlyError, supabase } from '../../lib/supabase';
import { PageHeader, Toggle } from '../../design';
import { UnlockSwitch } from '../../auth/UnlockScreens';
import { QuickLockCard } from '../../auth/QuickLock';
import { DevicesSignedIn } from './Devices';
import { DeleteAccountCard } from './DeleteAccount';
import { applyPrefs, loadPrefs, savePrefs, type DisplayPrefs } from '../../lib/prefs';
import { t } from '../../lib/i18n';
import { HelmMySettings } from '../../helm/HelmMySettings';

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
    <Group title={t('set2.bus')} testid="bus">
      <div data-testid="bus-switch" id="bus">
        <Toggle icon={Bus} label={t('settings.busTitle')} help={t('set2.busShort')} checked={on} onChange={(v) => void change(v)} />
        <div className="pb-2"><HowItWorks><p>{t('settings.busHelp')}</p></HowItWorks></div>
        {error && <Alert tone="error" title={t('sSecurity.somethingWentWrong')}>{error}</Alert>}
      </div>
    </Group>
  );
}

export default function Settings() {
  const { active } = useAuth();
  const location = useLocation();
  // "/bus-settings" for a family lands here, at their bus switch.
  useEffect(() => {
    if (location.hash === '#bus') document.getElementById('bus')?.scrollIntoView({ block: 'center' });
    if (location.hash === '#helm') document.getElementById('helm')?.scrollIntoView({ block: 'start' });
    if (location.hash === '#helm-watches') document.getElementById('helm-watches')?.scrollIntoView({ block: 'start' });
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
      <PageHeader title={t('sSettings.displayAndDataSaver')} subtitle={t('set2.subtitle')} />
      {/* Stage 2, Checkpoint 2: one grouped card with icon badges and one-line helpers; the longer story folds away. */}
      <Group title={t('set2.display')} testid="display">
        <div className="divide-y divide-line">
          <AppearanceRow />
          <Toggle icon={Type} label={t('sSettings.largerText')} help={t('set2.largeShort')} checked={prefs.largeText} onChange={(v) => change({ largeText: v })} />
          <Toggle icon={Contrast} label={t('sSettings.highContrast')} help={t('set2.contrastShort')} checked={prefs.highContrast} onChange={(v) => change({ highContrast: v })} />
          <Toggle icon={Feather} label={t('sSettings.dataSaver')} help={t('set2.liteShort')} checked={prefs.lite} onChange={(v) => change({ lite: v })} />
          <Toggle icon={MoveHorizontal} label={t('sSettings.reduceMotion')} help={t('set2.motionShort')} checked={prefs.reduceMotion} onChange={(v) => change({ reduceMotion: v })} />
          <div className="pb-1">
            <HowItWorks>
              <p>{t('set2.howDisplay1')}</p>
              <p>{t('set2.howDisplay2')}</p>
              <p>{t('set2.howDisplay3')}</p>
              <p>{t('set2.howDisplay4')}</p>
            </HowItWorks>
          </div>
        </div>
      </Group>
      {/* Owner, 15 December 2026: Face ID or fingerprint, and the devices signed in. */}
      <div className="mt-6 space-y-6">
        {/* Stage 2, Checkpoint 3: what to be told about, and quiet hours. */}
        <Group title={t('set2.alerts')} testid="alerts">
          <ListRow to="/notifications#choices" icon={Bell} title={t('set2.alertChoices')} detail={t('set2.alertChoicesDetail')} />
        </Group>
        {family && <BusSwitch />}
        {/* Stage 3: Helm AI, for the person themselves (a parent's switch for each child, and later what it remembers). */}
        <HelmMySettings />
        <UnlockSwitch />
        <QuickLockCard />
        <DevicesSignedIn />
        {/* Checkpoint 7: Delete my account (Apple requires it), for every role. */}
        <DeleteAccountCard />
      </div>
    </>
  );
}

/** Master fix Checkpoint 3: Auto, Light or Dark. The new look opens as a circle from the option tapped. */
function AppearanceRow() {
  const [look, setLook] = useState<Appearance>(loadAppearance);
  const from = useRef<{ x: number; y: number } | undefined>(undefined);
  const mark = (el: EventTarget | null) => {
    const b = (el as HTMLElement | null)?.closest?.('[data-value]');
    if (!b) return;
    const r = b.getBoundingClientRect();
    from.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2" data-appearance=""
      onPointerDownCapture={(e) => mark(e.target)} onKeyDownCapture={(e) => mark(e.target)}>
      <IconBadge icon={SunMoon} />
      <div className="min-w-0 flex-1">
        <p className="sh-row-title block font-semibold">{t('set2.appearance')}</p>
        <p className="sh-row-detail text-caption text-ink-600">{t('set2.appearanceShort')}</p>
      </div>
      <Segmented<Appearance> label={t('set2.appearance')} name="appearance" value={look}
        options={[{ value: 'auto', text: t('set2.auto') }, { value: 'light', text: t('set2.light') }, { value: 'dark', text: t('set2.dark') }]}
        onChange={(v) => { setLook(v); setAppearance(v, from.current); from.current = undefined; }} />
    </div>
  );
}
