// Stage 4 (owner's prompts of Friday 1 January 2027): Settings > Helm AI > Customise. One screen for the
// living character (living-character Part 5) and the assistant (Stage 4 Part B): style, body colour (8
// swatches and "Match app"), the 6 built-in characters, accessory, eyes, energy, Calm mode, nickname (16
// characters, bad words refused here and again on the server; "Helm AI" stays under it), personality, answer
// length, the device's voice and speed, a live preview that does a trick, Reset to default. A school admin can
// fix options for students (they then keep the default and see why). No photo uploads.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RotateCcw, Save, Sparkles, Volume2 } from 'lucide-react';
import { Alert, Button, Chip, Group, PageHeader, Segmented, TextField, Toggle } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { t, type StringKey } from '../lib/i18n';
import { HelmCharacter } from './character/HelmCharacter';
import type { HelmEngine } from './character/engine';
import {
  ACCESSORIES, COLOURS, DEFAULT_LOOK, ENERGIES, EYES, getLook, LENGTHS, loadLook, lockedOptions, NICKNAME_MAX, nicknameProblem, PERSONALITIES,
  PRESETS, resetLook, saveLook, STYLES, type Lockable, type Look,
} from './character/look';
import { isHelmRole } from './helm';
import { speak } from './HelmSheet';
import './immersive.css';

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function useVoices(): SpeechSynthesisVoice[] {
  const [v, setV] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!canSpeak) return;
    const read = () => setV(window.speechSynthesis.getVoices().filter((x) => /^en(-|_|$)/i.test(x.lang)).slice(0, 40));
    read();
    window.speechSynthesis.addEventListener?.('voiceschanged', read);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', read);
  }, []);
  return v;
}

export default function HelmCustomise() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const student = active?.role === 'student';
  const [look, setLook] = useState<Look>(getLook);
  const [locked, setLocked] = useState<Lockable[]>(lockedOptions);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const engine = useRef<HelmEngine | null>(null);
  const voices = useVoices();

  useEffect(() => {
    if (!school) return;
    void loadLook(school).then((r) => { if (r) { setLook(r.look); setLocked(r.locked); } });
  }, [school]);

  const fixed = (k: Lockable) => student && locked.includes(k);
  const nickProblem = nicknameProblem(look.nickname);
  const change = (patch: Partial<Look>) => { setMsg(null); setLook((l) => ({ ...l, ...patch })); };
  const name = active?.school?.name ?? '';
  const preset = useMemo(() => PRESETS.find((p) => look.style === 'helm' && p.accessory === look.accessory && p.eyes === look.eyes)?.id ?? null, [look]);

  async function save() {
    if (!school || nickProblem) return;
    setBusy(true);
    const r = await saveLook(school, look);
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: t('s4.cu.saved') } : { ok: false, text: r.error });
  }
  async function reset() {
    if (!school) return;
    setBusy(true);
    const r = await resetLook(school);
    setBusy(false);
    if (r.ok) { setLook(r.look ?? DEFAULT_LOOK); setMsg({ ok: true, text: t('s4.cu.resetDone') }); }
    else setMsg({ ok: false, text: r.error });
  }

  if (!active || !isHelmRole(active.role)) return null;
  return (
    <>
      <PageHeader title={t('s4.cu.title')} subtitle={t('s4.cu.subtitle')} />
      <div className="space-y-4" data-helm-customise="">
        <section className="sh-helm-preview sh-card rounded-card bg-white shadow-card" aria-label={t('s4.cu.preview')} data-helm-preview="">
          <HelmCharacter size={160} look={look} name={look.nickname || name} engineRef={engine} listen={false} />
          {look.nickname && !nickProblem && <p className="sh-helm-nick" data-helm-preview-nick="">{look.nickname}</p>}
          <p className="sh-helm-brand">{t('helm.name')}</p>
          <Button variant="secondary" icon={Sparkles} data-helm-trick="" onClick={() => engine.current?.showTrick(performance.now())}>{t('s4.cu.trick')}</Button>
        </section>

        {student && locked.length > 0 && <Alert tone="info" title={t('s4.cu.lockedTitle')}>{t('s4.cu.lockedBody')}</Alert>}

        <Group title={t('s4.cu.look')}>
          <Picker label={t('s4.cu.style')} lock={fixed('style')} name="style">
            {STYLES.map((s) => <Chip key={s} selected={look.style === s} disabled={fixed('style')} data-value={s} onClick={() => change({ style: s })}>{t(`s4.style.${s}` as StringKey)}</Chip>)}
          </Picker>
          {look.style === 'helm' && (
            <Picker label={t('s4.cu.characters')} lock={fixed('accessory') || fixed('eyes')} name="preset">
              {PRESETS.map((p) => <Chip key={p.id} selected={preset === p.id} disabled={fixed('accessory') || fixed('eyes')} data-value={p.id}
                onClick={() => change({ accessory: p.accessory, eyes: p.eyes })}>{t(`s4.preset.${p.id}` as StringKey)}</Chip>)}
            </Picker>
          )}
          <div className="py-3" data-helm-colours="">
            <p id="helm-colour-label" className="mb-2 px-1 text-caption font-semibold text-ink-600">{t('s4.cu.colour')}</p>
            <div role="radiogroup" aria-labelledby="helm-colour-label" className="flex flex-wrap gap-2">
              {COLOURS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={look.colour === c} disabled={fixed('colour')} data-colour={c} data-value={c}
                  className="sh-helm-swatch" aria-label={t(`s4.colour.${c}` as StringKey)} onClick={() => change({ colour: c })}>
                  {c === 'app' && <span aria-hidden="true" className="sh-helm-swatch-app">{t('s4.colour.appShort')}</span>}
                </button>
              ))}
            </div>
            {fixed('colour') && <p className="px-1 pt-1 text-caption text-ink-600">{t('s4.cu.fixed')}</p>}
          </div>
          {look.style === 'helm' && (
            <>
              <Picker label={t('s4.cu.accessory')} lock={fixed('accessory')} name="accessory">
                {ACCESSORIES.map((a) => <Chip key={a} selected={look.accessory === a} disabled={fixed('accessory')} data-value={a} onClick={() => change({ accessory: a })}>{t(`s4.acc.${a}` as StringKey)}</Chip>)}
              </Picker>
              <div className="py-3">
                <Segmented label={t('s4.cu.eyes')} name="eyes" value={look.eyes} onChange={(v) => { if (!fixed('eyes')) change({ eyes: v }); }}
                  options={EYES.map((e) => ({ value: e, text: t(`s4.eyes.${e}` as StringKey) }))} />
              </div>
            </>
          )}
          <div className="py-3">
            <Segmented label={t('s4.cu.energy')} name="energy" value={look.energy} onChange={(v) => { if (!fixed('energy')) change({ energy: v }); }}
              options={ENERGIES.map((e) => ({ value: e, text: t(`s4.energy.${e}` as StringKey) }))} />
          </div>
          <Toggle label={t('s4.cu.calm')} help={t('s4.cu.calmHelp')} checked={look.calm} onChange={(v) => change({ calm: v })} />
        </Group>

        <Group title={t('s4.cu.assistant')} flush={false}>
          <div className="space-y-4">
            <TextField label={t('s4.cu.nick')} help={t('s4.cu.nickHelp', { n: NICKNAME_MAX })} value={look.nickname} maxLength={NICKNAME_MAX} disabled={fixed('nickname')}
              error={nickProblem ? t(`s4.nick.${nickProblem}` as StringKey, { n: NICKNAME_MAX }) : undefined} data-helm-nick-field=""
              onInput={(e) => change({ nickname: (e.currentTarget as HTMLInputElement).value })} />
            <Segmented label={t('s4.cu.personality')} name="personality" value={look.personality} onChange={(v) => { if (!fixed('personality')) change({ personality: v }); }}
              options={PERSONALITIES.map((p) => ({ value: p, text: t(`s4.pers.${p}` as StringKey) }))} />
            <Segmented label={t('s4.cu.length')} name="length" value={look.answer_length} onChange={(v) => { if (!fixed('answer_length')) change({ answer_length: v }); }}
              options={LENGTHS.map((l) => ({ value: l, text: t(`s4.len.${l}` as StringKey) }))} />
            {canSpeak && (
              <div className="space-y-2" data-helm-voice-pick="">
                <label htmlFor="helm-voice" className="block px-1 text-caption font-semibold text-ink-600">{t('s4.cu.voice')}</label>
                <select id="helm-voice" className="min-h-11 w-full rounded-field border border-line bg-white px-3" value={look.voice}
                  onChange={(e) => change({ voice: e.currentTarget.value })}>
                  <option value="">{t('s4.cu.voiceDefault')}</option>
                  {voices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
                </select>
                <label htmlFor="helm-rate" className="block px-1 text-caption font-semibold text-ink-600">{t('s4.cu.rate', { n: look.rate.toFixed(1) })}</label>
                <input id="helm-rate" type="range" min={0.6} max={1.5} step={0.1} value={look.rate} className="sh-helm-rate w-full"
                  onInput={(e) => change({ rate: Number((e.currentTarget as HTMLInputElement).value) })} />
                <Button variant="secondary" icon={Volume2} onClick={() => { window.speechSynthesis.cancel(); speakWith(look); }}>{t('s4.cu.hear')}</Button>
              </div>
            )}
          </div>
        </Group>

        {msg && <Alert tone={msg.ok ? 'success' : 'error'} title={msg.ok ? t('kids.done') : t('kids.notDone')}>{msg.text}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button icon={Save} onClick={() => void save()} disabled={busy || !!nickProblem} data-helm-save="">{t('s4.cu.save')}</Button>
          <Button variant="secondary" icon={RotateCcw} onClick={() => void reset()} disabled={busy} data-helm-reset="">{t('s4.cu.reset')}</Button>
        </div>
      </div>
    </>
  );
}

// The sample is spoken with the choices on screen, before they are saved.
const speakWith = (look: Look) => speak(t('s4.cu.sample'), {}, look);

function Picker({ label, lock, name, children }: { label: string; lock: boolean; name: string; children: ReactNode }) {
  return (
    <div className="py-3" data-helm-picker={name}>
      <p className="mb-2 px-1 text-caption font-semibold text-ink-600">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">{children}</div>
      {lock && <p className="px-1 pt-1 text-caption text-ink-600">{t('s4.cu.fixed')}</p>}
    </div>
  );
}
