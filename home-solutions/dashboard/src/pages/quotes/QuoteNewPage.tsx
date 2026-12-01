import { FilePlus2 } from "lucide-react";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(QuoteNewPage): Quote form: customer by phone, branch, source, lines (product, material, model, finish, width, height, qty, unit price or null, Size to confirm).
export default function QuoteNewPage() {
  return (
    <ScreenPlaceholder title="New quote"
      eyebrow="Quotes"
      description="Log a quote taken by phone, walk-in, WhatsApp or email."
      icon={FilePlus2}
      emptyTitle="The quote form is being built">
      Until it's ready, record the customer's name, phone, branch and each opening (width × height in inches, product, finish) and add them here once the form is live.
    </ScreenPlaceholder>
  );
}
