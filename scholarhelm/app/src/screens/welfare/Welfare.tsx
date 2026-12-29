// Student welfare.
// - Teachers report an incident about a pupil they teach, and see the
//   ones they reported. The admin or behaviour lead reviews them in Alerts.
// - Parents see only the summary the school chose to share.
// - Counsellors (with the authenticator code) keep confidential notes.
//   The text is encrypted in the database, and every opening is recorded.
import { useEffect, useState } from 'react';
import { ClipboardList, HeartHandshake, Lock } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Loadable, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc, type RpcState } from '../../lib/useRpc';
import { readCache } from '../../lib/offlineCache';
import type { Child } from '../home/FamilyHome';
import { INCIDENT_STATUS, type IncidentStatus } from '../alerts/Alerts';
import { t } from '../../lib/i18n';

/** The school's own list of incident types, set by the school admin in School settings. */
function useIncidentTypes(): string[] | null {
  const [names, setNames] = useState<string[] | null>(null);
  useEffect(() => {
    void supabase.from('incident_categories').select('name').eq('active', true).order('sort').then(({ data }) => {
      setNames(((data as { name: string }[] | null) ?? []).map((d) => d.name));
    });
  }, []);
  return names;
}

interface Pupil { student_id: string; name: string; class: string }
interface MyIncident { id: string; student_id: string; occurred_at: string; category: string; status: IncidentStatus }
interface ParentSummary { incident_id: string; occurred_at: string; category: string; summary: string; status: IncidentStatus }
interface Note { note_id: string; written_at: string; author: string; note: string }

/** A <input type="datetime-local"> value for now, in the phone's own time. */
export function localNow(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const inputClass = 'min-h-[52px] w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm';

function PupilSelect({ id, pupils, value, onChange }: { id: string; pupils: Pupil[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sWelfare.pupil')}</label>
      <select id={id} required value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="" disabled>{t('sWelfare.chooseAPupil')}</option>
        {pupils.map((p) => <option key={p.student_id} value={p.student_id}>{p.name} ({p.class})</option>)}
      </select>
    </div>
  );
}

function ReportIncident({ pupils, onDone }: { pupils: Pupil[]; onDone: () => void }) {
  const [student, setStudent] = useState('');
  const [when, setWhen] = useState(localNow());
  const types = useIncidentTypes();
  const [category, setCategory] = useState('');
  useEffect(() => {
    if (types?.length && !category) setCategory(types[0]!);
  }, [types, category]);
  const [description, setDescription] = useState('');
  const [action, setAction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const { error: err } = await supabase.rpc('report_incident', {
      p_student_id: student, p_occurred_at: new Date(when).toISOString(), p_category: category,
      p_description: description, p_action_taken: action || null,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSaved(true);
    setDescription('');
    setAction('');
    onDone();
  }

  return (
    <Card title={t('sWelfare.reportAnIncident')}>
      <form className="space-y-4" onSubmit={save}>
        <PupilSelect id="inc-pupil" pupils={pupils} value={student} onChange={setStudent} />
        <TextField label={t('sWelfare.whenItHappened')} type="datetime-local" required value={when} max={localNow()} onChange={(e) => setWhen(e.target.value)}
          help={/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(when) ? `${formatDay(when.slice(0, 10))}, ${formatTime(when.slice(11, 16))}` : undefined} />
        <div className="space-y-1">
          <label htmlFor="inc-cat" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sWelfare.type')}</label>
          {types && types.length === 0 ? (
            <>
              <input id="inc-cat" required minLength={2} maxLength={40} value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} />
              <p className="text-caption text-ink-600">{t('sWelfare.yourSchoolHasNot')}</p>
            </>
          ) : (
            <select id="inc-cat" required value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
              {(types ?? []).map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </div>
        <div className="space-y-1">
          <label htmlFor="inc-desc" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sWelfare.whatHappened')}</label>
          <textarea id="inc-desc" required rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
          <p className="text-caption text-ink-600">{t('sWelfare.factsOnlyParentsNever')}</p>
        </div>
        <div className="space-y-1">
          <label htmlFor="inc-act" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sWelfare.whatYouDidOptional')}</label>
          <textarea id="inc-act" rows={2} maxLength={1000} value={action} onChange={(e) => setAction(e.target.value)}
            className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
        </div>
        {error && <Alert tone="error" title={t('messages.notSent')}>{error}</Alert>}
        {saved && <Alert tone="success" title={t('sWelfare.incidentReported')}>{t('sWelfare.theSchoolOfficeWill')}</Alert>}
        <Button type="submit" busy={busy} disabled={!student || description.trim().length < 3}>{t('sWelfare.sendReport')}</Button>
      </form>
    </Card>
  );
}

function CounsellorNotes() {
  const [pupils, setPupils] = useState<Pupil[]>([]);
  const [student, setStudent] = useState('');
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.rpc('pupil_list', {})
      .then(({ data }) => setPupils(((data ?? []) as { id: string; first_name: string; last_name: string; preferred_name: string | null; class_name: string | null }[])
        .map((s) => ({ student_id: s.id, name: `${s.preferred_name ?? s.first_name} ${s.last_name}`, class: s.class_name ?? 'No class' }))));
  }, []);

  async function open() {
    setBusy(true);
    setError(null);
    const { data, error: e } = await supabase.rpc('read_counsellor_notes', { p_student_id: student });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setNotes((data as Note[]) ?? []);
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('add_counsellor_note', { p_student_id: student, p_text: text });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setText('');
    await open();
  }

  return (
    <Card title={t('sWelfare.counsellorNotesConfidential')}>
      <div className="space-y-4">
        <Alert tone="warning" title={t('sWelfare.confidential')}>
          {t('sWelfare.onlyCounsellorsCanRead')}
        </Alert>
        <PupilSelect id="cn-pupil" pupils={pupils} value={student} onChange={(v) => { setStudent(v); setNotes(null); }} />
        <Button icon={Lock} busy={busy && notes === null} disabled={!student} onClick={open}>{t('sWelfare.openNotes')}</Button>
        {error && <Alert tone="error" title={t('sWelfare.notAvailable')}>{error}</Alert>}
        {notes && (
          <>
            {notes.length === 0 ? <p className="text-ink-600">{t('sWelfare.noNotesYetFor')}</p> : (
              <ul className="divide-y divide-line">
                {notes.map((n) => (
                  <li key={n.note_id} className="space-y-1 py-3">
                    <p className="text-caption text-ink-600">{formatDay(n.written_at)}, {formatTime(n.written_at)} · {n.author}</p>
                    <p className="whitespace-pre-wrap">{n.note}</p>
                  </li>
                ))}
              </ul>
            )}
            <form className="space-y-2" onSubmit={add}>
              <label htmlFor="cn-text" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sWelfare.addANote')}</label>
              <textarea id="cn-text" required rows={4} maxLength={10000} value={text} onChange={(e) => setText(e.target.value)}
                className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
              <Button type="submit" busy={busy} disabled={!text.trim()}>{t('sWelfare.saveNote')}</Button>
            </form>
          </>
        )}
      </div>
    </Card>
  );
}

function StaffWelfare() {
  const { active } = useAuth();
  const pupils = useRpc<Pupil[]>('my_pupils');
  const [mine, setMine] = useState<MyIncident[] | null>(null);
  const [tick, setTick] = useState(0);
  const uid = active?.membership_id;

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      supabase.rpc('my_reported_incidents', { p_limit: 30 })
        .then(({ data: rows }) => setMine((rows as MyIncident[]) ?? []));
    });
  }, [tick, uid]);

  const names = new Map((pupils.data ?? []).map((p) => [p.student_id, p.name]));
  return (
    <>
      <PageHeader title={t('sWelfare.welfare')} subtitle="Incidents and pastoral care" />
      <div className="space-y-6">
        <Loadable state={pupils} lines={3}>
          {(list) => list.length === 0
            ? <EmptyState icon={ClipboardList} title={t('sWelfare.noPupilsLinkedTo')}>{t('sWelfare.youCanReportIncidents')}</EmptyState>
            : <ReportIncident pupils={list} onDone={() => setTick((t) => t + 1)} />}
        </Loadable>
        <Card title={t('sWelfare.incidentsYouReported')}>
          {!mine ? null : mine.length === 0 ? <p className="text-ink-600">{t('sWelfare.noneYet')}</p> : (
            <ul className="divide-y divide-line">
              {mine.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{i.category}: {names.get(i.student_id) ?? 'Pupil'}
                    <span className="block text-caption text-ink-600">{formatDay(i.occurred_at)}</span></span>
                  <Badge kind={i.status === 'closed' ? 'approved' : 'pending'}>{INCIDENT_STATUS[i.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {active?.capabilities.includes('counsellor') && <CounsellorNotes />}
      </div>
    </>
  );
}

function ChildWelfare({ child, state }: { child: Child; state: RpcState<ParentSummary[]> }) {
  return (
    <Card title={`${child.first_name} ${child.last_name}`}>
      <Loadable state={state} lines={1}>
        {(rows) => rows.length === 0 ? <p className="text-ink-600">{t('sWelfare.nothingFromTheSchool')}</p> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.incident_id} className="space-y-1 py-3">
                <p className="font-semibold">{r.category} · {formatDay(r.occurred_at)}</p>
                <p>{r.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </Loadable>
    </Card>
  );
}

/** N+1 pass (29 December 2026): every child's notes from the school in one request, not one per child. */
function ChildrenWelfare({ kids }: { kids: Child[] }) {
  const all = useRpc<(ParentSummary & { student_id: string })[]>('family_incident_summaries', { p_students: kids.map((c) => c.id) });
  return (
    <>{kids.map((c) => (
      <ChildWelfare key={c.id} child={c}
        state={{ ...all, data: all.data ? all.data.filter((r) => r.student_id === c.id).map(({ student_id: _s, ...r }) => r) : null }} />
    ))}</>
  );
}

function FamilyWelfare() {
  const family = useRpc<{ children: Child[] }>('home_family');
  // Which children to ask about comes first from the copy saved on this
  // phone by Home, so their notes are asked for straight away; the
  // server's own list replaces it a moment later. The notes themselves are
  // always fresh, and the server refuses any child no longer linked.
  const [early, setEarly] = useState<Child[] | null>(null);
  useEffect(() => {
    let live = true;
    void readCache<{ children: Child[] }>('home_family', '{}').then((saved) => {
      if (live && saved) setEarly(saved.data.children);
    });
    return () => {
      live = false;
    };
  }, []);
  const kids = family.data?.children ?? (family.error ? null : early);
  return (
    <>
      <PageHeader title={t('sWelfare.notesFromTheSchool')} subtitle="About behaviour, wellbeing or incidents" />
      {kids ? (
        kids.length === 0 ? <EmptyState icon={HeartHandshake} title={t('family.noChildren')} /> : (
          <div className="space-y-6">
            <ChildrenWelfare kids={kids} />
            <p className="text-caption text-ink-600">{t('sWelfare.toTalkAboutA')}</p>
          </div>
        )
      ) : (
        <Loadable state={family}>{() => null}</Loadable>
      )}
    </>
  );
}

export default function Welfare() {
  const { active } = useAuth();
  if (active?.role === 'parent') return <FamilyWelfare />;
  return <StaffWelfare />;
}
