import { FilePlus2, FileText } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";
import { useSearchParams } from "react-router-dom";

// PLACEHOLDER (foundation). TODO(QuotesPage): Kanban New → Measuring → Pricing → Sent → Accepted / Lost (drag, lift scale 1.02, spring settle, column counts tick); card: customer, branch, item count, value or TBC, age timer (amber after 4 working hours, red after 1 working day). Card → editor uses vtName('quote', id) shared-element morph.
export default function QuotesPage() {
  const [params] = useSearchParams();
  const q = params.get("q");
  return (
    <ScreenPlaceholder title="Quotes"
      eyebrow="Pipeline"
      description="Every quote from the website, phone, walk-in, WhatsApp and email, from New to Accepted."
      primary={<ButtonLink to="/quotes/new" variant="primary" icon={FilePlus2}>New quote</ButtonLink>}
      icon={FileText}
      emptyTitle={q ? `No matches for “${q}” yet` : "No quotes yet"}>
      When a customer presses “Send quote request” on the website, it lands in the New column within 2 seconds. For a phone or walk-in customer, press New quote.
    </ScreenPlaceholder>
  );
}
