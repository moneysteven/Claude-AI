import { cn } from "@/lib/cn";

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
/** "⌘" on Apple devices, "Ctrl" elsewhere. */
export const modKey = () => (isMac() ? "⌘" : "Ctrl");

export function Kbd({ children, className }: { children: string; className?: string }) {
  return (
    <kbd className={cn("inline-grid min-w-[22px] place-items-center rounded-[6px] border border-line bg-surface-2 px-1.5 font-sans text-[12px] font-semibold leading-5 text-muted", className)}>
      {children}
    </kbd>
  );
}
