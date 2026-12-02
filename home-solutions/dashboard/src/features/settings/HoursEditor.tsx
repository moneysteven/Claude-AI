import { useId } from "react";
import { cn } from "@/lib/cn";
import { DAY_LABEL, DAYS, time12, type Day, type Hours } from "./api";

/**
 * Weekly opening hours, the exact shape the website reads ({"mon":["09:00","17:00"], …, "sun":null}).
 * Business hours fill the website's footer/FAQ hours tables; a branch's own hours show on its card and
 * in a "Branches with different hours" list under those tables. OPEN NOW / Closed badges use whichever applies.
 */
export function HoursEditor({ value, onChange, disabled, error, legend = "Opening hours" }: {
  value: Hours; onChange: (h: Hours) => void; disabled?: boolean; error?: string; legend?: string;
}) {
  const id = useId();
  const setDay = (d: Day, v: [string, string] | null) => onChange({ ...value, [d]: v });
  return (
    <fieldset className="grid min-w-0 gap-1" disabled={disabled} aria-describedby={error ? `${id}-err` : undefined}>
      <legend className="mb-2 text-[14px] font-semibold text-ink">{legend}</legend>
      <div className="grid divide-y divide-line rounded-[10px] border border-line">
        {DAYS.map((d) => {
          const v = value[d];
          return (
            <div key={d} data-day={d} className={cn("grid grid-cols-[minmax(92px,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2 md:grid-cols-[130px_110px_minmax(0,1fr)]", disabled && "opacity-60")}>
              <span className="font-semibold text-ink">{DAY_LABEL[d]}</span>
              <label className="flex min-h-touch cursor-pointer items-center gap-2 text-[14.5px]">
                <input type="checkbox" className="size-5 accent-[#0E6F9C]" checked={Boolean(v)}
                  onChange={(e) => setDay(d, e.target.checked ? (v ?? ["09:00", "17:00"]) : null)} />
                {v ? "Open" : <span className="text-muted">Closed</span>}
              </label>
              {v ? (
                <div className="col-span-full flex flex-wrap items-center gap-2 md:col-span-1">
                  <label className="sr-only" htmlFor={`${id}-${d}-o`}>{DAY_LABEL[d]} opens</label>
                  <input id={`${id}-${d}-o`} type="time" step={900} value={v[0]} onChange={(e) => setDay(d, [e.target.value, v[1]])}
                    className="min-h-touch w-[8rem] rounded-[10px] border border-line-strong bg-surface px-2 text-[15px] text-ink focus:border-sky focus:outline-none" />
                  <span className="text-muted" aria-hidden>to</span>
                  <label className="sr-only" htmlFor={`${id}-${d}-c`}>{DAY_LABEL[d]} closes</label>
                  <input id={`${id}-${d}-c`} type="time" step={900} value={v[1]} onChange={(e) => setDay(d, [v[0], e.target.value])}
                    className="min-h-touch w-[8rem] rounded-[10px] border border-line-strong bg-surface px-2 text-[15px] text-ink focus:border-sky focus:outline-none" />
                  <span className="hidden text-[13px] text-muted lg:inline">{time12(v[0])} – {time12(v[1])}</span>
                </div>
              ) : <span className="hidden md:block" />}
            </div>
          );
        })}
      </div>
      {error ? <p id={`${id}-err`} role="alert" className="mt-1 text-[13.5px] font-medium text-error dark:text-[#F2877E]">{error}</p> : null}
    </fieldset>
  );
}

/** Read-only one-line summary: "Mon–Fri 9:00 AM–5:00 PM · Sat 9:00 AM–3:30 PM · Sun closed". */
export function hoursSummary(h: Hours | null): string {
  if (!h) return "";
  const parts: string[] = [];
  const short: Record<Day, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
  let i = 0;
  while (i < DAYS.length) {
    const d = DAYS[i]!, v = h[d];
    let j = i;
    while (j + 1 < DAYS.length && JSON.stringify(h[DAYS[j + 1]!]) === JSON.stringify(v)) j++;
    const label = i === j ? short[d] : `${short[d]}–${short[DAYS[j]!]}`;
    parts.push(v ? `${label} ${time12(v[0])}–${time12(v[1])}` : `${label} closed`);
    i = j + 1;
  }
  return parts.join(" · ");
}
