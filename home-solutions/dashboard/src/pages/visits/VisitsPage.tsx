import { CalendarDays, CalendarPlus } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";
import { useSearchParams } from "react-router-dom";

// PLACEHOLDER (foundation). TODO(VisitsPage): Calendar day/week Mon–Sat, AM/PM slots, per branch / per installer, drag to reschedule with conflict warning, one-tap Call / WhatsApp / Directions. Reads ?date=YYYY-MM-DD&branch=<id>.
export default function VisitsPage() {
  const [params] = useSearchParams();
  const q = params.get("q");
  return (
    <ScreenPlaceholder title="Site visits"
      eyebrow="Calendar"
      description="Mon–Sat, morning and afternoon slots, per branch and per installer."
      primary={<ButtonLink to="/visits/new" variant="primary" icon={CalendarPlus}>Book a visit</ButtonLink>}
      icon={CalendarDays}
      emptyTitle={q ? `No matches for “${q}” yet` : "No site visits booked"}>
      Bookings from the website's “Book a free site visit” form appear here for the right branch. To book one for a caller, press Book a visit.
    </ScreenPlaceholder>
  );
}
