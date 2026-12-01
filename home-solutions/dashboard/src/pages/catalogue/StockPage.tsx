import { Boxes } from "lucide-react";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";

// PLACEHOLDER (foundation). TODO(StockPage): stock_items, stock_movements, transfers, stock-take, CSV import/export.
export default function StockPage() {
  return (
    <ScreenPlaceholder title="Counter stock"
      eyebrow="Catalogue & stock"
      description="Tiles, bathroom fixtures, kitchen supplies, hardware, glass and profiles per branch."
      icon={Boxes}
      emptyTitle="No stock items yet">
      Add the items you sell over the counter, or import them from a CSV file. Each branch keeps its own quantities and reorder levels.
    </ScreenPlaceholder>
  );
}
