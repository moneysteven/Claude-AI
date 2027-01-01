// School setup for the school admin (owner, Friday 1 January 2027): the school keeps its own Uniform list,
// Booklist and Exam topics (PEP, CSEC and CAPE by subject), adding, editing and removing each item, and sees
// the Lost cards list, where it reissues a student's school ID code. While a list is empty or still holds
// the demo's sample items, the "[Owner to fill in: ...]" placeholder shows what is to come: the school fills
// in the uniform and booklist, and exam topics come from the official MoEYI and CXC syllabuses.
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { KeyRound, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Alert, Button, Dialog, EmptyState, ErrorState, Group, HowItWorks, Loadable, PageHeader, Segmented, Skeleton, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useRpc } from '../../lib/useRpc';
import { friendlyError, supabase } from '../../lib/supabase';
import { formatDay } from '../../lib/format';
import { EXAM_LEVELS, EXAM_NAME, groupTopics, type ExamLevel, type RevisionTopic } from '../../lib/revision';
import { t } from '../../lib/i18n';
import { SupplyEditor } from '../life/Supplies';

type Section = 'uniform' | 'booklist' | 'topics' | 'lost';
const SECTIONS: Section[] = ['uniform', 'booklist', 'topics', 'lost'];

export default function SchoolSetup() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const [params, setParams] = useSearchParams();
  const asked = params.get('section') as Section | null;
  const section: Section = asked && SECTIONS.includes(asked) ? asked : 'uniform';
  return (
    <>
      <PageHeader title={t('schoolSetup.title')} subtitle={t('schoolSetup.subtitle')} />
      <div className="space-y-4" data-school-setup={section}>
        <Segmented label={t('schoolSetup.sections')} name="setup-section" value={section}
          onChange={(v) => setParams({ section: v }, { replace: true })}
          options={SECTIONS.map((s) => ({ value: s, text: t(`schoolSetup.${s}`) }))} />
        {section === 'uniform' && (
          <SupplyEditor key="uniform" school={school} kinds={['uniform']} placeholder={t('schoolSetup.uniformPlaceholder')} testid="setup-uniform" />
        )}
        {section === 'booklist' && (
          <SupplyEditor key="booklist" school={school} kinds={['book', 'stationery']} placeholder={t('schoolSetup.booklistPlaceholder')} testid="setup-booklist" />
        )}
        {section === 'topics' && <TopicsEditor school={school} />}
        {section === 'lost' && <LostCards school={school} />}
      </div>
    </>
  );
}

function TopicsEditor({ school }: { school: string | null }) {
  const [level, setLevel] = useState<ExamLevel>('csec');
  const [tick, setTick] = useState(0);
  const [rows, setRows] = useState<RevisionTopic[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<{ id: string; subject: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!school) return;
    let live = true;
    setRows(null);
    void supabase.from('revision_topics').select('id, exam_level, subject, topic, topic_key, sort, is_sample')
      .eq('school_id', school).eq('exam_level', level).order('sort')
      .then(({ data, error: e }) => {
        if (!live) return;
        if (e) setError(friendlyError(e));
        else { setError(null); setRows((data as RevisionTopic[]) ?? []); }
      });
    return () => { live = false; };
  }, [school, level, tick]);
  const subjects = rows ? groupTopics(rows, level) : [];
  const sample = rows?.some((r) => r.is_sample) ?? false;
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!school || subject.trim().length < 2 || topic.trim().length < 2) { setNote({ ok: false, text: t('schoolSetup.topicNeeded') }); return; }
    const { error: err } = await supabase.rpc('add_revision_topic', { p_school: school, p_level: level, p_subject: subject.trim(), p_topic: topic.trim() });
    if (err) setNote({ ok: false, text: friendlyError(err) });
    else { setNote({ ok: true, text: t('schoolSetup.topicAdded', { topic: topic.trim(), level: EXAM_NAME[level] }) }); setTopic(''); setTick((n) => n + 1); }
  }
  async function remove(id: string, name: string) {
    const { error: err } = await supabase.rpc('remove_revision_topic', { p_topic: id });
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('schoolSetup.topicRemoved', { topic: name }) });
    setTick((n) => n + 1);
  }
  async function save() {
    if (!editing) return;
    if (editing.subject.trim().length < 2 || editing.name.trim().length < 2) { setNote({ ok: false, text: t('schoolSetup.topicNeeded') }); return; }
    setBusy(true);
    const { error: err } = await supabase.rpc('edit_revision_topic', { p_topic: editing.id, p_subject: editing.subject.trim(), p_name: editing.name.trim() });
    setBusy(false);
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('schoolSetup.saved', { item: editing.name.trim() }) });
    setEditing(null);
    setTick((n) => n + 1);
  }
  return (
    <div className="space-y-4" data-topics-editor={level}>
      <Segmented label={t('schoolSetup.level')} name="setup-level" value={level} onChange={(v) => setLevel(v)}
        options={EXAM_LEVELS.map((l) => ({ value: l, text: EXAM_NAME[l] }))} />
      <p className="sh-summary sh-readable text-caption text-ink-600" data-owner-placeholder="">
        {(sample || subjects.length === 0) && <>{t('schoolSetup.topicsPlaceholder')} </>}{t('schoolSetup.topicsSource')}
      </p>
      {error ? <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} /> : !rows ? <Skeleton lines={6} /> : subjects.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t('schoolSetup.noTopics', { level: EXAM_NAME[level] })} />
      ) : subjects.map((s) => (
        <Group key={s.name} title={s.name} count={s.topics.length} testid={`setup-topics-${s.key}`}>
          <ul className="sh-rows">
            {s.topics.map((x) => (
              <li key={x.id} className="sh-row" data-admin-topic={x.key}>
                <span className="min-w-0 flex-1">
                  <span className="sh-row-title block">{x.name}</span>
                  {x.sample && <span className="sh-row-detail block text-meta text-ink-600">{t('schoolSetup.sample')}</span>}
                </span>
                <Button variant="ghost" icon={Pencil} onClick={() => setEditing({ id: x.id, subject: s.name, name: x.name })}
                  aria-label={t('schoolSetup.editLabel', { item: x.name })}>{t('schoolSetup.edit')}</Button>
                <Button variant="ghost" icon={Trash2} onClick={() => void remove(x.id, x.name)} aria-label={t('sup.removeLabel', { item: x.name })}>{t('meet.remove')}</Button>
              </li>
            ))}
          </ul>
        </Group>
      ))}
      <Group title={t('schoolSetup.addTopicTitle')} testid="setup-topic-add">
        <form className="space-y-3 py-3" onSubmit={(e) => void add(e)}>
          <TextField label={t('schoolSetup.subject')} value={subject} maxLength={80} list="setup-subjects" onChange={(e) => setSubject(e.currentTarget.value)} />
          <datalist id="setup-subjects">{subjects.map((s) => <option key={s.name} value={s.name} />)}</datalist>
          <TextField label={t('schoolSetup.topic')} value={topic} maxLength={120} onChange={(e) => setTopic(e.currentTarget.value)} />
          <Button type="submit" icon={Plus}>{t('schoolSetup.addTopic')}</Button>
        </form>
      </Group>
      {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
      <HowItWorks id="setup-topics-how"><p>{t('schoolSetup.topicsHow')}</p></HowItWorks>
      <Dialog open={editing !== null} title={t('schoolSetup.editTopicTitle')} onClose={() => setEditing(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>{t('schoolSetup.cancel')}</Button>
            <Button busy={busy} onClick={() => void save()} data-save-topic="">{t('schoolSetup.save')}</Button>
          </>
        }>
        <div className="space-y-3">
          <TextField label={t('schoolSetup.subjectName')} value={editing?.subject ?? ''} maxLength={80}
            onChange={(e) => { const v = e.currentTarget.value; setEditing((x) => x && { ...x, subject: v }); }} />
          <TextField label={t('schoolSetup.topicName')} value={editing?.name ?? ''} maxLength={120}
            onChange={(e) => { const v = e.currentTarget.value; setEditing((x) => x && { ...x, name: v }); }} />
        </div>
      </Dialog>
    </div>
  );
}

interface LostReport {
  id: string; student_id: string; first_name: string; last_name: string; class: string | null;
  reported_at: string; reported_by: string | null; note: string | null; status: 'open' | 'reissued' | 'closed';
  resolved_at: string | null; card_version: number | null;
}

function LostCards({ school }: { school: string | null }) {
  const state = useRpc<LostReport[]>(school ? 'admin_id_card_reports' : null, { p_school: school });
  const [asking, setAsking] = useState<LostReport | null>(null);
  const [reason, setReason] = useState(t('schoolSetup.reasonDefault'));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  async function reissue() {
    if (!asking) return;
    if (reason.trim().length < 3) { setNote({ ok: false, text: t('schoolSetup.reasonNeeded') }); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('reissue_student_id_code', { p_student: asking.student_id, p_reason: reason.trim() });
    setBusy(false);
    const name = `${asking.first_name} ${asking.last_name}`;
    setAsking(null);
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('schoolSetup.reissued', { name, n: (data as { version: number }).version }) });
    state.reload();
  }
  async function found(r: LostReport) {
    const { error } = await supabase.rpc('close_id_card_report', { p_report: r.id });
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('schoolSetup.closed', { name: `${r.first_name} ${r.last_name}` }) });
    state.reload();
  }
  return (
    <div className="space-y-4" data-lost-cards="">
      {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
      <Loadable state={state}>
        {(list) => {
          const open = list.filter((r) => r.status === 'open');
          const done = list.filter((r) => r.status !== 'open');
          return (
            <>
              <Group title={t('schoolSetup.lostOpen')} count={open.length} testid="setup-lost-open">
                {open.length === 0 ? <p className="py-3 text-ink-600">{t('schoolSetup.lostNone')}</p> : (
                  <ul className="sh-rows">
                    {open.map((r) => {
                      const name = `${r.first_name} ${r.last_name}`;
                      return (
                        <li key={r.id} className="sh-row sh-lost-row" data-lost-row={r.first_name}>
                          <span className="min-w-0 flex-1">
                            <span className="sh-row-title block">{name}{r.class ? ` · ${r.class}` : ''}</span>
                            <span className="sh-row-detail block text-meta text-ink-600">
                              {t('schoolSetup.lostBy', { name: r.reported_by ?? '-', date: formatDay(r.reported_at) })}
                              {r.card_version ? ` · ${t('schoolSetup.lostCard', { n: r.card_version })}` : ''}
                            </span>
                            {r.note && <span className="sh-row-detail block text-meta text-ink-600">{r.note}</span>}
                          </span>
                          <span className="sh-lost-actions">
                            <Button icon={KeyRound} onClick={() => { setReason(t('schoolSetup.reasonDefault')); setAsking(r); }}
                              aria-label={t('schoolSetup.reissueLabel', { name })} data-reissue="">{t('schoolSetup.reissue')}</Button>
                            <Button variant="ghost" onClick={() => void found(r)} aria-label={t('schoolSetup.foundLabel', { name })}>{t('schoolSetup.found')}</Button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Group>
              {done.length > 0 && (
                <Group title={t('schoolSetup.lostDone')} count={done.length} testid="setup-lost-done">
                  <ul className="sh-rows">
                    {done.map((r) => (
                      <li key={r.id} className="sh-row" data-lost-done={r.first_name}>
                        <span className="min-w-0 flex-1">
                          <span className="sh-row-title block">{r.first_name} {r.last_name}{r.class ? ` · ${r.class}` : ''}</span>
                          <span className="sh-row-detail block text-meta text-ink-600">
                            {t(`schoolSetup.status.${r.status as 'reissued' | 'closed'}`)}{r.resolved_at ? ` · ${formatDay(r.resolved_at)}` : ''}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Group>
              )}
            </>
          );
        }}
      </Loadable>
      <HowItWorks id="setup-lost-how"><p>{t('schoolSetup.lostHow')}</p></HowItWorks>
      <Dialog open={asking !== null} title={t('schoolSetup.reissueTitle', { name: asking ? asking.first_name : '' })} onClose={() => setAsking(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAsking(null)}>{t('schoolSetup.cancel')}</Button>
            <Button busy={busy} onClick={() => void reissue()} data-confirm-reissue="">{t('schoolSetup.reissue')}</Button>
          </>
        }>
        <div className="space-y-3">
          <p>{t('schoolSetup.reissueBody', { name: asking?.first_name ?? '' })}</p>
          <TextField label={t('schoolSetup.reason')} value={reason} maxLength={200} onChange={(e) => setReason(e.currentTarget.value)} />
        </div>
      </Dialog>
    </div>
  );
}
