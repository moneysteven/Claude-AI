import type { LucideIcon } from "lucide-react";

/** Same look as the shared StatTile, for a value that is words, not a number (e.g. "TBC" when no open quote is priced yet). */
export function TextTile({ label, text, icon: Icon, hint }: { label: string; text: string; icon?: LucideIcon; hint?: string }) {
  return (
    <div className="card relative flex h-full flex-col p-4 md:min-h-[136px]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold leading-5 text-muted md:text-[13.5px]">{label}</p>
        {Icon ? <span className="hidden size-9 shrink-0 place-items-center rounded-[10px] bg-accent-tint text-sky-ink md:grid dark:text-sky-hover"><Icon className="size-[18px]" aria-hidden /></span> : null}
      </div>
      <div className="mt-auto flex h-10 items-center pt-2 text-[19px] text-ink num md:text-[22px] xl:text-[24px]" aria-live="polite">{text}</div>
      {hint ? <p className="mt-1 hidden text-[13px] text-muted md:block">{hint}</p> : null}
    </div>
  );
}
