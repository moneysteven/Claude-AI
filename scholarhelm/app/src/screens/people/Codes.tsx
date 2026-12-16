// The one-time set-up codes, shown once to the school admin after an
// invite, an import or a new code (step 4). There is no email or text
// message service, so the admin hands each code over in person or prints
// the slips (students: one page of slips per class).
import { Printer } from 'lucide-react';
import { Alert, Button, Card } from '../../design';
import { t } from '../../lib/i18n';
import { formatDay } from '../../lib/format';
import { waLink } from '../../lib/whatsapp';

export interface MadeAccount {
  row?: number; name: string; kind: string; ok: boolean; login?: string; code?: string; expires_at?: string;
  class?: string | null; student_number?: string | null; phone?: string | null;
}

export function setUpLink(): string {
  return `${window.location.origin}/set-up`;
}

function signsInWith(a: MadeAccount, schoolCode: string): string {
  return a.kind === 'student' ? `${t('auth.schoolCode')} ${schoolCode}, ${t('auth.studentNumber').toLowerCase()} ${a.student_number ?? ''}` : a.login ?? '';
}

/** One code on screen: large, easy to read out, with the date it stops working. */
export function CodeCard({ a, schoolCode }: { a: MadeAccount; schoolCode: string }) {
  const wa = waLink(t('code.whatsAppText', { link: setUpLink() }), a.phone ?? null);
  return (
    <Card title={t('code.title', { name: a.name })}>
      <div className="space-y-3" data-print-area="">
        <p className="text-caption text-ink-600" data-print-hide="">{t('code.once')}</p>
        <p className="font-mono text-[2rem] font-bold tracking-[0.12em]" data-setup-code="">{a.code}</p>
        <dl className="space-y-1">
          <div><dt className="inline font-semibold">{t('code.login')}: </dt><dd className="inline break-all">{signsInWith(a, schoolCode)}</dd></div>
          <div><dd>{t('code.expires', { date: a.expires_at ? formatDay(a.expires_at) : '' })}</dd></div>
        </dl>
        <p className="text-caption">{t('code.slipSteps', { link: setUpLink() })}</p>
        <div className="flex flex-wrap gap-2" data-print-hide="">
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>{t('code.print')}</Button>
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-2 font-semibold">{t('code.whatsApp')}</a>}
        </div>
      </div>
    </Card>
  );
}

/** Every code from an import, with printable slips grouped by class. */
export function CodeSlips({ accounts, schoolCode, schoolName }: { accounts: MadeAccount[]; schoolCode: string; schoolName: string }) {
  const made = accounts.filter((a) => a.ok);
  const groups = new Map<string, MadeAccount[]>();
  for (const a of made) {
    const key = a.kind === 'student' ? a.class ?? t('import.noClass') : t('import.noClass');
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  return (
    <div className="space-y-4">
      <Alert tone="success" title={t('import.doneTitle')}>
        {t('import.done', { n: made.length })}
      </Alert>
      {accounts.filter((a) => !a.ok).map((a) => (
        <Alert key={`${a.row}-${a.name}`} tone="error" title={t('import.refusedTitle')}>{t('import.failedOne', { name: a.name })}</Alert>
      ))}
      <Button icon={Printer} onClick={() => window.print()}>{t('import.printSlips')}</Button>
      <div data-print-area="" className="space-y-6">
        {[...groups.entries()].map(([group, list]) => (
          <section key={group} aria-label={group} className="space-y-2" style={{ breakAfter: 'page' }}>
            <h2 className="text-title-sm font-bold">{group}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {list.map((a) => (
                <li key={`${a.row}-${a.code}`} className="print-slip sh-card rounded-card border border-line bg-white p-4" data-slip="">
                  <p className="text-caption text-ink-600">{t('code.slipTitle')} · {schoolName}</p>
                  <p className="font-semibold">{a.name} · {t(`import.kind.${a.kind}` as 'import.kind.student')}</p>
                  <p className="font-mono text-[1.5rem] font-bold tracking-[0.12em]" data-setup-code="">{a.code}</p>
                  <p className="text-caption break-all">{t('code.login')}: {signsInWith(a, schoolCode)}</p>
                  <p className="text-caption">{t('code.expires', { date: a.expires_at ? formatDay(a.expires_at) : '' })}</p>
                  <p className="text-caption">{t('code.slipSteps', { link: setUpLink() })}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
