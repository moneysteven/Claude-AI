import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** 12px radius, 1px line border, soft shadow. Use `as="section"` with a heading for landmarks. */
export function Card({ className, as: Tag = "div", ...rest }: HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "article" | "li" }) {
  return <Tag className={cn("card", className)} {...rest} />;
}

export function CardHeader({ title, eyebrow, actions, className, id }: { title: ReactNode; eyebrow?: ReactNode; actions?: ReactNode; className?: string; id?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-4 pb-3", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-1">{eyebrow}</div> : null}
        <h2 id={id} className="text-[17px] font-bold leading-6">{title}</h2>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function CardBody({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5", className)} {...rest} />;
}
