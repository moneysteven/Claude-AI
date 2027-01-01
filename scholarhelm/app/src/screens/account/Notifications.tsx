// All alerts for this person, newest first.
import { useEffect, useState } from 'react';
import { Bell, BookOpen, CalendarCheck, GraduationCap, Moon, Siren } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Group, HowItWorks, ListRow, PageHeader, Skeleton, ErrorState, TextField, Toggle } from '../../design';
import { DEFAULT_PREFS, alertCategory, wanted, type AlertPrefs } from '../../lib/alertPrefs';
import { currentSubscription, pushConfigured, pushSupported, turnOffPush, turnOnPush } from '../../lib/push';
import { useAuth } from '../../auth/AuthProvider';
import { relativeTime } from '../../lib/format';
import { allowedPaths } from '../../lib/nav';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';

/** Older server alerts point at /admin/... pages; they all live under Alerts now. */
export function adminLink(link: string): string {
  return link.startsWith('/admin/') ? '/alerts' : link;
}

/** Lock-screen alerts on this device. Off unless the owner has set up the keys. */
function LockScreenAlerts() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = pushConfigured() && pushSupported();
  useEffect(() => {
    if (ready) void currentSubscription().then((s) => setOn(Boolean(s)), () => setOn(false));
  }, [ready]);
  if (!pushConfigured()) {
    return (
      <Card title={t('sNotifications.alertsOnTheLock')}>
        <p className="text-ink-600">{t('sNotifications.notSetUpYet')}</p>
      </Card>
    );
  }
  return (
    <Card title={t('sNotifications.alertsOnTheLock')}>
      {!pushSupported() ? (
        <p className="text-ink-600">{t('sNotifications.thisBrowserCannotShow')}</p>
      ) : (
        <div className="space-y-4">
          <Toggle label={t('sNotifications.showAlertsOnThis')} help="The lock screen shows only “You have a new alert”, never names or details."
            checked={Boolean(on)} onChange={async (v) => {
              if (busy) return;
              setBusy(true);
              setProblem(null);
              if (v) {
                const p = await turnOnPush();
                setProblem(p);
                setOn(!p);
              } else {
                await turnOffPush();
                setOn(false);
              }
              setBusy(false);
            }} />
          {problem && <Alert tone="warning" title={t('sNotifications.notSwitchedOn')}>{problem}</Alert>}
        </div>
      )}
    </Card>
  );
}

/**
 * Stage 2, Checkpoint 3: alert choices and quiet hours. Stored in public.notification_prefs (only this
 * person reads or changes it). Urgent alerts always come through. The bell counts only what is wanted,
 * and in quiet hours only urgent alerts. Web push stays off for launch, so nothing is sent to a phone.
 */
function AlertChoices({ onSaved }: { onSaved: (p: AlertPrefs) => void }) {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [prefs, setPrefs] = useState<AlertPrefs | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!uid) return;
    void supabase.from('notification_prefs').select('attendance, grades, homework, quiet_hours, quiet_start, quiet_end').maybeSingle()
      .then(({ data }) => {
        const p = data ? { ...(data as AlertPrefs), quiet_start: String(data.quiet_start).slice(0, 5), quiet_end: String(data.quiet_end).slice(0, 5) } : DEFAULT_PREFS;
        setPrefs(p);
        onSaved(p);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  async function save(next: AlertPrefs) {
    if (!uid) return;
    setPrefs(next);
    setProblem(null);
    if (next.quiet_start === next.quiet_end) {
      setProblem(t('alerts2.sameTime'));
      return;
    }
    const { error } = await supabase.rpc('set_notification_prefs', {
      p_attendance: next.attendance, p_grades: next.grades, p_homework: next.homework,
      p_quiet_hours: next.quiet_hours, p_quiet_start: next.quiet_start, p_quiet_end: next.quiet_end,
    });
    if (error) setProblem(friendlyError(error));
    else {
      setSaved(t('alerts2.saved'));
      onSaved(next);
    }
  }
  if (!prefs) return <Skeleton />;
  const set = (k: keyof AlertPrefs) => (v: boolean) => void save({ ...prefs, [k]: v });
  return (
    <div id="choices" className="space-y-4" data-alert-choices="">
      <Group title={t('alerts2.choices')} testid="alert-choices">
        <div className="divide-y divide-line">
          <Toggle icon={CalendarCheck} label={t('alerts2.attendance')} help={t('alerts2.attendanceHelp')} checked={prefs.attendance} onChange={set('attendance')} />
          <Toggle icon={GraduationCap} label={t('alerts2.grades')} help={t('alerts2.gradesHelp')} checked={prefs.grades} onChange={set('grades')} />
          <Toggle icon={BookOpen} label={t('alerts2.homework')} help={t('alerts2.homeworkHelp')} checked={prefs.homework} onChange={set('homework')} />
          <Toggle icon={Siren} label={t('alerts2.urgent')} help={t('alerts2.urgentHelp')} checked disabled onChange={() => undefined} />
        </div>
      </Group>
      <Group title={t('alerts2.quiet')} testid="quiet-hours">
        <div className="divide-y divide-line">
          <Toggle icon={Moon} label={t('alerts2.quietOn')} help={t('alerts2.quietHelp')} checked={prefs.quiet_hours} onChange={set('quiet_hours')} />
          {prefs.quiet_hours && (
            <div className="grid grid-cols-2 gap-3 py-3">
              <TextField type="time" label={t('alerts2.from')} value={prefs.quiet_start}
                onChange={(e) => void save({ ...prefs, quiet_start: e.currentTarget.value || '21:00' })} data-quiet-start="" />
              <TextField type="time" label={t('alerts2.to')} value={prefs.quiet_end}
                onChange={(e) => void save({ ...prefs, quiet_end: e.currentTarget.value || '06:00' })} data-quiet-end="" />
            </div>
          )}
        </div>
      </Group>
      <HowItWorks id="alerts-how">
        <p>{t('alerts2.how1')}</p>
        <p className="mt-2">{t('alerts2.how2')}</p>
      </HowItWorks>
      {problem && <Alert tone="warning" title={t('sNotifications.notSwitchedOn')}>{problem}</Alert>}
      {saved && !problem && <p className="sr-only" role="status">{saved}</p>}
    </div>
  );
}

interface Row { id: string; kind: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }

export default function Notifications() {
  const { active } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [prefs, setPrefs] = useState<AlertPrefs>(DEFAULT_PREFS);
  const [showMuted, setShowMuted] = useState(false);

  useEffect(() => {
    supabase.from('notifications').select('id, kind, title, body, link, read_at, created_at').order('created_at', { ascending: false }).limit(50)
      .then(({ data, error: e }) => {
        if (e) setError(friendlyError(e));
        else setRows((data as Row[]) ?? []);
      });
  }, [tick]);

  async function readAll() {
    await supabase.rpc('mark_notifications_read', { p_ids: null });
    setTick((t) => t + 1);
  }

  const allowed = active ? allowedPaths(active.role) : [];
  // Alerts the person turned off are tucked away (not deleted); "Show N muted" brings them back.
  const muted = rows?.filter((r) => !wanted(r.kind, prefs)).length ?? 0;
  const shown = rows?.filter((r) => showMuted || wanted(r.kind, prefs)) ?? [];
  const linkFor = (l: string | null) => {
    const to = l ? adminLink(l) : null;
    return to && allowed.some((a) => to === a || to.startsWith(`${a}/`)) ? to : undefined;
  };

  return (
    <>
      <PageHeader title={t('shell.alerts')} action={rows?.some((r) => !r.read_at) ? <Button variant="secondary" onClick={readAll}>{t('family.markAllRead')}</Button> : undefined} />
      {error ? <ErrorState message={error} onRetry={() => setTick((t) => t + 1)} /> : !rows ? <Skeleton /> : rows.length === 0 ? (
        <EmptyState icon={Bell} title={t('sNotifications.noAlertsYet')} />
      ) : (
        <Card title={t('alerts2.recent')} action={muted > 0 ? (
          <button type="button" className="sh-section-action min-h-11" onClick={() => setShowMuted((v) => !v)} aria-pressed={showMuted} data-show-muted="">
            {showMuted ? t('alerts2.hideMuted') : t('alerts2.showMuted', { n: muted })}
          </button>
        ) : undefined}>
          <div className="divide-y divide-line">
            {shown.map((r) => (
              <ListRow key={r.id} icon={alertCategory(r.kind) === 'urgent' ? Siren : Bell} to={linkFor(r.link)} title={r.title}
                detail={`${r.body ? `${r.body} · ` : ''}${relativeTime(r.created_at)}`}
                trailing={r.read_at ? undefined : <Badge kind="pending">{t('pill.new')}</Badge>} />
            ))}
          </div>
        </Card>
      )}
      <div className="mt-6 space-y-4">
        <AlertChoices onSaved={setPrefs} />
        <LockScreenAlerts />
      </div>
    </>
  );
}
