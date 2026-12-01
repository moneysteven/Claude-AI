import type { ComponentType } from "react";
import { useParams } from "react-router-dom";
import { Settings } from "lucide-react";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { SectionContext } from "@/features/settings/sectionsMeta";
import { BusinessSection, GctSection, QuoteTermsSection, ReceiptSection, ReviewsSection, WhatsAppSection } from "@/features/settings/sections/SimpleSections";
import { BranchesSection } from "@/features/settings/sections/BranchesSection";
import { PriceRulesSection } from "@/features/settings/sections/PriceRulesSection";
import { StaffSection } from "@/features/settings/sections/StaffSection";
import { BackupsSection, SampleDataSection } from "@/features/settings/sections/DataSections";
import { SETTINGS_SECTIONS } from "./sections";

/** /settings/:section — one editor per section (owner only; the route is gated by screen.settings and RLS). */
const EDITORS: Record<string, ComponentType> = {
  business: BusinessSection, branches: BranchesSection, "price-rules": PriceRulesSection, gct: GctSection, "quote-terms": QuoteTermsSection,
  receipts: ReceiptSection, whatsapp: WhatsAppSection, staff: StaffSection, reviews: ReviewsSection, "sample-data": SampleDataSection, backups: BackupsSection
};

export default function SettingsSectionPage() {
  const { section } = useParams();
  const s = SETTINGS_SECTIONS.find((x) => x.id === section);
  const Editor = s ? EDITORS[s.id] : undefined;
  if (!s || !Editor) {
    return (
      <>
        <PageHeader title="Settings" eyebrow="Owner only" />
        <EmptyState icon={Settings} title="That settings page doesn't exist" action={<ButtonLink to="/settings" variant="secondary">Back to Settings</ButtonLink>}>
          Pick a section from the Settings page.
        </EmptyState>
      </>
    );
  }
  return <SectionContext.Provider value={s}><Editor /></SectionContext.Provider>;
}
