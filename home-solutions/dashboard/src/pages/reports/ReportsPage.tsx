import { BarChart3 } from "lucide-react";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(ReportsPage): Conversion, avg response, pipeline, accepted value, deposits, counter sales, profit (profit.view only), top products & finishes, website funnel, lost reasons, installer productivity; ChartDrawIn; PDF/CSV export; end-of-day close.
export default function ReportsPage() {
  return (
    <ScreenPlaceholder title="Reports"
      eyebrow="By branch and date range"
      description="Quote conversion, response time, pipeline, deposits, counter sales, website funnel and more."
      icon={BarChart3}
      emptyTitle="No data to report yet">
      Reports fill in as quotes, visits and sales are recorded. Pick a branch at the top left and a date range here to compare.
    </ScreenPlaceholder>
  );
}
