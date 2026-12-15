// Parent-teacher messages. One parent, one staff member, about one child.
// Only during the school's messaging hours; every message is kept.
// Step 2b: conversations are chunky cards with initials; my messages are
// green bubbles, theirs white chunky bubbles; an empty list shows a drawing.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Clock, Flag, Plus, Send } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, Dialog, ErrorState, PageHeader, Skeleton, TextField } from '../../design';
import { EmptyIllustrated, Initials, StatusPill } from '../../design/bold';
import { t } from '../../lib/i18n';
import { useAuth } from '../../auth/AuthProvider';
import { formatTime, relativeTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import type { SchoolSettings } from '../../lib/types';

interface Conversation { id: string; subject: string; closed: boolean; student: string; with: string; last_body: string | null; last_from_me: boolean; last_at: string }
interface Msg { id: string; sender_user_id: string; body: string; created_at: string; hidden_at: string | null }
interface Contact { membership_id?: string; user_id?: string; name: string; detail: string }

const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Mon to Fri, 7:30 am to 4:30 pm" from the school's settings. */
export function hoursText(s: Pick<SchoolSettings, 'messaging_opens' | 'messaging_closes' | 'messaging_weekdays'> | null | undefined): string {
  if (!s?.messaging_opens || !s.messaging_closes) return 'Messaging is switched off at this school.';
  const days = [...(s.messaging_weekdays ?? [])].sort();
  const contiguous = days.length > 1 && days.every((d, i) => i === 0 || d === days[i - 1]! + 1);
  const dayText = days.length === 0 ? 'no days' : contiguous ? `${DAY_NAMES[days[0]!]} to ${DAY_NAMES[days[days.length - 1]!]}` : days.map((d) => DAY_NAMES[d]).join(', ');
  return `${dayText}, ${formatTime(s.messaging_opens)} to ${formatTime(s.messaging_closes)}`;
}

function HoursNote() {
  const { active } = useAuth();
  const open = useRpc<boolean | null>(active?.school ? 'messaging_open_now' : null, { p_school: active?.school?.id });
  if (open.data !== false) return null;
  return (
    <Alert tone="info" title={t('messages.closedTitle')}>
      {t('messages.closedBody', { hours: hoursText(active?.settings) })}
    </Alert>
  );
}

/** /messages: each conversation is a chunky card (step 2b) with the other person's initials, the subject and the last message. */
export function MessagesHome() {
  const state = useRpc<Conversation[]>('my_conversations');
  return (
    <>
      <PageHeader title={t('messages.title')} action={<ButtonLink to="/messages/new" icon={Plus}>{t('messages.new')}</ButtonLink>} />
      <div className="space-y-4">
        <HoursNote />
        {state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : !state.data ? <Skeleton lines={4} /> : state.data.length === 0 ? (
          <EmptyIllustrated kind="no-messages" title={t('empty.noMessages')}>{t('messages.noneBody')}</EmptyIllustrated>
        ) : (
          <ul className="space-y-3" aria-label={t('messages.title')}>
            {state.data.map((c) => (
              <li key={c.id}>
                <Link to={`/messages/${c.id}`} className="sh-chunky flex min-h-[76px] items-center gap-3.5 px-4 py-3 text-ink no-underline hover:no-underline">
                  <Initials name={c.with} className="size-11 text-subhead" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="sh-display line-clamp-2 min-w-0 text-row leading-snug">{c.subject}</span>
                      <span className="shrink-0 text-caption text-ink-600">{relativeTime(c.last_at)}</span>
                    </span>
                    <span className="block truncate text-meta text-ink-600">{t('messages.withAbout', { with: c.with, student: c.student })}</span>
                    {c.last_body && <span className="block truncate text-meta text-ink-600">{c.last_from_me ? t('messages.you', { body: c.last_body }) : c.last_body}</span>}
                  </span>
                  {c.closed && <StatusPill tone="date">{t('messages.closedPill')}</StatusPill>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="px-1 text-caption text-ink-600">{t('messages.recordNote')}</p>
      </div>
    </>
  );
}

/** /messages/new */
export function NewConversation() {
  const { active } = useAuth();
  const navigate = useNavigate();
  const isParent = active?.role === 'parent';
  const [kids, setKids] = useState<{ id: string; name: string }[] | null>(null);
  const [student, setStudent] = useState('');
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (isParent) {
        const { data } = await supabase.rpc('home_family');
        setKids(((data as { children: { id: string; first_name: string; last_name: string }[] } | null)?.children ?? [])
          .map((c) => ({ id: c.id, name: `${c.first_name} ${c.last_name}` })));
      } else if (active?.school) {
        // Staff: pupils they can see (their classes; the office sees all).
        const { data } = await supabase.from('students').select('id, first_name, last_name, classes(name)').eq('school_id', active.school.id)
          .eq('status', 'enrolled').is('deleted_at', null).order('last_name').limit(500);
        setKids(((data as unknown as { id: string; first_name: string; last_name: string; classes: { name: string } | null }[]) ?? [])
          .map((s) => ({ id: s.id, name: `${s.first_name} ${s.last_name}${s.classes ? ` (${s.classes.name})` : ''}` })));
      }
    })();
  }, [isParent, active]);

  useEffect(() => {
    setContacts(null);
    setTo('');
    if (!student) return;
    supabase.rpc('message_contacts', { p_student_id: student }).then(({ data, error: e }) => {
      if (e) return setError(friendlyError(e));
      const list = (data as Contact[]) ?? [];
      setContacts(list);
      setTo((list[0]?.membership_id ?? list[0]?.user_id) || '');
    });
  }, [student]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('start_conversation', {
      p_student_id: student, p_subject: subject, p_body: body,
      p_staff_membership_id: isParent ? to : null, p_guardian_user_id: isParent ? null : to,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    navigate(`/messages/${data as string}`, { replace: true });
  }

  const select = 'min-h-[52px] w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm';
  return (
    <>
      <PageHeader title={t('messages.new')} subtitle={<Link to="/messages" className="inline-flex min-h-11 items-center">{t('messages.back')}</Link>} />
      <div className="space-y-4">
        <HoursNote />
        <Card>
          {!kids ? <Skeleton lines={3} /> : (
            <form onSubmit={send} className="space-y-4">
              <div>
                <label htmlFor="nm-student" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{isParent ? t('messages.aboutChild') : t('messages.aboutPupil')}</label>
                <select id="nm-student" required value={student} onChange={(e) => setStudent(e.target.value)} className={select}>
                  <option value="" disabled>{t('messages.choose')}</option>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
              </div>
              {student && (
                <div>
                  <label htmlFor="nm-to" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('messages.to')}</label>
                  {!contacts ? <Skeleton lines={1} /> : contacts.length === 0 ? <p>{t('messages.noContacts')}</p> : (
                    <select id="nm-to" required value={to} onChange={(e) => setTo(e.target.value)} className={select}>
                      {contacts.map((c) => {
                        const v = c.membership_id ?? c.user_id ?? '';
                        return <option key={v} value={v}>{c.name}: {c.detail}</option>;
                      })}
                    </select>
                  )}
                </div>
              )}
              <TextField label={t('messages.subject')} required maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} />
              <div>
                <label htmlFor="nm-body" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('messages.message')}</label>
                <textarea id="nm-body" required rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
              </div>
              {error && <Alert tone="error" title={t('messages.notSent')}>{error}</Alert>}
              <Button type="submit" icon={Send} busy={busy} disabled={!to}>{t('messages.send')}</Button>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}

/** /messages/:id */
export function Conversation() {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [meta, setMeta] = useState<Conversation | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [reporting, setReporting] = useState<Msg | null>(null);
  const [reason, setReason] = useState('');
  const [reportResult, setReportResult] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const [c, m] = await Promise.all([
      supabase.rpc('my_conversations'),
      supabase.from('messages').select('id, sender_user_id, body, created_at, hidden_at').eq('conversation_id', id).order('created_at'),
    ]);
    if (c.error || m.error) return setError(friendlyError(c.error ?? m.error));
    setMeta(((c.data as Conversation[]) ?? []).find((x) => x.id === id) ?? null);
    setMsgs((m.data as Msg[]) ?? []);
  }, [id]);

  useEffect(() => {
    void load();
    // Check for replies every 30 seconds while this screen is open and visible.
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'end' });
  }, [msgs?.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSendError(null);
    const { error: err } = await supabase.rpc('send_message', { p_conversation_id: id, p_body: body });
    setBusy(false);
    if (err) return setSendError(friendlyError(err));
    setBody('');
    void load();
  }

  async function report() {
    if (!reporting) return;
    const { error: err } = await supabase.rpc('report_message', { p_message_id: reporting.id, p_reason: reason });
    setReporting(null);
    setReason('');
    setReportResult(err ? friendlyError(err) : t('messages.reported'));
  }

  if (error) return <><PageHeader title={t('messages.one')} /><ErrorState message={error} onRetry={load} /></>;
  if (!msgs) return <><PageHeader title={t('messages.one')} /><Skeleton lines={6} /></>;

  return (
    <>
      <PageHeader title={meta?.subject ?? t('messages.one')} subtitle={<><Link to="/messages">{t('messages.title')}</Link>{meta ? ` · ${t('messages.withAbout', { with: meta.with, student: meta.student })}` : ''}</>} />
      <div className="space-y-4">
        {reportResult && <Alert tone="info" title={t('messages.report')}>{reportResult}</Alert>}
        <ol className="space-y-3" aria-label={t('messages.title')}>
          {msgs.map((m) => {
            const mine = m.sender_user_id === uid;
            return (
              <li key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-4 py-3 ${mine ? 'rounded-[20px] rounded-br-md bg-accent text-on-accent' : 'sh-chunky rounded-bl-md'}`}>
                  <p className={`whitespace-pre-line ${m.hidden_at ? 'italic opacity-75' : ''}`}>{m.body}</p>
                  <p className={`mt-1 flex flex-wrap items-center gap-x-2 text-caption ${mine ? 'opacity-85' : 'text-ink-600'}`}>
                    <Clock aria-hidden="true" className="size-4" />
                    <span className="whitespace-nowrap">{mine ? t('messages.youShort') : meta?.with ?? t('messages.them')}{` · ${relativeTime(m.created_at)}`}</span>
                    {!mine && !m.hidden_at && (
                      <button type="button" className="-my-2 ml-1 inline-flex min-h-11 min-w-11 items-center gap-1 rounded-full px-2 font-semibold text-ink hover:bg-fill" onClick={() => setReporting(m)}>
                        <Flag aria-hidden="true" className="size-4" /> {t('messages.report')}
                      </button>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        <div ref={bottom} />
        <HoursNote />
        {meta?.closed ? <Alert tone="info" title={t('messages.closedConv')} /> : (
          <form onSubmit={send} className="space-y-2">
            <label htmlFor="reply" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('messages.reply')}</label>
            <textarea id="reply" required rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-2xl border-[1.5px] border-ink-500 bg-white p-3.5 focus:border-2 focus:border-accent" />
            {sendError && <Alert tone="error" title={t('messages.notSent')}>{sendError}</Alert>}
            <Button type="submit" icon={Send} busy={busy}>{t('messages.send')}</Button>
          </form>
        )}
      </div>
      <Dialog open={Boolean(reporting)} title={t('messages.reportTitle')} onClose={() => setReporting(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setReporting(null)}>{t('messages.cancel')}</Button>
            <Button variant="danger" icon={Flag} disabled={reason.trim().length < 3} onClick={report}>{t('messages.report')}</Button>
          </>
        }>
        <p className="mb-3">{t('messages.reportBody')}</p>
        <TextField label={t('messages.why')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </Dialog>
    </>
  );
}
