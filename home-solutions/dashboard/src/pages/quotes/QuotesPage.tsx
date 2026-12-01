import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FilePlus2, FileText, Search, X } from "lucide-react";
import { ButtonLink, EmptyState, IconButton, Input, PageHeader, Skeleton } from "@/components/ui";
import { useBranch, scopeLabel } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { useQuoteBoard, useSettings } from "@/features/quotes/api";
import { QuoteBoard } from "@/features/quotes/QuoteBoard";
import { parseHours } from "@/features/quotes/workingHours";
import { useQuoteCommands } from "@/features/quotes/commands";

export default function QuotesPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  const { scope, branches } = useBranch();
  const { role } = useStaff();
  const board = useQuoteBoard(scope, q);
  const settings = useSettings();
  const hours = parseHours(settings.data?.hours);
  useQuoteCommands();

  // debounce the search box into ?q=
  useEffect(() => {
    if (text === q) return;
    const t = window.setTimeout(() => setParams((p) => { const n = new URLSearchParams(p); if (text.trim()) n.set("q", text.trim()); else n.delete("q"); return n; }, { replace: true }), 300);
    return () => window.clearTimeout(t);
  }, [text, q, setParams]);

  const quotes = board.data ?? [];
  return (
    <>
      <PageHeader eyebrow="Pipeline" title="Quotes"
        description={<>Every quote from the website, phone, walk-in, WhatsApp and email, from New to Accepted · {scopeLabel(scope, branches)}</>}
        primary={can(role, "quote.create") ? <ButtonLink to="/quotes/new" variant="primary" icon={FilePlus2}>New quote</ButtonLink> : undefined} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, phone or HS-Q-0001" aria-label="Search quotes" className="pl-10 pr-11" />
          {text ? <IconButton icon={X} label="Clear search" className="absolute right-0.5 top-1/2 -translate-y-1/2" onClick={() => setText("")} /> : null}
        </div>
        <p className="text-[13px] text-muted">
          Drag a card to move it, or use its <span className="font-semibold text-body">Move</span> button (Alt+← / Alt+→ on a focused card).
          Age counts working hours only: <span className="font-semibold text-warning dark:text-[#F0B44C]">amber</span> after 4, <span className="font-semibold text-error dark:text-[#F2877E]">red</span> after a working day.
        </p>
      </div>

      {board.isPending ? (
        <div className="grid auto-cols-[minmax(272px,86vw)] grid-flow-col gap-3 overflow-hidden sm:auto-cols-[300px] 2xl:grid-flow-row 2xl:grid-cols-6" aria-busy="true" aria-label="Loading quotes">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="rounded-card border border-line bg-surface-2 p-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="mt-2 h-3 w-32" />
              {Array.from({ length: 3 - (i % 3) }, (_, j) => <Skeleton key={j} className="mt-3 h-[118px] w-full rounded-card" />)}
            </div>
          ))}
        </div>
      ) : board.isError ? (
        <EmptyState icon={FileText} title="The quotes could not load">
          {(board.error as Error).message}. Check your connection, then reload the page.
        </EmptyState>
      ) : quotes.length === 0 ? (
        <div className="card">
          <EmptyState icon={FileText} title={q ? `No quotes match “${q}”` : "No quotes yet"}
            action={q ? <ButtonLink to="/quotes" variant="secondary">Clear search</ButtonLink> : undefined}>
            {q
              ? "Check the spelling, or search by the last 7 digits of the phone number or the quote number (HS-Q-0001)."
              : <>When a customer presses “Send quote request” on the website, it lands in the New column within 2 seconds. For a phone, walk-in, WhatsApp or email customer, press <strong>New quote</strong>.</>}
          </EmptyState>
        </div>
      ) : (
        <QuoteBoard quotes={quotes} hours={hours} canMove={can(role, "quote.edit")} />
      )}
    </>
  );
}
