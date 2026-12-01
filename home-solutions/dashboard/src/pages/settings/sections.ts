import { Building, Building2, Calculator, Star, DatabaseBackup, FileSignature, FlaskConical, MessageCircle, Receipt, Percent, Users, type LucideIcon } from "lucide-react";

/** Settings sections (DASHBOARD-BRIEF §4 Settings). `ownerFill` lists the [Owner to fill in] items each holds. */
export const SETTINGS_SECTIONS: Array<{ id: string; label: string; icon: LucideIcon; description: string; ownerFill?: string[] }> = [
  { id: "business", label: "Business details", icon: Building, description: "Name, email, opening hours (editable, still to confirm)." },
  { id: "branches", label: "Branches", icon: Building2, description: "Hours, phones, faxes and map pins for all 9 branches.", ownerFill: ["exact map pins for 8 branches"] },
  { id: "price-rules", label: "Price rules", icon: Calculator, description: "Per sq ft for made-to-measure, finish surcharge, installation per opening.", ownerFill: ["current prices", "installation & delivery rates", "cost prices"] },
  { id: "gct", label: "GCT", icon: Percent, description: "Whether GCT applies, and the rate.", ownerFill: ["GCT registered / rate"] },
  { id: "quote-terms", label: "Quote terms & validity", icon: FileSignature, description: "Terms printed on every quote PDF and how long quotes stay valid.", ownerFill: ["quote terms"] },
  { id: "receipts", label: "Receipt footer", icon: Receipt, description: "Text printed at the bottom of counter receipts." },
  { id: "whatsapp", label: "WhatsApp number", icon: MessageCircle, description: "The number customers message and quotes are sent from.", ownerFill: ["WhatsApp number"] },
  { id: "staff", label: "Staff & roles", icon: Users, description: "Activate new sign-ups, set roles and home branches.", ownerFill: ["staff names"] },
  { id: "reviews", label: "Website reviews", icon: Star, description: "Permission to publish customer reviews on the website.", ownerFill: ["review permission"] },
  { id: "sample-data", label: "Sample data", icon: FlaskConical, description: "Show clearly-labelled sample data for training. Off by default." },
  { id: "backups", label: "Backups", icon: DatabaseBackup, description: "Download a copy of your data." }
];
