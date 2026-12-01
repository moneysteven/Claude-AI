import { cn } from "@/lib/cn";

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";

/** Initials avatar (no photos of staff until the owner provides them). */
export function Avatar({ name, size = 36, className, tone = "default" }: { name: string; size?: number; className?: string; tone?: "default" | "onDark" }) {
  return (
    <span aria-hidden className={cn("inline-grid shrink-0 place-items-center rounded-full font-head font-bold",
      tone === "onDark" ? "bg-white/12 text-white ring-1 ring-white/20" : "bg-accent-tint text-sky-ink dark:text-sky-hover", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {initials(name)}
    </span>
  );
}
