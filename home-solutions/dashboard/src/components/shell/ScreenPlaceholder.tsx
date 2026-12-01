import type { ReactNode } from "react";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { entranceDelay } from "@/lib/entrance";

/**
 * Placeholder used by screens that are not built yet. Screen builders: replace the page's body,
 * keep the PageHeader (title + ONE primary action in the same place).
 */
export function ScreenPlaceholder({ title, eyebrow, description, primary, actions, icon, emptyTitle, children, emptyAction, aside }: {
  title: string; eyebrow?: ReactNode; description?: ReactNode; primary?: ReactNode; actions?: ReactNode;
  icon: LucideIcon; emptyTitle: string; children: ReactNode; emptyAction?: ReactNode; aside?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const v = riseIn(reduced, entranceDelay());
  return (
    <>
      <PageHeader title={title} eyebrow={eyebrow} description={description} primary={primary} actions={actions} />
      <div className="grid grid-cols-tiles gap-4 md:gap-6">
        <motion.div className={aside ? "col-span-12 xl:col-span-8" : "col-span-12"} variants={v} initial="hidden" animate="show" custom={0}>
          <Card><EmptyState icon={icon} title={emptyTitle} action={emptyAction}>{children}</EmptyState></Card>
        </motion.div>
        {aside ? <motion.div className="col-span-12 xl:col-span-4" variants={v} initial="hidden" animate="show" custom={1}>{aside}</motion.div> : null}
      </div>
    </>
  );
}
