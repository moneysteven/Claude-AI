// The frame around sign-in, MFA, privacy and first-run screens (step 2b,
// "B and C mixed"): the plain grey page, the demo label, the app icon, a
// rounded title, then the content. Longer screens put it on a chunky card.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { DemoBanner } from '../shell/DemoBanner';
import { t } from '../lib/i18n';
import { BackButton } from '../shell/BackButton';

export function AuthLayout({ title, intro, children, wide = false, bare = false, top, onBack }:
  { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean; bare?: boolean; top?: ReactNode; onBack?: () => void }) {
  return (
    <div className="relative min-h-dvh">
      {/* Checkpoint 7: clear of the notch, Dynamic Island and home indicator (sh-auth-main in styles.css). */}
      <main id="main" className={`sh-auth-main mx-auto px-6 pb-12 pt-4 ${wide ? 'max-w-2xl' : 'max-w-[420px]'}`}>
        {/* V17: a soft sea-green wash behind the logo and title (flat behind the text, fading below). */}
        <div className="sh-auth-wash -mt-4 pt-4">
        {/* V20: the steps after "Who are you?" get the round back button, top left. */}
        {onBack ? (
          <div className="sh-auth-top flex items-center gap-2">
            <BackButton onBack={onBack} />
            <div className="min-w-0 flex-1"><DemoBanner /></div>
            <span aria-hidden="true" className="w-11 shrink-0" />
          </div>
        ) : <DemoBanner />}
        {top}
        <div className="flex flex-col items-center pb-2 pt-4 text-center">
          {/* Immersive Checkpoint 1 (decision 341): the exact logo on a floating glass crest medallion with a
              gentle 6 s breathing sheen (still with Reduce Motion). */}
          <span className="sh-crest" data-crest="">
            <img src="/brand/logo-192.webp" fetchPriority="high" alt={t('auth.logoAlt')} width={88} height={88}
              className="size-[88px] rounded-[24px] object-cover shadow-[0_3px_0_var(--color-line)]" />
          </span>
          <h1 className="sh-display mt-6 text-huge text-balance" id="page-title" tabIndex={-1}>
            {title}
          </h1>
          {intro && <div className="mt-2 text-body text-ink-600">{intro}</div>}
        </div>
        </div>
        <div aria-hidden="true" className="sh-auth-fade" />
        <div className={bare ? '' : 'sh-card rounded-card border border-transparent bg-white p-6'}>{children}</div>
        <p className="mt-8 text-center text-caption text-ink-600">{t('auth.poweredBy')}</p>
        {/* Checkpoint 7: the Privacy Policy, readable before signing in. */}
        <p className="mt-1 text-center text-caption">
          <Link to="/privacy-policy" className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 font-semibold text-ink-600 underline">{t('policy.link')}</Link>
        </p>
      </main>
    </div>
  );
}
