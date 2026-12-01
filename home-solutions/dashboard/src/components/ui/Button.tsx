import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

// Primary = sky background with NAVY text (exactly like the website; navy on #26A8E0 passes AA).
// Use ONE primary per screen, always in the PageHeader's action slot (top right).
const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-sky text-navy hover:bg-sky-hover active:bg-sky shadow-card",
  secondary: "bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-2 active:bg-surface-sunken",
  ghost: "bg-transparent text-ink hover:bg-surface-2 active:bg-surface-sunken",
  danger: "bg-error text-white hover:bg-[#9A1D13] active:bg-[#7F1810]"
};
const SIZE: Record<ButtonSize, string> = {
  // sm is for dense desktop toolbars only; on touch screens every size is ≥44px.
  sm: "min-h-9 px-3 text-[14px] gap-1.5 [@media(pointer:coarse)]:min-h-touch",
  md: "min-h-touch px-4 text-[15px] gap-2",
  lg: "min-h-12 px-5 text-[16px] gap-2"
};

export const buttonClass = (variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra?: string) =>
  cn(
    "inline-flex items-center justify-center rounded-pill font-semibold whitespace-nowrap select-none",
    "transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[.98]",
    "disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2",
    VARIANT[variant], SIZE[size], extra
  );

interface Common { variant?: ButtonVariant; size?: ButtonSize; icon?: LucideIcon; iconRight?: LucideIcon; loading?: boolean; children?: ReactNode }

export const Button = forwardRef<HTMLButtonElement, Common & ButtonHTMLAttributes<HTMLButtonElement>>(function Button(
  { variant = "secondary", size = "md", icon: Icon, iconRight: IconRight, loading, className, children, disabled, type = "button", ...rest }, ref
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-[18px] shrink-0" aria-hidden /> : null}
      {children}
      {IconRight ? <IconRight className="size-[18px] shrink-0" aria-hidden /> : null}
    </button>
  );
});

/** A react-router Link that looks like a Button. */
export function ButtonLink({ variant = "secondary", size = "md", icon: Icon, iconRight: IconRight, className, children, ...rest }: Common & LinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {Icon ? <Icon className="size-[18px] shrink-0" aria-hidden /> : null}
      {children}
      {IconRight ? <IconRight className="size-[18px] shrink-0" aria-hidden /> : null}
    </Link>
  );
}
