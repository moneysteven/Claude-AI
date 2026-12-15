// Parent-teacher messages. One parent, one staff member, about one child.
// Only during the school's messaging hours; every message is kept.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Clock, Flag, MessageSquare, Plus, Send } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, Dialog, EmptyState, ErrorState, ListRow, PageHeader, Skeleton, TextField } from '../../design';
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
    <Alert tone="info" title="Messaging is closed right now">
      Messages can be sent {hoursText(active?.settings)}. You can still read earlier messages. For an emergency, phone the school.
    </Alert>
  );
}

/** /messages */
export function MessagesHome() {
  const state = useRpc<Conversation[]>('my_conversations');
  return (
    <>
      <PageHeader title="Messages" action={<ButtonLink to="/messages/new" icon={Plus}>New message</ButtonLink>} />
      <div className="space-y-4">
        <HoursNote />
        <Card>
          {state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : !state.data ? <Skeleton lines={4} /> : state.data.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No messages yet">Start one with New message.</EmptyState>
          ) : (
            <div className="divide-y divide-line">
              {state.data.map((c) => (
                <ListRow key={c.id} to={`/messages/${c.id}`} icon={MessageSquare}
                  title={`${c.subject} · ${c.with}`}
                  detail={`About ${c.student} · ${c.last_from_me ? 'You: ' : ''}${c.last_body ?? ''} · ${relativeTime(c.last_at)}`} />
              ))}
            </div>
          )}
        </Card>
        <p className="text-caption text-ink-600">Messages are kept on record and the school can review them. Students cannot be messaged privately.</p>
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
      <PageHeader title="New message" subtitle={<Link to="/messages" className="inline-flex min-h-11 items-center">Back to messages</Link>} />
      <div className="space-y-4">
        <HoursNote />
        <Card>
          {!kids ? <Skeleton lines={3} /> : (
            <form onSubmit={send} className="space-y-4">
              <div>
                <label htmlFor="nm-student" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{isParent ? 'About which child?' : 'About which pupil?'}</label>
                <select id="nm-student" required value={student} onChange={(e) => setStudent(e.target.value)} className={select}>
                  <option value="" disabled>Choose</option>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
              </div>
              {student && (
                <div>
                  <label htmlFor="nm-to" className="mb-1 block px-1 text-caption font-semibold text-ink-600">To</label>
                  {!contacts ? <Skeleton lines={1} /> : contacts.length === 0 ? <p>No one is linked yet. Contact the school office.</p> : (
                    <select id="nm-to" required value={to} onChange={(e) => setTo(e.target.value)} className={select}>
                      {contacts.map((c) => {
                        const v = c.membership_id ?? c.user_id ?? '';
                        return <option key={v} value={v}>{c.name}: {c.detail}</option>;
                      })}
                    </select>
                  )}
                </div>
              )}
              <TextField label="Subject" required maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} />
              <div>
                <label htmlFor="nm-body" className="mb-1 block px-1 text-caption font-semibold text-ink-600">Message</label>
                <textarea id="nm-body" required rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
              </div>
              {error && <Alert tone="error" title="Not sent">{error}</Alert>}
              <Button type="submit" icon={Send} busy={busy} disabled={!to}>Send</Button>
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
    setReportResult(err ? friendlyError(err) : 'Reported. The school office will look at it.');
  }

  if (error) return <><PageHeader title="Message" /><ErrorState message={error} onRetry={load} /></>;
  if (!msgs) return <><PageHeader title="Message" /><Skeleton lines={6} /></>;

  return (
    <>
      <PageHeader title={meta?.subject ?? 'Message'} subtitle={<><Link to="/messages">Messages</Link>{meta ? ` · with ${meta.with} · about ${meta.student}` : ''}</>} />
      <div className="space-y-4">
        {reportResult && <Alert tone="info" title="Report">{reportResult}</Alert>}
        <ol className="space-y-3" aria-label="Messages">
          {msgs.map((m) => {
            const mine = m.sender_user_id === uid;
            return (
              <li key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-card border p-3 ${mine ? 'border-helm bg-ok-50' : 'border-line bg-white'}`}>
                  <p className={`whitespace-pre-line ${m.hidden_at ? 'italic text-ink-600' : ''}`}>{m.body}</p>
                  <p className="mt-1 flex items-center gap-2 text-caption text-ink-600">
                    <Clock aria-hidden="true" className="size-4" />
                    {mine ? 'You' : meta?.with ?? 'Them'} · {relativeTime(m.created_at)}
                    {!mine && !m.hidden_at && (
                      <button type="button" className="ml-2 inline-flex min-h-11 min-w-11 items-center gap-1 underline" onClick={() => setReporting(m)}>
                        <Flag aria-hidden="true" className="size-4" /> Report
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
        {meta?.closed ? <Alert tone="info" title="This conversation is closed" /> : (
          <form onSubmit={send} className="space-y-2">
            <label htmlFor="reply" className="mb-1 block px-1 text-caption font-semibold text-ink-600">Reply</label>
            <textarea id="reply" required rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
            {sendError && <Alert tone="error" title="Not sent">{sendError}</Alert>}
            <Button type="submit" icon={Send} busy={busy}>Send</Button>
          </form>
        )}
      </div>
      <Dialog open={Boolean(reporting)} title="Report this message?" onClose={() => setReporting(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setReporting(null)}>Cancel</Button>
            <Button variant="danger" icon={Flag} disabled={reason.trim().length < 3} onClick={report}>Report</Button>
          </>
        }>
        <p className="mb-3">The school office will see the message and your reason. The sender is not told who reported it.</p>
        <TextField label="Why are you reporting it?" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </Dialog>
    </>
  );
}
