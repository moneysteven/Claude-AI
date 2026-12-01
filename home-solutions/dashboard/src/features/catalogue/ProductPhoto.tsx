import { Package } from "lucide-react";
import { cn } from "@/lib/cn";

// The website's own product photos (../public/img/productb-<slug>-640.webp), the same files the site shows.
// Only URLs are bundled (Vite emits the 640px WebP renditions as assets; no image data in the JS).
const SITE_PHOTOS = import.meta.glob("../../../../public/img/productb-*-640.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const byName = new Map(Object.entries(SITE_PHOTOS).map(([k, v]) => [k.split("/").pop()!.replace(/-640\.webp$/, ""), v]));

/** products.image_path is either an uploaded photo (https URL in the product-photos bucket) or the website path
 *  "/assets/own/productb-x.jpg" (shown from the website's own optimised copy). null when there is no photo. */
export function productPhotoUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  const name = imagePath.split("/").pop()?.replace(/\.[a-z0-9]+$/i, "") ?? "";
  return byName.get(name) ?? null;
}

export function ProductPhoto({ path, name, size = 48, className }: { path: string | null | undefined; name: string; size?: number; className?: string }) {
  const url = productPhotoUrl(path);
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line bg-white", className)} style={{ width: size, height: size }}>
      {url ? <img src={url} alt={`${name}, product photo`} width={size} height={size} loading="lazy" decoding="async" className="size-full object-contain" />
        : <Package className="size-1/2 text-[#8D9297]" aria-label={`${name}: no photo yet`} />}
    </span>
  );
}
