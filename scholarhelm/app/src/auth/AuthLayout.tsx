// The frame around sign-in, MFA, privacy and first-run screens (step 2b,
// "B and C mixed"): the plain grey page, the demo label, the app icon, a
// rounded title, then the content. Longer screens put it on a chunky card.
import type { ReactNode } from 'react';
import { DemoBanner } from '../shell/DemoBanner';
import { t } from '../lib/i18n';

export function AuthLayout({ title, intro, children, wide = false, bare = false, top }:
  { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean; bare?: boolean; top?: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-page">
      <main id="main" className={`mx-auto px-5 pb-12 pt-3 ${wide ? 'max-w-2xl' : 'max-w-[420px]'}`}>
        <DemoBanner />
        {top}
        <div className="flex flex-col items-center pt-4 text-center">
          <img src="/brand/logo-192.webp" fetchPriority="high" alt={t('auth.logoAlt')} width={88} height={88}
            className="size-[88px] rounded-[24px] object-cover shadow-[0_3px_0_var(--color-line)]" />
          <h1 className="sh-display mt-5 text-huge text-balance" id="page-title" tabIndex={-1}>
            {title}
          </h1>
          {intro && <div className="mt-1.5 text-body text-ink-600">{intro}</div>}
        </div>
        <div className={bare ? 'mt-7' : 'sh-card mt-7 rounded-card border border-transparent bg-white p-5'}>{children}</div>
        <p className="mt-8 text-center text-caption text-ink-600">{t('auth.poweredBy')}</p>
      </main>
    </div>
  );
}
