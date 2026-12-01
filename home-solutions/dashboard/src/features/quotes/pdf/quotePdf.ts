// Branded PDF quote (DASHBOARD-BRIEF §4): navy/sky, the exact vector logo, branch details, validity,
// terms ([Owner to fill in] while NULL), JMD money, and the archived-price note for catalogue prices
// that come from the archived Feb 2025 store. Built in the browser; nothing is uploaded or sent.
import { BUSINESS } from "@website/config";
import { formatDate, formatJMD, formatPhone, inches } from "@/lib/format";
import type { Branch } from "@/lib/branches";
import type { ProductRow, QuoteLineRow, QuoteRow, SettingsRow } from "../api";
import { displayName } from "../drawing";
import { quoteTotals } from "../pricing";
import { hex, PdfDoc, wrap } from "./pdfWriter";
import { LOGO_DOOR, LOGO_H, LOGO_HOUSE, LOGO_ME, LOGO_SOL } from "./logoPaths";

const NAVY = hex("#182333"), SKY = hex("#26A8E0"), SKY_INK = hex("#0E6F9C"), BODY = hex("#3A4555"), MUTED = hex("#5B6472");
const LINE = hex("#DCE0E5"), LIGHT = hex("#F2F4F8"), TINT = hex("#E8F6FC"), WARN = hex("#9A5B00"), WHITE: [number, number, number] = [1, 1, 1];

export interface QuotePdfInput {
  quote: QuoteRow; lines: QuoteLineRow[]; branch: Branch | undefined; settings: SettingsRow | null;
  products: ProductRow[]; customer: { name: string | null; phone: string | null; email: string | null };
}

const owner = (what: string) => `[Owner to fill in: ${what}]`;
const money = (v: number | string | null | undefined, empty = "TBC") => formatJMD(v) ?? empty;

export function isArchivedPrice(line: QuoteLineRow, products: ProductRow[]): boolean {
  const p = products.find((x) => x.id === line.product_id || x.slug === line.product_slug);
  return Boolean(p && p.sell_price !== null && /archiv/i.test(p.price_source_note ?? "") && line.unit_price !== null && Number(line.unit_price) === Number(p.sell_price));
}

/** Validity text for the quote: its date, or the Settings rule, or the owner placeholder. */
export function validityText(quote: QuoteRow, settings: SettingsRow | null): { text: string; placeholder: boolean } {
  if (quote.valid_until) return { text: `Valid until ${formatDate(`${quote.valid_until}T12:00:00-05:00`, "long")}`, placeholder: false };
  if (settings?.quote_validity_days) return { text: `Valid for ${settings.quote_validity_days} days from the date it is sent`, placeholder: false };
  return { text: owner("quote validity"), placeholder: true };
}

export function buildQuotePdf(input: QuotePdfInput): Blob {
  const { quote, lines, branch, settings, products, customer } = input;
  const legal = settings?.legal_name || BUSINESS.legalName;
  const email = settings?.email || BUSINESS.email;
  const doc = new PdfDoc({ title: `Quote ${quote.number}`, author: legal });
  const M = 40, R = doc.w - M, BOTTOM = doc.h - 70;

  /* ---------- header ---------- */
  const logoScale = 0.62;
  doc.svgPath(LOGO_H, M, 66, logoScale, NAVY);
  doc.svgPath(LOGO_HOUSE, M, 66, logoScale, SKY);
  doc.svgPath(LOGO_DOOR, M, 66, logoScale, NAVY);
  doc.svgPath(LOGO_ME, M, 66, logoScale, NAVY);
  doc.svgPath(LOGO_SOL, M, 66, logoScale, SKY);
  doc.text(settings?.tagline || BUSINESS.tagline, M, 84, { size: 9, color: MUTED });

  doc.text("QUOTE", R, 50, { size: 22, font: "bold", color: NAVY, align: "right" });
  doc.text(quote.number, R, 66, { size: 11, font: "bold", color: SKY_INK, align: "right" });
  doc.text(`Date: ${formatDate(quote.sent_at ?? new Date(), "long")}`, R, 80, { size: 9, color: BODY, align: "right" });
  const valid = validityText(quote, settings);
  doc.text(valid.text, R, 92, { size: 9, color: valid.placeholder ? WARN : BODY, align: "right" });
  doc.rect(M, 104, R - M, 2, SKY);

  /* ---------- from / for ---------- */
  let y = 126;
  const colW = (R - M) / 2 - 10;
  doc.text("FROM", M, y, { size: 8, font: "bold", color: SKY_INK });
  doc.text("PREPARED FOR", M + colW + 20, y, { size: 8, font: "bold", color: SKY_INK });
  y += 14;
  const fromLines = [
    branch?.name ?? "Home Solutions",
    ...(branch?.address ? wrap(branch.address, 9, colW) : []),
    branch?.phones?.length ? `Tel: ${branch.phones.map(formatPhone).join(" / ")}` : "",
    branch?.fax ? `Fax: ${formatPhone(branch.fax)}` : "",
    email
  ].filter(Boolean);
  const forLines = [
    customer.name || "Customer",
    customer.phone ? `Tel: ${formatPhone(customer.phone)}` : "",
    customer.email ?? ""
  ].filter(Boolean);
  fromLines.forEach((t, i) => doc.text(t, M, y + i * 12, { size: i === 0 ? 10 : 9, font: i === 0 ? "bold" : "regular", color: i === 0 ? NAVY : BODY }));
  forLines.forEach((t, i) => doc.text(t, M + colW + 20, y + i * 12, { size: i === 0 ? 10 : 9, font: i === 0 ? "bold" : "regular", color: i === 0 ? NAVY : BODY }));
  y += Math.max(fromLines.length, forLines.length) * 12 + 14;

  /* ---------- lines table ---------- */
  const X = { n: M + 6, item: M + 26, qty: 372, unit: 462, amt: R - 6 };
  const itemW = 300;
  const header = () => {
    doc.rect(M, y, R - M, 20, NAVY);
    doc.text("#", X.n, y + 13.5, { size: 8.5, font: "bold", color: WHITE });
    doc.text("ITEM", X.item, y + 13.5, { size: 8.5, font: "bold", color: WHITE });
    doc.text("QTY", X.qty, y + 13.5, { size: 8.5, font: "bold", color: WHITE, align: "right" });
    doc.text("UNIT PRICE", X.unit, y + 13.5, { size: 8.5, font: "bold", color: WHITE, align: "right" });
    doc.text("AMOUNT", X.amt, y + 13.5, { size: 8.5, font: "bold", color: WHITE, align: "right" });
    y += 20;
  };
  header();
  let anyArchived = false;
  lines.forEach((l, i) => {
    const name = displayName({ name: l.product_name, material: l.material });
    const archived = isArchivedPrice(l, products);
    anyArchived ||= archived;
    const size = l.width_in && l.height_in ? `${inches(Number(l.width_in))} × ${inches(Number(l.height_in))}` : "";
    const detail = [l.model && l.model !== l.product_name ? l.model : "", l.finish ? `${l.finish} finish` : "", size, l.size_to_confirm ? "Size to confirm" : ""].filter(Boolean).join(" · ");
    const nameLines = wrap(name + (archived ? " *" : ""), 9.5, itemW, "bold");
    const detailLines = detail ? wrap(detail, 8.5, itemW) : [];
    const noteLines = l.price_note ? wrap(l.price_note, 8, itemW) : [];
    const rowH = 10 + nameLines.length * 12 + detailLines.length * 11 + noteLines.length * 10;
    if (y + rowH > BOTTOM) { doc.addPage(); y = 50; header(); }
    if (i % 2 === 1) doc.rect(M, y, R - M, rowH, LIGHT);
    let ty = y + 15;
    doc.text(String(i + 1), X.n, ty, { size: 9, color: MUTED });
    nameLines.forEach((t) => { doc.text(t, X.item, ty, { size: 9.5, font: "bold", color: NAVY }); ty += 12; });
    detailLines.forEach((t) => { doc.text(t, X.item, ty - 1, { size: 8.5, color: BODY }); ty += 11; });
    noteLines.forEach((t) => { doc.text(t, X.item, ty - 1, { size: 8, color: MUTED }); ty += 10; });
    doc.text(String(l.quantity), X.qty, y + 15, { size: 9.5, color: BODY, align: "right" });
    doc.text(money(l.unit_price), X.unit, y + 15, { size: 9.5, color: l.unit_price === null ? MUTED : BODY, align: "right" });
    doc.text(money(l.line_total), X.amt, y + 15, { size: 9.5, font: "bold", color: l.line_total === null ? MUTED : NAVY, align: "right" });
    y += rowH;
    doc.line(M, y, R, y, LINE, 0.5);
  });

  /* ---------- totals ---------- */
  const t = quoteTotals(lines.map((l) => ({ unit_price: l.unit_price === null ? null : Number(l.unit_price), quantity: l.quantity })), Number(quote.discount ?? 0), quote.gct_rate === null ? null : Number(quote.gct_rate));
  const subtotal = quote.subtotal ?? t.subtotal, total = quote.total ?? t.total, gct = quote.gct_amount ?? t.gctAmount;
  const rows: Array<[string, string, boolean?]> = [["Subtotal", money(subtotal)]];
  if (Number(quote.discount) > 0) rows.push(["Discount", `-${money(quote.discount)}`]);
  // Label GCT only from the rate saved on the quote, so the label always matches the amount and total printed.
  if (quote.gct_rate !== null) rows.push([`GCT (${Number(quote.gct_rate)}%)`, money(gct)]);
  else if (settings?.gct_rate == null) rows.push(["GCT", owner("GCT registered / rate"), true]);
  else rows.push(["GCT", "Not included"]);
  if (y + 30 + rows.length * 16 > BOTTOM) { doc.addPage(); y = 50; }
  y += 18;
  const lx = 330;
  rows.forEach(([k, v, ph]) => {
    doc.text(k, lx, y, { size: 9.5, color: BODY });
    doc.text(v, X.amt, y, { size: ph ? 8.5 : 9.5, color: ph ? WARN : BODY, align: "right" });
    y += 16;
  });
  doc.rect(lx - 10, y - 8, R - lx + 10, 26, TINT);
  doc.text("TOTAL", lx, y + 9, { size: 11, font: "bold", color: NAVY });
  doc.text(total === null ? "TBC" : money(total), X.amt, y + 9, { size: 13, font: "bold", color: NAVY, align: "right" });
  y += 40;
  if (total === null) {
    doc.text("Items marked TBC are priced once measured; the total follows.", R, y - 8, { size: 8, color: MUTED, align: "right" });
    y += 6;
  }

  /* ---------- notes, validity, terms ---------- */
  const block = (title: string, body: string, placeholder = false) => {
    const ls = wrap(body, 8.5, R - M);
    if (y + 18 + ls.length * 11 > BOTTOM) { doc.addPage(); y = 50; }
    doc.text(title.toUpperCase(), M, y, { size: 8, font: "bold", color: SKY_INK });
    y += 12;
    ls.forEach((s) => { doc.text(s, M, y, { size: 8.5, color: placeholder ? WARN : BODY }); y += 11; });
    y += 8;
  };
  if (anyArchived) block("Prices", `* ${settings?.price_source || "Catalogue price from the archived Feb 2025 store. Prices subject to change; confirm in branch."}`);
  if (quote.notes) block("Notes", quote.notes);
  block("Validity", valid.text, valid.placeholder);
  block("Terms", settings?.quote_terms || owner("quote terms and conditions"), !settings?.quote_terms);
  if (settings?.gct_registered && settings.gct_number) block("GCT", `GCT registration number ${settings.gct_number}`);
  block("How to accept", `Reply to ${branch?.name ?? "your branch"}${branch?.phones?.[0] ? ` on ${formatPhone(branch.phones[0])}` : ""} or email ${email} quoting ${quote.number}. Sizes are in inches (width × height).`);

  /* ---------- footer on every page ---------- */
  const n = doc.pageCount;
  for (let p = 0; p < n; p++) {
    doc.onPage(p, () => {
      doc.rect(0, doc.h - 34, doc.w, 34, NAVY);
      const foot = `${legal}  ·  ${email}  ·  ${settings?.tagline || BUSINESS.tagline}`;
      doc.text(foot, M, doc.h - 14, { size: 8, color: WHITE });
      doc.text(`Page ${p + 1} of ${n}`, R, doc.h - 14, { size: 8, color: WHITE, align: "right" });
      doc.rect(0, doc.h - 36, doc.w, 2, SKY);
    });
  }
  return doc.toBlob();
}

/** Save the PDF (download; staff attach it to their WhatsApp / email themselves). */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
