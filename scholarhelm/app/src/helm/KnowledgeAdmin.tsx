// Stage 3, Part 2 (Helm AI, Friday 1 January 2027): "School knowledge" for the school admin. Paste (or
// load from a text file) the handbook, term calendar, fee list, uniform and booklist, bus rules, exam
// information and policies. Saving goes through public.helm_doc_save (checked, rate-limited, logged),
// which cuts the text into parts for Helm AI to search. Demo documents only until the attorney approves.
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { BookOpen, FileText, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Alert, Button, EmptyState, ErrorState, Group, HowItWorks, PageHeader, Skeleton, TextField } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { formatDay } from '../lib/format';
import { t, tn } from '../lib/i18n';
import { friendlyError, supabase } from '../lib/supabase';

export const DOC_KINDS = ['handbook', 'calendar', 'fees', 'uniform_booklist', 'bus_rules', 'exams', 'policy', 'safeguarding', 'other'] as const;
type Kind = typeof DOC_KINDS[number];
interface DocRow { id: string; title: string; kind: Kind; chunks: number; characters: number; updated_at: string }

export default function KnowledgeAdmin() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<{ id: string | null; title: string; kind: Kind; body: string } | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!school) return;
    let live = true;
    void supabase.rpc('helm_docs_list', { p_school: school }).then(({ data, error: e }) => {
      if (!live) return;
      if (e) setError(friendlyError(e)); else { setError(null); setDocs((data as DocRow[]) ?? []); }
    });
    return () => { live = false; };
  }, [school, tick]);

  const openDoc = useCallback(async (d: DocRow) => {
    setNote(null);
    const { data, error: e } = await supabase.from('helm_docs').select('body').eq('id', d.id).single();
    if (e) { setNote({ ok: false, text: friendlyError(e) }); return; }
    setEditing({ id: d.id, title: d.title, kind: d.kind, body: (data as { body: string }).body });
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!school || !editing) return;
    if (!editing.title.trim()) { setNote({ ok: false, text: t('s3.kn.needTitle') }); return; }
    if (!editing.body.trim()) { setNote({ ok: false, text: t('s3.kn.needBody') }); return; }
    setBusy(true);
    const { error: err } = await supabase.rpc('helm_doc_save', { p_school: school, p_doc: editing.id, p_title: editing.title.trim(), p_kind: editing.kind, p_body: editing.body });
    setBusy(false);
    if (err) { setNote({ ok: false, text: friendlyError(err) }); return; }
    setNote({ ok: true, text: t('s3.kn.saved', { title: editing.title.trim() }) });
    setEditing(null);
    setTick((n) => n + 1);
  }

  async function remove(d: DocRow) {
    setNote(null);
    const { error: err } = await supabase.rpc('helm_doc_remove', { p_doc: d.id });
    setNote(err ? { ok: false, text: friendlyError(err) } : { ok: true, text: t('s3.kn.removed', { title: d.title }) });
    setTick((n) => n + 1);
  }

  function loadFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f || !editing) return;
    if (f.size > 60_000 * 4) { setNote({ ok: false, text: t('s3.kn.fileTooBig') }); return; }
    void f.text().then((text) => {
      if (text.length > 60_000) { setNote({ ok: false, text: t('s3.kn.fileTooBig') }); return; }
      setEditing((cur) => (cur ? { ...cur, body: text, title: cur.title || f.name.replace(/\.(txt|md)$/i, '') } : cur));
    });
  }

  return (
    <>
      <PageHeader title={t('s3.kn.title')} subtitle={t('s3.kn.subtitle')} />
      <div className="space-y-4">
        <Alert tone="info" title={t('s3.kn.title')}>{t('s3.kn.demoOnly')}</Alert>
        {error ? <ErrorState message={error} onRetry={() => setTick((n) => n + 1)} /> : !docs ? <Skeleton lines={6} /> : (
          <Group title={t('s3.kn.list')} count={docs.length} testid="helm-docs"
            action={!editing ? <Button variant="ghost" icon={Plus} onClick={() => { setNote(null); setEditing({ id: null, title: '', kind: 'handbook', body: '' }); }}>{t('s3.kn.add')}</Button> : undefined}>
            {docs.length === 0 ? <EmptyState icon={BookOpen} title={t('s3.kn.empty')} /> : (
              <ul className="sh-rows">
                {docs.map((d) => (
                  <li key={d.id} className="sh-row" data-helm-doc={d.title}>
                    <span className="sh-icon-badge" data-tone="brand" aria-hidden="true"><FileText className="size-[18px]" strokeWidth={1.9} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="sh-row-title block">{d.title}</span>
                      <span className="sh-row-detail block text-meta text-ink-600">{[t(`s3.kind.${d.kind}`), tn('s3.kn.chunks', d.chunks), formatDay(d.updated_at.slice(0, 10))].join(' · ')}</span>
                    </span>
                    <Button variant="ghost" icon={Pencil} onClick={() => void openDoc(d)} aria-label={t('s3.kn.edit', { title: d.title })}>{t('s3.kn.change')}</Button>
                    <Button variant="ghost" icon={Trash2} onClick={() => void remove(d)} aria-label={t('s3.kn.removeLabel', { title: d.title })}>{t('s3.kn.remove')}</Button>
                  </li>
                ))}
              </ul>
            )}
          </Group>
        )}
        {editing && (
          <Group title={editing.id ? t('s3.kn.edit', { title: editing.title }) : t('s3.kn.add')} testid="helm-doc-form">
            <form className="space-y-4 py-3" onSubmit={(e) => void save(e)}>
              <TextField label={t('s3.kn.docTitle')} value={editing.title} maxLength={120} onChange={(e) => { const v = e.currentTarget.value; setEditing((c) => (c ? { ...c, title: v } : c)); }} />
              <label className="block">
                <span className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('s3.kn.kind')}</span>
                <select className="min-h-11 w-full rounded-field border border-line bg-white px-3" value={editing.kind} data-helm-doc-kind=""
                  onChange={(e) => { const v = e.currentTarget.value as Kind; setEditing((c) => (c ? { ...c, kind: v } : c)); }}>
                  {DOC_KINDS.map((k) => <option key={k} value={k}>{t(`s3.kind.${k}`)}</option>)}
                </select>
              </label>
              <div>
                <label htmlFor="helm-doc-body" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('s3.kn.body')}</label>
                <textarea id="helm-doc-body" rows={10} maxLength={60000} value={editing.body} aria-describedby="helm-doc-body-help"
                  onChange={(e) => { const v = e.currentTarget.value; setEditing((c) => (c ? { ...c, body: v } : c)); }}
                  className="w-full rounded-control border border-ink-500 bg-white p-4 focus:border-2 focus:border-helm" />
                <p id="helm-doc-body-help" className="mt-1 text-caption text-ink-600">{t('s3.kn.bodyHelp')}</p>
              </div>
              <div>
                <label htmlFor="helm-doc-file" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('s3.kn.file')}</label>
                <input id="helm-doc-file" type="file" accept=".txt,.md,text/plain,text/markdown" onChange={loadFile} aria-describedby="helm-doc-file-help"
                  className="block min-h-11 w-full text-body" />
                <p id="helm-doc-file-help" className="mt-1 text-caption text-ink-600">{t('s3.kn.fileHelp')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" icon={Save} disabled={busy}>{t('s3.kn.save')}</Button>
                <Button variant="secondary" onClick={() => setEditing(null)}>{t('s3.kn.cancel')}</Button>
              </div>
            </form>
          </Group>
        )}
        {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
        <HowItWorks id="helm-knowledge-how"><p>{t('s3.kn.how')}</p></HowItWorks>
      </div>
    </>
  );
}
