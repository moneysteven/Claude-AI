import { FileText } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(QuoteDetailPage): Quote editor: to-scale drawing (redraw on size change, finish cross-fade 200ms), pricing (sq ft × rule + finish + installation), GCT, role-limited discount, branded PDF, wa.me / mailto send, Convert to job (morph into jobs).
export default function QuoteDetailPage() {
  return (
    <ScreenPlaceholder title="Quote"
      eyebrow="Quotes"
      icon={FileText}
      emptyTitle="This quote's editor is being built"
      emptyAction={<ButtonLink to="/quotes" variant="secondary">Back to Quotes</ButtonLink>}>
      You'll see each line with the same to-scale drawing as the website estimator, price made-to-measure lines, add GCT and discount, make the PDF and send it by WhatsApp or email.
    </ScreenPlaceholder>
  );
}
