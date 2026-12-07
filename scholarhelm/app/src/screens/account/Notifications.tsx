// All alerts for this person, newest first.
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ListRow, PageHeader, Skeleton, ErrorState } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { relativeTime } from '../../lib/format';
import { allowedPaths } from '../../lib/nav';
import { friendlyError, supabase } from '../../lib/supabase';

/** Older server alerts point at /admin/... pages; they all live under Alerts now. */
export function adminLink(link: string): string {
  return link.startsWith('/admin/') ? '/alerts' : link;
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
      <PageHeader title="Alerts" action={rows?.some((r) => !r.read_at) ? <Button variant="secondary" onClick={readAll}>Mark all read</Button> : undefined} />
      {error ? <ErrorState message={error} onRetry={() => setTick((t) => t + 1)} /> : !rows ? <Skeleton /> : rows.length === 0 ? (
        <EmptyState icon={Bell} title="No alerts yet" />
      ) : (
        <Card>
          <div className="divide-y divide-line">
            {rows.map((r) => (
              <ListRow key={r.id} icon={Bell} to={linkFor(r.link)} title={r.title}
                detail={`${r.body ? `${r.body} · ` : ''}${relativeTime(r.created_at)}`}
                trailing={r.read_at ? undefined : <Badge kind="pending">New</Badge>} />
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
