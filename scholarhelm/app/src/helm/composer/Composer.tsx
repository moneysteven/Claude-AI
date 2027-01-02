// Helm AI chat, Part 1 (Friday 1 January 2027): the message box.
//
// - One floating glass bar at the bottom that grows with the words (up to 6 lines, then it scrolls),
//   with a soft emerald ring while it has focus.
// - "+" opens a glass menu: Take photo, Photo library, Upload file (PDF, Word, text, photos) and Scan
//   document (the page is found, cropped and straightened on this phone). Pasting a picture and
//   dropping files on a computer work too.
// - Attachments show as rounded chips above the words, with a remove button, a ring while the file is
//   being prepared on this phone, and tap to preview. At most 5 files, 20 MB each (attach.ts).
// - The microphone: tap to dictate (the words go into the box), tap again to stop. The waveform button
//   starts a voice conversation (voice mode). It shows while the box is empty; with words in the box
//   the same place holds Send.
// - Send turns into Stop while Helm AI is answering.
// - On an empty chat, suggestion chips for the role and the time of day sit above the bar.
import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, AudioLines, Camera, FileText, FileUp, Images, Mic, Plus, ScanLine, Square, X } from 'lucide-react';
import { t, type StringKey } from '../../lib/i18n';
import { tap } from '../../lib/haptics';
import type { HelmRole } from '../helm';
import {
  classify, cleanPhoto, isRefusal, MAX_FILES, readWords, scanPhoto, type AttachKind, type Attachment, type Refusal,
} from './attach';

type Recogniser = {
  lang: string; interimResults: boolean; continuous?: boolean; start: () => void; stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null;
};
const Recognition = typeof window !== 'undefined'
  ? ((window as unknown as { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: new () => Recogniser }).webkitSpeechRecognition) : undefined;

const LINES = 6;
let nextId = 0;

export interface ComposerProps {
  value: string;
  onValue: (v: string) => void;
  role: HelmRole;
  busy: boolean;
  /** No questions left today: the box is switched off. */
  disabled: boolean;
  /** The sheet is open (drop files anywhere on it). */
  active: boolean;
  chips: StringKey[] | null;
  onChip: (key: StringKey) => void;
  onSend: (text: string, files: Attachment[]) => void;
  onStop: () => void;
  /** Starts voice mode, where the device can listen; null where it cannot. */
  onVoice: (() => void) | null;
  /** A photo or PDF was added: the sheet explains that reading it needs the AI service. */
  onNeedsService: () => void;
}

export function Composer({ value, onValue, role, busy, disabled, active, chips, onChip, onSend, onStop, onVoice, onNeedsService }: ComposerProps) {
  const [files, setFiles] = useState<Attachment[]>([]);
  const filesRef = useRef(files);
  filesRef.current = files;
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pulse, setPulse] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputs = {
    camera: useRef<HTMLInputElement>(null), library: useRef<HTMLInputElement>(null),
    upload: useRef<HTMLInputElement>(null), scan: useRef<HTMLInputElement>(null),
  };
  const student = role === 'student';

  // The box grows with the words, up to 6 lines, then scrolls. A layout effect, so the new height is set before
  // the screen is drawn (no one-frame jump, and the height is right as soon as the words are in).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 24;
    const pad = parseFloat(getComputedStyle(el).paddingTop) + parseFloat(getComputedStyle(el).paddingBottom);
    const max = lh * LINES + pad;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max + 1 ? 'auto' : 'hidden';
  }, [value]);

  // Object URLs are let go when the chip goes, and when the sheet is put away.
  useEffect(() => () => { for (const f of filesRef.current) { if (f.url) URL.revokeObjectURL(f.url); if (f.original) URL.revokeObjectURL(f.original.url); } }, []);

  useEffect(() => { if (!error) return; const h = window.setTimeout(() => setError(null), 8000); return () => window.clearTimeout(h); }, [error]);

  // The menu closes on a tap outside it or Escape. Escape closes only the menu: the browser's own "close" request
  // for the Helm AI window it sits in (the dialog's cancel event) is refused while the menu is open. A layout
  // effect, so the guard is in place the moment the menu shows: a plain effect waits for the next paint, and an
  // Escape pressed before then would close the whole window.
  useLayoutEffect(() => {
    if (!menu) return;
    const down = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node) && !plus.current?.contains(e.target as Node)) setMenu(false); };
    const close = () => { setMenu(false); plus.current?.focus(); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const dialog = plus.current?.closest('dialog') ?? null;
    const cancel = (e: Event) => { e.preventDefault(); close(); };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key, true);
    dialog?.addEventListener('cancel', cancel);
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key, true); dialog?.removeEventListener('cancel', cancel); };
  }, [menu]);

  function patch(id: number, p: Partial<Attachment>) {
    setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, ...p } : f)));
  }

  function refuse(r: Refusal, name: string) {
    setError(t(`chat.err.${r}` as StringKey, { name }));
  }

  async function prepare(a: Attachment, f: File, scan: boolean) {
    const step = (p: number) => patch(a.id, { progress: p });
    try {
      if (a.kind === 'image') {
        if (scan) {
          const s = await scanPhoto(f, step);
          patch(a.id, { state: 'ready', progress: 1, blob: s.blob, url: URL.createObjectURL(s.blob), scanned: true, pageFound: s.found,
            original: { blob: s.original, url: URL.createObjectURL(s.original) } });
        } else {
          const c = await cleanPhoto(f, step);
          patch(a.id, { state: 'ready', progress: 1, blob: c.blob, url: URL.createObjectURL(c.blob) });
        }
      } else if (a.kind === 'text' || a.kind === 'word') {
        step(0.5);
        const text = await readWords(f, a.kind);
        if (!text) { patch(a.id, { state: 'failed', progress: 1 }); refuse('unreadable', a.name); return; }
        patch(a.id, { state: 'ready', progress: 1, text, blob: f });
      } else {
        patch(a.id, { state: 'ready', progress: 1, blob: f });
      }
    } catch {
      patch(a.id, { state: 'failed', progress: 1 });
      refuse('unreadable', a.name);
    }
  }

  function add(list: FileList | File[] | null, scan = false) {
    if (!list) return;
    setError(null);
    let count = filesRef.current.length;
    const added: Attachment[] = [];
    const work: Array<[Attachment, File]> = [];
    let service = false;
    for (const f of Array.from(list)) {
      const k = classify(f, role, count);
      if (isRefusal(k)) { refuse(k, f.name); if (k === 'too_many') break; continue; }
      const a: Attachment = { id: ++nextId, name: f.name.slice(0, 80) || 'file', kind: k as AttachKind, size: f.size, state: 'preparing', progress: 0.08 };
      added.push(a); work.push([a, f]); count++;
      if (k === 'image' || k === 'pdf') service = true;
    }
    if (!added.length) return;
    setFiles((fs) => [...fs, ...added]);
    if (service) onNeedsService();
    for (const [a, f] of work) void prepare(a, f, scan && a.kind === 'image');
  }

  function remove(id: number) {
    setFiles((fs) => {
      const f = fs.find((x) => x.id === id);
      if (f?.url) URL.revokeObjectURL(f.url);
      if (f?.original) URL.revokeObjectURL(f.original.url);
      return fs.filter((x) => x.id !== id);
    });
    setPreview(null);
    box.current?.focus();
  }

  function swapScan(id: number) {
    setFiles((fs) => fs.map((f) => {
      if (f.id !== id || !f.original || !f.blob || !f.url) return f;
      return { ...f, blob: f.original.blob, url: f.original.url, original: { blob: f.blob, url: f.url }, scanned: !f.scanned };
    }));
  }

  // Drop files anywhere on the open sheet (a computer).
  useEffect(() => {
    if (!active || disabled) return;
    let depth = 0;
    const has = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth++; setDragging(true); };
    const over = (e: DragEvent) => { if (has(e)) e.preventDefault(); };
    const leave = (e: DragEvent) => { if (!has(e)) return; depth = Math.max(0, depth - 1); if (!depth) setDragging(false); };
    const drop = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth = 0; setDragging(false); add(e.dataTransfer?.files ?? null); };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, [active, disabled, role]); // eslint-disable-line react-hooks/exhaustive-deps

  function paste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const got = Array.from(e.clipboardData?.files ?? []);
    if (!got.length) return;
    e.preventDefault();
    add(got);
  }

  // Dictation: tap to start, tap again to stop; the words go into the box as they are heard.
  const [dictating, setDictating] = useState(false);
  const rec = useRef<Recogniser | null>(null);
  function dictate() {
    if (!Recognition) return;
    if (rec.current) { rec.current.stop(); return; }
    const r = new Recognition();
    r.lang = 'en-JM'; r.interimResults = true; r.continuous = true;
    const base = value.trim();
    r.onresult = (e) => {
      const heard = Array.from(e.results).map((x) => x[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim();
      onValue(base && heard ? `${base} ${heard}` : base || heard);
    };
    r.onend = () => { rec.current = null; setDictating(false); box.current?.focus(); };
    r.onerror = () => { rec.current = null; setDictating(false); };
    rec.current = r; setDictating(true);
    try { r.start(); } catch { rec.current = null; setDictating(false); }
  }
  useEffect(() => () => rec.current?.stop(), []);
  useEffect(() => { if (!active) rec.current?.stop(); }, [active]);

  const ready = files.filter((f) => f.state === 'ready');
  const preparing = files.some((f) => f.state === 'preparing');
  const hasContent = !!value.trim() || ready.length > 0;
  const showVoice = !!onVoice && !busy && !hasContent && !dictating;

  function send(e?: FormEvent) {
    e?.preventDefault();
    if (busy || disabled || preparing || !hasContent) return;
    rec.current?.stop();
    setPulse((n) => n + 1);
    void tap('send');
    onSend(value, ready);
    for (const f of files) { if (f.url) URL.revokeObjectURL(f.url); if (f.original) URL.revokeObjectURL(f.original.url); }
    setFiles([]);
  }
  function stop() { void tap('stop'); onStop(); }

  function key(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !(e.nativeEvent as { isComposing?: boolean }).isComposing) { e.preventDefault(); send(); }
  }

  function pick(which: keyof typeof inputs) {
    setMenu(false);
    inputs[which].current?.click();
  }

  const shown = preview != null ? files.find((f) => f.id === preview) ?? null : null;
  const uploadAccept = student
    ? '.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,text/plain'
    : '.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,text/plain,image/*';

  return (
    <div className="sh-cmp" data-helm-composer="">
      {chips && chips.length > 0 && (
        <section aria-labelledby="helm-suggested" className="sh-cmp-chips-wrap">
          <h3 id="helm-suggested" className="sr-only">{t('helm.suggested')}</h3>
          <ul className="sh-cmp-chips" data-helm-chips="">
            {chips.map((k) => (
              <li key={k}><button type="button" onClick={() => onChip(k)} disabled={busy || disabled} className="sh-helm-chip">{t(k)}</button></li>
            ))}
          </ul>
        </section>
      )}

      {menu && (
        <div ref={menuRef} className="sh-cmp-menu sh-glass" role="menu" aria-label={t('chat.addMenu')} data-helm-add-menu="">
          <button type="button" role="menuitem" className="sh-cmp-item" disabled={student} onClick={() => pick('camera')} data-helm-add="camera">
            <Camera aria-hidden="true" className="size-5" /><span>{t('chat.takePhoto')}</span>
          </button>
          <button type="button" role="menuitem" className="sh-cmp-item" disabled={student} onClick={() => pick('library')} data-helm-add="library">
            <Images aria-hidden="true" className="size-5" /><span>{t('chat.library')}</span>
          </button>
          <button type="button" role="menuitem" className="sh-cmp-item" onClick={() => pick('upload')} data-helm-add="upload">
            <FileUp aria-hidden="true" className="size-5" /><span>{t('chat.upload')}<small>{t('chat.uploadHint')}</small></span>
          </button>
          <button type="button" role="menuitem" className="sh-cmp-item" disabled={student} onClick={() => pick('scan')} data-helm-add="scan">
            <ScanLine aria-hidden="true" className="size-5" /><span>{t('chat.scan')}<small>{t('chat.scanHint')}</small></span>
          </button>
          {student && <p className="sh-cmp-menu-note" data-helm-student-photos="">{t('chat.studentPhotosLater')}</p>}
        </div>
      )}

      <form onSubmit={send} className="sh-cmp-bar sh-glass" data-focus-ring="">
        {files.length > 0 && (
          <ul className="sh-cmp-files" aria-label={t('chat.attachments')} data-helm-files="">
            {files.map((f) => (
              <li key={f.id} className="sh-cmp-file" data-helm-chip={f.kind} data-state={f.state}>
                <button type="button" className="sh-cmp-thumb" onClick={() => setPreview(f.id)}
                  aria-label={f.state === 'preparing' ? t('chat.preparing', { name: f.name, n: Math.round(f.progress * 100) }) : t('chat.preview', { name: f.name })}>
                  {f.url && f.kind === 'image' ? <img src={f.url} alt="" draggable={false} /> : (
                    <span className="sh-cmp-doc"><FileText aria-hidden="true" className="size-5" /><span>{ext(f)}</span></span>
                  )}
                  {f.state === 'preparing' && <Ring p={f.progress} />}
                </button>
                <button type="button" className="sh-cmp-x" onClick={() => remove(f.id)} aria-label={t('chat.remove', { name: f.name })} data-helm-remove="">
                  <span><X aria-hidden="true" className="size-3" strokeWidth={3} /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="sh-cmp-row">
          <button ref={plus} type="button" className="sh-cmp-btn sh-cmp-plus" aria-label={t('chat.add')} aria-haspopup="menu" aria-expanded={menu}
            disabled={disabled || files.length >= MAX_FILES} onClick={() => setMenu((m) => !m)} data-helm-attach="">
            <Plus aria-hidden="true" className="size-5" strokeWidth={2.2} />
          </button>
          <label htmlFor="helm-q" className="sr-only">{t('helm.askLabel')}</label>
          <textarea ref={box} id="helm-q" rows={1} value={value} maxLength={500} autoComplete="off" enterKeyHint="send" disabled={disabled}
            onChange={(e) => onValue(e.currentTarget.value)} onKeyDown={key} onPaste={paste}
            placeholder={dictating ? t('chat.dictating') : t('helm.askPlaceholder')} className="sh-cmp-input sh-helm-input" />
          {Recognition && (
            <button type="button" className="sh-cmp-btn sh-cmp-mic" aria-pressed={dictating} disabled={disabled || busy}
              aria-label={dictating ? t('chat.dictateStop') : t('chat.dictate')} onClick={dictate} data-helm-mic="">
              <Mic aria-hidden="true" className="size-5" strokeWidth={2.2} />
            </button>
          )}
          {showVoice ? (
            <button type="button" className="sh-cmp-btn sh-cmp-voice" aria-label={t('s4.voice.open')} disabled={disabled}
              onClick={() => onVoice?.()} data-helm-voice-open="">
              <AudioLines aria-hidden="true" className="size-5" strokeWidth={2.2} />
            </button>
          ) : (
            <button key={pulse} type={busy ? 'button' : 'submit'} onClick={busy ? stop : undefined} data-state={busy ? 'stop' : 'send'}
              data-helm-stop={busy ? '' : undefined} data-helm-send={busy ? undefined : ''} data-pulse={pulse > 0 && !busy ? '' : undefined}
              aria-label={busy ? t('helm.stop') : t('helm.ask')} disabled={!busy && (disabled || preparing || !hasContent)} className="sh-cmp-btn sh-cmp-send">
              <span className="sh-cmp-send-bg" aria-hidden="true" />
              <span className="sh-cmp-stop-bg" aria-hidden="true" />
              <ArrowUp aria-hidden="true" className="sh-cmp-ico sh-cmp-ico-send size-5" strokeWidth={2.5} />
              <Square aria-hidden="true" className="sh-cmp-ico sh-cmp-ico-stop size-4" fill="currentColor" />
            </button>
          )}
        </div>
      </form>
      {error && <p className="sh-cmp-error" role="status" data-helm-attach-error="">{error}</p>}

      <input ref={inputs.camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { add(e.currentTarget.files); e.currentTarget.value = ''; }} data-helm-camera="" />
      <input ref={inputs.library} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { add(e.currentTarget.files); e.currentTarget.value = ''; }} data-helm-library="" />
      <input ref={inputs.upload} type="file" accept={uploadAccept} multiple className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { add(e.currentTarget.files); e.currentTarget.value = ''; }} data-helm-file="" />
      <input ref={inputs.scan} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { add(e.currentTarget.files, true); e.currentTarget.value = ''; }} data-helm-scan="" />

      {dragging && <div className="sh-cmp-drop" aria-hidden="true" data-helm-drop=""><p>{t('chat.drop')}</p></div>}

      {shown && <Preview file={shown} onClose={() => setPreview(null)} onRemove={() => remove(shown.id)} onSwap={() => swapScan(shown.id)} />}
    </div>
  );
}

function ext(f: Attachment): string {
  const m = /\.([a-z0-9]{1,5})$/i.exec(f.name);
  return (m?.[1] ?? f.kind).toUpperCase();
}

/** The ring that fills while a file is prepared on this phone. */
function Ring({ p }: { p: number }) {
  const r = 14, c = 2 * Math.PI * r;
  return (
    <svg className="sh-cmp-ring" viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
      <circle cx="18" cy="18" r={r} className="sh-cmp-ring-track" />
      <circle cx="18" cy="18" r={r} className="sh-cmp-ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.05, Math.min(1, p)))} transform="rotate(-90 18 18)" />
    </svg>
  );
}

function Preview({ file, onClose, onRemove, onSwap }: { file: Attachment; onClose: () => void; onRemove: () => void; onSwap: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) { try { d.showModal(); } catch { d.setAttribute('open', ''); } }
  }, []);
  return (
    <dialog ref={ref} className="sh-cmp-preview sh-glass" aria-labelledby="sh-cmp-preview-t" onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose(); }} data-helm-preview="">
      <h2 id="sh-cmp-preview-t" className="sr-only">{t('chat.previewTitle')}</h2>
      <p className="sh-cmp-preview-name">{file.name}</p>
      {file.url && file.kind === 'image' ? <img src={file.url} alt={file.name} className="sh-cmp-preview-img" data-helm-preview-img="" />
        : file.text ? <pre className="sh-cmp-preview-text">{file.text.slice(0, 600)}</pre>
          : <p className="sh-cmp-preview-note">{t('chat.noPreview')}</p>}
      {file.kind === 'image' && file.state === 'ready' && (
        <p className="sh-cmp-preview-note" data-helm-preview-note="">
          {file.scanned ? t(file.pageFound ? 'chat.scanned' : 'chat.scannedWhole') : ''} {t('chat.cleaned')}
        </p>
      )}
      {file.text && <p className="sh-cmp-preview-note">{t('chat.wordsRead', { n: file.text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length })}</p>}
      <div className="sh-cmp-preview-row">
        {file.original && (
          <button type="button" className="sh-cmp-pill" onClick={onSwap} data-helm-swap="">{file.scanned ? t('chat.useOriginal') : t('chat.useScan')}</button>
        )}
        <button type="button" className="sh-cmp-pill" onClick={onRemove}>{t('chat.removeFile')}</button>
        <button type="button" className="sh-cmp-pill sh-cmp-pill-main" onClick={onClose} autoFocus>{t('chat.close')}</button>
      </div>
    </dialog>
  );
}
