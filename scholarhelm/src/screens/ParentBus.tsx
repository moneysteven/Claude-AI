/**
 * 04 Bus (mockup 04): full-bleed map with only the child's school, route and
 * stop; two glass pills; and the bus sheet (status, ETA, stops, alert switch),
 * which sits above the tab bar (S4).
 *
 * Only the bus the child rides is shown, and only when it belongs to the child's
 * school and every stop is in that school's parish (busesForChild). Otherwise the
 * tab says why there is no bus to show.
 */
import { useRef, useState } from 'preact/hooks';
import { Chip, EmptyState, SwitchRow } from '../components/ui';
import { Icon } from '../components/Icon';
import { BusMap } from '../components/BusMap';
import { PARENT_TABS, Screen, TabBar, type Tab } from '../components/layout';
import { busEmptyLine, busView, demoChildren } from '../lib/views';
import { useInPreview } from '../lib/preview';

function NoBus({ childId, tabs, selected }: { childId: string; tabs: Tab[]; selected: string }) {
  return (
    <>
      <Screen>
        <h1 class="t-display">Bus</h1>
        <EmptyState icon="bus" line={busEmptyLine(childId)} />
      </Screen>
      <TabBar tabs={tabs} selected={selected} />
    </>
  );
}

/** The student app opens the same map with its own tab bar (tabs, selected). */
export function ParentBus({ childId = demoChildren.KEMAR, tabs = PARENT_TABS, selected = 'bus' }: { childId?: string; tabs?: Tab[]; selected?: string }) {
  const v = busView(childId);
  const [alert, setAlert] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const preview = useInPreview();
  const Main = (preview ? 'div' : 'main') as 'main';

  // Two resting heights: open, and collapsed to the status and ETA.
  const peek = () => {
    const el = sheet.current;
    const eta = el?.querySelector<HTMLElement>('.sh-bus-eta');
    if (!el || !eta) return 0;
    return Math.max(0, el.offsetHeight - (eta.offsetTop + eta.offsetHeight) - parseFloat(getComputedStyle(el).paddingBottom));
  };
  const setOffset = (px: number | null) => {
    if (sheet.current) sheet.current.style.transform = px === null ? '' : `translateY(${px}px)`;
  };

  if (!v) return <NoBus childId={childId} tabs={tabs} selected={selected} />;

  return (
    <>
      <div class="sh-bus-map-area">
        <BusMap
          stops={v.map.stops}
          via={v.map.via}
          bus={v.map.bus}
          myStopId={v.map.myStopId}
          myStopLabel={v.myStopLabel}
          schoolLabel={v.schoolLabel}
          label={`Map of ${v.bus}'s route to ${v.schoolLabel}. ${v.myStopLabel} is ${v.stops.find((s) => s.state === 'mine')?.name}.`}
        />
        <div class="sh-map-pills">
          <span class="sh-map-pill sh-glass t-sub c-ink">
            <strong class="t-body t-strong">{v.bus}</strong>
            <span class="c-ink-2">{v.run}</span>
          </span>
          <span class="sh-map-pill sh-map-pill--icon sh-glass t-cap t-cap-strong c-ink-2">
            <Icon name="verified" size="row" class="c-accent" />
            {v.onlySchoolChip}
          </span>
        </div>
      </div>

      <Main id={preview ? undefined : 'main'} class="sh-bus-sheet" ref={sheet} data-collapsed={collapsed ? 'true' : 'false'} style={collapsed ? { transform: `translateY(${peek()}px)` } : undefined}>
        <button
          type="button"
          class="sh-grabber"
          aria-label={collapsed ? 'Show the stops' : 'Hide the stops'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
          onPointerDown={(e) => {
            drag.current = { y: e.clientY, dy: 0 };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            drag.current.dy = e.clientY - drag.current.y;
            const base = collapsed ? peek() : 0;
            setOffset(Math.min(peek(), Math.max(0, base + drag.current.dy)));
          }}
          onPointerUp={() => {
            const d = drag.current;
            drag.current = null;
            if (!d || Math.abs(d.dy) < 6) return; // a tap: handled by onClick
            setOffset(null);
            setCollapsed(d.dy > 0);
          }}
        />
        <div class="sh-bus-status">
          <Chip tone={v.status.tone}>{v.status.label}</Chip>
          <span class="t-cap c-ink-2">{v.updated}</span>
        </div>
        <div class="sh-bus-eta" aria-live="polite">
          <p class="t-display">
            {v.etaMinutes} min
          </p>
          <p class="t-sub">{v.etaLine}</p>
        </div>

        <ol class="sh-stops" aria-label="Stops">
          {v.stops.map((s) => (
            <li class="sh-stop" data-state={s.state}>
              <span class="sh-stop__dot" aria-hidden="true">
                <span class={`sh-dot sh-dot--${s.state}`} />
              </span>
              <span class="sh-row__main">
                <span class={`sh-row__title ${s.state === 'mine' ? 't-strong' : s.state === 'passed' ? 'c-ink-2' : ''}`}>{s.name}</span>
                {s.sub && <span class="sh-row__sub sh-row__sub--cap">{s.sub}</span>}
                {s.state === 'passed' && <span class="sr-only">, passed</span>}
              </span>
              <span class="t-sub sh-stop__time">{s.time}</span>
            </li>
          ))}
        </ol>

        <div class="sh-bus-alert">
          <SwitchRow title="Alert me 5 minutes before" sub="A notification when the bus is close" checked={alert} onChange={setAlert} />
        </div>
      </Main>
      <TabBar tabs={tabs} selected={selected} />
    </>
  );
}
