import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { createBrowserRouter, Outlet } from "react-router-dom";
import { AppShell } from "@/components/shell/AppShell";
import { InstallerShell } from "@/components/shell/InstallerShell";
import { RequirePermission, RequireStaff, HomeRedirect } from "@/components/auth/Guards";
import { Skeleton, StatTileSkeleton } from "@/components/ui";
import type { Action } from "@/lib/permissions";
import { useRouteLoadingMarker } from "@/lib/entrance";
import type { RouteHandle } from "./routeMeta";
// Sign-in is the first screen most visits see, so it is NOT lazy: a lazy route shows its Suspense
// fallback first and React then holds the reveal back for ~300 ms (Suspense throttling), which
// delayed the first paint of the sign-in screen (Lighthouse FCP/LCP on phones).
import SignInPage from "@/pages/auth/SignInPage";

/**
 * ROUTES (DASHBOARD-BRIEF §4). Each screen is lazy-loaded and lives in src/pages/<screen>/.
 * To add a route: add an entry here with handle { title, crumb } and the permission it needs.
 */
const page = (load: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(load);
  return <C />;
};
const named = (load: () => Promise<Record<string, unknown>>, name: string) => {
  const C = lazy(() => load().then((m) => ({ default: m[name] as ComponentType })));
  return <C />;
};

function PageFallback() {
  useRouteLoadingMarker(); // holds the sign-in doors closed until the screen itself has loaded
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StatTileSkeleton key={i} />)}</div>
    </div>
  );
}
const Lazy = ({ children }: { children: ReactNode }) => <Suspense fallback={<PageFallback />}>{children}</Suspense>;
const gate = (action: Action, el: ReactNode) => <RequirePermission action={action}><Lazy>{el}</Lazy></RequirePermission>;
const h = (title: string, label = title, to?: string): RouteHandle => ({ title, crumb: { label, to } });

export const router = createBrowserRouter([
  { path: "/sign-in", handle: { title: "Sign in" }, element: <SignInPage /> },
  {
    path: "/installer",
    element: <RequireStaff><RequirePermission action="screen.installer" outsideShell><InstallerShell /></RequirePermission></RequireStaff>,
    handle: { title: "Today's route" } satisfies RouteHandle,
    children: [
      { index: true, element: <Lazy>{named(() => import("@/pages/installer/InstallerPages"), "InstallerTodayPage")}</Lazy> },
      { path: "visits", handle: { title: "My site visits" }, element: <Lazy>{named(() => import("@/pages/installer/InstallerPages"), "InstallerVisitsPage")}</Lazy> },
      { path: "visits/:visitId", handle: { title: "Measure openings" }, element: <Lazy>{named(() => import("@/pages/installer/InstallerPages"), "InstallerVisitPage")}</Lazy> },
      { path: "jobs", handle: { title: "My installs" }, element: <Lazy>{named(() => import("@/pages/installer/InstallerPages"), "InstallerJobsPage")}</Lazy> },
      { path: "jobs/:jobId", handle: { title: "Install sign-off" }, element: <Lazy>{named(() => import("@/pages/installer/InstallerPages"), "InstallerJobPage")}</Lazy> },
      { path: "me", handle: { title: "My account" }, element: <Lazy>{named(() => import("@/pages/installer/InstallerPages"), "InstallerMePage")}</Lazy> }
    ]
  },
  {
    path: "/",
    element: <RequireStaff><AppShell /></RequireStaff>,
    children: [
      { index: true, element: <HomeRedirect /> },
      { path: "today", handle: h("Today"), element: gate("screen.today", page(() => import("@/pages/today/TodayPage"))) },
      {
        path: "quotes", handle: h("Quotes", "Quotes", "/quotes"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.quotes", page(() => import("@/pages/quotes/QuotesPage"))) },
          { path: "new", handle: h("New quote"), element: gate("quote.create", page(() => import("@/pages/quotes/QuoteNewPage"))) },
          { path: ":quoteId", handle: { title: () => "Quote", crumb: (p) => ({ label: /^HS-/i.test(p.quoteId ?? "") ? p.quoteId! : "Quote" }) } satisfies RouteHandle,
            element: gate("screen.quotes", page(() => import("@/pages/quotes/QuoteDetailPage"))) }
        ]
      },
      {
        path: "visits", handle: h("Site visits", "Site visits", "/visits"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.visits", page(() => import("@/pages/visits/VisitsPage"))) },
          { path: "new", handle: h("Book a site visit", "Book a visit"), element: gate("visit.manage", page(() => import("@/pages/visits/VisitNewPage"))) },
          { path: ":visitId", handle: h("Site visit"), element: gate("screen.visits", page(() => import("@/pages/visits/VisitDetailPage"))) }
        ]
      },
      {
        path: "jobs", handle: h("Jobs", "Jobs", "/jobs"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.jobs", page(() => import("@/pages/jobs/JobsPage"))) },
          { path: ":jobId", handle: h("Job"), element: gate("screen.jobs", page(() => import("@/pages/jobs/JobDetailPage"))) }
        ]
      },
      {
        path: "counter", handle: h("Counter", "Counter", "/counter"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.counter", page(() => import("@/pages/counter/CounterPage"))) },
          { path: "close", handle: h("End-of-day close"), element: gate("counter.closeDay", page(() => import("@/pages/counter/CounterCloseDayPage"))) }
        ]
      },
      {
        path: "catalogue", handle: h("Catalogue & stock", "Catalogue & stock", "/catalogue"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.catalogue", page(() => import("@/pages/catalogue/CataloguePage"))) },
          { path: "stock", handle: h("Counter stock"), element: gate("screen.catalogue", page(() => import("@/pages/catalogue/StockPage"))) }
        ]
      },
      {
        path: "customers", handle: h("Customers", "Customers", "/customers"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.customers", page(() => import("@/pages/customers/CustomersPage"))) },
          { path: "new", handle: h("New customer"), element: gate("customer.manage", page(() => import("@/pages/customers/CustomerNewPage"))) },
          { path: ":customerId", handle: h("Customer"), element: gate("screen.customers", page(() => import("@/pages/customers/CustomerDetailPage"))) }
        ]
      },
      { path: "reports", handle: h("Reports"), element: gate("screen.reports", page(() => import("@/pages/reports/ReportsPage"))) },
      {
        path: "settings", handle: h("Settings", "Settings", "/settings"), element: <Outlet />,
        children: [
          { index: true, element: gate("screen.settings", page(() => import("@/pages/settings/SettingsPage"))) },
          { path: ":section", handle: { title: "Settings", crumb: (p) => ({ label: (p.section ?? "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) }) } satisfies RouteHandle,
            element: gate("screen.settings", page(() => import("@/pages/settings/SettingsSectionPage"))) }
        ]
      },
      { path: "*", handle: h("Page not found"), element: <Lazy>{page(() => import("@/pages/NotFoundPage"))}</Lazy> }
    ]
  }
]);
