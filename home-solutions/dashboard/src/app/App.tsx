import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { queryClient } from "@/lib/queryClient";
import { SessionProvider } from "@/lib/session";
import { BranchProvider } from "@/lib/branches";
import { ToastProvider } from "@/components/ui";
import { router } from "./router";

/** Provider order: data → auth session → branch scope → toasts → routes. MotionConfig honours reduced motion. */
export function App() {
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
