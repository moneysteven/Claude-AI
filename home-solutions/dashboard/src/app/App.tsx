import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { queryClient } from "@/lib/queryClient";
import { SessionProvider } from "@/lib/session";
import { BranchProvider } from "@/lib/branches";
import { ToastProvider } from "@/components/ui";
import { router } from "./router";
import { useEffect } from "react";
import "@/features/customers/search"; // registers the global-search "database" provider
import { startAutoSync } from "@/features/counter/data";

/** Provider order: data → auth session → branch scope → toasts → routes. MotionConfig honours reduced motion. */
export function App() {
  // Offline counter sales sync on reconnect even if the Counter screen has not been opened.
  useEffect(() => { startAutoSync(); }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <BranchProvider>
          <MotionConfig reducedMotion="user">
            <ToastProvider>
              <RouterProvider router={router} />
            </ToastProvider>
          </MotionConfig>
        </BranchProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
