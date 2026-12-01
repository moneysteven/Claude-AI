import { cn } from "@/lib/cn";

/**
 * Solid navy action for confirming inside a sheet (Record sale, Record deposit, Close drawer).
 * The screen's single sky primary stays in the PageHeader; this keeps "one sky button per screen".
 * Navy #182333 with white text: 15.9:1. Dark mode flips to white with navy text.
 */
export const navyButton = cn(
  "inline-flex min-h-touch items-center justify-center gap-2 whitespace-nowrap rounded-pill px-5 text-[15px] font-semibold select-none",
  "bg-navy text-white hover:bg-[#24344A] active:scale-[.98] transition-[background-color,transform] duration-150 ease-out",
  "disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2",
  "dark:bg-white dark:text-navy dark:hover:bg-[#E6EAF0]"
);
