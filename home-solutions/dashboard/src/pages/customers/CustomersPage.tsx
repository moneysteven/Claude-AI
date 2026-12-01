import { UserPlus, Users } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";
import { useSearchParams } from "react-router-dom";

// PLACEHOLDER (foundation). TODO(CustomersPage): Customer list with search (?q=), profile with properties, visits, quotes, jobs, payments, receipts, total spent, notes.
export default function CustomersPage() {
  const [params] = useSearchParams();
  const q = params.get("q");
  return (
    <ScreenPlaceholder title="Customers"
      eyebrow="Directory"
      description="Everyone who has asked for a quote, booked a visit or bought at the counter."
      primary={<ButtonLink to="/customers/new" variant="primary" icon={UserPlus}>New customer</ButtonLink>}
      icon={Users}
      emptyTitle={q ? `No matches for “${q}” yet` : "No customers yet"}>
      Customers are added automatically from website quotes and visit bookings (matched by phone). To add one by hand, press New customer.
    </ScreenPlaceholder>
  );
}
