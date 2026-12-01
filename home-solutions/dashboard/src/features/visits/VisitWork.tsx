import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileInput, PenLine, Plus, Ruler } from "lucide-react";
import { Button, Card, CardHeader, EmptyState, Field, Input, ListSkeleton, useToast } from "@/components/ui";
import { MeasureForm, MeasurementList, PhotoStrip } from "./Measure";
import { SignaturePad, type SignaturePadHandle } from "./SignaturePad";
import {
  errorText, sendMeasurements, uploadVisitPhoto, useMeasurements, usePhotos, useProducts, visitKeys, type Measurement, type Visit, type VisitPhoto
} from "./api";

export const SIGNATURE_CAPTION = "Customer signature";

export type SendResult = Awaited<ReturnType<typeof sendMeasurements>>;

/** "Back door (36 × 48 on the quote, now 40 × 48)" for the re-measured openings the office already priced. */
export function changedAfterPricingText(r: SendResult): string | null {
  const list = r.changed_after_pricing ?? [];
  if (!list.length) return null;
  const items = list.map((c) => (c.line_size && c.measured_size && c.line_size !== c.measured_size ? `${c.label} (${c.line_size} on the quote, now ${c.measured_size})` : c.label));
  return `Already priced, so not changed on ${r.quote_number}: ${items.join(", ")}. Tell the office about the new measurement${list.length > 1 ? "s" : ""}.`;
}

/** Toast copy for a send: what was added / updated, and a warning for priced lines that were left alone. */
function sendSummary(r: SendResult): { title: string; description: string } {
  const parts: string[] = [];
  if (r.lines_added) parts.push(`${r.lines_added} opening${r.lines_added > 1 ? "s" : ""} added`);
  if (r.lines_updated) parts.push(`${r.lines_updated} updated`);
  const title = parts.length ? `${parts.join(", ")} on ${r.quote_number}` : `${r.quote_number} already has these openings`;
  return { title, description: parts.length ? "The office can price them now." : "Nothing new to send." };
}

/** Send this visit's openings to its quote (creates one at the visit's branch if needed). Safe to press twice. */
export function useSendToQuote(visit: Visit | null | undefined) {
  const toast = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = async (opts: { quiet?: boolean } = {}): Promise<SendResult | null> => {
    if (!visit) return null;
    setBusy(true);
    try {
      const r = await sendMeasurements(visit.id);
      void qc.invalidateQueries({ queryKey: ["visits"] });
      void qc.invalidateQueries({ queryKey: ["quotes"] });
      const warn = changedAfterPricingText(r);
      if (warn) toast.show({ tone: "warning", title: "Some openings changed after pricing", description: warn });
      if (!opts.quiet) toast.show(sendSummary(r));
      return r;
    } catch (e) {
      toast.show({ tone: "error", title: "Could not send to the quote", description: errorText(e) });
      return null;
    } finally { setBusy(false); }
  };
  return { send: run, busy };
}

/** Openings (measure / edit / delete), photos and the optional customer sign-off for one visit. */
export function VisitWork({ visit, uid, editable, onEditingChange }: {
  visit: Visit; uid: string | null; editable: boolean;
  /** Told when a measure form opens or closes, so the page can hold "Mark done" / "Send to quote" until it is saved. */
  onEditingChange?: (open: boolean) => void;
}) {
  const m = useMeasurements(visit.id);
  const photos = usePhotos(visit.id);
  const products = useProducts();
  const [editing, setEditingState] = useState<Measurement | "new" | null>(null);
  const onEditingRef = useRef(onEditingChange);
  onEditingRef.current = onEditingChange;
  const setEditing = (x: Measurement | "new" | null) => { setEditingState(x); onEditingRef.current?.(x !== null); };
  useEffect(() => () => onEditingRef.current?.(false), []);
  const items = m.data ?? [];
  const pics = photos.data ?? [];
  const loose = pics.filter((p) => !p.measurement_id && p.caption !== SIGNATURE_CAPTION && !p.caption?.startsWith(`${SIGNATURE_CAPTION} ·`));
  const sigs = pics.filter((p) => p.caption === SIGNATURE_CAPTION || p.caption?.startsWith(`${SIGNATURE_CAPTION} ·`));
  const nextPos = items.reduce((a, x) => Math.max(a, x.position), 0) + 1;

  return (
    <div className="grid gap-4">
      <Card as="section" aria-labelledby={`open-${visit.id}`}>
        <CardHeader id={`open-${visit.id}`} eyebrow="Measurements" title={`Openings${items.length ? ` (${items.length})` : ""}`}
          actions={editable && editing === null ? <Button size="sm" icon={Plus} onClick={() => setEditing("new")}>Add opening</Button> : undefined} />
        <div className="grid gap-4 px-4 pb-4 sm:px-5 sm:pb-5">
          {m.isPending || products.isPending ? <ListSkeleton rows={2} /> : (
            <>
              {editing === "new" ? (
                <div className="rounded-[12px] border border-sky p-3 sm:p-4">
                  <MeasureForm visitId={visit.id} products={products.data ?? []} nextPosition={nextPos} uid={uid} onDone={() => setEditing(null)} />
                </div>
              ) : null}
              {editing && editing !== "new" ? (
                <div className="rounded-[12px] border border-sky p-3 sm:p-4">
                  <MeasureForm key={editing.id} visitId={visit.id} products={products.data ?? []} existing={editing} nextPosition={nextPos} uid={uid} onDone={() => setEditing(null)} />
                </div>
              ) : null}
              {items.length === 0 && editing === null ? (
                <EmptyState compact icon={Ruler} title="No openings measured yet"
                  action={editable ? <Button icon={Plus} onClick={() => setEditing("new")}>Measure the first opening</Button> : undefined}>
                  {editable ? "Measure each window or door: width × height in inches, product and finish. Add a photo of each one." : "The installer's measurements appear here as they are saved."}
                </EmptyState>
              ) : (
                <MeasurementList items={items.filter((x) => !(editing && editing !== "new" && editing.id === x.id))} products={products.data ?? []}
                  photos={pics} editable={editable && editing === null} visitId={visit.id} uid={uid} onEdit={(x) => setEditing(x)} />
              )}
            </>
          )}
          {loose.length ? (
            <div>
              <p className="mb-2 text-[14px] font-semibold text-ink">Other photos</p>
              <PhotoStrip photos={loose} />
            </div>
          ) : null}
        </div>
      </Card>
      {editable || sigs.length ? <SignOff visit={visit} uid={uid} existing={sigs} editable={editable} /> : null}
    </div>
  );
}

function SignOff({ visit, uid, existing, editable }: { visit: Visit; uid: string | null; existing: Array<VisitPhoto & { url: string | null }>; editable: boolean }) {
  const pad = useRef<SignaturePadHandle>(null);
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [empty, setEmpty] = useState(true);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const save = async () => {
    const blob = await pad.current?.toBlob();
    if (!blob) return;
    setBusy(true);
    try {
      await uploadVisitPhoto({ visitId: visit.id, file: blob, type: "image/png", uid, caption: `${SIGNATURE_CAPTION} · ${name.trim() || "Customer"}` });
      void qc.invalidateQueries({ queryKey: visitKeys.photos(visit.id) });
      toast.show({ title: "Signature saved", description: "Kept privately with this visit's photos." });
      pad.current?.clear(); setName(""); setOpen(false);
    } catch (e) { toast.show({ tone: "error", title: "Could not save the signature", description: errorText(e) }); } finally { setBusy(false); }
  };
  return (
    <Card as="section" aria-labelledby={`sig-${visit.id}`}>
      <CardHeader id={`sig-${visit.id}`} eyebrow="Optional" title="Customer sign-off"
        actions={editable && !open ? <Button size="sm" icon={PenLine} onClick={() => setOpen(true)}>Get signature</Button> : undefined} />
      <div className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
        {existing.length ? <PhotoStrip photos={existing} /> : !open ? (
          <p className="text-[14px] text-muted">Where it helps (for example odd sizes or a door that opens a certain way), ask the customer to sign that the measurements are right.</p>
        ) : null}
        {open ? (
          <>
            <Field label="Customer's name">
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
            </Field>
            <SignaturePad ref={pad} label="Customer signature box" onChange={setEmpty} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="secondary" icon={FileInput} loading={busy} disabled={empty || name.trim().length < 2} onClick={() => void save()}>Save signature</Button>
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
