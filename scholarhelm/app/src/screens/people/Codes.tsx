// The one-time set-up codes, shown once to the school admin after an
// invite, an import or a new code (step 4). The admin hands each code over
// in person, prints the slips (students: one page of slips per class) or
// shares it by WhatsApp (step 4c: a free wa.me link, the admin presses
// send). Email through Resend shows only when the owner has switched it on
// (the `send-setup-code` Edge Function says so). There is no SMS.
// Owner, 27 December 2026: students sign in with an email too, so their
// codes read and share like everyone else's. A student added with no email
// gets no code: they are listed under "No sign-in email yet".
import { useEffect, useState } from 'preact/hooks';
import { Mail, MessageCircle, Printer } from 'lucide-react';
import { Alert, Button, Card, buttonClass } from '../../design';
import { t } from '../../lib/i18n';
import { formatDay } from '../../lib/format';
import { waLink } from '../../lib/whatsapp';
import { callFunction } from '../../lib/supabase';
import { useFreshCheck } from '../../auth/FreshCheck';
import { publicSiteOrigin } from '../../lib/native';

export interface MadeAccount {
  row?: number; name: string; kind: string; ok: boolean; login?: string; code?: string; expires_at?: string;
  class?: string | null; student_number?: string | null; phone?: string | null; setup_id?: string; no_email?: boolean;
}

/** The WhatsApp message: the first name, the code, the set-up address and the last day. Nothing else about the person. */
export function whatsAppText(a: MadeAccount, schoolCode: string): string {
  const vars = { first: a.name.trim().split(/\s+/)[0] ?? '', code: a.code ?? '', link: setUpLink(),
                 date: a.expires_at ? formatDay(a.expires_at) : '', school: schoolCode };
  return t('code.whatsAppText', vars);
}

/** wa.me straight to the number when there is a Jamaican one, else WhatsApp asks which chat. */
function whatsAppHref(a: MadeAccount, schoolCode: string): string {
  const text = whatsAppText(a, schoolCode);
  return (a.phone ? waLink(text, a.phone) : null) ?? waLink(text)!;
}

let emailOn: Promise<boolean> | null = null;
/** Whether the owner has switched email on (asked once per page load). */
function useEmailOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    emailOn ??= callFunction<{ email: boolean }>('send-setup-code', { action: 'status' })
      .then((r) => r.ok && r.data.email === true, () => false);
    let live = true;
    void emailOn.then((v) => { if (live) setOn(v); });
    return () => { live = false; };
  }, []);
  return on;
}

/** WhatsApp and, when switched on, email for one code. */
function ShareCode({ a, schoolCode, emailAvailable, compact }: { a: MadeAccount; schoolCode: string; emailAvailable: boolean; compact?: boolean }) {
  const fresh = useFreshCheck();
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'off' | 'failed' | 'refused'>('idle');
  const [detail, setDetail] = useState('');
  const canEmail = emailAvailable && !!a.login && !!a.setup_id && !!a.code;
  async function email() {
    setState('busy');
    if (!(await fresh.ensure())) { setState('idle'); return; }
    const r = await callFunction<{ sent: true }>('send-setup-code', { action: 'email', setup_id: a.setup_id, code: a.code });
    if (r.ok) { setState('sent'); return; }
    if (r.error === 'email_off') { setState('off'); return; }
    if (r.error === 'email_not_sent') { setState('failed'); return; }
    setDetail(typeof r.body.detail === 'string' ? r.body.detail : '');
    setState('refused');
  }
  return (
    <div className="space-y-2" data-print-hide="" data-share-code="">
      <div className="flex flex-wrap gap-2">
        <a href={whatsAppHref(a, schoolCode)} target="_blank" rel="noreferrer" data-whatsapp=""
          aria-label={t('code.whatsAppLabel', { name: a.name })}
          className={`${buttonClass('secondary', 'normal')} no-underline hover:no-underline`}>
          <MessageCircle aria-hidden="true" className="size-5 shrink-0" /><span>{t('code.whatsApp')}</span>
        </a>
        {canEmail && (
          <Button variant="secondary" icon={Mail} onClick={() => void email()} disabled={state === 'busy' || state === 'sent'}
            aria-label={t('code.emailLabel', { name: a.name })} data-email-code="">{t('code.email')}</Button>
        )}
      </div>
      {!compact && <p className="text-caption text-ink-600">{t('code.whatsAppHelp')}</p>}
      {!compact && canEmail && <p className="text-caption text-ink-600">{t('code.emailHelp')}</p>}
      {state === 'sent' && <Alert tone="success" title={t('code.emailSent')} />}
      {state === 'off' && <Alert tone="info" title={t('code.emailOff')} />}
      {state === 'failed' && <Alert tone="error" title={t('code.emailNotSent')} />}
      {state === 'refused' && <Alert tone="error" title={detail || t('code.emailNotSent')} />}
      {fresh.dialog}
    </div>
  );
}

export function setUpLink(): string {
  // Inside the iPhone and Android app the page's own address is not a web
  // address, so the hosted site's address is used (lib/native.ts).
  return `${publicSiteOrigin()}/set-up`;
}

function signsInWith(a: MadeAccount): string {
  return a.login ?? '';
}

/** One code on screen: large, easy to read out, with the date it stops working. */
export function CodeCard({ a, schoolCode }: { a: MadeAccount; schoolCode: string }) {
  const emailAvailable = useEmailOn();
  return (
    <Card title={t('code.title', { name: a.name })}>
      <div className="space-y-4" data-print-area="">
        <p className="text-caption text-ink-600" data-print-hide="">{t('code.once')}</p>
        <p className="font-mono text-hero-sm font-bold tracking-[0.12em]" data-setup-code="">{a.code}</p>
        <dl className="space-y-1">
          <div><dt className="inline font-semibold">{t('code.login')}: </dt><dd className="inline break-all">{signsInWith(a)}</dd></div>
          <div><dd>{t('code.expires', { date: a.expires_at ? formatDay(a.expires_at) : '' })}</dd></div>
        </dl>
        <p className="text-caption">{t('code.slipSteps', { link: setUpLink() })}</p>
        <div className="flex flex-wrap gap-2" data-print-hide="">
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>{t('code.print')}</Button>
        </div>
        <ShareCode a={a} schoolCode={schoolCode} emailAvailable={emailAvailable} />
        {!emailAvailable && <p className="text-caption" data-print-hide="" data-hand-over="">{t('code.handOver')}</p>}
      </div>
    </Card>
  );
}

/** Every code from an import, with printable slips grouped by class. */
export function CodeSlips({ accounts, schoolCode, schoolName }: { accounts: MadeAccount[]; schoolCode: string; schoolName: string }) {
  const made = accounts.filter((a) => a.ok && !a.no_email);
  const noEmail = accounts.filter((a) => a.ok && a.no_email);
  const emailAvailable = useEmailOn();
  const groups = new Map<string, MadeAccount[]>();
  for (const a of made) {
    const key = a.kind === 'student' ? a.class ?? t('import.noClass') : t('import.noClass');
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  return (
    <div className="space-y-4">
      {(made.length > 0 || noEmail.length === 0) && (
        <Alert tone="success" title={t('import.doneTitle')}>
          {t('import.done', { n: made.length })}
        </Alert>
      )}
      {noEmail.length > 0 && (
        <Alert tone="info" title={t('people.noEmailYet')}>
          <span data-no-email="">{t('import.noEmail', { names: noEmail.map((a) => `${a.name} (${a.student_number ?? ''})`).join(', ') })}</span>
        </Alert>
      )}
      {accounts.filter((a) => !a.ok).map((a) => (
        <Alert key={`${a.row}-${a.name}`} tone="error" title={t('import.refusedTitle')}>{t('import.failedOne', { name: a.name })}</Alert>
      ))}
      {made.length > 0 && <>
        <Button icon={Printer} onClick={() => window.print()}>{t('import.printSlips')}</Button>
        <p className="text-caption text-ink-600" data-print-hide="">{t('code.whatsAppHelp')}</p>
        {!emailAvailable && <p className="text-caption" data-print-hide="" data-hand-over="">{t('code.handOver')}</p>}
      </>}
      <div data-print-area="" className="space-y-6">
        {[...groups.entries()].map(([group, list]) => (
          <section key={group} aria-label={group} className="space-y-2" style={{ breakAfter: 'page' }}>
            <h2 className="text-title-sm font-bold">{group}</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {list.map((a) => (
                <li key={`${a.row}-${a.code}`} className="print-slip sh-card rounded-card border border-line bg-white p-4" data-slip="">
                  <p className="text-caption text-ink-600">{t('code.slipTitle')} · {schoolName}</p>
                  <p className="font-semibold">{a.name} · {t(`import.kind.${a.kind}` as 'import.kind.student')}</p>
                  <p className="font-mono text-title-sm font-bold tracking-[0.12em]" data-setup-code="">{a.code}</p>
                  <p className="text-caption break-all">{t('code.login')}: {signsInWith(a)}</p>
                  <p className="text-caption">{t('code.expires', { date: a.expires_at ? formatDay(a.expires_at) : '' })}</p>
                  <p className="text-caption">{t('code.slipSteps', { link: setUpLink() })}</p>
                  <div className="mt-2"><ShareCode a={a} schoolCode={schoolCode} emailAvailable={emailAvailable} compact /></div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
