// Reports export (DASHBOARD-BRIEF §4 "Export PDF/CSV"). Built in the browser from the figures on
// screen; nothing is uploaded or sent. Money is "JMD $25,650.00" in the PDF and a plain number in
// the CSV (so spreadsheets can add it up). Unknowns stay unknown ("—", "TBC").
import { BUSINESS } from "@website/config";
import { formatJMD } from "@/lib/format";
import { hex, PdfDoc } from "@/features/quotes/pdf/pdfWriter";
import { LOGO_DOOR, LOGO_H, LOGO_HOUSE, LOGO_ME, LOGO_SOL } from "@/features/quotes/pdf/logoPaths";
import type { DayClose, ReportSummary } from "./api";
import { keyLabel, minutesLabel, pct, pctLabel, rangeLabel } from "./dates";

export const METHOD_LABEL: Record<string, string> = { cash: "Cash", card_terminal: "Card terminal", bank_transfer: "Bank transfer", lynk: "Lynk", cheque: "Cheque" };
const STATUS_LABEL: Record<string, string> = { new: "New", measuring: "Measuring", pricing: "Pricing", sent: "Sent" };
export const installerName = (r: { name: string | null; email: string | null }) => r.name?.trim() || r.email || "Installer";

export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const cell = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csvRows = (rows: unknown[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n");

export interface ExportInput { summary: ReportSummary; dayClose: DayClose | null | undefined; scopeName: string; sample: boolean }

export function reportCsv({ summary: s, dayClose, scopeName, sample }: ExportInput): string {
  const R: unknown[][] = [];
  const blank = () => R.push([]);
  R.push(["Home Solutions report", scopeName, s.from, s.to, "All money in JMD"]);
  if (sample) R.push(["Sample data", "Some figures include clearly-labelled sample data (Settings > Sample data)."]);
  blank();
  R.push(["Measure", "Value"]);
  R.push(["Quotes created", s.quotes.created], ["Website quotes", s.quotes.website], ["Accepted (of quotes created)", s.quotes.accepted],
    ["Lost (of quotes created)", s.quotes.lost], ["Quote conversion %", pct(s.quotes.accepted, s.quotes.created)?.toFixed(1) ?? ""],
    ["Average response (minutes)", s.quotes.avg_response_mins ?? ""], ["Median response (minutes)", s.quotes.median_response_mins ?? ""],
    ["Waiting for a first reply", s.quotes.awaiting_response], ["Accepted in range (count)", s.acceptedInRange.count],
    ["Accepted value", s.acceptedInRange.value ?? ""], ["Deposits", s.money.deposits], ["Balances", s.money.balances],
    ["Counter sales", s.money.counter_sales], ["Counter sales (count)", s.money.counter_count]);
  if (s.profit) {
    R.push(["Counter gross profit (items with a cost price)", s.profit.counter_gross_profit ?? ""], ["Counter lines without a cost price", s.profit.counter_lines_without_cost],
      ["Job gross profit (lines with a cost price)", s.profit.jobs_revenue_costed !== null && s.profit.jobs_cost !== null ? s.profit.jobs_revenue_costed - s.profit.jobs_cost : ""],
      ["Job lines without a cost price", s.profit.jobs_lines_without_cost], ["Expenses", s.profit.expenses]);
  }
  blank();
  R.push(["Day", "Quotes created", "Accepted value", "Deposits", "Counter sales"]);
  s.daily.forEach((d) => R.push([d.day, d.quotes, d.accepted_value, d.deposits, d.counter_sales]));
  blank();
  R.push(["Open pipeline status", "Quotes", "Value", "Unpriced (TBC)"]);
  s.pipeline.forEach((p) => R.push([STATUS_LABEL[p.status] ?? p.status, p.count, p.value ?? "", p.unpriced]));
  blank();
  R.push(["Branch", "Quotes", "Accepted", "Avg response (minutes)", "Accepted value", "Deposits", "Counter sales"]);
  s.branches.forEach((b) => R.push([b.name, b.quotes, b.accepted, b.response_mins ?? "", b.accepted_value ?? "", b.deposits, b.counter_sales]));
  blank();
  R.push(["Website funnel (site-wide visits)", "Count"]);
  R.push(["Visits (browser sessions)", s.funnel.visits], ["Added to quote", s.funnel.add_to_quote], ["Quote sent", s.funnel.quote_sent], ["Accepted", s.funnel.accepted],
    ["Visits booked", s.funnel.visit_booked], ["Call taps", s.funnel.calls], ["WhatsApp taps", s.funnel.whatsapp], ["Directions taps", s.funnel.directions]);
  blank();
  R.push(["Top products (website)", "Quantity requested", "Quote lines", "Add to quote taps"]);
  s.topProducts.forEach((p) => R.push([p.name, p.quoted_qty, p.quoted_lines, p.add_to_quote]));
  blank();
  R.push(["Top finishes (website)", "Quantity requested", "Finish picks"]);
  s.topFinishes.forEach((f) => R.push([f.finish, f.quoted_qty, f.picked]));
  blank();
  R.push(["Lost reason", "Quotes"]);
  s.lostReasons.forEach((l) => R.push([l.reason, l.count]));
  blank();
  R.push(["Installer", "Visits done", "Openings measured", "Installs", "No-shows", "Snagging now"]);
  s.installers.forEach((i) => R.push([installerName(i), i.visits_done, i.openings_measured, i.installs, i.no_shows, i.snagging_now]));
  if (dayClose) {
    blank();
    R.push([`End-of-day close ${dayClose.day}`, "Sales", "Sales total", "Deposits", "Balances", "Refunds", ...Object.values(METHOD_LABEL), "Drawer expected", "Drawer counted", "Variance"]);
    dayClose.branches.forEach((b) => {
      const dr = b.drawers.at(-1);
      R.push([b.name, b.sales_count, b.sales_total, b.deposits, b.balances, b.refunds, ...Object.keys(METHOD_LABEL).map((k) => b.by_method[k] ?? 0),
        dr?.expected_cash ?? "", dr?.counted_cash ?? "", dr?.variance ?? ""]);
    });
  }
  return "﻿" + csvRows(R);
}

/* ---------------------------------------------------------------- PDF */

const NAVY = hex("#182333"), SKY = hex("#26A8E0"), SKY_INK = hex("#0E6F9C"), BODY = hex("#3A4555"), MUTED = hex("#5B6472");
const LINE = hex("#DCE0E5"), LIGHT = hex("#F2F4F8"), WARN = hex("#9A5B00"), WHITE: [number, number, number] = [1, 1, 1];
const money = (v: number | null | undefined, empty = "—") => formatJMD(v) ?? empty;

export function reportPdf({ summary: s, dayClose, scopeName, sample }: ExportInput, legalName?: string | null): Blob {
  const doc = new PdfDoc({ title: `Report ${s.from} to ${s.to}`, author: legalName || BUSINESS.legalName });
  const M = 40, R = doc.w - M, BOTTOM = doc.h - 60;
  let y = 0;

  const logo = () => {
    const sc = 0.5;
    doc.svgPath(LOGO_H, M, 56, sc, NAVY); doc.svgPath(LOGO_HOUSE, M, 56, sc, SKY); doc.svgPath(LOGO_DOOR, M, 56, sc, NAVY);
    doc.svgPath(LOGO_ME, M, 56, sc, NAVY); doc.svgPath(LOGO_SOL, M, 56, sc, SKY);
  };
  logo();
  doc.text("REPORT", R, 44, { size: 20, font: "bold", color: NAVY, align: "right" });
  doc.text(`${scopeName} · ${rangeLabel(s.from, s.to)}`, R, 60, { size: 9.5, color: BODY, align: "right" });
  doc.text(`Printed ${keyLabel(new Date().toISOString().slice(0, 10))} · Jamaica time · JMD`, R, 72, { size: 8.5, color: MUTED, align: "right" });
  doc.rect(M, 84, R - M, 2, SKY);
  y = 104;
  if (sample) { doc.text("SAMPLE DATA: some figures include clearly-labelled sample data (Settings > Sample data).", M, y, { size: 8.5, font: "bold", color: WARN }); y += 16; }

  const need = (h: number) => { if (y + h > BOTTOM) { doc.addPage(); y = 50; } };
  const heading = (t: string) => { need(40); y += 8; doc.text(t.toUpperCase(), M, y, { size: 9, font: "bold", color: SKY_INK }); y += 8; };
  const table = (cols: Array<{ label: string; w: number; right?: boolean }>, rows: string[][]) => {
    const xs: number[] = []; let x = M; cols.forEach((c) => { xs.push(x); x += c.w * (R - M); });
    const head = () => {
      doc.rect(M, y, R - M, 18, NAVY);
      cols.forEach((c, i) => doc.text(c.label.toUpperCase(), c.right ? xs[i]! + c.w * (R - M) - 6 : xs[i]! + 6, y + 12, { size: 7.5, font: "bold", color: WHITE, align: c.right ? "right" : "left" }));
      y += 18;
    };
    need(18 + 16 * Math.min(rows.length, 3)); head();
    if (!rows.length) { doc.text("Nothing recorded in this range.", M + 6, y + 12, { size: 8.5, color: MUTED }); y += 20; return; }
    rows.forEach((r, ri) => {
      if (y + 16 > BOTTOM) { doc.addPage(); y = 50; head(); }
      if (ri % 2 === 1) doc.rect(M, y, R - M, 16, LIGHT);
      r.forEach((v, i) => {
        const c = cols[i]!;
        let t = v; const maxW = c.w * (R - M) - 12;
        while (t.length > 3 && t.length * 4.4 > maxW) t = t.slice(0, -2);
        if (t !== v) t = t.slice(0, -1) + "…";
        doc.text(t, c.right ? xs[i]! + c.w * (R - M) - 6 : xs[i]! + 6, y + 11, { size: 8.5, color: i === 0 ? NAVY : BODY, align: c.right ? "right" : "left", font: i === 0 ? "bold" : "regular" });
      });
      y += 16;
    });
    doc.line(M, y, R, y, LINE, 0.5);
    y += 6;
  };
  const kv = (rows: Array<[string, string]>) => table([{ label: "Measure", w: 0.62 }, { label: "Value", w: 0.38, right: true }], rows);

  heading("Key figures");
  const conv = pct(s.quotes.accepted, s.quotes.created);
  const k: Array<[string, string]> = [
    ["Quotes created", String(s.quotes.created)],
    ["Quote conversion (accepted of quotes created)", `${pctLabel(conv)} (${s.quotes.accepted} of ${s.quotes.created})`],
    ["Average first response", minutesLabel(s.quotes.avg_response_mins)],
    ["Open quote pipeline", money(s.pipeline.reduce<number | null>((a, p) => (p.value === null ? a : (a ?? 0) + p.value), null), "TBC")],
    ["Accepted value (accepted in range)", money(s.acceptedInRange.value, "TBC")],
    ["Deposits", money(s.money.deposits)],
    ["Counter sales", `${money(s.money.counter_sales)} (${s.money.counter_count} sales)`]
  ];
  kv(k);

  if (s.profit) {
    heading("Profit (owner and managers only)");
    const p = s.profit;
    kv([
      ["Counter sales with a cost price", money(p.counter_revenue_costed)],
      ["Their cost", money(p.counter_cost)],
      ["Counter gross profit", money(p.counter_gross_profit)],
      ["Counter lines without a cost price", `${p.counter_lines_without_cost}${p.counter_lines_without_cost ? " [Owner to fill in: cost prices]" : ""}`],
      ["Job gross profit (lines with a cost price)", money(p.jobs_revenue_costed !== null && p.jobs_cost !== null ? p.jobs_revenue_costed - p.jobs_cost : null)],
      ["Job lines without a cost price", `${p.jobs_lines_without_cost}${p.jobs_lines_without_cost ? " [Owner to fill in: cost prices]" : ""}`],
      ["Expenses", money(p.expenses)]
    ]);
  }

  if (s.branches.length > 1) {
    heading("By branch");
    table([{ label: "Branch", w: 0.24 }, { label: "Quotes", w: 0.09, right: true }, { label: "Won", w: 0.08, right: true }, { label: "Response", w: 0.13, right: true },
      { label: "Accepted", w: 0.16, right: true }, { label: "Deposits", w: 0.15, right: true }, { label: "Counter", w: 0.15, right: true }],
      s.branches.map((b) => [b.name, String(b.quotes), String(b.accepted), minutesLabel(b.response_mins), money(b.accepted_value, "TBC"), money(b.deposits), money(b.counter_sales)]));
  }

  heading("Open pipeline");
  table([{ label: "Status", w: 0.4 }, { label: "Quotes", w: 0.15, right: true }, { label: "Value", w: 0.3, right: true }, { label: "TBC", w: 0.15, right: true }],
    s.pipeline.map((p) => [STATUS_LABEL[p.status] ?? p.status, String(p.count), money(p.value, "TBC"), String(p.unpriced)]));

  heading("Website funnel (visits are site-wide)");
  kv([["Visits (browser sessions)", String(s.funnel.visits)], ["Added to quote", String(s.funnel.add_to_quote)], ["Quote sent", String(s.funnel.quote_sent)],
    ["Accepted", String(s.funnel.accepted)], ["Visits booked", String(s.funnel.visit_booked)], ["Call / WhatsApp / Directions taps", `${s.funnel.calls} / ${s.funnel.whatsapp} / ${s.funnel.directions}`]]);

  heading("Top products requested on the website");
  table([{ label: "Product", w: 0.55 }, { label: "Qty requested", w: 0.2, right: true }, { label: "Add to quote", w: 0.25, right: true }],
    s.topProducts.map((p) => [p.name, String(p.quoted_qty), String(p.add_to_quote)]));
  heading("Top finishes");
  table([{ label: "Finish", w: 0.55 }, { label: "Qty requested", w: 0.2, right: true }, { label: "Finish picks", w: 0.25, right: true }],
    s.topFinishes.map((f) => [f.finish, String(f.quoted_qty), String(f.picked)]));
  heading("Lost reasons");
  table([{ label: "Reason", w: 0.8 }, { label: "Quotes", w: 0.2, right: true }], s.lostReasons.map((l) => [l.reason, String(l.count)]));
  heading("Installer productivity");
  table([{ label: "Installer", w: 0.36 }, { label: "Visits done", w: 0.16, right: true }, { label: "Measured", w: 0.16, right: true }, { label: "Installs", w: 0.16, right: true }, { label: "No-shows", w: 0.16, right: true }],
    s.installers.map((i) => [installerName(i), String(i.visits_done), String(i.openings_measured), String(i.installs), String(i.no_shows)]));

  if (dayClose) {
    heading(`End-of-day close · ${keyLabel(dayClose.day)}`);
    table([{ label: "Branch", w: 0.22 }, { label: "Sales", w: 0.16, right: true }, { label: "Deposits", w: 0.15, right: true }, { label: "Refunds", w: 0.13, right: true },
      { label: "Expected cash", w: 0.17, right: true }, { label: "Variance", w: 0.17, right: true }],
      dayClose.branches.map((b) => { const d = b.drawers.at(-1); return [b.name, money(b.sales_total), money(b.deposits), money(b.refunds), d ? money(d.expected_cash, "Open") : "No drawer", d ? money(d.variance, "Open") : "—"]; }));
  }

  for (let i = 0; i < doc.pageCount; i++) {
    doc.onPage(i, () => {
      doc.line(M, doc.h - 40, R, doc.h - 40, LINE, 0.5);
      doc.text(`${legalName || BUSINESS.legalName} · ${BUSINESS.email}`, M, doc.h - 26, { size: 7.5, color: MUTED });
      doc.text(`Page ${i + 1} of ${doc.pageCount}`, R, doc.h - 26, { size: 7.5, color: MUTED, align: "right" });
    });
  }
  return doc.toBlob();
}
