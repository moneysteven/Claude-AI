import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { OwnerFill, PageHeader } from "@/components/ui";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { SETTINGS_SECTIONS } from "./sections";

/** Owner-only. Overview of every Settings section (business, branches, price rules, GCT, quote terms,
 *  receipts, WhatsApp, staff and roles, reviews, sample data, backups); each card opens its editor at
 *  /settings/:section, which saves to the database with an audit entry and Undo. */
export default function SettingsPage() {
  const reduced = useReducedMotion();
  const v = riseIn(reduced);
  return (
    <>
      <PageHeader title="Settings" eyebrow="Owner only" description="Changes here update the website after a reload — no code changes needed." />
      <ul className="grid grid-cols-tiles gap-4">
        {SETTINGS_SECTIONS.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.li key={s.id} className="col-span-12 md:col-span-6 xl:col-span-4" variants={v} initial="hidden" animate="show" custom={i}>
              <Link to={`/settings/${s.id}`} className="card group flex h-full items-start gap-4 p-5 no-underline transition-shadow duration-200 hover:shadow-lift">
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-accent-tint text-sky-ink dark:text-sky-hover"><Icon className="size-5" aria-hidden /></span>
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className="font-head text-[16px] font-bold text-ink">{s.label}</span>
                  <span className="text-[14px] text-muted">{s.description}</span>
                  {s.ownerFill?.length ? <span className="mt-1 flex flex-wrap gap-1.5">{s.ownerFill.map((f) => <OwnerFill key={f}>{f}</OwnerFill>)}</span> : null}
                </span>
                <ChevronRight className="mt-2 size-5 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </>
  );
}
