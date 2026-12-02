import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Briefcase, RefreshCw, CheckCircle2, Download, FileText, History, Image as ImageIcon, Mail, MessageCircle, Phone, Plus, Save, XCircle } from "lucide-react";
import {
  Badge, Button, ButtonLink, Card, CardBody, CardHeader, Field, Input, Money, OwnerFill, PageHeader, SampleDataLabel, Select,
  StatusPill, Textarea, useToast, DateTime, RelativeTime, Skeleton, EmptyState
} from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatJMD, formatPhone, telHref, whatsappHref } from "@/lib/format";
import { useTransitionNavigate, vtName } from "@/lib/motion/viewTransition";
import { cn } from "@/lib/cn";
import {
  convertToJob, errText, isUuid, priceQuote, SOURCE_LABEL, useProducts, usePriceRules, useQuote, useQuotePhoto, useQuoteVersions, useSettings, useStaffNames,
  type QuoteDetail, type QuoteStatus
} from "./api";
import { fromProduct, fromRow, linePayload, sameDraft, type DraftLine } from "./draft";
import { LineEditor } from "./LineEditor";
import { maxDiscount, quoteTotals } from "./pricing";
import { useMoveQuote } from "./useMoveQuote";
import { buildQuotePdf, downloadBlob, validityText } from "./pdf/quotePdf";
import { mailtoLink, quoteMessage, whatsappLink } from "./send";
import { displayName } from "./drawing";
import { useQuoteCommands } from "./commands";
import { loadJobBoard } from "@/features/jobs/api";

const CLOSED: QuoteStatus[] = ["accepted", "lost", "expired"];

export function QuoteEditor({ idOrNumber }: { idOrNumber: string }) {
  const q = useQuote(idOrNumber);
  // The skeleton carries the card's shared-element name too, so the card → editor morph always has a target.
  if (q.isPending) return <EditorSkeleton vt={isUuid(idOrNumber) ? idOrNumber : null} />;
  if (q.isError) return <EmptyState icon={FileText} title="This quote could not load">{(q.error as Error).message}. Reload the page to try again.</EmptyState>;
  if (!q.data) {
    return (
      <EmptyState icon={FileText} title="Quote not found" action={<ButtonLink to="/quotes" variant="secondary">Back to Quotes</ButtonLink>}>
        It may belong to another branch, or the link is wrong. Search the Quotes board by name, phone or quote number.
      </EmptyState>
    );
  }
  // Keyed on the id only: a realtime refresh must never remount the editor and throw away unsaved edits.
  return <Editor key={q.data.quote.id} live={q.data} />;
}

/** Signature of what the editor shows from the database: changes when the quote or any of its lines change. */
const detailSig = (d: QuoteDetail) => `${d.quote.updated_at}|${d.quote.status}|${d.lines.map((l) => `${l.id}:${l.updated_at}`).join(",")}|${d.job?.id ?? ""}`;

function Editor({ live }: { live: QuoteDetail }) {
  // `detail` is the version the draft was started from; `live` is what the database says now (realtime).
  const [detail, setDetail] = useState<QuoteDetail>(live);
  const { quote, lines: rows, customer, job } = detail;
  const qc = useQueryClient();
  const toast = useToast();
  const go = useTransitionNavigate();
  const { role } = useStaff();
  const { byId, scope } = useBranch();
  const branch = byId(quote.branch_id);
  const products = useProducts().data ?? [];
  const rules = usePriceRules().data ?? [];
  const settings = useSettings().data ?? null;
  const versions = useQuoteVersions(quote.id);
  const names = useStaffNames().data ?? {};
  const photo = useQuotePhoto(quote.photo_path);
  const { move, drawer } = useMoveQuote();

  // Closed quotes (accepted / lost / expired) are read-only for everyone: price_quote refuses to re-price them.
  // To reopen one, owner / manager move it back on the board (that sends a status).
  const editable = can(role, "quote.edit") && !CLOSED.includes(quote.status);
  const canCatalogue = role !== "sales_rep";

  const [lines, setLines] = useState<DraftLine[]>(() => rows.map(fromRow));
  const [removed, setRemoved] = useState<string[]>([]);
  const [discount, setDiscount] = useState<number>(Number(quote.discount ?? 0));
  const savedGct = quote.gct_rate === null ? null : Number(quote.gct_rate);
  // A quote with no GCT rate yet (website and new quotes) picks up the rate in Settings, but only as an
  // unsaved change: PDF, Send and Accepted stay off until Save price writes it, so they never show a total without GCT.
  const [gct, setGct] = useState<number | null>(savedGct);
  useEffect(() => { if (editable && quote.gct_rate === null && settings?.gct_rate != null) setGct((g) => g ?? Number(settings.gct_rate)); }, [settings?.gct_rate, quote.gct_rate, editable]);
  const [validUntil, setValidUntil] = useState(quote.valid_until ?? "");
  const [notes, setNotes] = useState(quote.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [morphTo, setMorphTo] = useState<string | null>(null);
  const [addSlug, setAddSlug] = useState("");

  const totals = quoteTotals(lines, discount, gct);
  const maxDisc = maxDiscount(role, totals.subtotal, settings);
  const discErr = discount < 0 ? "A discount cannot be negative." : maxDisc !== null && discount > maxDisc
    ? (role === "sales_rep" ? `Your limit is ${formatJMD(maxDisc)} (${settings?.sales_rep_max_discount_pct}% of the subtotal).` : "The discount cannot be more than the subtotal.")
    : null;

  const editedByUser = !sameDraft(lines, rows) || removed.length > 0 || discount !== Number(quote.discount ?? 0)
    || validUntil !== (quote.valid_until ?? "") || notes !== (quote.notes ?? "");
  const autoGct = savedGct === null && gct !== null && settings?.gct_rate != null && gct === Number(settings.gct_rate);
  const gctChanged = (gct ?? null) !== savedGct;
  const dirty = editedByUser || gctChanged;

  // Realtime: when the quote changes in the database (someone else, a trigger, a board move), re-seed the
  // editor if nothing is unsaved; otherwise keep the draft and offer Reload.
  const [stale, setStale] = useState(false);
  const selfSaved = useRef(false);
  const reseed = (d: QuoteDetail) => {
    setDetail(d);
    setLines(d.lines.map(fromRow));
    setRemoved([]);
    setDiscount(Number(d.quote.discount ?? 0));
    const g = d.quote.gct_rate === null ? null : Number(d.quote.gct_rate);
    setGct(g === null && !CLOSED.includes(d.quote.status) && can(role, "quote.edit") && settings?.gct_rate != null ? Number(settings.gct_rate) : g);
    setValidUntil(d.quote.valid_until ?? "");
    setNotes(d.quote.notes ?? "");
    setStale(false);
  };
  const liveSig = detailSig(live);
  const baseSig = useMemo(() => detailSig(detail), [detail]);
  useEffect(() => {
    if (liveSig === baseSig) { setStale(false); return; }
    if (!(editedByUser || (gctChanged && !autoGct)) || selfSaved.current) { selfSaved.current = false; reseed(live); }
    else setStale(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveSig]);

  const patch = (key: string, p: Partial<DraftLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const removeLine = (l: DraftLine) => {
    const at = lines.indexOf(l);
    setLines((ls) => ls.filter((x) => x.key !== l.key));
    if (l.id) setRemoved((r) => [...r, l.id!]);
    toast.show({
      title: `${displayName({ name: l.product_name, material: l.material })} removed`, description: "Press Save price to keep the change.",
      action: { label: "Undo", onClick: () => { setLines((ls) => { const c = [...ls]; c.splice(at, 0, l); return c; }); if (l.id) setRemoved((r) => r.filter((x) => x !== l.id)); } }
    });
  };
  const addLine = () => {
    const p = products.find((x) => x.slug === addSlug);
    if (!p) return;
    setLines((ls) => [...ls, fromProduct(p)]);
    setAddSlug("");
  };

  const save = async () => {
    if (discErr) return;
    if (lines.length === 0) { toast.show({ title: "Add at least one item first", tone: "warning" }); return; }
    setSaving(true);
    try {
      const payload = {
        lines: lines.map((l) => linePayload(l, rows.find((r) => r.id === l.id))).filter((x): x is NonNullable<typeof x> => x !== null),
        remove_line_ids: removed,
        discount,
        ...((gct ?? null) !== (quote.gct_rate === null ? null : Number(quote.gct_rate)) ? { gct_rate: gct } : {}),
        valid_until: validUntil || null,
        notes: notes || null
      };
      const r = await priceQuote(quote.id, payload);
      selfSaved.current = true;
      toast.show({ title: `Saved · version ${r.version}`, description: r.total === null ? "Total stays TBC until every line has a price." : `Total ${formatJMD(r.total)}`, tone: "success" });
      await qc.invalidateQueries({ queryKey: ["quotes"] });
    } catch (e) {
      toast.show({ title: "Could not save the price", description: errText(e), tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  const productOf = (l: DraftLine) => products.find((p) => p.id === l.product_id || (l.product_slug && p.slug === l.product_slug));
  const custName = customer?.name || quote.customer_name;
  const custPhone = customer?.phone || quote.customer_phone;
  const custEmail = customer?.email || quote.customer_email;

  const pdf = () => buildQuotePdf({ quote, lines: rows, branch, settings, products, customer: { name: custName, phone: custPhone, email: custEmail } });
  // pdf-lib loads on demand the first time (its own chunk); WhatsApp / email open straight away meanwhile.
  const downloadPdf = async () => {
    try { downloadBlob(await pdf(), `${quote.number}.pdf`); toast.show({ title: `${quote.number}.pdf saved`, description: "Attach it to your WhatsApp or email.", tone: "success" }); }
    catch (e) { toast.show({ title: "Could not make the PDF", description: errText(e), tone: "error" }); }
  };
  const message = quoteMessage(quote, rows, branch, settings, custName);
  const markSent = () => { if (["new", "measuring", "pricing"].includes(quote.status)) move({ id: quote.id, number: quote.number, from: quote.status, to: "sent" }); };
  const sendWhatsApp = () => {
    const href = whatsappLink(custPhone, message);
    if (!href) return;
    void downloadPdf();
    window.open(href, "_blank", "noopener");
    markSent();
  };
  const sendEmail = () => {
    const href = mailtoLink(custEmail, quote, message);
    if (!href) return;
    void downloadPdf();
    window.location.href = href;
    markSent();
  };

  const convert = async () => {
    setConverting(true);
    try {
      const r = await convertToJob(quote.id);
      toast.show({ title: r.created ? `Job ${r.job_number} created` : `Job ${r.job_number} already exists`, tone: "success" });
      await qc.invalidateQueries({ queryKey: ["quotes"] });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
      // shared-element morph: the editor becomes the new job's card in the jobs pipeline. Load the pipeline
      // first so the new card is on the page when the transition snapshots it (else it only cross-fades).
      await loadJobBoard(qc, scope).catch(() => undefined);
      flushSync(() => setMorphTo(r.job_id));
      go(`/jobs?job=${encodeURIComponent(r.job_id)}`);
    } catch (e) {
      toast.show({ title: "Could not convert to a job", description: errText(e), tone: "error" });
    } finally {
      setConverting(false);
    }
  };

  useQuoteCommands([
    { id: "quote.current.pdf", label: `Download PDF for ${quote.number}`, group: "This quote", icon: Download, requires: "screen.quotes", keywords: ["pdf", "print"], perform: () => void downloadPdf() },
    ...(custPhone ? [{ id: "quote.current.wa", label: `Send ${quote.number} via WhatsApp`, group: "This quote", icon: MessageCircle, requires: "quote.send" as const, keywords: ["whatsapp", "send"], perform: () => sendWhatsApp() }] : []),
    ...(quote.status === "accepted" && !job && can(role, "quote.convertToJob") ? [{ id: "quote.current.job", label: `Convert ${quote.number} to a job`, group: "This quote", icon: Briefcase, keywords: ["job", "convert"], perform: () => void convert() }] : [])
  ], [quote.id, quote.updated_at, custPhone, job?.id, rows]);

  const primary = job
    ? <ButtonLink to={`/jobs?job=${encodeURIComponent(job.id)}`} variant="primary" icon={Briefcase}>Open job {job.number}</ButtonLink>
    : quote.status === "accepted" && can(role, "quote.convertToJob")
      ? <Button variant="primary" icon={Briefcase} loading={converting} onClick={convert} disabled={quote.total === null} title={quote.total === null ? "Price every line first" : undefined}>Convert to job</Button>
      : editable ? <Button variant="primary" icon={Save} loading={saving} onClick={save} disabled={!dirty || Boolean(discErr)}>Save price</Button> : undefined;

  const valid = validityText(quote, settings);
  const gctLocked = role === "sales_rep" || !editable;

  return (
    <section style={morphTo ? vtName("job", morphTo) : vtName("quote", quote.id)} aria-label={`Quote ${quote.number}`}>
      <PageHeader
        eyebrow={<span className="inline-flex flex-wrap items-center gap-2">Quote · {SOURCE_LABEL[quote.source]} {quote.is_sample ? <SampleDataLabel /> : null}</span>}
        title={`${quote.number} · ${custName || "Customer"}`}
        description={<span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1"><StatusPill status={quote.status} /> {branch?.name ?? "Branch"} · received <DateTime value={quote.created_at} /> {dirty ? <Badge tone="warning">Unsaved changes</Badge> : null}</span>}
        actions={<Button variant="secondary" icon={Download} onClick={() => void downloadPdf()} disabled={dirty} title={dirty ? "Save your changes first" : undefined}>PDF</Button>}
        primary={primary} />

      {stale ? (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-warning/40 bg-warning-bg px-4 py-3 text-[14px] text-warning dark:bg-[#9A5B00]/20 dark:text-[#F0B44C]">
          <span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> This quote was changed by someone else. Your unsaved changes are still here; Reload shows the latest version and drops them.</span>
          <Button size="sm" icon={RefreshCw} onClick={() => reseed(live)}>Reload</Button>
        </div>
      ) : null}

      {quote.bulk_flagged ? (
        <p className="mb-4 flex items-start gap-2 rounded-card border border-warning/40 bg-warning-bg px-4 py-3 text-[14px] text-warning dark:bg-[#9A5B00]/20 dark:text-[#F0B44C]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> This request arrived during an unusual burst of website traffic. Check it is genuine before calling.
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-4">
          {lines.length === 0 ? (
            <div className="card"><EmptyState compact icon={Plus} title="No items on this quote yet">Pick a product below and press Add item, then enter its width and height in inches.</EmptyState></div>
          ) : lines.map((l, i) => (
            <LineEditor key={l.key} line={l} index={i} product={productOf(l)} rules={rules} settings={settings} editable={editable} canEditCatalogue={canCatalogue}
              onChange={(p) => patch(l.key, p)} onRemove={() => removeLine(l)} />
          ))}
          {editable ? (
            <div className="card flex flex-wrap items-end gap-3 p-4">
              <Field label="Add an item" className="min-w-[240px] flex-1">
                <Select value={addSlug} onChange={(e) => setAddSlug(e.target.value)}>
                  <option value="">Choose a product…</option>
                  {groupBy(products).map(([cat, ps]) => (
                    <optgroup key={cat} label={cat}>
                      {ps.map((p) => <option key={p.id} value={p.slug}>{displayName(p)}{p.sell_price !== null ? ` · ${formatJMD(p.sell_price)}` : ""}</option>)}
                    </optgroup>
                  ))}
                </Select>
              </Field>
              <Button icon={Plus} onClick={addLine} disabled={!addSlug}>Add item</Button>
            </div>
          ) : null}
        </div>

        <aside className="grid content-start gap-4" aria-label="Price, customer and actions">
          <Card as="section" aria-labelledby="q-sum">
            <CardHeader id="q-sum" title="Price" eyebrow={`${lines.length} line${lines.length === 1 ? "" : "s"}`} />
            <CardBody className="grid gap-3">
              <Row label="Subtotal"><Money value={totals.subtotal} empty="tbc" /></Row>
              <Field label="Discount (JMD)" error={discErr}
                hint={role === "sales_rep" ? (settings?.sales_rep_max_discount_pct == null ? undefined : `Up to ${settings.sales_rep_max_discount_pct}% of the subtotal`) : undefined}>
                <Input type="number" inputMode="decimal" min={0} step={0.01} value={discount || ""} placeholder="0.00" className="tnum"
                  readOnly={!editable || (role === "sales_rep" && settings?.sales_rep_max_discount_pct == null)}
                  onChange={(e) => setDiscount(e.target.value === "" ? 0 : Number(e.target.value))} />
              </Field>
              {role === "sales_rep" && settings?.sales_rep_max_discount_pct == null ? <OwnerFill>sales rep discount limit</OwnerFill> : null}
              <Field label="GCT rate (%)" hint={gctLocked ? "Set in Settings" : undefined}>
                <Input type="number" inputMode="decimal" min={0} max={100} step={0.01} value={gct ?? ""} placeholder="Not set" readOnly={gctLocked} className="tnum"
                  onChange={(e) => setGct(e.target.value === "" ? null : Number(e.target.value))} />
              </Field>
              {gct === null ? <OwnerFill>GCT registered / rate</OwnerFill> : <Row label={`GCT (${gct}%)`}><Money value={totals.gctAmount} empty="tbc" /></Row>}
              <div className="flex items-baseline justify-between rounded-[10px] bg-accent-tint px-3 py-2.5">
                <span className="font-bold text-ink">Total</span>
                <Money value={totals.total} empty="tbc" strong className="font-head text-[22px] font-extrabold" />
              </div>
              <Field label="Valid until" optional hint={!validUntil && settings?.quote_validity_days ? `Filled in when sent (${settings.quote_validity_days} days)` : undefined}>
                <Input type="date" value={validUntil} readOnly={!editable} onChange={(e) => setValidUntil(e.target.value)} />
              </Field>
              {!validUntil && valid.placeholder ? <OwnerFill>quote validity (days)</OwnerFill> : null}
              <Field label="Notes on the quote" optional>
                <Textarea rows={3} value={notes} readOnly={!editable} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              {settings && !settings.quote_terms ? <p className="text-[13px] text-muted">PDF terms: <OwnerFill>quote terms</OwnerFill></p> : null}
            </CardBody>
          </Card>

          <Card as="section" aria-labelledby="q-cust">
            <CardHeader id="q-cust" title="Customer" />
            <CardBody className="grid gap-2 text-[14.5px]">
              <p className="font-semibold text-ink">{customer ? <Link className="text-link underline-offset-2 hover:underline" to={`/customers/${customer.id}`}>{custName}</Link> : custName || "No name given"}</p>
              {custPhone ? (
                <div className="flex flex-wrap gap-2">
                  <a className="inline-flex min-h-touch items-center gap-2 rounded-pill border border-line px-3 text-[14px] font-semibold hover:bg-surface-2" href={telHref(custPhone)}><Phone className="size-4" aria-hidden /> {formatPhone(custPhone)}</a>
                  {whatsappHref(custPhone) ? <a className="inline-flex min-h-touch items-center gap-2 rounded-pill border border-line px-3 text-[14px] font-semibold hover:bg-surface-2" href={whatsappHref(custPhone)!} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" aria-hidden /> WhatsApp</a> : null}
                </div>
              ) : null}
              {custEmail ? <a className="text-link break-all" href={`mailto:${custEmail}`}>{custEmail}</a> : null}
              {quote.photo_path ? (
                <div className="mt-2">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink"><ImageIcon className="size-4" aria-hidden /> Photo of the opening <span className="font-normal text-muted">(staff only)</span></p>
                  {photo.data ? (
                    <a href={photo.data} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-[10px] border border-line">
                      <img src={photo.data} alt={`Photo of the opening sent with ${quote.number}`} className="max-h-64 w-full object-cover" />
                    </a>
                  ) : photo.isError ? <p className="text-[13px] text-error">The photo could not be opened: {(photo.error as Error).message}</p> : <Skeleton className="h-40 w-full" />}
                </div>
              ) : null}
            </CardBody>
          </Card>

          <Card as="section" aria-labelledby="q-send">
            <CardHeader id="q-send" title="Send and decide" />
            <CardBody className="grid gap-2">
              {dirty ? <p className="text-[13px] text-warning dark:text-[#F0B44C]">Save price first, so the customer gets the latest version.</p> : null}
              <Button icon={MessageCircle} onClick={sendWhatsApp} disabled={dirty || !custPhone || !can(role, "quote.send")} className="justify-start">Send via WhatsApp</Button>
              <Button icon={Mail} onClick={sendEmail} disabled={dirty || !custEmail || !can(role, "quote.send")} className="justify-start">Send by email</Button>
              <p className="text-[12.5px] text-muted">Saves the PDF and opens {custPhone ? "WhatsApp" : "the app"} with the message filled in: attach the PDF and press send. Nothing is sent automatically.</p>
              {!CLOSED.includes(quote.status) && can(role, "quote.edit") ? (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button icon={CheckCircle2} onClick={() => move({ id: quote.id, number: quote.number, from: quote.status, to: "accepted" })} disabled={dirty}>Accepted</Button>
                  <Button icon={XCircle} onClick={() => move({ id: quote.id, number: quote.number, from: quote.status, to: "lost" })} disabled={dirty} title={dirty ? "Save your changes first" : undefined}>Lost</Button>
                </div>
              ) : null}
              {quote.status === "lost" && quote.lost_reason ? <p className="text-[14px]"><span className="text-muted">Lost reason:</span> {quote.lost_reason}</p> : null}
              {CLOSED.includes(quote.status) && !job && quote.gct_rate === null && settings?.gct_rate != null ? <p className="text-[13px] text-warning dark:text-[#F0B44C]">This quote was closed without GCT. To add GCT at {Number(settings.gct_rate)}%, move it back to Pricing on the board, save the price and accept it again.</p> : null}
              {quote.status === "accepted" && !job && quote.total === null ? <p className="text-[13px] text-warning dark:text-[#F0B44C]">Price every line before converting this quote to a job.</p> : null}
            </CardBody>
          </Card>

          <Card as="section" aria-labelledby="q-ver">
            <CardHeader id="q-ver" title="Price history" eyebrow={<span className="inline-flex items-center gap-1"><History className="size-3.5" aria-hidden /> Versions</span>} />
            <CardBody>
              {autoGct && !editedByUser ? <p className="mb-2 text-[13px] text-warning dark:text-[#F0B44C]">GCT at {gct}% from Settings is not on this quote yet. Press Save price to add it.</p> : null}
              {versions.isPending ? <Skeleton className="h-16 w-full" /> : (versions.data ?? []).length === 0 ? (
                <p className="text-[14px] text-muted">No versions yet. Each time you press Save price a copy is kept here.</p>
              ) : (
                <ol className="grid gap-2">
                  {priceHistory(versions.data ?? []).slice(0, 8).map(({ v, moves }) => (
                    <li key={v.id} className={cn("grid gap-1 rounded-[10px] border border-line px-3 py-2 text-[13.5px]")}>
                      <span className="flex items-center justify-between gap-3">
                        <span><strong className="text-ink">v{v.version}</strong> <span className="text-muted">· <RelativeTime value={v.created_at} />{v.created_by && names[v.created_by] ? ` · ${names[v.created_by]}` : ""} · {statusOf(v.snapshot)}</span></span>
                        <Money value={v.total} empty="tbc" className="text-[13.5px]" />
                      </span>
                      {moves.length ? <span className="text-[12.5px] text-muted">{moves.length <= 3 ? `Then moved to ${moves.join(", then ")}` : `Then moved ${moves.length} times on the board, last to ${moves[moves.length - 1]}`} (price unchanged)</span> : null}
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
      {drawer}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex items-baseline justify-between gap-3 text-[15px]"><span className="text-muted">{label}</span>{children}</div>;
}

const statusOf = (snap: unknown) => {
  const s = (snap as { status?: string } | null)?.status;
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
};

type VersionRow = { id: string; version: number; total: number | null; subtotal: number | null; created_at: string; created_by: string | null; snapshot: unknown };
/** What a version's price depends on; versions that only differ in status are board moves, not re-prices. */
const priceSig = (snap: unknown) => {
  const s = (snap ?? {}) as Record<string, unknown>;
  const lines = Array.isArray(s.lines) ? (s.lines as Array<Record<string, unknown>>) : [];
  return JSON.stringify([s.subtotal, s.discount, s.gct_rate, s.total,
    lines.map((l) => [l.id, l.unit_price, l.quantity, l.width_in, l.height_in, l.finish, l.model, l.size_to_confirm, l.price_note])]);
};
/** Price versions newest first; status-only snapshots (board moves) are folded into the price version before them. */
function priceHistory(rows: VersionRow[]): Array<{ v: VersionRow; moves: string[] }> {
  const asc = [...rows].sort((a, b) => a.version - b.version);
  const out: Array<{ v: VersionRow; moves: string[] }> = [];
  for (const v of asc) {
    const last = out[out.length - 1];
    if (last && priceSig(last.v.snapshot) === priceSig(v.snapshot)) {
      const st = statusOf(v.snapshot);
      if (st && st !== (last.moves[last.moves.length - 1] ?? statusOf(last.v.snapshot))) last.moves.push(st);
    } else out.push({ v, moves: [] });
  }
  return out.reverse();
}

const CAT: Record<string, string> = { windows: "Windows", doors: "Doors", showers: "Showers", railings: "Railings", blinds: "Blinds", commercial: "Commercial" };
function groupBy<T extends { category: string }>(ps: T[]): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const p of ps) { const k = CAT[p.category] ?? p.category; m.set(k, [...(m.get(k) ?? []), p]); }
  return [...m.entries()];
}

function EditorSkeleton({ vt }: { vt: string | null }) {
  return (
    <div aria-busy="true" aria-label="Loading quote" style={vt ? vtName("quote", vt) : undefined}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-2 h-8 w-72 max-w-full" />
      <Skeleton className="mt-2 h-4 w-96 max-w-full" />
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-4">{[0, 1].map((i) => <div key={i} className="card grid gap-4 p-5 md:grid-cols-[260px_1fr]"><Skeleton className="aspect-[120/96] w-full" /><div className="grid gap-3"><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-2/3" /><Skeleton className="h-24 w-full" /></div></div>)}</div>
        <div className="grid content-start gap-4"><Skeleton className="h-72 w-full rounded-card" /><Skeleton className="h-40 w-full rounded-card" /></div>
      </div>
    </div>
  );
}
