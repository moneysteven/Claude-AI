import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { useBranch } from "@/lib/branches";
import { SEARCH_KIND_LABEL, classify } from "@/lib/search";
import { useGlobalSearch } from "./useSearch";
import { Kbd } from "./Kbd";
import { cn } from "@/lib/cn";

/**
 * Top-bar search: customer name, phone (any format: 8769579360, 957-9360) or quote number (HS-Q-0012, q12).
 * Results come from registered search providers (src/lib/search.ts). Enter with no hit opens Customers filtered by the text.
 */
export function GlobalSearch({ className }: { className?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { scope } = useBranch();
  const navigate = useNavigate();
  const { results, loading } = useGlobalSearch(q, scope);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onSlash = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); input.current?.focus(); }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onSlash);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onSlash); };
  }, []);

  const go = (href: string) => { setOpen(false); setQ(""); navigate(href); };
  const fallback = () => {
    const c = classify(q, scope);
    if (c.quoteNumber) return go(`/quotes?q=${encodeURIComponent(c.quoteNumber)}`);
    go(`/customers?q=${encodeURIComponent(q.trim())}`);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); input.current?.blur(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === "Enter" && q.trim()) { e.preventDefault(); const r = results[active]; if (r) go(r.href); else fallback(); }
  };
  const show = open && q.trim().length >= 2;

  return (
    <div ref={box} className={cn("relative", className)}>
      <label htmlFor={`${id}-in`} className="visually-hidden">Search customers, phone numbers and quote numbers</label>
      <div className="flex min-h-touch items-center gap-2 rounded-pill border border-line bg-surface-2 px-3.5 transition-colors focus-within:border-sky focus-within:bg-surface">
        <Search className="size-[18px] shrink-0 text-muted" aria-hidden />
        <input ref={input} id={`${id}-in`} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
          role="combobox" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={show && results[active] ? `${id}-r${active}` : undefined}
          placeholder="Search name, phone or quote no." className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted" autoComplete="off" />
        <span className="hidden items-center xl:flex" aria-hidden title="Press / to search"><Kbd>/</Kbd></span>
      </div>
      {show ? (
        <div className="card absolute left-0 right-0 top-[calc(100%+6px)] z-[60] overflow-hidden p-1.5 shadow-pop">
          <ul id={`${id}-list`} role="listbox" aria-label="Search results" className="max-h-[360px] overflow-auto scroll-thin">
            {results.map((r, i) => (
              <li key={`${r.kind}:${r.id}`} id={`${id}-r${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); go(r.href); }}
                className={cn("flex min-h-touch cursor-pointer flex-col justify-center rounded-[10px] px-3 py-1.5", i === active ? "bg-accent-tint" : "")}>
                <span className="text-[14.5px] font-semibold text-ink">{r.title}</span>
                <span className="text-[12.5px] text-muted">{SEARCH_KIND_LABEL[r.kind]}{r.subtitle ? ` · ${r.subtitle}` : ""}</span>
              </li>
            ))}
          </ul>
          {!results.length ? (
            <div className="px-3 py-3 text-[14px] text-muted" role="status">
              {loading ? "Searching…" : <>No matches yet. Press <Kbd>Enter</Kbd> to look for “{q.trim()}” in Customers.</>}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
