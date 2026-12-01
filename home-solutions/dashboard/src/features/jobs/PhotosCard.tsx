import { Link } from "react-router-dom";
import { Camera } from "lucide-react";
import { Card, CardHeader, EmptyState, Skeleton } from "@/components/ui";
import { useSignedUrl, type JobDetail } from "./api";
import { dayLabel } from "./dates";

/**
 * Photos for the job: the customer's opening photo from the website quote (private quote-photos bucket) and
 * the photos taken on the measuring site visit(s) (private visit-photos bucket). Signed URLs, 10 minutes.
 */
export function PhotosCard({ detail }: { detail: JobDetail }) {
  const { quote, photos, visits } = detail;
  const has = Boolean(quote?.photo_path) || photos.length > 0;
  const visitDate = (id: string) => visits.find((v) => v.id === id)?.scheduled_date;
  return (
    <Card as="section" aria-labelledby="job-photos">
      <CardHeader id="job-photos" eyebrow="Site" title="Photos" />
      {has ? (
        <ul className="grid grid-cols-2 gap-3 px-5 pb-5 md:grid-cols-3">
          {quote?.photo_path ? <Photo bucket="quote-photos" path={quote.photo_path} caption={`Customer's photo · ${quote.number}`} /> : null}
          {photos.map((p) => {
            const d = visitDate(p.site_visit_id);
            return <Photo key={p.id} bucket="visit-photos" path={p.storage_path} caption={p.caption || (d ? `Site visit · ${dayLabel(d)}` : "Site visit")} />;
          })}
        </ul>
      ) : (
        <EmptyState compact icon={Camera} title="No photos for this job">
          Photos come from the customer's website quote and from the installer's measuring visit.
          {quote ? <> Book a site visit from <Link to={`/quotes/${quote.id}`} className="font-semibold text-sky-ink underline dark:text-sky-hover">{quote.number}</Link> to add some.</> : null}
        </EmptyState>
      )}
    </Card>
  );
}

function Photo({ bucket, path, caption }: { bucket: "quote-photos" | "visit-photos"; path: string; caption: string }) {
  const url = useSignedUrl(bucket, path);
  return (
    <li className="grid gap-1.5">
      {url.isPending ? <Skeleton className="aspect-[4/3] w-full rounded-[10px]" /> : url.data ? (
        <a href={url.data} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[10px] border border-line focus-visible:outline-2">
          <img src={url.data} alt={caption} loading="lazy" className="aspect-[4/3] w-full object-cover" />
        </a>
      ) : <div className="grid aspect-[4/3] place-items-center rounded-[10px] border border-dashed border-line text-[13px] text-muted">Photo unavailable</div>}
      <span className="truncate text-[12.5px] text-muted">{caption}</span>
    </li>
  );
}
