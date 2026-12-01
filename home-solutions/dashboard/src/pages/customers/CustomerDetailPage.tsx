import { UserRound } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(CustomerDetailPage): Customer profile.
export default function CustomerDetailPage() {
  return (
    <ScreenPlaceholder title="Customer"
      eyebrow="Customers"
      icon={UserRound}
      emptyTitle="This customer's profile is being built"
      emptyAction={<ButtonLink to="/customers" variant="secondary">Back to Customers</ButtonLink>}>
      You'll see their properties, every visit, quote, job, payment and receipt, and their total spent.
    </ScreenPlaceholder>
  );
}
