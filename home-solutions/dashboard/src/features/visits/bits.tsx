import { MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatPhone, telHref, whatsappHref } from "@/lib/format";
import { buttonClass } from "@/components/ui";
import { SLOT_LABEL, type Slot } from "./dates";

/** The website booking form's needs (sections/booking/markup.js NEEDS), same ids and labels. */
export const NEEDS: Array<[string, string]> = [
  ["windows", "Windows"], ["doors", "Doors"], ["showers", "Showers & glass"],
  ["railings", "Railings"], ["blinds", "Blinds"], ["commercial", "Commercial"]
];
export const needLabel = (id: string) => NEEDS.find(([k]) => k === id)?.[1] ?? id;

/** Google Maps directions (free link, opens the Maps app on a phone). Coordinates win over the address. */
export function directionsHref(dest: { address?: string | null; lat?: number | null; lng?: number | null }): string | null {
  if (dest.lat != null && dest.lng != null && Number.isFinite(dest.lat) && Number.isFinite(dest.lng) && (dest.lat !== 0 || dest.lng !== 0)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`;
  }
  const a = dest.address?.trim();
  return a ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${a}, Jamaica`)}` : null;
}

/** Whole route in Google Maps: last stop is the destination, the rest are waypoints (Maps allows up to 9). */
export function routeHref(stops: Array<{ address?: string | null; lat?: number | null; lng?: number | null }>): string | null {
  const pts = stops.map((s) => (s.lat != null && s.lng != null && (s.lat !== 0 || s.lng !== 0) ? `${s.lat},${s.lng}` : s.address?.trim() ? `${s.address.trim()}, Jamaica` : null))
    .filter((p): p is string => !!p).slice(0, 10);
  if (!pts.length) return null;
  const dest = pts[pts.length - 1]!;
  const way = pts.slice(0, -1);
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}${way.length ? `&waypoints=${encodeURIComponent(way.join("|"))}` : ""}&travelmode=driving`;
}

/**
 * One-tap Call / WhatsApp / Directions. WhatsApp only appears when there is a number WhatsApp can use;
 * Directions only when there is an address or a map pin. Nothing is sent automatically.
 */
export function ContactActions({ name, phone, address, lat, lng, size = "md", labels = true, className, onTap }: {
  name?: string | null; phone?: string | null; address?: string | null; lat?: number | null; lng?: number | null;
  size?: "sm" | "md"; labels?: boolean; className?: string; onTap?: (e: React.MouseEvent) => void;
}) {
  const wa = phone ? whatsappHref(phone) : null;
  const dir = directionsHref({ address, lat, lng });
  const who = name ? ` ${name}` : "";
  const cls = (extra?: string) => buttonClass("secondary", size === "sm" ? "sm" : "md", cn(!labels && "w-11 px-0", extra));
  const stop = (e: React.MouseEvent) => { e.stopPropagation(); onTap?.(e); };
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {phone ? (
        <a href={telHref(phone)} className={cls()} onClick={stop} onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Call${who} on ${formatPhone(phone)}`} title={`Call ${formatPhone(phone)}`}>
          <Phone className="size-[18px]" aria-hidden />{labels ? "Call" : null}
        </a>
      ) : null}
      {wa ? (
        <a href={wa} target="_blank" rel="noopener noreferrer" className={cls()} onClick={stop} onPointerDown={(e) => e.stopPropagation()}
          aria-label={`WhatsApp${who} (opens WhatsApp)`} title="WhatsApp">
          <MessageCircle className="size-[18px]" aria-hidden />{labels ? "WhatsApp" : null}
        </a>
      ) : null}
      {dir ? (
        <a href={dir} target="_blank" rel="noopener noreferrer" className={cls()} onClick={stop} onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Directions to${who || " the address"} (opens Google Maps)`} title="Directions">
          <Navigation className="size-[18px]" aria-hidden />{labels ? "Directions" : null}
        </a>
      ) : null}
    </div>
  );
}

export function AddressLine({ address, className }: { address: string | null | undefined; className?: string }) {
  return (
    <p className={cn("flex items-start gap-1.5 text-[14px]", address ? "text-body" : "text-muted", className)}>
      <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{address || "No address yet. Ask the customer when you call."}</span>
    </p>
  );
}

export function SlotChip({ slot, className }: { slot: Slot; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-pill border border-line px-2 py-0.5 text-[12px] font-semibold uppercase tracking-[.06em] text-muted", className)}>
      {slot === "morning" ? "AM" : "PM"}<span className="sr-only"> ({SLOT_LABEL[slot]})</span>
    </span>
  );
}

export function NeedsChips({ needs, className }: { needs: string[] | null | undefined; className?: string }) {
  if (!needs?.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)} aria-label="Needs">
      {needs.map((n) => <li key={n} className="rounded-pill bg-accent-tint px-2 py-0.5 text-[12px] font-semibold text-sky-ink dark:text-sky-hover">{needLabel(n)}</li>)}
    </ul>
  );
}
