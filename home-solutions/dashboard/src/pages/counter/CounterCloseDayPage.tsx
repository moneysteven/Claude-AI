import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(CounterCloseDayPage): cash_drawer_sessions per branch; counter.closeDay permission.
export default function CounterCloseDayPage() {
  return (
    <ScreenPlaceholder title="End-of-day close"
      eyebrow="Counter"
      description="Count the drawer and close the day for this branch."
      icon={Lock}
      emptyTitle="Day close is being built"
      emptyAction={<ButtonLink to="/counter" variant="secondary">Back to Counter</ButtonLink>}>
      You'll count cash, check card, bank transfer and Lynk totals against the day's sales, and close the drawer.
    </ScreenPlaceholder>
  );
}
