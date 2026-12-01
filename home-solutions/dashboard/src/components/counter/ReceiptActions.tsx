import { useState } from "react";
import { motion } from "motion/react";
import { MessageCircle, Printer } from "lucide-react";
import { Button, CheckmarkDraw, Field, Input } from "@/components/ui";
import { normalizeJamaicanPhone, whatsappHref } from "@/lib/format";
import { riseIn, useReducedMotion } from "@/lib/motion";
import type { ReceiptData } from "@/features/counter/types";
import type { ReceiptSettings } from "@/features/counter/data";
import { PrintOnly, ReceiptPaper, receiptText } from "./Receipt";

/** Payment success: the checkmark draws itself (400ms), then the receipt slides up; Print (80mm) or WhatsApp it. */
export function ReceiptDone({ r, settings, title, note }: { r: ReceiptData; settings: ReceiptSettings | undefined; title: string; note?: string }) {
  const reduced = useReducedMotion();
  const [phone, setPhone] = useState(r.customer_phone ?? "");
  const wa = whatsappHref(phone, receiptText(r, settings));
  return (
    <div className="grid gap-4">
      <div className="grid justify-items-center gap-2 pt-2 text-center">
        <CheckmarkDraw size={64} label={title} />
        <p className="text-[18px] font-bold text-ink">{title}</p>
        {note ? <p className="max-w-sm text-[14px] text-muted">{note}</p> : null}
      </div>
      <motion.div variants={riseIn(reduced, 0.4)} initial="hidden" animate="show" custom={0} className="grid gap-4">
        <ReceiptPaper r={r} settings={settings} screen />
        <div className="grid gap-2">
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print receipt (80mm)</Button>
          <Field label="Customer's WhatsApp number" hint={phone && !normalizeJamaicanPhone(phone) ? undefined : "Opens WhatsApp with the receipt typed in. You press send."}
            error={phone && !normalizeJamaicanPhone(phone) ? "Enter a Jamaican number, e.g. 876-555-0123." : undefined}>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="876-555-0123" />
          </Field>
          {wa ? (
            <a href={wa} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-touch items-center justify-center gap-2 rounded-pill border border-line bg-surface px-4 font-semibold text-ink no-underline hover:bg-surface-2">
              <MessageCircle className="size-[18px]" aria-hidden /> Send receipt on WhatsApp
            </a>
          ) : (
            <Button variant="secondary" icon={MessageCircle} disabled>Send receipt on WhatsApp</Button>
          )}
        </div>
      </motion.div>
      <PrintOnly><ReceiptPaper r={r} settings={settings} /></PrintOnly>
    </div>
  );
}
