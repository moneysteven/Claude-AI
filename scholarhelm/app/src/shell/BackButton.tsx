// V20 (owner, December 2026): "I need a back button for all [screens]."
// One round frosted button, 40 points across, at the top left of the bar on
// every inner screen, in full-screen sheets and on the sign-in steps after
// "Who are you?". The tap area is 44 by 44 points; it shows a clear ring
// when reached with the keyboard. What "back" does is the caller's choice.
import { ChevronLeft } from 'lucide-react';
import { t } from '../lib/i18n';

export function BackButton({ onBack, className = '' }: { onBack: () => void; className?: string }) {
  return (
    <button type="button" className={`sh-z-back ${className}`} aria-label={t('shell.back')} data-testid="back-button"
      onClick={(e) => { e.preventDefault(); onBack(); }}>
      <span className="sh-z-back-disc" aria-hidden="true">
        <ChevronLeft className="size-[22px]" strokeWidth={2.4} />
      </span>
    </button>
  );
}
