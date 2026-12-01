import { CalendarPlus } from "lucide-react";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(VisitNewPage): Booking form (same validation as website: no Sundays, today or later).
export default function VisitNewPage() {
  return (
    <ScreenPlaceholder title="Book a site visit"
      eyebrow="Site visits"
      description="For customers who call or walk in."
      icon={CalendarPlus}
      emptyTitle="The booking form is being built">
      It will use the same rules as the website: no Sundays, today or later, morning or afternoon.
    </ScreenPlaceholder>
  );
}
