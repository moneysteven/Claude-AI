import { createContext, useContext } from "react";
import { Building, Building2, Calculator, Star, DatabaseBackup, FileSignature, FlaskConical, MessageCircle, Receipt, Percent, Users, type LucideIcon } from "lucide-react";

/** Settings sections (DASHBOARD-BRIEF §4 Settings). `ownerFill` lists the [Owner to fill in] items each holds;
 *  `website` = the website reads it (public_settings / public_branches), so it changes there after a reload. */
export interface SettingsSection { id: string; label: string; icon: LucideIcon; description: string; ownerFill?: string[]; website?: boolean }

export const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: "business", label: "Business details", icon: Building, website: true, description: "Name, email, links and the opening hours every branch uses unless it has its own (still to confirm)." },
  { id: "branches", label: "Branches", icon: Building2, website: true, description: "Hours, phones, faxes and map pins for all 9 branches.", ownerFill: ["exact map pins for 8 branches"] },
  { id: "price-rules", label: "Price rules & rates", icon: Calculator, description: "Per sq ft for made-to-measure, finish surcharge, installation per opening, delivery, and the sales rep discount limit.", ownerFill: ["current prices", "installation & delivery rates"] },
  { id: "gct", label: "GCT", icon: Percent, description: "Whether GCT applies, your GCT number and the rate added to quotes.", ownerFill: ["GCT registered / rate"] },
  { id: "quote-terms", label: "Quote terms & validity", icon: FileSignature, description: "Terms printed on every quote PDF and how many days quotes stay valid.", ownerFill: ["quote terms"] },
  { id: "receipts", label: "Receipt footer", icon: Receipt, description: "Text printed at the bottom of counter receipts." },
  { id: "whatsapp", label: "WhatsApp number", icon: MessageCircle, website: true, description: "The number customers message from the website and quotes are sent from.", ownerFill: ["WhatsApp number"] },
  { id: "staff", label: "Staff & roles", icon: Users, description: "Activate new sign-ups, set roles and home branches, reset counter PINs.", ownerFill: ["staff names"] },
  { id: "reviews", label: "Website reviews", icon: Star, website: true, description: "Permission to publish customer reviews on the website.", ownerFill: ["review permission"] },
  { id: "sample-data", label: "Sample data", icon: FlaskConical, description: "Show clearly-labelled sample data for training. Off by default." },
  { id: "backups", label: "Backups", icon: DatabaseBackup, description: "Download a copy of everything you can see, as JSON or CSV." }
];

export const SectionContext = createContext<SettingsSection | undefined>(undefined);
export const useSection = () => useContext(SectionContext);
