import { useParams } from "react-router-dom";
import { QuoteEditor } from "@/features/quotes/QuoteEditor";

/** Quote editor (DASHBOARD-BRIEF §4 Quotes): /quotes/:quoteId accepts the uuid or the quote number (HS-Q-0001). */
export default function QuoteDetailPage() {
  const { quoteId = "" } = useParams();
  return <QuoteEditor idOrNumber={decodeURIComponent(quoteId)} />;
}
