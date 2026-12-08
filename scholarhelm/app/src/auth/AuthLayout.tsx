// The frame around sign-in, the six-digit code, privacy and first-run
// screens: the demo strip, a plain top bar with the name and crest slot,
// then one white panel with the page title and its gold rule.
import type { ReactNode } from 'react';
import { BrandMark } from '../design/v2';
import { DemoBanner } from '../shell/DemoBanner';

export function AuthLayout({ title, intro, children, wide = false }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-paper">
      <DemoBanner />
      <header className="border-b border-rule bg-surface">
        <div className={`mx-auto flex h-16 items-center px-4 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
          <BrandMark />
        </div>
      </header>
      <main id="main" className={`mx-auto px-4 pb-12 pt-8 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="sh-card rounded-box border border-rule bg-surface p-6">
          <h1 id="page-title" tabIndex={-1} className="inline-block border-b-2 border-gold-500 pb-2 text-heading font-semibold text-ink-900">
            {title}
          </h1>
          {intro && <div className="mt-4 text-fg-2">{intro}</div>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-sec text-fg-2">ScholarHelm JA is provided by Steven Scale Solutions.</p>
      </main>
    </div>
  );
}
