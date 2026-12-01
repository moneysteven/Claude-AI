// Typed view of the website's single source of truth (../src/config.js), aliased as
// "@website/config" in vite.config.ts. Only the fields the dashboard reads are typed.
declare module "@website/config" {
  export interface WebsiteBranch {
    id: string; name: string; address: string; phones: string[]; fax?: string;
    lat: number; lng: number; approx?: boolean;
  }
  export const BUSINESS: {
    name: string; legalName: string; tagline: string; email: string;
    hours: { tz: string } & Record<string, [string, string] | null | string>;
    branches: WebsiteBranch[];
    finishes: { residential: string[]; commercial: string[]; swatches: Record<string, string> };
  };
}
