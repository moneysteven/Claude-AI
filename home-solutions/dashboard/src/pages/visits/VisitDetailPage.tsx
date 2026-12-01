import { ClipboardList } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(VisitDetailPage): Visit detail: status, assignment, measurements per opening, photos, Call / WhatsApp / Directions.
export default function VisitDetailPage() {
  return (
    <ScreenPlaceholder title="Site visit"
      eyebrow="Site visits"
      icon={ClipboardList}
      emptyTitle="This visit's details are being built"
      emptyAction={<ButtonLink to="/visits" variant="secondary">Back to Site visits</ButtonLink>}>
      You'll see the customer, address, slot, installer, measurements per opening and photos.
    </ScreenPlaceholder>
  );
}
