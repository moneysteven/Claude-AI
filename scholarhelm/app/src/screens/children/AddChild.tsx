// "Add child" for parents (28 December 2026, the owner's "Student Unique QR
// Code & Instant Parent Linking"). Opened from My Children and from "+ Add
// child" in the family sheet behind the child pill on Home (the top-right
// switcher).
//   1. The scanner: the back camera full screen, an iOS-style frame, the light
//      (when the camera has one) and Close, and "Type code instead" below.
//   2. Or type the code (capitals and dashes are put in while typing).
//   3. Confirm the child's date of birth. 5 wrong tries (code or date of birth)
//      pause adding for 15 minutes; the server keeps the count, per account
//      and per code, and gives the same answer for a wrong code and a wrong
//      date, so it never says whether a code is real.
//   4. Linked at once (no school approval): the child is in My Children and the
//      switcher, and every parent page shows them through the row rules.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { Camera, CircleCheck, Flashlight, FlashlightOff, Keyboard, ScanLine, X } from 'lucide-react';
import { Alert, Button, Card, DateField, PageHeader, TextField } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { setSelectedChild } from '../../lib/child';
import { useAuth } from '../../auth/AuthProvider';
import { codeFromScan, dobForServer, formatAsTyped, normaliseLinkCode } from '../../lib/linkCode';
import { cameraProblem, openCamera, setTorch, stopCamera, torchAvailable, watchForQr, type CameraProblem } from '../../lib/qrScan';
import { t, tn } from '../../lib/i18n';
import { tap } from '../../lib/haptics';
import './children.css';

type Step = 'scan' | 'type' | 'dob' | 'done';
interface LinkAnswer { linked: boolean; already?: boolean; reason?: 'no_match' | 'locked' | 'school_off'; message?: string; tries_left?: number; wait_seconds?: number; student_id?: string; first_name?: string; school?: string }

const PROBLEM: Record<CameraProblem, { title: Parameters<typeof t>[0]; body: Parameters<typeof t>[0] }> = {
  denied: { title: 'scan.denied', body: 'scan.deniedBody' },
  none: { title: 'scan.none', body: 'scan.noneBody' },
  busy: { title: 'scan.busy', body: 'scan.busyBody' },
  insecure: { title: 'scan.unsupported', body: 'scan.unsupportedBody' },
  unsupported: { title: 'scan.unsupported', body: 'scan.unsupportedBody' },
};

export default function AddChild() {
  const navigate = useNavigate();
  const location = useLocation();
  const startTyping = new URLSearchParams(location.search).get('type') === '1';
  const [step, setStep] = useState<Step>(startTyping ? 'type' : 'scan');
  const [code, setCode] = useState('');
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);
  const [dob, setDob] = useState('');
  const [dobError, setDobError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<LinkAnswer | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useAuth();

  function gotCode(c: string) {
    setCode(c);
    setAnswer(null);
    setFailure(null);
    setStep('dob');
  }

  async function link() {
    const d = dobForServer(dob);
    if (!d) { setDobError(t('scan.dobBad')); return; }
    setDobError(null);
    setBusy(true);
    const { data, error } = await supabase.rpc('link_child_by_code', { p_code: code, p_dob: d });
    setBusy(false);
    if (error) { setFailure(friendlyError(error)); return; }
    const a = data as LinkAnswer;
    setAnswer(a);
    if (a.linked && a.student_id) {
      setSelectedChild(a.student_id);
      void tap('child');
      // A child at another school adds a parent membership there: reload who this account is.
      if (!a.already) void refresh();
      setStep('done');
    }
  }

  if (step === 'scan') {
    return <Scanner onCode={(c) => { void tap('child'); gotCode(c); }} onType={() => setStep('type')} onClose={() => (location.key !== 'default' ? navigate(-1) : navigate('/children', { replace: true }))} />;
  }

  return (
    <>
      <PageHeader title={t('scan.title')} />
      <div className="space-y-4" data-add-child={step}>
        {step === 'type' && (
          <Card>
            <form className="space-y-4" noValidate onSubmit={(e) => {
              e.preventDefault();
              const c = normaliseLinkCode(typed);
              if (!c) { setTypedError(t('scan.codeBad')); return; }
              setTypedError(null);
              gotCode(c);
            }}>
              <TextField label={t('scan.codeLabel')} help={t('scan.codeHelp')} error={typedError ?? undefined} value={typed}
                autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} inputMode="text" maxLength={20}
                className="sh-code-input" data-code-input=""
                onChange={(e) => setTyped(formatAsTyped(e.currentTarget.value))} />
              <p className="text-caption text-ink-600">{t('kids.howTo')}</p>
              <div className="flex flex-col gap-4">
                <Button type="submit" full className="sh-press">{t('scan.next')}</Button>
                <Button variant="secondary" full icon={Camera} onClick={() => setStep('scan')} className="sh-press">{t('scan.scanInstead')}</Button>
              </div>
            </form>
          </Card>
        )}

        {step === 'dob' && (
          <Card>
            <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void link(); }}>
              <div className="sh-person-row !py-0">
                <ScanLine aria-hidden="true" className="sh-area-icon size-5 shrink-0" />
                <p className="min-w-0 font-semibold whitespace-nowrap" data-code-found="">{t('scan.found', { code })}</p>
                <span className="sh-person-action"><Button variant="ghost" onClick={() => { setTyped(code); setStep('type'); }}>{t('scan.change')}</Button></span>
              </div>
              <div className="space-y-1">
                <h2 className="text-title-sm font-semibold">{t('scan.dobTitle')}</h2>
                <p className="text-ink-600">{t('scan.dobBody')}</p>
              </div>
              <DateField label={t('scan.dobLabel')} value={dob} max={new Date().toISOString().slice(0, 10)} min="1990-01-02"
                error={dobError ?? undefined} onChange={(e) => setDob(e.currentTarget.value)} data-dob-input="" />
              {answer && !answer.linked && (
                <Alert tone="error" title={t('scan.notLinked')}>
                  <span data-link-error={answer.reason}>{answer.message}</span>
                  {answer.reason === 'no_match' && typeof answer.tries_left === 'number' && (
                    <span className="block" data-tries-left={answer.tries_left}>{tn('scan.triesLeft', answer.tries_left)}</span>
                  )}
                </Alert>
              )}
              {failure && <Alert tone="error" title={t('scan.notLinked')}>{failure}</Alert>}
              <Button type="submit" full busy={busy} disabled={answer?.reason === 'locked'} className="sh-press" data-link-child="">{t('scan.link')}</Button>
            </form>
          </Card>
        )}

        {step === 'done' && answer?.linked && (
          <Card>
            <div className="space-y-4 text-center" data-linked-child={answer.first_name}>
              <CircleCheck aria-hidden="true" className="mx-auto size-12 text-good" />
              <h2 className="text-title-sm font-semibold">
                {answer.already ? t('scan.already', { name: answer.first_name ?? '' }) : t('scan.linkedTitle', { name: answer.first_name ?? '' })}
              </h2>
              {!answer.already && <p className="text-ink-600">{t('scan.linkedBody', { name: answer.first_name ?? '', school: answer.school ?? '' })}</p>}
              <div className="flex flex-col gap-4">
                <Button full onClick={() => navigate('/children')} className="sh-press">{t('scan.done')}</Button>
                <Button variant="secondary" full onClick={() => { setCode(''); setTyped(''); setDob(''); setAnswer(null); setStep('scan'); }} className="sh-press">
                  {t('scan.addAnother')}
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}

/** The full-screen camera with the iOS-style frame. */
function Scanner({ onCode, onType, onClose }: { onCode: (code: string) => void; onType: () => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [ready, setReady] = useState(false);
  const [canTorch, setCanTorch] = useState(false);
  const [torch, setTorchOn] = useState(false);
  const [notCode, setNotCode] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    let stopWatch: (() => void) | null = null;
    let quiet = 0;
    setProblem(null);
    setReady(false);
    (async () => {
      try {
        const s = await openCamera();
        if (!live) { stopCamera(s); return; }
        stream.current = s;
        const v = video.current;
        if (!v) return;
        v.srcObject = s;
        await v.play().catch(() => undefined);
        setReady(true);
        setCanTorch(torchAvailable(s));
        const look = () => {
          stopWatch = watchForQr(v, (text) => {
            const c = codeFromScan(text);
            if (c) { onCode(c); return; }
            // Some other QR: say so, and keep looking.
            setNotCode(true);
            window.clearTimeout(quiet);
            quiet = window.setTimeout(() => { if (live) { setNotCode(false); look(); } }, 1800);
          });
        };
        look();
      } catch (err) {
        if (live) setProblem(cameraProblem(err));
      }
    })();
    return () => {
      live = false;
      stopWatch?.();
      window.clearTimeout(quiet);
      stopCamera(stream.current);
      stream.current = null;
    };
    // onCode is stable for the life of the scanner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // Escape closes the scanner, as a sheet would.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // On document.body, above the tab bar: inside the page, the page's own layer would keep it underneath.
  return createPortal(
    <div className="sh-scan" data-scanner="" role="dialog" aria-modal="true" aria-labelledby="page-title">
      <video ref={video} className="sh-scan-video" playsInline muted aria-hidden="true" data-scan-video="" />
      <div className="sh-scan-shade" aria-hidden="true" />
      <div className="sh-scan-top">
        <button type="button" className="sh-scan-round sh-glass sh-press" data-centre="icon" onClick={onClose} aria-label={t('scan.close')} data-scan-close="">
          <X aria-hidden="true" className="size-6" />
        </button>
        <h1 id="page-title" tabIndex={-1} className="sh-scan-title">{t('scan.title')}</h1>
        {canTorch ? (
          <button type="button" className="sh-scan-round sh-glass sh-press" data-centre="icon" aria-pressed={torch} data-torch=""
            aria-label={torch ? t('scan.torchOff') : t('scan.torchOn')}
            onClick={() => { const next = !torch; void setTorch(stream.current, next).then((ok) => ok && setTorchOn(next)); }}>
            {torch ? <FlashlightOff aria-hidden="true" className="size-6" /> : <Flashlight aria-hidden="true" className="size-6" />}
          </button>
        ) : <span className="sh-scan-round-space" aria-hidden="true" />}
      </div>

      <div className="sh-scan-middle">
        {problem ? (
          <div className="sh-scan-problem" role="alert" data-camera-problem={problem}>
            <Camera aria-hidden="true" className="mx-auto size-10" />
            <p className="text-title-sm font-semibold">{t(PROBLEM[problem].title)}</p>
            <p>{t(PROBLEM[problem].body)}</p>
            {problem !== 'none' && problem !== 'unsupported' && problem !== 'insecure' && (
              <button type="button" className="sh-scan-pill sh-glass sh-press" onClick={() => setAttempt((n) => n + 1)}>{t('scan.tryAgain')}</button>
            )}
          </div>
        ) : (
          <div className="sh-scan-frame" data-viewfinder="" role="img" aria-label={t('scan.viewfinder')}>
            <span className="sh-scan-corner tl" /><span className="sh-scan-corner tr" />
            <span className="sh-scan-corner bl" /><span className="sh-scan-corner br" />
          </div>
        )}
        <p className="sh-scan-hint" aria-live="polite" data-scan-hint="">
          {problem ? '' : notCode ? t('scan.notCode') : ready ? t('scan.hint') : t('scan.starting')}
        </p>
        {!problem && <p className="sh-scan-where">{t('scan.where')}</p>}
      </div>

      <div className="sh-scan-bottom">
        <button type="button" className="sh-scan-pill sh-glass sh-press" onClick={onType} data-type-instead="">
          <Keyboard aria-hidden="true" className="size-5" />{t('scan.typeInstead')}
        </button>
      </div>
    </div>,
    document.body,
  );
}
