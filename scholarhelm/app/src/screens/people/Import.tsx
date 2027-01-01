// Import people from a spreadsheet (step 4, school admin; Excel files and
// parents with their children in one file since step 4c). The file is read
// on this computer only to show a preview; `create_accounts` checks every
// column again on the server (phone +1 876 or +1 658, formula cells refused in names,
// classes and children that exist), adds nobody unless every row is right,
// and gives back one set-up code per person to print on slips.
import { useState, type FormEvent } from 'react';
import { FileUp, Users } from 'lucide-react';
import { Alert, Button, Card, HowItWorks, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useFreshCheck } from '../../auth/FreshCheck';
import { t, type StringKey } from '../../lib/i18n';
import { callFunction } from '../../lib/supabase';
import { parseCsv, rowsToPeople, type ImportRow } from '../../lib/csv';
import { looksLikeXlsx, readXlsx, XlsxError, XLSX_LIMITS } from '../../lib/xlsx';
import { CodeSlips, type MadeAccount } from './Codes';
import { accountError } from './Invite';

interface RowError { row: number; field: string; message: string }

export default function Import() {
  const { active } = useAuth();
  const school = active?.school;
  const fresh = useFreshCheck();
  const [text, setText] = useState('');
  const [people, setPeople] = useState<ImportRow[] | null>(null);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<RowError[]>([]);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<MadeAccount[] | null>(null);
  const [fromFile, setFromFile] = useState<string | null>(null);

  function read(src: string) {
    setFromFile(null);
    readRows(parseCsv(src));
  }

  function readRows(rows: string[][]) {
    setRowErrors([]);
    setProblem(null);
    const parsed = rowsToPeople(rows);
    if (parsed.people.length === 0) { setPeople(null); setProblem(t('import.empty')); return; }
    if (parsed.people.length > 300) { setPeople(null); setProblem(t('import.tooMany')); return; }
    setPeople(parsed.people);
    setUnknown(parsed.unknown);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (looksLikeXlsx(bytes) || /\.xlsx$/i.test(file.name)) {
      // Excel: read on this computer with size limits (lib/xlsx.ts).
      if (file.size > XLSX_LIMITS.fileBytes) { setPeople(null); setProblem(t('import.xlsxTooBig')); return; }
      try {
        const rows = readXlsx(await file.arrayBuffer());
        setText('');
        setFromFile(file.name);
        readRows(rows);
      } catch (err) {
        setPeople(null);
        setFromFile(null);
        setProblem(xlsxProblem(err));
      }
      return;
    }
    // A school list is small; anything over 1 MB is not a list of people.
    if (file.size > 1_048_576) { setProblem(t('import.tooMany')); return; }
    const src = await file.text();
    setText(src);
    read(src);
  }

  async function make(e: FormEvent) {
    e.preventDefault();
    if (!school || !people) return;
    setBusy(true);
    if (!(await fresh.ensure())) { setBusy(false); return; }
    const r = await callFunction<{ accounts: MadeAccount[] }>('create_accounts', { school_id: school.id, source: 'import', people });
    setBusy(false);
    if (r.ok) { setMade(r.data.accounts); return; }
    if (r.error === 'rows_refused') { setRowErrors((r.body.errors as RowError[]) ?? []); return; }
    setProblem(accountError(r.error, r.body));
  }

  return (
    <>
      <PageHeader title={t('import.title')} subtitle={school?.name} />
      <div className="space-y-4">
        {made ? (
          <CodeSlips accounts={made} schoolCode={school?.short_code ?? ''} schoolName={school?.name ?? ''} />
        ) : (
          <>
            <Card>
              <div className="space-y-4">
                {/* Stage 2, Checkpoint 2: one short sentence; the column list and the rules fold into "How this works". */}
                <HowItWorks summary={t('imp2.summary')} id="import-how">
                  <p>{t('import.intro')}</p>
                  <p>{t('imp2.cols')}</p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>{t('imp2.rule1')}</li>
                    <li>{t('imp2.rule2')}</li>
                    <li>{t('imp2.rule3')}</li>
                  </ul>
                </HowItWorks>
                <div className="space-y-1">
                  <label htmlFor="import-file" className="block px-1 text-caption font-semibold text-ink-600">{t('import.file')}</label>
                  <input id="import-file" type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="block min-h-12 w-full text-body file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-fill file:px-4 file:font-semibold"
                    onChange={(e) => void onFile(e.currentTarget.files?.[0])} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="import-paste" className="block px-1 text-caption font-semibold text-ink-600">{t('import.paste')}</label>
                  <textarea id="import-paste" rows={5} value={text} onChange={(e) => setText(e.currentTarget.value)}
                    className="block w-full rounded-control border border-ink-500 bg-white p-4 font-mono text-body focus:border-2 focus:border-helm" />
                </div>
                <Button variant="secondary" icon={FileUp} onClick={() => read(text)}>{t('import.read')}</Button>
              </div>
            </Card>
            {problem && <Alert tone="error" title={t('import.refusedTitle')}>{problem}</Alert>}
            {rowErrors.length > 0 && (
              <Alert tone="error" title={t('import.refusedTitle')}>
                <p>{t('import.refused')}</p>
                <ul className="mt-2 list-disc space-y-1 pl-6" data-row-errors="">
                  {rowErrors.map((e) => <li key={`${e.row}-${e.field}`}><span className="font-semibold">{t('import.row', { row: e.row + 1 })}:</span> {e.message}</li>)}
                </ul>
              </Alert>
            )}
            {people && (
              <Card title={people.length === 1 ? t('import.previewOne') : t('import.preview', { n: people.length })}>
                <form onSubmit={make} className="space-y-4">
                  {fromFile && <p className="text-caption text-ink-600" data-from-xlsx="">{t('import.fromXlsx', { name: fromFile })}</p>}
                  {unknown.length > 0 && <p className="text-caption text-ink-600">{t('import.unknown', { cols: unknown.join(', ') })}</p>}
                  <ul className="divide-y divide-line" aria-label={t('import.title')}>
                    {people.slice(0, 50).map((p, i) => (
                      <li key={i} className="flex min-h-12 items-center justify-between gap-4 py-2">
                        <span className="font-semibold">{`${p.first_name ?? ''} ${p.last_name ?? ''}`.trim()}</span>
                        <span className="text-caption text-ink-600">
                          {[KIND_KEYS[normKind(p.kind)] ? t(KIND_KEYS[normKind(p.kind)]!) : p.kind ?? '', p.class,
                            normKind(p.kind) === 'parent' && p.children ? t('import.childrenOf', { numbers: p.children }) : null,
                            // 27 December 2026: a student's email is how they sign in; it can be added later.
                            normKind(p.kind) === 'student' && !p.email ? t('people.noEmailYet') : null].filter(Boolean).join(' · ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button type="submit" full icon={Users} busy={busy}>{t('import.make')}</Button>
                </form>
              </Card>
            )}
          </>
        )}
      </div>
      {fresh.dialog}
    </>
  );
}

const KIND_KEYS: Record<string, StringKey | undefined> = {
  student: 'import.kind.student', parent: 'import.kind.parent', teacher: 'import.kind.teacher', school_admin: 'import.kind.school_admin',
};

function normKind(k: string | undefined): string {
  const v = (k ?? '').trim().toLowerCase();
  return v === 'admin' || v === 'school admin' ? 'school_admin' : v === 'staff' ? 'teacher' : v;
}

function xlsxProblem(err: unknown): string {
  if (!(err instanceof XlsxError)) return t('import.xlsxNotRead');
  switch (err.code) {
    case 'formula': return t('import.xlsxFormula', { cell: err.detail || '?' });
    case 'too_big': return t('import.xlsxTooBig');
    case 'too_many_rows': return t('import.tooMany');
    default: return t('import.xlsxNotRead');
  }
}
