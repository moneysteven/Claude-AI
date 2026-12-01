import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";

/** Centered branded screen for auth states (waiting for activation, errors, no access). */
export function FullScreenMessage({ title, children, actions, icon }: { title: string; children?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-page px-4 py-10">
      <div className="w-full max-w-[480px]">
        <div className="alu-header h-2 rounded-t-card" aria-hidden />
        <div className="card rounded-t-none p-8 text-center">
          <span className="sr-only">Home Solutions</span>
          <Logo className="mx-auto h-auto w-[210px]" />
          {icon ? <div className="mx-auto mt-7 grid size-14 place-items-center rounded-full bg-accent-tint text-sky-ink dark:text-sky-hover">{icon}</div> : null}
          <h1 className="mt-5 text-[22px] font-extrabold">{title}</h1>
          {children ? <div className="mt-2 text-[15px] text-muted">{children}</div> : null}
          {actions ? <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div> : null}
        </div>
        <p className="mt-5 text-center text-[13px] text-muted">
          Powered by <a href="https://stevenscalesolutions.com" target="_blank" rel="noopener" className="font-semibold">stevenscalesolutions.com</a>
        </p>
      </div>
    </main>
  );
}
