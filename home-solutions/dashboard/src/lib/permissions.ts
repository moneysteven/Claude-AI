// Role matrix, exactly per DASHBOARD-BRIEF §3:
//  - Owner: everything, all branches.
//  - Manager: all branches, no staff / pay / settings.
//  - Branch manager: own branch only.
//  - Sales rep: quotes, visits, customers, counter sales for own branch; never sees cost or profit.
//  - Installer: phone-first view of their own visits and installs only
//    (measurements, photos, mark done, customer signature).
//  - Reports: profit is owner/manager only (§4 Reports).
// The UI uses can() to hide/disable things; the DATABASE (RLS) is the real enforcement.
// Keep this file and the RLS policies in step.

import type { Enum } from "./database.types";

export const ROLES = ["owner", "manager", "branch_manager", "sales_rep", "installer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  branch_manager: "Branch manager",
  sales_rep: "Sales rep",
  installer: "Installer"
};

export type Action =
  // scope
  | "branch.viewAll"          // see / switch to "All branches" and any branch
  // screens (navigation)
  | "screen.today" | "screen.quotes" | "screen.visits" | "screen.jobs" | "screen.counter"
  | "screen.catalogue" | "screen.customers" | "screen.reports" | "screen.settings" | "screen.installer"
  // quotes
  | "quote.create" | "quote.edit" | "quote.price" | "quote.discount" | "quote.send" | "quote.convertToJob"
  // site visits
  | "visit.manage" | "visit.assign"
  // jobs
  | "job.manage" | "job.takePayment"
  // counter (POS)
  | "counter.sell" | "counter.takeDeposit" | "counter.void" | "counter.refund" | "counter.closeDay"
  // catalogue & stock
  | "catalogue.edit" | "stock.manage" | "stock.transfer"
  // money that sales reps never see
  | "cost.view" | "profit.view"
  // customers
  | "customer.manage"
  // reports
  | "reports.view" | "reports.export"
  // owner-only
  | "staff.manage" | "pay.view" | "settings.manage" | "sampleData.toggle"
  // installer
  | "installer.ownWork";

const ALL: readonly Action[] = [
  "branch.viewAll",
  "screen.today", "screen.quotes", "screen.visits", "screen.jobs", "screen.counter", "screen.catalogue",
  "screen.customers", "screen.reports", "screen.settings", "screen.installer",
  "quote.create", "quote.edit", "quote.price", "quote.discount", "quote.send", "quote.convertToJob",
  "visit.manage", "visit.assign", "job.manage", "job.takePayment",
  "counter.sell", "counter.takeDeposit", "counter.void", "counter.refund", "counter.closeDay",
  "catalogue.edit", "stock.manage", "stock.transfer", "cost.view", "profit.view", "customer.manage",
  "reports.view", "reports.export", "staff.manage", "pay.view", "settings.manage", "sampleData.toggle",
  "installer.ownWork"
];

const OWNER_ONLY: readonly Action[] = ["staff.manage", "pay.view", "settings.manage", "sampleData.toggle", "screen.settings"];

/** Everything a branch manager can do inside their own branch (no all-branch scope, no profit, no owner-only). */
const BRANCH_MANAGER: readonly Action[] = [
  "screen.today", "screen.quotes", "screen.visits", "screen.jobs", "screen.counter", "screen.catalogue",
  "screen.customers", "screen.reports",
  "quote.create", "quote.edit", "quote.price", "quote.discount", "quote.send", "quote.convertToJob",
  "visit.manage", "visit.assign", "job.manage", "job.takePayment",
  "counter.sell", "counter.takeDeposit", "counter.void", "counter.refund", "counter.closeDay",
  "stock.manage", "stock.transfer", "customer.manage", "reports.view", "reports.export"
  // Not granted: cost.view and catalogue.edit (website products/prices are company-wide).
  // [Owner to fill in: should branch managers see cost prices?] Least privilege until confirmed.
];

const SALES_REP: readonly Action[] = [
  "screen.today", "screen.quotes", "screen.visits", "screen.counter", "screen.customers",
  "quote.create", "quote.edit", "quote.send",
  "visit.manage", "counter.sell", "counter.takeDeposit", "customer.manage"
  // Never: cost.view, profit.view. Discounts: [Owner to fill in: sales rep discount limit] (none until set).
];

const INSTALLER: readonly Action[] = ["screen.installer", "installer.ownWork"];

export const MATRIX: Record<Role, ReadonlySet<Action>> = {
  owner: new Set(ALL),
  manager: new Set(ALL.filter((a) => !OWNER_ONLY.includes(a))),
  branch_manager: new Set(BRANCH_MANAGER),
  sales_rep: new Set(SALES_REP),
  installer: new Set(INSTALLER)
};

/** can("sales_rep", "cost.view") === false */
export function can(role: Role | null | undefined, action: Action): boolean {
  if (!role) return false;
  return MATRIX[role]?.has(action) ?? false;
}

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/** Roles that are locked to their home branch. */
export const isBranchLocked = (role: Role | null | undefined) => !can(role, "branch.viewAll");

/** Where each role lands after sign-in. */
export const homePathFor = (role: Role | null | undefined) => (role === "installer" ? "/installer" : "/today");

// Compile-time guard: the role list must match the DB enum public.staff_role exactly.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _rolesMatchDb: Same<Role, Enum<"staff_role">> = true;
void _rolesMatchDb;
