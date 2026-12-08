// The frame around sign-in, MFA, privacy and first-run screens: deep green
// top bar with the name, then a single white card.
import type { ReactNode } from 'react';
import { BrandMark } from '../design';
import { DemoBanner } from '../shell/DemoBanner';

export function AuthLayout({ title, intro, children, wide = false }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-page">
      <DemoBanner />
      <header className="bg-deep px-4 pb-16 pt-6 text-white">
        <div className="mx-auto max-w-md">
          <BrandMark onDark size="large" />
          <p className="mt-1 text-caption text-white/80">Learn · Track · Achieve</p>
        </div>
      </header>
      <main id="main" className={`mx-auto -mt-12 px-4 pb-10 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="sh-card rounded-card border border-line bg-white p-6 shadow-card">
          <h1 className="text-title font-bold" id="page-title" tabIndex={-1}>
            {title}
          </h1>
          {intro && <div className="mt-1 text-ink-600">{intro}</div>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-caption text-ink-600">Powered by Steven Scale Solutions</p>
      </main>
    </div>
  );
}
