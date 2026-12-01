import { Hammer } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(JobsPage): Pipeline deposit → production/ordering → ready → install scheduled → installed → snagging → closed, tasks, dates, photos, balance due, customer-signature sign-off.
export default function JobsPage() {
  return (
    <ScreenPlaceholder title="Jobs"
      eyebrow="Pipeline"
      description="From deposit to installed: production, install dates, tasks, photos and balance due."
      icon={Hammer}
      emptyTitle="No jobs yet"
      emptyAction={<ButtonLink to="/quotes" variant="secondary">Go to Quotes</ButtonLink>}>
      A job is created when a quote is accepted and a deposit is taken. Open an accepted quote and press Convert to job.
    </ScreenPlaceholder>
  );
}
