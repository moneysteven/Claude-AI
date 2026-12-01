import { Compass } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

export default function NotFoundPage() {
  return (
    <ScreenPlaceholder title="Page not found"
      icon={Compass}
      emptyTitle="We couldn't find that page"
      emptyAction={<ButtonLink to="/" variant="secondary">Go to Today</ButtonLink>}>
      The link may be old. Use the menu, or press Ctrl/⌘ + K and type where you want to go.
    </ScreenPlaceholder>
  );
}
