import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BottomTabs } from "./BottomTabs";
import { CommandPalette } from "@/components/ui";
import { SlidingDoors } from "@/components/brand/SlidingDoors";
import { useRouteMeta } from "@/app/routeMeta";
import { useGlobalCommands } from "@/app/globalCommands";
import { cancelDoors, consumeDoors } from "@/lib/entrance";

const KEY = "hs:sidebar-collapsed";
const useMedia = (q: string) => {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
};

/** Staff app shell: navy sidebar (≥768px) or bottom tabs (<768px), top bar, content max 1440px with 24px gutters. */
export function AppShell() {
  const { title, crumbs } = useRouteMeta();
  const loc = useLocation();
  const narrow = useMedia("(max-width: 1023.98px)");
  const [pref, setPref] = useState(() => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } });
  const collapsed = narrow || pref;
  const [doors, setDoors] = useState(() => consumeDoors());
  useEffect(() => () => cancelDoors(), []);
  useGlobalCommands({ toggleSidebar: () => setPref((p) => !p) });

  useEffect(() => { document.title = `${title} · Home Solutions`; }, [title]);
  useEffect(() => { try { localStorage.setItem(KEY, pref ? "1" : "0"); } catch { /* ignore */ } }, [pref]);
  // Move focus to the page heading on route change (screen readers hear the new page).
  useEffect(() => { document.getElementById("main")?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <div className="flex min-h-dvh bg-page">
      <a href="#main" className="skip-link">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggle={() => setPref((p) => !p)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar crumbs={crumbs} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-content flex-1 px-4 pb-[calc(var(--tabbar-h)+32px+env(safe-area-inset-bottom))] pt-6 outline-none md:px-gutter md:pb-10">
          <Outlet />
        </main>
      </div>
      <BottomTabs />
      <CommandPalette />
      {/* Doors stay closed until the first screen's code has loaded (see SlidingDoors / lib/entrance). */}
      {doors ? <SlidingDoors mode="open" onDone={() => setDoors(false)} /> : null}
    </div>
  );
}
