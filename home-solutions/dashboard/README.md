# Home Solutions Command Centre (staff dashboard)

The staff and owner dashboard for Home Solutions & Hardware Ltd. A standalone Vite app that lives
inside the website repo (`/dashboard`) and talks to the same Supabase project as the website.
The owner's brief is [`../docs/DASHBOARD-BRIEF.md`](../docs/DASHBOARD-BRIEF.md); the conventions every
screen builder must follow are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Run it

```bash
cd dashboard
npm install
cp .env.example .env.local        # then fill in the two VITE_SUPABASE_* values
npm run dev                       # http://localhost:5174
npm run build                     # tsc -b (strict) + vite build + PWA service worker -> dist/
npm run preview                   # serves dist/ on http://localhost:4174
npm run lint                      # eslint (typescript-eslint + react-hooks)
```

Node 20+ (tested on 22). Everything is free/open source; nothing here needs a paid service.

## Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local` / host env | Local: `http://127.0.0.1:54321` (`supabase start`). Production: the project URL the owner provides. |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` / host env | The **anon / publishable** key only. Never put the service-role key in this app. |
| `VITE_DEV_MOCK_STAFF_ROLE` | `.env.local` (optional) | **DEV ONLY.** Pretend the signed-in user has this role if the `public.staff` table is missing. Ignored by production builds (`import.meta.env.DEV`). |

Keys are read only in `src/lib/env.ts`. Nothing is hard-coded in `src/`.

## Local test users (local Supabase only)

`scripts/create-test-users.sh` creates four users in the **local** database (password `Foundation-Test-2026`):
`foundation-owner@test.local` (owner, Negril), `foundation-waiting@test.local` (not activated),
`foundation-installer@test.local` (installer), `foundation-rep@test.local` (sales rep, Montego Bay).
They are wiped by `supabase db reset`; run the script again afterwards.

Make the first real sign-up the owner (run once in the SQL editor, with that person's email):

```sql
update public.staff set role = 'owner', active = true where email = 'OWNER-EMAIL-HERE';
```

## Screenshots

`scripts/screenshots-foundation.cjs` (Playwright) signs in as the test users against `npm run preview`
and writes `screenshots/foundation/*.png` (sign-in, door transition mid-way and end, shell at
1440/1280/1024/768/390, collapsed sidebar, branch switcher, command palette, dark mode, phone bottom bar
and More sheet, counter PIN lock, waiting-for-activation, installer shell, sales-rep restrictions).

```bash
npm run build && npm run preview &   # :4174
NODE_PATH=$(npm root -g) node scripts/screenshots-foundation.cjs
```

## Structure

```
dashboard/
  index.html                 theme applied before paint, PWA meta
  vite.config.ts             React, PWA (manifest + offline shell), aliases @/ and @website/config
  tailwind.config.js         the website's tokens as a Tailwind theme
  public/                    favicon.svg, icons/ (PWA, rendered by scripts/make-icons.cjs)
  src/
    main.tsx                 self-hosted fonts (Manrope 600-800, DM Sans 400-700), global CSS
    app/
      App.tsx                providers: React Query → Session → Branch → Motion → Toasts → Router
      router.tsx             every route, its permission and its breadcrumb/title (handle)
      nav.ts                 sidebar items (max 8) + Settings + installer tabs
      globalCommands.ts      command-palette commands available everywhere
      routeMeta.ts           breadcrumbs + document.title from route handles
    styles/tokens.css        CSS variables (brand + light/dark semantic set)
    styles/index.css         base layer, skeleton, reduced-motion rules
    lib/
      env.ts supabase.ts     typed Supabase client from env
      database.types.ts      re-export of ../dashboard-types (+ Row/Insert/Update/Enum helpers)
      session.tsx            useSession(), useStaff(), signOut()
      permissions.ts         can(role, action) — the §3 role matrix
      branches.tsx           BranchProvider / useBranch() — scope "all" or a branch id
      realtime.ts            useRealtime(table, { filter }, onChange)
      queryClient.ts         React Query client + key conventions
      format.ts              JMD money, Jamaica dates, phones, inches
      search.ts              global search + registerSearchProvider()
      commands.ts            command registry (registerCommands / useRegisterCommands)
      theme.ts               light (default) / navy dark mode
      entrance.ts            sign-in door hand-off timing
      motion/                easing, durations, spring, riseIn(), View Transitions helpers
    components/
      ui/                    the component library (import from "@/components/ui")
      brand/                 Logo (exact website vector), SlidingDoors
      shell/                 AppShell, Sidebar, TopBar, BottomTabs, BranchSwitcher, UserMenu, InstallerShell
      auth/                  RequireStaff / RequirePermission guards, waiting screen
      counter/               CounterLock (5-min idle PIN lock)
    pages/<screen>/          one folder per screen (placeholders until each builder fills them)
  docs/ARCHITECTURE.md       conventions for screen builders
```

## How a screen plugs in

1. Build the page in `src/pages/<screen>/` (default export). Keep the `<PageHeader>` with the screen's
   **one** primary sky button in `primary`.
2. The route already exists in `src/app/router.tsx` with its permission and breadcrumb. Add sub-routes there.
3. Read data with React Query + `supabase` (see `docs/ARCHITECTURE.md` → Data), scope it with `useBranch()`,
   and keep it live with `useRealtime()` → `queryClient.invalidateQueries()`.
4. Register palette commands with `useRegisterCommands()` and search results with `registerSearchProvider()`.
5. Gate actions with `can(role, "…")` (RLS enforces the same rules server-side).

## Stubs left for other builders

- `src/lib/database.types.ts` re-exports `../dashboard-types/database.types.ts` (regenerate it after every migration; `tsc` checks the role and status lists against the DB enums).
- `src/lib/search.ts`: the database search provider returns no results yet.
- Every screen except the shell, sign-in, waiting screen, Settings index and the Counter PIN lock is a placeholder.
- Notifications popover is empty (wire to realtime).
