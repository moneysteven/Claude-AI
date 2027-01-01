// The term report card (step 4b). Families read a child's report once
// the school releases it, with a print view. The form teacher (or the
// school admin) writes the comment and releases each report.
import { useEffect, useState } from 'react';
import { ChevronLeft, Download, FileText, Printer, Send, Save } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Loadable, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { CommentBank } from './CommentBank';
import { GradeValue } from '../../design/bold';
import { formatDay } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { SelectField } from '../academics/shared';
import { useFreshCheck } from '../../auth/FreshCheck';
import { buildReportPdf, reportFileName, saveFile, type ReportForPdf } from '../../lib/reportPdf';

interface ReportData {
  /** false: the school has not released this report yet (nothing else is sent). */
  ready?: boolean;
  student: string; class: string | null; school: string; term: string; term_id: string; starts_on: string; ends_on: string;
  status: 'draft' | 'published'; published_at: string | null; comment: string | null; principal_comment: string | null;
  subjects: { subject: string; percent: number | null; grade: string | null; comment: string | null }[];
  attendance: { present: number; absent: number; late: number; marked: number };
}
interface Pupil { student_id: string; name: string; status: 'none' | 'draft' | 'published'; comment: string | null }

export default function Report() {
  const { active } = useAuth();
  const family = active?.role === 'parent' || active?.role === 'student';
  return (
    <>
      <PageHeader title={t('rep.title')} subtitle={active?.school?.name} />
      {family ? <FamilyReport /> : <StaffReports />}
    </>
  );
}

function FamilyReport() {
  const [kids, setKids] = useState<{ id: string; name: string }[] | null>(null);
  const [kid, setKid] = useState('');
  useEffect(() => {
    void supabase.from('students').select('id, first_name, preferred_name, last_name').is('deleted_at', null).order('first_name')
      .then(({ data }) => {
        const list = ((data as { id: string; first_name: string; preferred_name: string | null; last_name: string }[]) ?? [])
          .map((s) => ({ id: s.id, name: `${s.preferred_name ?? s.first_name} ${s.last_name}` }));
        setKids(list);
        setKid(list[0]?.id ?? '');
      });
  }, []);
  if (!kids) return null;
  if (kids.length === 0) return <Card><EmptyState icon={FileText} title={t('rep.noChild')} /></Card>;
  return (
    <div className="space-y-4">
      {kids.length > 1 && (
        <SelectField label={t('rep.child')} value={kid} onChange={setKid}>
          {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </SelectField>
      )}
      {kid && <ReportView key={kid} student={kid} />}
    </div>
  );
}

function ReportView({ student, term }: { student: string; term?: string }) {
  const state = useRpc<ReportData>('term_report', { p_student: student, p_term: term ?? null });
  if (state.error && /not ready/i.test(state.error)) return <Card><EmptyState icon={FileText} title={t('rep.notReady')} /></Card>;
  return (
    <Loadable state={state} lines={6}>
      {(r) => (r.ready === false ? <Card><EmptyState icon={FileText} title={t('rep.notReady')} /></Card> : <ReportCard r={r} student={student} />)}
    </Loadable>
  );
}

export function ReportCard({ r, student }: { r: ReportData; student: string }) {
  const a = r.attendance;
  const { active } = useAuth();
  // Parents and staff download a released report (step 4c); students read and print it.
  const canDownload = r.status === 'published' && active?.role !== 'student';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={Printer} onClick={() => window.print()}>{t('rep.print')}</Button>
        {canDownload && <DownloadPdf r={r} student={student} />}
      </div>
      <Card>
        <article data-print-area="" data-report="" className="space-y-4">
          <header>
            <p className="text-caption font-semibold text-ink-600">{r.school}</p>
            <h2 className="text-title-sm font-bold">{t('rep.heading', { term: r.term })}</h2>
            <p className="font-semibold">{r.student}{r.class ? ` · ${r.class}` : ''}</p>
            <p className="text-caption text-ink-600">{t('rep.dates', { from: formatDay(r.starts_on), to: formatDay(r.ends_on) })}</p>
            {r.status === 'draft' && <Badge kind="pending">{t('rep.draft')}</Badge>}
          </header>
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{t('rep.subjects')}</caption>
            <thead>
              <tr className="border-b border-line text-caption text-ink-600">
                <th scope="col" className="py-2 font-semibold">{t('rep.subject')}</th>
                <th scope="col" className="py-2 text-right font-semibold">{t('rep.mark')}</th>
                <th scope="col" className="py-2 text-right font-semibold">{t('rep.grade')}</th>
              </tr>
            </thead>
            <tbody>
              {r.subjects.length === 0 && <tr><td colSpan={3} className="py-2 text-ink-600">{t('rep.noMarks')}</td></tr>}
              {r.subjects.map((s) => (
                <tr key={s.subject} className="border-b border-line align-top">
                  <td className="py-2">
                    <span className="block font-semibold">{s.subject}</span>
                    {s.comment && <span className="block text-caption text-ink-600">{s.comment}</span>}
                  </td>
                  <td className="py-2 text-right">{s.percent === null ? '' : <GradeValue pct={s.percent}>{`${s.percent}%`}</GradeValue>}</td>
                  <td className="py-2 text-right font-semibold">{s.grade ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <section aria-label={t('rep.attendance')}>
            <h3 className="font-semibold">{t('rep.attendance')}</h3>
            <p>{a.marked === 0 ? t('rep.noRegister') : t('rep.attendanceLine', { present: a.present, marked: a.marked, absent: a.absent, late: a.late })}</p>
          </section>
          <section aria-label={t('rep.formComment')}>
            <h3 className="font-semibold">{t('rep.formComment')}</h3>
            <p>{r.comment ?? t('rep.noComment')}</p>
          </section>
          {r.principal_comment && (
            <section aria-label={t('rep.principalComment')}>
              <h3 className="font-semibold">{t('rep.principalComment')}</h3>
              <p>{r.principal_comment}</p>
            </section>
          )}
          {r.published_at && <p className="text-caption text-ink-600">{t('rep.released', { date: formatDay(r.published_at) })}</p>}
        </article>
      </Card>
    </div>
  );
}

/** Download as a PDF: a fresh sign-in first, then the server's checked, logged copy of the report. */
function DownloadPdf({ r, student }: { r: ReportData; student: string }) {
  const fresh = useFreshCheck();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function download() {
    setMsg(null);
    setBusy(true);
    if (!(await fresh.ensure())) { setBusy(false); return; }
    const { data, error } = await supabase.rpc('term_report_download', { p_student: student, p_term: r.term_id });
    setBusy(false);
    if (error || !data) { setMsg({ ok: false, text: friendlyError(error) }); return; }
    const report = data as ReportForPdf;
    saveFile(buildReportPdf(report), reportFileName(report));
    setMsg({ ok: true, text: t('rep.downloaded') });
  }
  return (
    <>
      <Button variant="secondary" icon={Download} busy={busy} onClick={() => void download()} aria-describedby="rep-download-help">{t('rep.download')}</Button>
      <p id="rep-download-help" className="w-full text-caption text-ink-600">{t('rep.downloadHelp')}</p>
      {msg && <div className="w-full" aria-live="polite">{msg.ok ? <p className="text-caption text-ink-600" data-downloaded="">{msg.text}</p>
        : <Alert tone="error" title={t('rep.downloadNotDone')}>{msg.text}</Alert>}</div>}
      {fresh.dialog}
    </>
  );
}

function StaffReports() {
  const { active } = useAuth();
  const admin = active?.role === 'school_admin';
  const [classes, setClasses] = useState<{ id: string; name: string }[] | null>(null);
  const [cls, setCls] = useState('');
  const [terms, setTerms] = useState<{ id: string; name: string }[]>([]);
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<Pupil | null>(null);
  useEffect(() => {
    if (!active?.school) return;
    let q = supabase.from('classes').select('id, name').eq('school_id', active.school.id).is('deleted_at', null).order('name');
    if (!admin) q = q.eq('form_teacher_id', active.membership_id);
    void q.then(({ data }) => { const l = (data as { id: string; name: string }[]) ?? []; setClasses(l); setCls(l[0]?.id ?? ''); });
    void supabase.from('terms').select('id, name, starts_on').eq('school_id', active.school.id).order('starts_on', { ascending: false })
      .then(({ data }) => {
        const today = new Date().toISOString().slice(0, 10);
        const l = ((data as { id: string; name: string; starts_on: string }[]) ?? []).filter((x) => x.starts_on <= today);
        setTerms(l); setTerm(l[0]?.id ?? '');
      });
  }, [active, admin]);
  const list = useRpc<Pupil[]>(cls && term ? 'report_class_list' : null, { p_class: cls, p_term: term });
  if (!classes) return null;
  if (classes.length === 0) return <Card><EmptyState icon={FileText} title={t('rep.noForm')} /></Card>;
  if (open) return <EditReport pupil={open} term={term} onBack={() => { setOpen(null); list.reload(); }} />;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label={t('rep.class')} value={cls} onChange={setCls}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
        <SelectField label={t('rep.term')} value={term} onChange={setTerm}>{terms.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField>
      </div>
      <Card>
        <Loadable state={list} lines={4}>
          {(rows) => (
            <ul className="divide-y divide-line" aria-label={t('rep.pupils')}>
              {rows.map((p) => (
                <li key={p.student_id}>
                  <button type="button" onClick={() => setOpen(p)} className="flex min-h-12 w-full items-center gap-4 text-left focus-visible:outline-2">
                    <span className="flex-1 font-semibold">{p.name}</span>
                    <Badge kind={p.status === 'published' ? 'approved' : p.status === 'draft' ? 'pending' : 'neutral'}>
                      {p.status === 'published' ? t('rep.statusReleased') : p.status === 'draft' ? t('rep.statusDraft') : t('rep.statusNone')}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Loadable>
      </Card>
    </div>
  );
}

function EditReport({ pupil, term, onBack }: { pupil: Pupil; term: string; onBack: () => void }) {
  const [comment, setComment] = useState(pupil.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [v, setV] = useState(0);
  async function save(release: boolean) {
    setBusy(true);
    const { error } = await supabase.rpc('save_report_card', { p_student: pupil.student_id, p_term: term, p_comment: comment, p_release: release });
    setBusy(false);
    setMsg(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: release ? t('rep.releasedNow') : t('rep.saved') });
    setV((n) => n + 1);
  }
  return (
    <div className="space-y-4">
      <Button variant="ghost" icon={ChevronLeft} onClick={onBack} data-page-back="">{t('rep.back')}</Button>
      <Card title={t('rep.writeFor', { name: pupil.name })}>
        <div className="space-y-4">
          <label htmlFor="rep-comment" className="block px-1 text-caption font-semibold text-ink-600">{t('rep.formComment')}</label>
          <textarea id="rep-comment" rows={4} maxLength={1000} value={comment} onChange={(e) => setComment(e.currentTarget.value)}
            className="block w-full rounded-control border border-ink-500 bg-white p-4 text-body focus:border-2 focus:border-helm" />
          {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('rep.doneTitle') : t('rep.notDone')}>{msg.text}</Alert>}
          {/* Stage 2, Checkpoint 3: the comment bank adds a sentence to the end of the comment. */}
          <CommentBank pupilName={pupil.name} onPick={(text) => setComment((c) => (c.trim() ? `${c.trim()} ${text}` : text).slice(0, 1000))} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Save} busy={busy} onClick={() => void save(false)}>{t('rep.saveDraft')}</Button>
            <Button icon={Send} busy={busy} onClick={() => void save(true)}>{t('rep.release')}</Button>
          </div>
        </div>
      </Card>
      <ReportView key={v} student={pupil.student_id} term={term} />
    </div>
  );
}
