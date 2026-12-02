import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/**
 * Responsive table: scrolls horizontally inside its card on narrow screens. Money cells: <Td numeric>.
 * While it actually overflows, the scroll box is a focusable, labelled region so keyboard users can scroll it.
 */
export function Table({ caption, children, className }: { caption?: string; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    check();
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={cn("relative w-full overflow-x-auto scroll-thin", className)}
      {...(scrolls ? { tabIndex: 0, role: "region", "aria-label": caption ? `${caption} (scrolls sideways)` : "Table (scrolls sideways)" } : {})}>
      <table className="w-full border-collapse text-left text-[14.5px]">
        {caption ? <caption className="visually-hidden">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}
export const THead = (p: HTMLAttributes<HTMLTableSectionElement>) => <thead {...p} className={cn("bg-surface-2 text-[12.5px] uppercase tracking-[.06em] text-muted", p.className)} />;
export const TBody = (p: HTMLAttributes<HTMLTableSectionElement>) => <tbody {...p} className={cn("divide-y divide-line", p.className)} />;
export function Tr({ className, interactive, ...p }: HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }) {
  return <tr {...p} className={cn(interactive && "cursor-pointer transition-colors hover:bg-surface-2", className)} />;
}
export function Th({ className, numeric, ...p }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <th scope="col" {...p} className={cn("px-4 py-2.5 font-semibold whitespace-nowrap", numeric && "text-right", className)} />;
}
export function Td({ className, numeric, ...p }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td {...p} className={cn("px-4 py-3 align-middle text-body", numeric && "text-right tnum whitespace-nowrap", className)} />;
}
