// The frame around sign-in, MFA, privacy and first-run screens, as in the
// original demo: soft blue and lilac background, the logo, a large bold
// title, then the content. Longer screens put their content on a white card.
import type { ReactNode } from 'react';
import { DemoBanner } from '../shell/DemoBanner';

export function AuthLayout({ title, intro, children, wide = false, bare = false, top }:
  { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean; bare?: boolean; top?: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <div className="sh-aurora" aria-hidden="true"><i /><i /><i /></div>
      <div className="relative">
        <DemoBanner />
        <header className="flex min-h-12 items-center gap-2 px-4 pt-2">
          <span aria-hidden="true" className="sh-logo-crop size-6 shrink-0 rounded-chip" />
          <span className="truncate text-body font-semibold text-ink-600">ScholarHelm JA</span>
        </header>
        <main id="main" className={`mx-auto px-4 pb-12 ${wide ? 'max-w-2xl' : 'max-w-[420px]'}`}>
          {top}
          <div className="flex flex-col items-center pt-6 text-center">
            <img src="/brand/logo-192.webp" fetchPriority="high" alt="ScholarHelm JA logo" width={96} height={96}
              className="size-24 rounded-sheet object-cover shadow-dialog" />
            <h1 className="mt-5 text-large font-extrabold tracking-tight" id="page-title" tabIndex={-1}>
              {title}
            </h1>
            {intro && <div className="mt-1 text-body text-ink-600">{intro}</div>}
          </div>
          <div className={bare ? 'mt-6' : 'sh-card mt-6 rounded-sheet border border-transparent bg-white p-5 shadow-card'}>{children}</div>
          <p className="mt-8 text-center text-caption text-ink-600">Powered by Steven Scale Solutions</p>
        </main>
      </div>
    </div>
  );
}
