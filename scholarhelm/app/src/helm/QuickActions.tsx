// Stage 4, Part A / living character Part 3 (Friday 1 January 2027): the quick actions that pop out of
// Helm on a long-press, a right-click or the menu key: New chat, Voice mode, Morning brief, Customise.
// A small glass menu under the button (the one .sh-glass rule gives the glass). Arrow keys move, Escape
// or a tap outside closes, and focus goes back to the button.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AudioLines, MessageSquarePlus, Palette, Sunrise } from 'lucide-react';
import { t } from '../lib/i18n';
import type { HelmRole } from './helm';

export type QuickAction = 'new' | 'voice' | 'brief' | 'customise';

const canListen = typeof window !== 'undefined' && !!((window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);

export function QuickActions({ anchor, onPick, onClose }: { anchor: HTMLElement; role: HelmRole; onPick: (a: QuickAction) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const items: { id: QuickAction; label: string; icon: typeof Sunrise }[] = [
    { id: 'new', label: t('s4.qa.new'), icon: MessageSquarePlus },
    ...(canListen ? [{ id: 'voice' as const, label: t('s4.qa.voice'), icon: AudioLines }] : []),
    { id: 'brief', label: t('s4.qa.brief'), icon: Sunrise },
    { id: 'customise', label: t('s4.qa.customise'), icon: Palette },
  ];

  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const w = 240;
    setAt({ top: r.bottom + 8, left: Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) });
  }, [anchor]);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); anchor.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const all = [...(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
      const i = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
      e.preventDefault();
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key); };
  }, [anchor, onClose]);

  if (!at) return null;
  return createPortal(
    <div ref={ref} role="menu" aria-label={t('s4.qa.title')} className="sh-helm-qa sh-glass" style={{ top: at.top, left: at.left }} data-helm-quick="">
      {items.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" role="menuitem" className="sh-helm-qa-item" data-helm-quick-item={id} onClick={() => onPick(id)}>
          <Icon aria-hidden="true" className="size-5" strokeWidth={2} />
          <span>{label}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
