import { Package, PackagePlus } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(CataloguePage): Products table (36), edit drawer, show_on_website switch; stock per branch with reorder levels, receiving, stock-take, transfers, CSV import/export.
export default function CataloguePage() {
  return (
    <ScreenPlaceholder title="Catalogue & stock"
      eyebrow="Products"
      description="The 36 website products plus counter stock per branch."
      icon={Package}
      emptyTitle="The catalogue editor is being built"
      emptyAction={<ButtonLink to="/catalogue/stock" variant="secondary" icon={PackagePlus}>Go to counter stock</ButtonLink>}>
      You'll edit each website product's name, spec, finishes, price and photo, and choose whether it shows on the website. Prices stay “Price on request” until you set them.
    </ScreenPlaceholder>
  );
}
