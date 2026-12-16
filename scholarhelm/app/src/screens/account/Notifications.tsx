// All alerts for this person, newest first.
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ListRow, PageHeader, Skeleton, ErrorState, Toggle } from '../../design';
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
        <div className="space-y-3">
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

interface Row { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }

export default function Notifications() {
  const { active } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    supabase.from('notifications').select('id, title, body, link, read_at, created_at').order('created_at', { ascending: false }).limit(50)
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
  const linkFor = (l: string | null) => {
    const to = l ? adminLink(l) : null;
    return to && allowed.some((a) => to === a || to.startsWith(`${a}/`)) ? to : undefined;
  };

  return (
    <>
      <PageHeader title={t('shell.alerts')} action={rows?.some((r) => !r.read_at) ? <Button variant="secondary" onClick={readAll}>{t('family.markAllRead')}</Button> : undefined} />
      <div className="mb-4"><LockScreenAlerts /></div>
      {error ? <ErrorState message={error} onRetry={() => setTick((t) => t + 1)} /> : !rows ? <Skeleton /> : rows.length === 0 ? (
        <EmptyState icon={Bell} title={t('sNotifications.noAlertsYet')} />
      ) : (
        <Card>
          <div className="divide-y divide-line">
            {rows.map((r) => (
              <ListRow key={r.id} icon={Bell} to={linkFor(r.link)} title={r.title}
                detail={`${r.body ? `${r.body} · ` : ''}${relativeTime(r.created_at)}`}
                trailing={r.read_at ? undefined : <Badge kind="pending">{t('pill.new')}</Badge>} />
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
