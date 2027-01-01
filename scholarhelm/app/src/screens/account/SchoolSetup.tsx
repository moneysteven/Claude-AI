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
      <PageHeader title={t('setup.title')} subtitle={t('setup.subtitle')} />
      <div className="space-y-4" data-school-setup={section}>
        <Segmented label={t('setup.sections')} name="setup-section" value={section}
          onChange={(v) => setParams({ section: v }, { replace: true })}
          options={SECTIONS.map((s) => ({ value: s, text: t(`setup.${s}`) }))} />
        {section === 'uniform' && (
          <SupplyEditor key="uniform" school={school} kinds={['uniform']} placeholder={t('setup.uniformPlaceholder')} testid="setup-uniform" />
        )}
        {section === 'booklist' && (
          <SupplyEditor key="booklist" school={school} kinds={['book', 'stationery']} placeholder={t('setup.booklistPlaceholder')} testid="setup-booklist" />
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
    if (!school || subject.trim().length < 2 || topic.trim().length < 2) { setNote({ ok: false, text: t('setup.topicNeeded') }); return; }
    const { error: err } = await supabase.rpc('add_revision_topic', { p_school: school, p_level: level, p_subject: subject.trim(), p_topic: topic.trim() });
    if (err) setNote({ ok: false, text: friendlyError(err) });
    else { setNote({ ok: true, text: t('setup.topicAdded', { topic: topic.trim(), level: EXAM_NAME[level] }) }); setTopic(''); setTick((n) => n + 1); }
  }
  async function remove(id: string, name: string) {
    const { error: err } = await supabase.rpc('remove_revision_topic', { p_topic: id });
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('setup.topicRemoved', { topic: name }) });
    setTick((n) => n + 1);
  }
  async function save() {
    if (!editing) return;
    if (editing.subject.trim().length < 2 || editing.name.trim().length < 2) { setNote({ ok: false, text: t('setup.topicNeeded') }); return; }
    setBusy(true);
    const { error: err } = await supabase.rpc('edit_revision_topic', { p_topic: editing.id, p_subject: editing.subject.trim(), p_name: editing.name.trim() });
    setBusy(false);
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('setup.saved', { item: editing.name.trim() }) });
    setEditing(null);
    setTick((n) => n + 1);
  }
  return (
    <div className="space-y-4" data-topics-editor={level}>
      <Segmented label={t('setup.level')} name="setup-level" value={level} onChange={(v) => setLevel(v)}
        options={EXAM_LEVELS.map((l) => ({ value: l, text: EXAM_NAME[l] }))} />
      <p className="sh-summary sh-readable text-caption text-ink-600" data-owner-placeholder="">
        {(sample || subjects.length === 0) && <>{t('setup.topicsPlaceholder')} </>}{t('setup.topicsSource')}
      </p>
      {error ? <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} /> : !rows ? <Skeleton lines={6} /> : subjects.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t('setup.noTopics', { level: EXAM_NAME[level] })} />
      ) : subjects.map((s) => (
        <Group key={s.name} title={s.name} count={s.topics.length} testid={`setup-topics-${s.key}`}>
          <ul className="sh-rows">
            {s.topics.map((x) => (
              <li key={x.id} className="sh-row" data-admin-topic={x.key}>
                <span className="min-w-0 flex-1">
                  <span className="sh-row-title block">{x.name}</span>
                  {x.sample && <span className="sh-row-detail block text-meta text-ink-600">{t('setup.sample')}</span>}
                </span>
                <Button variant="ghost" icon={Pencil} onClick={() => setEditing({ id: x.id, subject: s.name, name: x.name })}
                  aria-label={t('setup.editLabel', { item: x.name })}>{t('setup.edit')}</Button>
                <Button variant="ghost" icon={Trash2} onClick={() => void remove(x.id, x.name)} aria-label={t('sup.removeLabel', { item: x.name })}>{t('meet.remove')}</Button>
              </li>
            ))}
          </ul>
        </Group>
      ))}
      <Group title={t('setup.addTopicTitle')} testid="setup-topic-add">
        <form className="space-y-3 py-3" onSubmit={(e) => void add(e)}>
          <TextField label={t('setup.subject')} value={subject} maxLength={80} list="setup-subjects" onChange={(e) => setSubject(e.currentTarget.value)} />
          <datalist id="setup-subjects">{subjects.map((s) => <option key={s.name} value={s.name} />)}</datalist>
          <TextField label={t('setup.topic')} value={topic} maxLength={120} onChange={(e) => setTopic(e.currentTarget.value)} />
          <Button type="submit" icon={Plus}>{t('setup.addTopic')}</Button>
        </form>
      </Group>
      {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
      <HowItWorks id="setup-topics-how"><p>{t('setup.topicsHow')}</p></HowItWorks>
      <Dialog open={editing !== null} title={t('setup.editTopicTitle')} onClose={() => setEditing(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>{t('setup.cancel')}</Button>
            <Button busy={busy} onClick={() => void save()} data-save-topic="">{t('setup.save')}</Button>
          </>
        }>
        <div className="space-y-3">
          <TextField label={t('setup.subjectName')} value={editing?.subject ?? ''} maxLength={80}
            onChange={(e) => { const v = e.currentTarget.value; setEditing((x) => x && { ...x, subject: v }); }} />
          <TextField label={t('setup.topicName')} value={editing?.name ?? ''} maxLength={120}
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
  const [reason, setReason] = useState(t('setup.reasonDefault'));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  async function reissue() {
    if (!asking) return;
    if (reason.trim().length < 3) { setNote({ ok: false, text: t('setup.reasonNeeded') }); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('reissue_student_id_code', { p_student: asking.student_id, p_reason: reason.trim() });
    setBusy(false);
    const name = `${asking.first_name} ${asking.last_name}`;
    setAsking(null);
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('setup.reissued', { name, n: (data as { version: number }).version }) });
    state.reload();
  }
  async function found(r: LostReport) {
    const { error } = await supabase.rpc('close_id_card_report', { p_report: r.id });
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('setup.closed', { name: `${r.first_name} ${r.last_name}` }) });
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
              <Group title={t('setup.lostOpen')} count={open.length} testid="setup-lost-open">
                {open.length === 0 ? <p className="py-3 text-ink-600">{t('setup.lostNone')}</p> : (
                  <ul className="sh-rows">
                    {open.map((r) => {
                      const name = `${r.first_name} ${r.last_name}`;
                      return (
                        <li key={r.id} className="sh-row sh-lost-row" data-lost-row={r.first_name}>
                          <span className="min-w-0 flex-1">
                            <span className="sh-row-title block">{name}{r.class ? ` · ${r.class}` : ''}</span>
                            <span className="sh-row-detail block text-meta text-ink-600">
                              {t('setup.lostBy', { name: r.reported_by ?? '-', date: formatDay(r.reported_at) })}
                              {r.card_version ? ` · ${t('setup.lostCard', { n: r.card_version })}` : ''}
                            </span>
                            {r.note && <span className="sh-row-detail block text-meta text-ink-600">{r.note}</span>}
                          </span>
                          <span className="sh-lost-actions">
                            <Button icon={KeyRound} onClick={() => { setReason(t('setup.reasonDefault')); setAsking(r); }}
                              aria-label={t('setup.reissueLabel', { name })} data-reissue="">{t('setup.reissue')}</Button>
                            <Button variant="ghost" onClick={() => void found(r)} aria-label={t('setup.foundLabel', { name })}>{t('setup.found')}</Button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Group>
              {done.length > 0 && (
                <Group title={t('setup.lostDone')} count={done.length} testid="setup-lost-done">
                  <ul className="sh-rows">
                    {done.map((r) => (
                      <li key={r.id} className="sh-row" data-lost-done={r.first_name}>
                        <span className="min-w-0 flex-1">
                          <span className="sh-row-title block">{r.first_name} {r.last_name}{r.class ? ` · ${r.class}` : ''}</span>
                          <span className="sh-row-detail block text-meta text-ink-600">
                            {t(`setup.status.${r.status as 'reissued' | 'closed'}`)}{r.resolved_at ? ` · ${formatDay(r.resolved_at)}` : ''}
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
      <HowItWorks id="setup-lost-how"><p>{t('setup.lostHow')}</p></HowItWorks>
      <Dialog open={asking !== null} title={t('setup.reissueTitle', { name: asking ? asking.first_name : '' })} onClose={() => setAsking(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAsking(null)}>{t('setup.cancel')}</Button>
            <Button busy={busy} onClick={() => void reissue()} data-confirm-reissue="">{t('setup.reissue')}</Button>
          </>
        }>
        <div className="space-y-3">
          <p>{t('setup.reissueBody', { name: asking?.first_name ?? '' })}</p>
          <TextField label={t('setup.reason')} value={reason} maxLength={200} onChange={(e) => setReason(e.currentTarget.value)} />
        </div>
      </Dialog>
    </div>
  );
}
