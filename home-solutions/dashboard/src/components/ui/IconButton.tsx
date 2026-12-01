import { forwardRef, type ButtonHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: LucideIcon;
  /** Required accessible name (also shown as a tooltip). */
  label: string;
  tone?: "default" | "onDark";
  badge?: number | boolean;
}

/** 44×44 icon-only button with an aria-label. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton({ icon: Icon, label, tone = "default", badge, className, type = "button", ...rest }, ref) {
  return (
    <button ref={ref} type={type} aria-label={label} title={label}
      className={cn(
        "relative inline-grid size-touch place-items-center rounded-pill transition-colors duration-150 ease-out disabled:opacity-50",
        tone === "onDark" ? "text-[#C8D1DC] hover:bg-white/10 hover:text-white" : "text-ink hover:bg-surface-2",
        className
      )} {...rest}>
      <Icon className="size-5" aria-hidden />
      {badge ? (
        <span className="absolute right-2 top-2 min-w-[16px] rounded-pill bg-error px-1 text-center text-[10px] font-bold leading-4 text-white tnum">
          {typeof badge === "number" ? (badge > 99 ? "99+" : badge) : ""}
        </span>
      ) : null}
    </button>
  );
});
