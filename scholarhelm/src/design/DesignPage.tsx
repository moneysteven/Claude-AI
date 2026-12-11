/**
 * Stage 0: the design-system page (#/design, and the single-file export).
 *
 * Everything is shown twice, light and dark, using the real components and the
 * one tokens file. Contrast ratios are worked out from the tokens as the page
 * loads. The rebuilt screens sit beside their approved mockups with every
 * difference listed (notes.ts).
 */
import './design.css';
import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { chart as chartTokens, colours, contrast, icon as iconTokens, radius, size, space, textPairs, type as typeTokens, uiPairs, type Theme } from './tokens';
import { DIFFERENCES, HONESTY, OWNER_ITEMS, STACK_NOTE, STATE_COPY } from './notes';
import { PreviewContext, useUid } from '../lib/preview';
import { ADMIN_TABS, Device, MINISTRY_TABS, PARENT_TABS, Sheet, TEACHER_TABS, TabBar, type Tab } from '../components/layout';
import {
  Avatar,
  Badge,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  IconTile,
  List,
  MyAvatar,
  OfflineBanner,
  PhoneField,
  Progress,
  RegisterControl,
  Row,
  Segmented,
  SkeletonList,
  Switch,
  SwitchRow,
  Toast,
  type Mark,
} from '../components/ui';
import { Icon, ICONS, type IconName } from '../components/Icon';
import { BarChart, ChartTable, LineChart, Ring } from '../charts/charts';
import { SCREENS, type ScreenId } from '../screens/registry';
import { SignIn } from '../screens/SignIn';
import { adminToday, childDetail } from '../lib/views';

const THEMES: Theme[] = ['light', 'dark'];
const themeName = (t: Theme) => (t === 'light' ? 'Light' : 'Dark');

const mockupUrls = import.meta.glob('../../design/mockups/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const mockupUrl = (file: string) => mockupUrls[`../../design/mockups/${file}`];

/* ------------------------------------------------------------------ */
/* Page frame                                                           */
/* ------------------------------------------------------------------ */

function Section({ id, title, intro, children }: { id: string; title: string; intro?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section class="dp-section" id={id} aria-labelledby={`${id}-h`}>
      <h2 class="t-title" id={`${id}-h`}>
        {title}
      </h2>
      {intro && <p class="t-sub c-ink-2 dp-intro">{intro}</p>}
      {children}
    </section>
  );
}

/** The same content drawn in a light panel and a dark panel. */
function Pair({ children }: { children: (t: Theme) => ComponentChildren }) {
  return (
    <div class="dp-pair">
      {THEMES.map((t) => (
        <div class="dp-panel" data-theme={t}>
          <p class="t-eyebrow dp-panel__label">{themeName(t)}</p>
          {children(t)}
        </div>
      ))}
    </div>
  );
}

function Specimen({ label, children, wide }: { label: string; children: ComponentChildren; wide?: boolean }) {
  return (
    <div class={wide ? 'dp-specimen dp-specimen--wide' : 'dp-specimen'}>
      <p class="t-cap c-ink-2 dp-specimen__label">{label}</p>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Colours                                                              */
/* ------------------------------------------------------------------ */

const ratio = (n: number) => `${n.toFixed(2)}:1`;
const isHex = (v: string) => /^#[0-9A-F]{6}$/i.test(v);

function Colours({ t }: { t: Theme }) {
  const set = colours[t];
  return (
    <>
      <div class="dp-swatches">
        {Object.entries(set).map(([name, value]) => (
          <div class="dp-swatch">
            <span class="dp-swatch__chip" style={{ background: value }} />
            <span class="t-cap t-cap-strong">{name}</span>
            <span class="t-cap c-ink-2 t-num">{value}</span>
            {isHex(value) && <span class="t-cap c-ink-2 t-num">{ratio(contrast(value, set.card))} on card</span>}
          </div>
        ))}
      </div>
      <table class="sh-table dp-table">
        <caption class="t-body t-strong dp-caption">Text pairs (need 4.5:1)</caption>
        <thead>
          <tr>
            <th scope="col">Text on surface</th>
            <th scope="col">Used for</th>
            <th scope="col">Ratio</th>
          </tr>
        </thead>
        <tbody>
          {textPairs.map((p) => {
            const r = contrast(set[p.fg], set[p.bg]);
            return (
              <tr>
                <th scope="row" class="t-cap">
                  <span class="dp-pairchip" style={{ background: set[p.bg], color: set[p.fg] }}>
                    Aa
                  </span>{' '}
                  {p.fg} on {p.bg}
                </th>
                <td class="t-cap c-ink-2">{p.use}</td>
                <td class="t-cap t-num">
                  {ratio(r)} {r >= 4.5 ? 'Pass' : 'Below 4.5'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table class="sh-table dp-table">
        <caption class="t-body t-strong dp-caption">Controls and state (need 3:1)</caption>
        <thead>
          <tr>
            <th scope="col">Colour on surface</th>
            <th scope="col">Used for</th>
            <th scope="col">Ratio</th>
          </tr>
        </thead>
        <tbody>
          {uiPairs.map((p) => {
            const r = contrast(set[p.fg], set[p.bg]);
            return (
              <tr>
                <th scope="row" class="t-cap">
                  {p.fg} on {p.bg}
                </th>
                <td class="t-cap c-ink-2">{p.use}</td>
                <td class="t-cap t-num">
                  {ratio(r)} {r >= 3 ? 'Pass' : 'Below 3'}
                </td>
              </tr>
            );
          })}
          <tr>
            <th scope="row" class="t-cap">
              accentTint on card
            </th>
            <td class="t-cap c-ink-2">Chart bars for other days (mockup 06). Values are also given as text in the table view.</td>
            <td class="t-cap t-num">
              {ratio(contrast(set.accentTint, set.card))} Below 3
            </td>
          </tr>
        </tbody>
      </table>
      <p class="t-cap c-ink-2 dp-note">
        Rule kept in both modes: ink-3 is never used on fill. In light mode it reaches only {ratio(contrast(colours.light.ink3, colours.light.fill))} there (dark: {ratio(contrast(colours.dark.ink3, colours.dark.fill))}). Translucent colours (material, scrim, halo, shimmer) have no single ratio; text never sits on them directly except the tab bar, whose labels
        use ink-2 or accent over a near-solid material.
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Type, spacing, radii, shadows, icons                                  */
/* ------------------------------------------------------------------ */

const minus = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

function TypeScale() {
  const rows: Array<{ cls: string; name: string; spec: string; sample: string }> = [
    { cls: 't-display', name: 'Display', spec: `${typeTokens.display.size}/${typeTokens.display.line} · ${typeTokens.display.weight} · ${minus(typeTokens.display.tracking)}`, sample: 'Good morning, Andrea' },
    { cls: 't-title', name: 'Title', spec: `${typeTokens.title.size}/${typeTokens.title.line} · ${typeTokens.title.weight} · ${minus(typeTokens.title.tracking)}`, sample: 'Subjects' },
    { cls: 't-body', name: 'Body', spec: `${typeTokens.body.size}/${typeTokens.body.line} · ${typeTokens.body.weight} and ${typeTokens.body.strong} · ${minus(typeTokens.body.tracking)}`, sample: 'Arrived 7:42 am on Bus 12' },
    { cls: 't-sub c-ink-2', name: 'Sub', spec: `${typeTokens.sub.size}/${typeTokens.sub.line} · ${typeTokens.sub.weight} · ${minus(typeTokens.sub.tracking)}`, sample: 'Grade 10 · Form 10B · Demo High School' },
    { cls: 't-cap c-ink-2', name: 'Caption', spec: `${typeTokens.cap.size}/${typeTokens.cap.line} · ${typeTokens.cap.weight} and ${typeTokens.cap.strong}`, sample: 'Parents of the 2 late or absent students will be told' },
    { cls: 't-eyebrow', name: 'Eyebrow (caption, 600, 0.06 em, capitals)', spec: `${typeTokens.cap.size}/${typeTokens.cap.line} · ${typeTokens.cap.strong}`, sample: 'Thursday 10 December' },
  ];
  return (
    <div class="dp-type">
      {rows.map((r) => (
        <div class="dp-type__row">
          <p class="t-cap c-ink-2">
            {r.name} · {r.spec}
          </p>
          <p class={r.cls}>{r.sample}</p>
        </div>
      ))}
    </div>
  );
}

function SpaceRadiiShadows() {
  return (
    <div class="dp-stack">
      <Specimen label="Spacing (4-point base)">
        <div class="dp-space">
          {Object.entries(space).map(([k, v]) => (
            <div class="dp-space__row">
              <span class="t-cap c-ink-2 t-num dp-space__name">
                s-{k} · {v}
              </span>
              <span class="dp-space__bar" style={{ width: `var(--s-${k})` }} />
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen label="Layout measures">
        <p class="t-cap c-ink-2 t-num">
          Margin {size.margin} · card padding {size.cardPadTight}–{size.cardPad} · card gap {size.cardGap} · section gap {size.sectionGap}–{size.sectionGapLarge} · rows {size.row} / {size.rowPeople} /{' '}
          {size.rowAction} · targets {size.target} · buttons {size.button} (in cards {size.buttonInCard}, driver {size.buttonDriver}) · tab bar {size.tabbar} tall, {size.tabbarSide} from the sides, {size.tabbarBottom} above
          the bottom · column {size.column} (admin tables {size.columnWide})
        </p>
      </Specimen>
      <Specimen label="Radii">
        <div class="dp-radii">
          {Object.entries(radius).map(([k, v]) => (
            <div class="dp-radius">
              <span class="dp-radius__box" style={{ borderRadius: `var(--r-${k.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()})` }} />
              <span class="t-cap c-ink-2 t-num">
                {k} {k === 'capsule' ? '' : v}
              </span>
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen label="Depth (shadows are off in dark mode; cards separate by colour)">
        <div class="dp-shadows">
          <div class="sh-card dp-shadow" style={{ boxShadow: 'var(--shadow-1)' }}>
            <span class="t-cap">shadow-1 · cards</span>
          </div>
          <div class="sh-card dp-shadow" style={{ boxShadow: 'var(--shadow-2)' }}>
            <span class="t-cap">shadow-2 · sheets, app icon</span>
          </div>
          <div class="dp-glass-stage">
            <span class="sh-map-pill sh-glass t-cap t-cap-strong">Glass · tab bar and map pills only</span>
          </div>
        </div>
      </Specimen>
    </div>
  );
}

function Icons() {
  return (
    <>
      <div class="dp-icons">
        {(Object.keys(ICONS) as IconName[]).map((n) => (
          <div class="dp-icon">
            <Icon name={n} size="tab" />
            <span class="t-cap c-ink-2">{n}</span>
          </div>
        ))}
      </div>
      <p class="t-cap c-ink-2 dp-note t-num">
        Lucide, {iconTokens.stroke} stroke. Sizes: {iconTokens.tab} in the tab bar, {iconTokens.button} in buttons, {iconTokens.row} in rows. One icon per meaning.
      </p>
      <div class="dp-icon-sizes">
        <Icon name="bus" size="tab" />
        <Icon name="bus" size="button" />
        <Icon name="bus" size="row" />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Components                                                           */
/* ------------------------------------------------------------------ */

function TabBarDemo({ tabs, first }: { tabs: Tab[]; first: string }) {
  const [sel, setSel] = useState(first);
  // Drawn as a specimen, not as page navigation: no <nav> landmark, and tabs never leave the page.
  return (
    <div class="dp-tabbar-stage">
      <PreviewContext.Provider value={true}>
        <TabBar tabs={tabs} selected={sel} onSelect={setSel} />
      </PreviewContext.Provider>
    </div>
  );
}

function SheetDemo() {
  const [open, setOpen] = useState(false);
  const [sw, setSw] = useState(true);
  return (
    <>
      <div class="dp-sheet-open">
        <p class="t-sub c-ink-2">Below, a drawing of the sheet. The button opens the real one: focus moves into it, Escape or the grabber closes it, and focus returns to the button.</p>
        <Button variant="secondary" inCard onClick={() => setOpen(true)}>
          Open a Sheet
        </Button>
      </div>
    <div class="dp-sheet-stage">
      {!open && (
        <div class="sh-sheet-layer dp-static" aria-hidden="true">
          <div class="sh-scrim" />
          <div class="sh-sheet">
            <span class="sh-grabber" />
            <p class="t-title sh-sheet__title">Choose a class</p>
            <ul class="sh-list sh-list--flat">
              <li class="sh-row">
                <span class="sh-row__main">
                  <span class="sh-row__title t-strong">10B</span>
                  <span class="sh-row__sub">Form class · Morning register</span>
                </span>
                <Icon name="done" size="button" class="c-accent" />
              </li>
            </ul>
          </div>
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Alerts">
        <SwitchRow title="Alert me 5 minutes before" sub="A notification when the bus is close" checked={sw} onChange={setSw} />
      </Sheet>
    </div>
    </>
  );
}

function Components() {
  const [mark, setMark] = useState<Mark>('L');
  const [seg, setSeg] = useState<'term' | 'year'>('term');
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  const [bareOn, setBareOn] = useState(true);
  const [bareOff, setBareOff] = useState(false);
  const [phone, setPhone] = useState('');
  const phoneId = useUid('dp-phone');
  return (
    <div class="dp-stack">
      <Specimen label="Buttons (Title Case; one primary per screen)">
        <div class="dp-buttons">
          <Button variant="primary" block>
            Save Register
          </Button>
          <Button variant="primary" block inCard>
            Review and Sign
          </Button>
          <Button variant="secondary" block>
            Try Again
          </Button>
          <Button variant="soft" block inCard>
            Add a Child
          </Button>
          <Button variant="apple" block icon="apple">
            Continue with Apple
          </Button>
          <Button variant="google" block icon="google">
            Continue with Google
          </Button>
          <Button variant="primary" block driver>
            Start School Run
          </Button>
          <Button variant="primary" block disabled>
            Save Register (disabled)
          </Button>
          <div class="dp-row">
            <Button variant="primary" pill small icon="send">
              Send a Notice
            </Button>
            <Button variant="text">Mark All Present</Button>
          </div>
        </div>
      </Specimen>
      <Specimen label="Chips and badges (status is always a word, never colour alone)">
        <div class="dp-row dp-wrap">
          <Chip tone="ok" icon="done">
            At school
          </Chip>
          <Chip tone="ok">On time</Chip>
          <Chip tone="warn">Needs attention</Chip>
          <Chip tone="danger">Absent</Chip>
          <Chip tone="neutral">Not handed in</Chip>
          <Chip tone="neutral" small>
            Demo
          </Chip>
          <Badge tone="warn" count={3} label="3 items" />
        </div>
      </Specimen>
      <Specimen label="Avatars and icon tiles (only your own avatar is green)">
        <div class="dp-row">
          <MyAvatar initials="AC" name="Andrea Campbell" />
          <Avatar initials="KC" />
          <Avatar initials="AB" small />
          <IconTile name="time" tone="warn" />
          <IconTile name="verified" />
          <IconTile name="place" />
        </div>
      </Specimen>
      <Specimen label="Segmented control">
        <Segmented
          label="Show marks for"
          value={seg}
          onChange={setSeg}
          options={[
            { value: 'term', label: 'This Term' },
            { value: 'year', label: 'This Year' },
          ]}
        />
      </Specimen>
      <Specimen label="P / L / A register control (arrow keys move; each button is 44 wide)">
        <div class="dp-row">
          <span class="t-body">Chevaughn Dixon</span>
          <RegisterControl name="Chevaughn Dixon" value={mark} onChange={setMark} />
        </div>
      </Specimen>
      <Specimen label="Switch">
        <div class="sh-list">
          <SwitchRow title="Alert me 5 minutes before" sub="A notification when the bus is close" checked={on} onChange={setOn} />
          <SwitchRow title="Show behaviour notes" sub="Off until you turn it on" checked={off} onChange={setOff} />
        </div>
        <div class="dp-row dp-gap-top">
          <Switch checked={bareOn} label="Example switch, starts on" onChange={setBareOn} />
          <Switch checked={bareOff} label="Example switch, starts off" onChange={setBareOff} />
        </div>
      </Specimen>
      <Specimen label="Phone field">
        <label class="sr-only" for={phoneId}>
          Phone number
        </label>
        <PhoneField id={phoneId} value={phone} onInput={setPhone} />
      </Specimen>
      <Specimen label="Lists (grouped, inset hairlines)">
        <div class="dp-stack">
          <List kind="icons" label="Icon rows">
            <Row lead={<IconTile name="time" tone="warn" />} title="Cover Period 4, 10A Spanish" sub="Ms. Morgan is away today" action chevron />
            <Row lead={<IconTile name="calendar" />} title="Form 10 field trip" sub="Tuesday 15 December · Kemar" />
          </List>
          <List kind="people" label="People rows">
            <Row people lead={<Avatar initials="KC" small />} title="Kemar Campbell" sub="Form 10B" chevron />
            <Row people lead={<Avatar initials="AC" small />} title="Aaliyah Campbell" sub="4 Blue" chevron />
          </List>
        </div>
      </Specimen>
      <Specimen label="Stat cards">
        <div class="sh-grid-2">
          <div class="sh-card sh-stat sh-tile">
            <span class="sh-stat__eyebrow t-eyebrow">
              <Icon name="bus" size="row" class="c-accent" />
              Buses
            </span>
            <span class="t-title">2 of 2</span>
            <span class="sh-stat__caption">on time</span>
          </div>
          <div class="sh-card sh-stat sh-tile">
            <span class="sh-stat__eyebrow t-eyebrow">Attendance</span>
            <span class="sh-stat__value-row">
              <Ring value={96} label="Attendance 96%" />
              <span class="t-title">96%</span>
            </span>
            <span class="sh-stat__caption">48 of 50 days this term</span>
          </div>
        </div>
      </Specimen>
      <Specimen label="Tab bars (a real tablist; arrow keys move; hides while the keyboard is open)" wide>
        <TabBarDemo tabs={PARENT_TABS} first="today" />
        <TabBarDemo tabs={TEACHER_TABS} first="register" />
        <TabBarDemo tabs={ADMIN_TABS} first="today" />
        <TabBarDemo tabs={MINISTRY_TABS} first="overview" />
      </Specimen>
      <Specimen label="Sheet (radius 28, grabber, dimmed backdrop)" wide>
        <SheetDemo />
      </Specimen>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* States                                                               */
/* ------------------------------------------------------------------ */

function States() {
  return (
    <div class="dp-stack">
      <Specimen label="Loading (skeleton rows, never a bare dash or zero)">
        <SkeletonList rows={3} label="Loading today" />
      </Specimen>
      <Specimen label="Empty (one icon, one line, one action)">
        <div class="sh-card">
          <EmptyState line="No children are linked to your account yet." action="How Linking Works" />
        </div>
      </Specimen>
      <Specimen label="Error (a plain reason and Try Again)">
        <div class="sh-card">
          <ErrorState reason="Could not load today. Check your connection and try again." />
        </div>
      </Specimen>
      <Specimen label="Offline (the last saved copy, with its time)">
        <OfflineBanner savedAt="7:44 am" />
      </Specimen>
      <Specimen label="Success (a short toast)">
        <Toast inline>Register saved. 2 parents will be told.</Toast>
      </Specimen>
    </div>
  );
}

function StateTable() {
  return (
    <div class="dp-scroll-x" tabIndex={0} role="region" aria-label="Wording for every state">
      <table class="sh-table dp-table dp-table--states">
        <caption class="sr-only">Wording for every state, screen by screen</caption>
        <thead>
          <tr>
            <th scope="col">Screen</th>
            <th scope="col">Loading</th>
            <th scope="col">Empty</th>
            <th scope="col">Error</th>
            <th scope="col">Offline</th>
            <th scope="col">Success</th>
          </tr>
        </thead>
        <tbody>
          {STATE_COPY.map((r) => (
            <tr>
              <th scope="row" class="t-cap t-cap-strong">
                {r.screen}
              </th>
              <td class="t-cap">{r.loading}</td>
              <td class="t-cap">{r.empty}</td>
              <td class="t-cap">{r.error}</td>
              <td class="t-cap">{r.offline}</td>
              <td class="t-cap">{r.success}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Charts                                                               */
/* ------------------------------------------------------------------ */

function ChartCard({ title, summary, children, table }: { title: string; summary: string; children: ComponentChildren; table: ComponentChildren }) {
  return (
    <figure class="sh-card dp-chart">
      <figcaption>
        <span class="t-eyebrow">{title}</span>
        <span class="t-sub dp-chart__summary">{summary}</span>
      </figcaption>
      <div class="dp-chart__plot">{children}</div>
      <details class="sh-details">
        <summary>View as table</summary>
        {table}
      </details>
    </figure>
  );
}

function Charts() {
  const c = childDetail();
  const a = adminToday();
  const todayIndex = a.attendance.week.findIndex((d) => d.today);
  return (
    <div class="dp-charts">
      <ChartCard
        title="Ring"
        summary={`Attendance ${c.attendance.percent}%: ${c.attendance.caption}.`}
        table={<ChartTable caption="Attendance this term" rows={[{ label: 'Days present', value: c.attendance.percent }, { label: 'Days absent', value: 100 - c.attendance.percent }]} />}
      >
        <div class="sh-stat__value-row">
          <Ring value={c.attendance.percent} label={`Attendance ${c.attendance.percent}%, ${c.attendance.caption}`} />
          <span class="t-title">{c.attendance.percent}%</span>
        </div>
      </ChartCard>
      <ChartCard
        title="Line"
        summary={`Average ${c.average.value}%: ${c.average.caption}. The line need not start at zero.`}
        table={<ChartTable caption="Average by test this term" rows={c.average.series} />}
      >
        <LineChart data={c.average.series} height={chartTokens.barHeight} label={`Average by test: ${c.average.series.map((d) => `${d.label} ${d.value}%`).join(', ')}`} />
      </ChartCard>
      <ChartCard
        title="Bars"
        summary={`Attendance this week, today ${a.attendance.percent}%. Bars start at zero.`}
        table={<ChartTable caption="Attendance this week" rows={a.attendance.week.map((d) => ({ label: d.label, value: d.value }))} />}
      >
        <BarChart
          data={a.attendance.week.map((d) => ({ label: d.label, value: d.value }))}
          highlight={todayIndex}
          label={`Attendance this week: ${a.attendance.week.map((d) => `${d.label} ${Math.round(d.value)}%`).join(', ')}`}
        />
      </ChartCard>
      <ChartCard
        title="Progress"
        summary={`Subject averages: ${c.subjectsShown.map((s) => `${s.name} ${s.mark}%`).join(', ')}. Warn colour below the GUESS threshold.`}
        table={<ChartTable caption="Subject averages" rows={c.subjectsShown.map((s) => ({ label: s.name, value: s.mark }))} />}
      >
        <div class="dp-stack dp-stack--tight">
          {c.subjectsShown.map((s) => (
            <div>
              <p class="t-cap c-ink-2">
                {s.name} · {s.mark}%
              </p>
              <Progress value={s.mark} warn={s.needsAttention} label={`${s.name} ${s.mark}%`} />
            </div>
          ))}
        </div>
      </ChartCard>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Screens beside their mockups                                         */
/* ------------------------------------------------------------------ */

function ScreenCompare({ id, onNotYet }: { id: ScreenId; onNotYet: (what: string) => void }) {
  const entry = SCREENS[id];
  const C = entry.Component;
  const diffs = DIFFERENCES[id];
  const mock = entry.mockup ? mockupUrl(entry.mockup) : undefined;
  // Sign In has the intro (owner's request, 11 December 2026): replay it in both phones.
  const hasIntro = id === 'signin';
  const [replays, setReplays] = useState(0);
  return (
    <article class="dp-compare" aria-labelledby={`cmp-${id}`}>
      <h3 class="t-body t-strong" id={`cmp-${id}`}>
        {entry.title}
      </h3>
      {hasIntro && (
        <div class="dp-replay">
          <Button variant="secondary" icon="retry" onClick={() => setReplays((n) => n + 1)}>
            Play Intro
          </Button>
        </div>
      )}
      <div class="dp-phones">
        {mock && (
          <figure class="dp-phone-fig">
            <figcaption class="t-cap t-cap-strong c-ink-2">Approved mockup</figcaption>
            <img class="dp-phone" src={mock} width={size.previewWidth} height={size.previewHeight} alt={`Approved mockup: ${entry.title}`} />
          </figure>
        )}
        {THEMES.map((t) => (
          <figure class="dp-phone-fig">
            <figcaption class="t-cap t-cap-strong c-ink-2">Rebuilt, {themeName(t).toLowerCase()}</figcaption>
            <div class="dp-phone" data-theme={t}>
              <PreviewContext.Provider value={true}>
                <Device preview chrome label={`${entry.title}, ${themeName(t).toLowerCase()}`}>
                  {hasIntro && replays > 0 ? <SignIn key={replays} intro="play" onNotYet={onNotYet} /> : <C onNotYet={onNotYet} />}
                </Device>
              </PreviewContext.Provider>
            </div>
          </figure>
        ))}
      </div>
      {diffs && (
        <>
          <p class="t-sub t-strong dp-diff-title">{mock ? 'Differences from the mockup' : 'Notes'}</p>
          <ul class="dp-list t-sub">
            {diffs.map((d) => (
              <li>{d}</li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */

const SECTIONS = [
  ['about', 'About this page'],
  ['colours', 'Colours'],
  ['type', 'Type'],
  ['space', 'Spacing, radii, depth'],
  ['icons', 'Icons'],
  ['components', 'Components'],
  ['states', 'States'],
  ['charts', 'Charts'],
  ['screens', 'Screens and mockups'],
  ['ministry', 'Ministry viewer'],
  ['owner', 'For you to decide'],
] as const;

export default function DesignPage() {
  const [toast, setToast] = useState<string | null>(null);
  const onNotYet = (what: string) => {
    setToast(`${what} is not built yet. Stage 0 shows the design only.`);
    setTimeout(() => setToast(null), 3200);
  };
  const mockupIds = (Object.keys(SCREENS) as ScreenId[]).filter((id) => SCREENS[id].group === 'mockup' || id === 'signin-email');
  const ministryIds = (Object.keys(SCREENS) as ScreenId[]).filter((id) => id.startsWith('ministry-'));
  return (
    <main id="main" class="dp-page" tabIndex={-1}>
      <header class="dp-head">
        <p class="t-eyebrow">ScholarHelm JA · Stage 0</p>
        <h1 class="t-display">Design system</h1>
        <p class="t-sub c-ink-2 dp-intro">Every token, component and state, in light and dark, and the six approved mockups rebuilt beside the originals. Demo data only.</p>
        <nav class="dp-toc" aria-label="On this page">
          {SECTIONS.map(([id, label]) => (
            <button type="button" class="sh-btn sh-btn--text sh-btn--small" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              {label}
            </button>
          ))}
        </nav>
      </header>

      <Section id="about" title="About this page">
        <div class="dp-about">
          <div class="sh-card">
            <p class="t-body t-strong">{STACK_NOTE.choice}, and why</p>
            {STACK_NOTE.why.map((w) => (
              <p class="t-sub dp-gap-top">{w}</p>
            ))}
            <p class="t-body t-strong dp-gap-top">Web or native</p>
            <p class="t-sub dp-gap-top">{STACK_NOTE.platform}</p>
          </div>
          <div class="sh-card">
            <p class="t-body t-strong">Real, simulated or not available</p>
            <table class="sh-table dp-table">
              <caption class="sr-only">What is real in this build</caption>
              <tbody>
                {HONESTY.map((h) => (
                  <tr>
                    <th scope="row" class="t-cap t-cap-strong">
                      {h.what}
                    </th>
                    <td class="t-cap">
                      <Chip tone={h.status === 'REAL' ? 'ok' : h.status === 'SIMULATED' ? 'warn' : 'neutral'} small>
                        {h.status}
                      </Chip>
                    </td>
                    <td class="t-cap c-ink-2">{h.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      <Section id="colours" title="Colours" intro="Each colour with its contrast ratio, worked out from the tokens file as this page loads.">
        <Pair>{(t) => <Colours t={t} />}</Pair>
      </Section>

      <Section id="type" title="Type" intro="Five sizes and nothing else. System fonts only; sizes in rem so text size settings work.">
        <Pair>{() => <TypeScale />}</Pair>
      </Section>

      <Section id="space" title="Spacing, radii, depth">
        <Pair>{() => <SpaceRadiiShadows />}</Pair>
      </Section>

      <Section id="icons" title="Icons" intro="Every icon the app uses.">
        <Pair>{() => <Icons />}</Pair>
      </Section>

      <Section id="components" title="Components" intro="The real components, working: press them, use the arrow keys, open the sheet.">
        <Pair>{() => <Components />}</Pair>
      </Section>

      <Section id="states" title="States" intro="Loading, empty, error, offline and success, and the wording each screen will use.">
        <Pair>{() => <States />}</Pair>
        <StateTable />
      </Section>

      <Section id="charts" title="Charts" intro="Ring, line, bars and progress. Each has a plain summary, a screen-reader label and a table. Hover a line or bar for its value.">
        <Pair>{() => <Charts />}</Pair>
      </Section>

      <Section id="screens" title="Screens and mockups" intro="Each approved mockup, then the rebuilt screen in light and dark at 390×844. The screens work: tap the charts, the class pill, the register and the bus sheet.">
        {mockupIds.map((id) => (
          <ScreenCompare id={id} onNotYet={onNotYet} />
        ))}
      </Section>

      <Section
        id="ministry"
        title="Ministry viewer (proposal)"
        intro="Part 6.1 asks to see these screens here first. Totals only, invented demo schools only, labelled “Demo figures”. Nothing here says the Ministry uses or approves ScholarHelm. Built in Stage 5 only if you say yes."
      >
        {ministryIds.map((id) => (
          <ScreenCompare id={id} onNotYet={onNotYet} />
        ))}
      </Section>

      <Section id="owner" title="For you to decide">
        <ul class="dp-list t-sub sh-card">
          {OWNER_ITEMS.map((o) => (
            <li>{o}</li>
          ))}
        </ul>
      </Section>

      {toast && (
        <div class="dp-toast">
          <Toast inline icon="time">
            {toast}
          </Toast>
        </div>
      )}
    </main>
  );
}
