import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PenLine } from "lucide-react";
import { Button, Card, CardHeader, Checkbox, DateTime, Field, Input, Skeleton, Textarea, useToast } from "@/components/ui";
import { errText, signOff, stageIndex, useSignedUrl, type JobDetail } from "./api";
import { useReducedMotion } from "@/lib/motion";
import { SignaturePad, type SignaturePadHandle } from "./SignaturePad";

/**
 * Customer-signature sign-off on install: the customer signs on the screen, the PNG goes into the PRIVATE
 * job-signatures bucket at <job id>/<file> (storage RLS: only staff who can see the job), and the job is
 * marked Installed (or Snagging if something still needs fixing). The audit log records signature_path + stage.
 */
export function SignOffCard({ detail, editable, openSignal = 0, onInstallWithout }: {
  detail: JobDetail; editable: boolean;
  /** Bump to unfold the pad, scroll the card into view and focus the name box (a move to Installed asked for a signature). */
  openSignal?: number;
  /** Customer not there: mark installed anyway (warning toast with Undo). */
  onInstallWithout?: () => void;
}) {
  const { job, customer } = detail;
  const qc = useQueryClient();
  const toast = useToast();
  const pad = useRef<SignaturePadHandle>(null);
  const [signer, setSigner] = useState(customer?.name ?? "");
  const [note, setNote] = useState("");
  const [snag, setSnag] = useState(false);
  const [empty, setEmpty] = useState(true);
  const [busy, setBusy] = useState(false);
  const sig = useSignedUrl("job-signatures", job.signature_path);
  const early = stageIndex(job.stage) < stageIndex("install_scheduled");
  const [show, setShow] = useState(!early);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!openSignal) return;
    setShow(true);
    const t = window.setTimeout(() => {
      const el = document.getElementById("sign-off");
      el?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      el?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSignal]);
  const canSkip = editable && !job.signature_path && stageIndex(job.stage) < stageIndex("installed") && Boolean(onInstallWithout);

  const save = async () => {
    const blob = await pad.current?.toBlob();
    if (!blob || signer.trim().length < 2) return;
    setBusy(true);
    try {
      await signOff({ job, png: blob, signedBy: signer, snagging: snag, note: note.trim() || null });
      toast.show({ title: snag ? "Signed off with snags" : "Install signed off", description: snag ? "The job is in Snagging until the fix is done." : "Take the balance, then close the job.", tone: "success" });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
    } catch (e) {
      toast.show({ title: "Could not save the signature", description: errText(e), tone: "error" });
    } finally { setBusy(false); }
  };

  return (
    <Card as="section" aria-labelledby="job-sign" id="sign-off" className="scroll-mt-24">
      <CardHeader id="job-sign" eyebrow="Sign-off" title="Customer signature" />
      <div className="grid gap-3 px-5 pb-5">
        {job.signature_path ? (
          <>
            {sig.isPending ? <Skeleton className="h-[160px] w-full rounded-card" /> : sig.data
              ? <img src={sig.data} alt={`Signature of ${job.signed_by_name ?? "the customer"}`} className="max-h-[200px] w-full rounded-card border border-line bg-white object-contain" />
              : <p className="text-[14px] text-muted">The signature image could not load.</p>}
            <p className="text-[14.5px] text-body">Signed by <strong className="text-ink">{job.signed_by_name ?? "the customer"}</strong>{job.signed_at ? <> on <DateTime value={job.signed_at} /></> : null}.</p>
          </>
        ) : !editable ? (
          <p className="text-[14.5px] text-muted">Not signed yet. The installer takes the customer's signature on their phone when the install is finished.</p>
        ) : !show ? (
          <>
            <p className="text-[14px] text-muted">Not signed yet. The installer usually takes the customer's signature on their phone on install day.</p>
            <div><Button icon={PenLine} onClick={() => setShow(true)}>Take the signature here</Button></div>
          </>
        ) : (
          <>
            <p className="text-[14px] text-muted">When the install is finished, hand the screen to the customer to sign.</p>
            <Field label="Customer's name" required><Input value={signer} onChange={(e) => setSigner(e.target.value)} autoComplete="off" /></Field>
            <SignaturePad ref={pad} label="Customer signature box" onChange={setEmpty} />
            <Field label="Notes" optional><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything left to fix?" /></Field>
            <Checkbox label="Something still needs fixing (snagging)" checked={snag} onChange={(e) => setSnag(e.target.checked)} />
            <div>
              <Button icon={PenLine} loading={busy} disabled={empty || signer.trim().length < 2} onClick={() => void save()}>
                {snag ? "Sign off with snags" : "Mark installed and sign off"}
              </Button>
            </div>
          </>
        )}
        {canSkip ? (
          <button type="button" onClick={onInstallWithout}
            className="justify-self-start text-[13.5px] font-semibold text-sky-ink underline-offset-2 hover:underline dark:text-sky-hover min-h-9 [@media(pointer:coarse)]:min-h-touch">
            Customer not here? Mark installed without a signature
          </button>
        ) : null}
      </div>
    </Card>
  );
}
