// School notices: read them (a read receipt is saved when opened);
// the office posts to anyone, teachers to their own classes.
// Stage 2, Checkpoint 3 (Friday 1 January 2027): a notice can be scheduled for later (up to 60 days ahead;
// until then only its author and the office see it) and marked urgent; the author (and the office) see
// "Read by N of M" on urgent notices. Counts only, never names.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, Megaphone, Plus, Send, Siren } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Group, HoldButton, PageHeader, Segmented, Skeleton, TextField, Toggle } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, relativeTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';

type Audience = 'everyone' | 'parents' | 'staff' | 'students' | 'drivers' | 'class';
interface Notice { id: string; title: string; body: string; audience: Audience; class_id: string | null; publish_at: string; created_by: string; urgent?: boolean }
interface Receipt { notice_id: string; read_count: number; audience_count: number | null }

export const AUDIENCE_LABEL: Record<Audience, string> = {
  everyone: 'Everyone', parents: 'All parents', staff: 'All staff', students: 'All students', drivers: 'Bus drivers (old notices)', class: 'One class',
};
// Checkpoint 4: the Bus Driver role is gone, so it is no longer offered as an audience.
const CHOOSABLE = (Object.keys(AUDIENCE_LABEL) as Audience[]).filter((a) => a !== 'drivers');

function PostNotice({ onPosted }: { onPosted: () => void }) {
  const { active } = useAuth();
  const isAdmin = active?.role === 'school_admin';
  const [open, setOpen] = useState(false);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [audience, setAudience] = useState<Audience>(isAdmin ? 'everyone' : 'class');
  const form = useRef<HTMLFormElement | null>(null);
  const [classId, setClassId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !active?.school) return;
    (async () => {
      if (isAdmin) {
        const { data } = await supabase.from('classes').select('id, name').eq('school_id', active.school!.id).is('deleted_at', null).order('name');
        setClasses((data as { id: string; name: string }[]) ?? []);
      } else {
        const [form, taught] = await Promise.all([
          supabase.from('classes').select('id, name').eq('form_teacher_id', active.membership_id),
          supabase.from('class_subjects').select('classes(id, name)').eq('teacher_id', active.membership_id),
        ]);
        const all = [...((form.data as { id: string; name: string }[]) ?? []),
          ...(((taught.data as unknown as { classes: { id: string; name: string } }[]) ?? []).map((x) => x.classes))];
        const unique = [...new Map(all.map((c) => [c.id, c])).values()].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
        setClasses(unique);
        setClassId((c) => c || unique[0]?.id || '');
      }
    })();
  }, [open, active, isAdmin]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (!active?.school) return;
    if (when === 'later' && !at) return setError(t('ntc2.pickTime'));
    setBusy(true);
    setError(null);
    // A time typed on the phone is Jamaica time (the school's clock; Jamaica has no summer time).
    const publishAt = when === 'later' ? new Date(`${at}:00-05:00`).toISOString() : null;
    const { error: err } = await supabase.rpc('post_notice', {
      p_school: active.school.id, p_title: title, p_body: body, p_audience: audience,
      p_class_id: audience === 'class' ? classId : null, p_expires_at: null,
      p_publish_at: publishAt, p_urgent: urgent,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setOpen(false);
    setTitle('');
    setBody('');
    setWhen('now');
    setAt('');
    setUrgent(false);
    onPosted();
  }

  if (!open) return <Button icon={Plus} onClick={() => setOpen(true)}>{t('sNotices.postANotice')}</Button>;
  return (
    <Card title={t('sNotices.postANotice')}>
      <form ref={form} onSubmit={post} className="space-y-4">
        {isAdmin && (
          <div>
            <label htmlFor="pn-aud" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sNotices.whoIsItFor')}</label>
            <select id="pn-aud" value={audience} onChange={(e) => setAudience(e.target.value as Audience)} className="min-h-12 w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm">
              {CHOOSABLE.map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
            </select>
          </div>
        )}
        {audience === 'class' && (
          <div>
            <label htmlFor="pn-class" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('timetable.class')}</label>
            <select id="pn-class" required value={classId} onChange={(e) => setClassId(e.target.value)} className="min-h-12 w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm">
              <option value="" disabled>{t('sNotices.chooseAClass')}</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <p className="mt-1 text-caption text-ink-600">{t('sNotices.pupilsOfThisClass')}</p>
          </div>
        )}
        <TextField label={t('sNotices.title')} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div>
          <label htmlFor="pn-body" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sNotices.notice')}</label>
          <textarea id="pn-body" required rows={4} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-control border border-ink-500 bg-white p-4 focus:border-2 focus:border-helm" />
        </div>
        <Segmented label={t('ntc2.when')} name="notice-when" value={when} onChange={setWhen}
          options={[{ value: 'now', text: t('ntc2.now') }, { value: 'later', text: t('ntc2.later') }]} />
        {when === 'later' && (
          <TextField type="datetime-local" label={t('ntc2.goesOut')} help={t('ntc2.goesOutHelp')} value={at}
            onChange={(e) => setAt(e.currentTarget.value)} data-notice-at="" />
        )}
        <Toggle icon={Siren} label={t('ntc2.urgent')} help={t('ntc2.urgentHelp')} checked={urgent} onChange={setUrgent} />
        {error && <Alert tone="error" title={t('sNotices.notPosted')}>{error}</Alert>}
        <div className="flex gap-2">
          {/* Master fix Checkpoint 3: a notice to the whole school needs a 900 ms hold. */}
          {audience === 'everyone' ? (
            <HoldButton variant="primary" busy={busy} onConfirm={() => form.current?.requestSubmit()} data-hold-post="">{when === 'later' ? t('ntc2.schedule') : t('sNotices.post')}</HoldButton>
          ) : (
            <Button type="submit" icon={when === 'later' ? CalendarClock : Send} busy={busy}>{when === 'later' ? t('ntc2.schedule') : t('sNotices.post')}</Button>
          )}
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('messages.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

function NoticeItem({ n, read, mine, onOpen, receipt }: { n: Notice; read: boolean; mine: boolean; onOpen: (id: string) => void; receipt?: Receipt }) {
  const [count, setCount] = useState<number | null>(null);
  return (
    <li className="py-1">
      <details onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open) {
          if (!read && !mine) onOpen(n.id);
          if (mine && count === null) void supabase.rpc('notice_read_count', { p_notice_id: n.id }).then(({ data }) => setCount((data as number) ?? 0));
        }
      }}>
        <summary className="flex min-h-12 cursor-pointer items-center gap-4 py-2">
          {/* 28 December 2026 (life pass): a small tile, emerald while the notice is new. */}
          <span className="sh-row-tile" data-new={!read && !mine ? '' : undefined} aria-hidden="true"><Megaphone className="size-[18px]" strokeWidth={2} /></span>
          <span className="min-w-0 flex-1">
            <span className="sh-row-title block">{n.title}</span>
            <span className="sh-row-detail block text-meta text-ink-600">{formatDay(n.publish_at)} · {relativeTime(n.publish_at)} · {AUDIENCE_LABEL[n.audience]}</span>
            {receipt && (
              <span className="sh-row-detail block text-meta font-semibold text-ink-600" data-receipt="">
                {receipt.audience_count ? t('ntc2.readByOf', { n: receipt.read_count, m: receipt.audience_count }) : t('ntc2.readBy', { n: receipt.read_count })}
              </span>
            )}
          </span>
          {n.urgent && <Badge kind="overdue">{t('ntc2.urgentPill')}</Badge>}
          {!read && !mine && <Badge kind="pending">{t('pill.new')}</Badge>}
        </summary>
        <p className="whitespace-pre-line pb-4">{n.body}</p>
        {mine && count !== null && <p className="pb-4 text-caption text-ink-600">{t('sNotices.openedBy')} {count} {count === 1 ? 'person' : 'people'}.</p>}
      </details>
    </li>
  );
}

const NOTICE_PAGE = 50;

export default function Notices() {
  const { active, session } = useAuth();
  const uid = session?.user.id;
  const canPost = active?.role === 'school_admin' || active?.role === 'teacher';
  const [rows, setRows] = useState<Notice[] | null>(null);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [scheduled, setScheduled] = useState<Notice[]>([]);
  const [receipts, setReceipts] = useState<Map<string, Receipt>>(new Map());

  const [older, setOlder] = useState<{ busy: boolean; more: boolean; error: string | null }>({ busy: false, more: false, error: null });

  // One request per page: the notices with this person's own read mark embedded (the row rule on
  // notice_reads shows each person only their own marks; the filter keeps it to them as well).
  const COLS = 'id, title, body, audience, class_id, publish_at, created_by, urgent, notice_reads(notice_id)';
  type Row = Notice & { notice_reads?: { notice_id: string }[] | null };
  const split = useCallback((data: unknown) => {
    const list = ((data as Row[] | null) ?? []);
    return {
      notices: list.map(({ notice_reads: _r, ...n }) => n as Notice),
      readIds: list.filter((n) => (n.notice_reads ?? []).length > 0).map((n) => n.id),
    };
  }, []);

  const load = useCallback(async () => {
    if (!active?.school) return;
    setError(null);
    const n = await supabase.from('notices').select(COLS).eq('school_id', active.school.id).eq('notice_reads.user_id', uid ?? '')
      .lte('publish_at', new Date().toISOString()).order('publish_at', { ascending: false }).limit(NOTICE_PAGE);
    if (n.error) return setError(friendlyError(n.error));
    const { notices, readIds } = split(n.data);
    setRows(notices);
    setRead(new Set(readIds));
    setOlder({ busy: false, more: notices.length === NOTICE_PAGE, error: null });
    if (canPost) {
      // Waiting to go out: the row rules show these only to their author and the office.
      const [later, r] = await Promise.all([
        supabase.from('notices').select('id, title, body, audience, class_id, publish_at, created_by, urgent').eq('school_id', active.school.id)
          .gt('publish_at', new Date().toISOString()).order('publish_at').limit(20),
        supabase.rpc('notice_receipts', { p_school: active.school.id }),
      ]);
      setScheduled((later.data as Notice[] | null) ?? []);
      setReceipts(new Map(((r.data as Receipt[] | null) ?? []).map((x) => [x.notice_id, x])));
    }
  }, [active, uid, split, canPost]);

  // Scale audit (28 December 2026): older notices 50 at a time.
  async function showOlder() {
    const last = rows?.[rows.length - 1];
    if (!active?.school || !last) return;
    setOlder((o) => ({ ...o, busy: true, error: null }));
    const n = await supabase.from('notices').select(COLS).eq('school_id', active.school.id).eq('notice_reads.user_id', uid ?? '')
      .lt('publish_at', last.publish_at).order('publish_at', { ascending: false }).limit(NOTICE_PAGE);
    if (n.error) return setOlder({ busy: false, more: true, error: friendlyError(n.error) });
    const { notices, readIds } = split(n.data);
    setRows((prev) => [...(prev ?? []), ...notices]);
    setRead((prev) => new Set([...prev, ...readIds]));
    setOlder({ busy: false, more: notices.length === NOTICE_PAGE, error: null });
  }

  useEffect(() => {
    void load();
  }, [load]);

  async function opened(id: string) {
    setRead((s) => new Set(s).add(id));
    await supabase.rpc('mark_notice_read', { p_notice_id: id });
  }

  return (
    <>
      <PageHeader title={t('quick.notices')} />
      <div className="space-y-4">
        {canPost && <PostNotice onPosted={load} />}
        {scheduled.length > 0 && (
          <Group title={t('ntc2.scheduled')} count={scheduled.length} testid="scheduled-notices">
            <ul className="sh-rows">
              {scheduled.map((n) => (
                <li key={n.id} className="sh-row" data-scheduled-notice="">
                  <span className="sh-icon-badge" data-tone="gold" aria-hidden="true"><CalendarClock className="size-[18px]" strokeWidth={1.9} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="sh-row-title block">{n.title}</span>
                    <span className="sh-row-detail block text-meta text-ink-600">{t('ntc2.goesOutOn', { when: `${formatDay(n.publish_at)}, ${formatTime(n.publish_at)}` })} · {AUDIENCE_LABEL[n.audience]}</span>
                  </span>
                  {n.urgent && <Badge kind="overdue">{t('ntc2.urgentPill')}</Badge>}
                </li>
              ))}
            </ul>
          </Group>
        )}
        <Card>
          {error ? <ErrorState message={error} onRetry={load} /> : !rows ? <Skeleton lines={4} /> : rows.length === 0 ? (
            <EmptyState icon={Bell} title={t('sNotices.noNotices')} />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((n) => <NoticeItem key={n.id} n={n} read={read.has(n.id)} mine={n.created_by === uid} onOpen={opened} receipt={receipts.get(n.id)} />)}
            </ul>
          )}
          {rows && older.more && (
            <div className="mt-4 space-y-2">
              {older.error && <p role="alert" className="text-caption text-danger">{older.error}</p>}
              <Button variant="secondary" busy={older.busy} onClick={() => void showOlder()} data-show-older="">{t('notices.older')}</Button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
