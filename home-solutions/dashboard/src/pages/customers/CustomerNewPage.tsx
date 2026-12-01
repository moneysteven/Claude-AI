import { UserPlus } from "lucide-react";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(CustomerNewPage): Customer form (unique phone, parish, branch, notes).
export default function CustomerNewPage() {
  return (
    <ScreenPlaceholder title="New customer"
      eyebrow="Customers"
      icon={UserPlus}
      emptyTitle="The customer form is being built">
      You'll enter name, phone (one per customer), parish, branch and notes.
    </ScreenPlaceholder>
  );
}
