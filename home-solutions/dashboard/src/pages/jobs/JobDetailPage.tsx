import { Hammer } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(JobDetailPage): Job detail with tasks, payments (deposit/balance), photos, signature.
export default function JobDetailPage() {
  return (
    <ScreenPlaceholder title="Job"
      eyebrow="Jobs"
      icon={Hammer}
      emptyTitle="This job's page is being built"
      emptyAction={<ButtonLink to="/jobs" variant="secondary">Back to Jobs</ButtonLink>}>
      You'll see tasks, dates, photos, payments and the balance due, and capture the customer's signature on install.
    </ScreenPlaceholder>
  );
}
