/**
 * ScholarHelm JA design tokens (v11, Part 2).
 *
 * This is the ONE tokens file. Every colour, size, radius, shadow and timing
 * used by a component comes from here:
 *  - TypeScript code imports `tokens` (or the helpers below);
 *  - CSS uses the custom properties that `tokensToCss()` writes. Vite serves
 *    them as the virtual module "virtual:tokens.css" (see vite.config.ts), so
 *    there is no second, hand-kept copy.
 *
 * Values marked ADDED are not in the v11 prompt. They were needed to build
 * the mockups (map colours, the glass material, the sheet backdrop, the toast,
 * third-party brand marks). Values marked GUESS are working defaults for the
 * owner to confirm.
 */

export type Theme = 'light' | 'dark';

type ColourSet = {
  page: string;
  card: string;
  fill: string;
  line: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentPress: string;
  accentTint: string;
  onAccent: string;
  warn: string;
  warnTint: string;
  danger: string;
  dangerTint: string;
  /** ADDED: the floating "glass" material (tab bar, map pills). 88% opacity, inside the 86–90% range. */
  material: string;
  /** ADDED: solid fallback for the material (reduced transparency, no backdrop-filter). */
  materialSolid: string;
  /** ADDED: the dimmed backdrop behind a bottom sheet. */
  scrim: string;
  /** ADDED: the short success toast. */
  toast: string;
  onToast: string;
  /** ADDED: the sheet grabber. */
  grabber: string;
  /** ADDED: the map (light values from Part 4; dark values are a GUESS). */
  mapLand: string;
  mapWater: string;
  mapRoad: string;
  mapPark: string;
  /** ADDED: the soft halo around the live bus marker. */
  mapHalo: string;
  /** ADDED: the school pin on the map (near-black capsule, as in mockup 04). */
  schoolMarker: string;
  onSchoolMarker: string;
  /** ADDED: skeleton shimmer highlight. */
  shimmer: string;
  /** ADDED: the switch track when off. Chosen for 3:1 against the card (WCAG 1.4.11). */
  switchOff: string;
  /** ADDED: Apple's "Continue with Apple" button. Black in light mode; white in dark mode (Apple's guideline for dark backgrounds). */
  apple: string;
  onApple: string;
};

const light: ColourSet = {
  page: '#F5F5F3',
  card: '#FFFFFF',
  fill: '#F0F1EF',
  line: '#E6E8E6',
  ink: '#0F1412',
  ink2: '#5B625E',
  ink3: '#6B716D',
  accent: '#0F6B45',
  accentPress: '#0B5C3B',
  accentTint: '#E7F1EB',
  onAccent: '#FFFFFF',
  warn: '#9A5200',
  warnTint: '#FFF3E2',
  danger: '#B3261E',
  dangerTint: '#FDECEA',
  material: 'rgba(255, 255, 255, 0.88)',
  materialSolid: '#FFFFFF',
  scrim: 'rgba(15, 20, 18, 0.32)',
  toast: '#0F1412',
  onToast: '#FFFFFF',
  grabber: '#D9DCD9',
  mapLand: '#EDEFEA',
  mapWater: '#DCE6E8',
  mapRoad: '#FFFFFF',
  mapPark: '#E1EADF',
  mapHalo: 'rgba(15, 107, 69, 0.12)',
  schoolMarker: '#0F1412',
  onSchoolMarker: '#FFFFFF',
  shimmer: 'rgba(255, 255, 255, 0.6)',
  switchOff: '#8F9591',
  apple: '#000000',
  onApple: '#FFFFFF',
};

const dark: ColourSet = {
  page: '#0B0D0C',
  card: '#161A18',
  fill: '#222725',
  line: '#2C322F',
  ink: '#F3F5F4',
  ink2: '#A3AAA6',
  ink3: '#8E9591',
  accent: '#3FBF83',
  accentPress: '#36A873',
  accentTint: '#16322A',
  onAccent: '#0B0D0C',
  warn: '#F0B45C',
  warnTint: '#33270F',
  danger: '#FF8A80',
  dangerTint: '#3A1715',
  material: 'rgba(22, 26, 24, 0.88)',
  materialSolid: '#161A18',
  scrim: 'rgba(0, 0, 0, 0.55)',
  toast: '#2C322F',
  onToast: '#F3F5F4',
  grabber: '#3A413D',
  mapLand: '#141816',
  mapWater: '#13212A',
  mapRoad: '#232926',
  mapPark: '#16241C',
  mapHalo: 'rgba(63, 191, 131, 0.16)',
  schoolMarker: '#F3F5F4',
  onSchoolMarker: '#0B0D0C',
  shimmer: 'rgba(255, 255, 255, 0.06)',
  switchOff: '#656B68',
  apple: '#FFFFFF',
  onApple: '#000000',
};

/** Third-party brand marks. Used only inside those marks, never in the interface. */
export const brand = {
  /** The four colours of Google's "G" mark. Kept exactly; the mark is never recoloured. */
  googleBlue: '#4285F4',
  googleGreen: '#34A853',
  googleYellow: '#FBBC05',
  googleRed: '#EA4335',
} as const;

/** 2.2 TYPE: five sizes and nothing else. rem, so browser text size and zoom work. */
export const type = {
  family:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  display: { size: 32, line: 38, weight: 700, tracking: -0.6 },
  title: { size: 22, line: 28, weight: 650, tracking: -0.35 },
  body: { size: 17, line: 22, weight: 400, strong: 600, tracking: -0.2 },
  sub: { size: 15, line: 20, weight: 400, tracking: -0.1 },
  cap: { size: 12, line: 16, weight: 400, strong: 600, tracking: 0 },
  /** The uppercase eyebrow: cap, 600, 0.06 em tracking. */
  eyebrowTracking: 0.06,
} as const;

/** 2.3 SPACING: 4-point base, 8-point rhythm. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 32, 8: 40 } as const;

/** Layout measures (Part 2.3, 2.4, 2.7, 2.9, mockups). */
export const size = {
  margin: 20,
  cardPad: 18,
  cardPadTight: 16,
  cardGap: 12,
  sectionGap: 24,
  sectionGapLarge: 32,
  row: 44,
  rowPeople: 56,
  rowAction: 62,
  target: 44,
  targetGate: 56,
  button: 52,
  buttonInCard: 48,
  buttonDriver: 64,
  pill: 36,
  field: 56,
  chip: 26,
  tabbar: 62,
  tabbarSide: 12,
  tabbarBottom: 26,
  avatar: 40,
  avatarSmall: 36,
  iconTile: 34,
  appIcon: 76,
  grabberW: 36,
  grabberH: 5,
  switchW: 51,
  switchH: 31,
  segmentH: 39,
  segmentThumbW: 40,
  progress: 4,
  hairline: 1,
  focusRing: 2,
  /** Longest line for screen titles and their sub line (the mockups wrap "Sign in to / ScholarHelm" and "Good morning, / Andrea"). */
  measure: 320,
  column: 720,
  columnWide: 1080,
  /** ADDED for the device preview frame only (iPhone 390×844 safe areas). Never used by the real app. */
  previewSafeTop: 47,
  previewSafeBottom: 34,
  previewWidth: 390,
  previewHeight: 844,
} as const;

/** 2.6 ICONS: Lucide, 1.75 px stroke. */
export const icon = { stroke: 1.75, tab: 24, button: 22, row: 18 } as const;

/** 2.4 SHAPE */
export const radius = { small: 10, button: 14, card: 20, sheet: 28, appIcon: 18, capsule: 999 } as const;

/** 2.5 DEPTH */
export const shadow = {
  1: '0 1px 2px rgba(15, 20, 18, 0.04), 0 2px 8px rgba(15, 20, 18, 0.04)',
  2: '0 6px 24px rgba(15, 20, 18, 0.10), 0 1px 2px rgba(15, 20, 18, 0.06)',
  blur: 'blur(20px) saturate(160%)',
} as const;

/**
 * ADDED (owner's request, 11 December 2026): the Sign In background and the intro.
 * When the app opens, the logo appears in the middle as an app icon, then grows into
 * the background and fades. It ends whole, as the largest square that fits the
 * screen, faded so every line of text stays at 4.5:1 or more (measured by
 * scripts/a11y.mjs). A heavily blurred copy of its colours fills the space around it.
 * The image file is used exactly as it is; size, fade and softening are on screen only.
 */
export const backdrop = {
  /** A touch of softening to hide the enlargement (the stand-in file is only 152 pixels wide). */
  logoBlur: 2,
  /**
   * How far in from each edge the logo fades out (percent of its width), so it melts
   * into the fill around it instead of ending in a hard-edged square.
   */
  logoFeather: 20,
  /**
   * The fill: the same logo, enlarged to cover the whole screen and heavily blurred,
   * so the space above and below the logo carries on its colours (the sky above, the
   * green banner below). Zoomed so the blur never shows a pale edge.
   */
  washBlur: 30,
  washZoom: 1.3,
  /**
   * How strongly each layer shows over the page colour, per mode (measured by
   * scripts/a11y.mjs). In light mode the fill takes only the logo's colours and keeps
   * the page's brightness ("color" blending), so it adds colour without darkening the text.
   */
  strength: {
    light: { logo: 0.1, wash: 0.4, washBlend: 'color' },
    dark: { logo: 0.11, wash: 0.12, washBlend: 'normal' },
  },
  /**
   * The intro when the app opens, in the way Apple animates: springs instead of fixed
   * curves (response = seconds for one swing, damping 1 = no bounce), a short beat,
   * then the content settling in piece by piece. Phones that ask for less motion get
   * a short fade instead.
   */
  intro: {
    /** The logo's size while it is an icon in the middle of the screen (points). */
    logoSize: 120,
    /** The icon arrives: a little small and soft, then springs to size with a slight overshoot. */
    appear: { response: 0.5, damping: 0.78, fromScale: 0.82, fromBlur: 10 },
    /** A short beat with the icon in the middle (milliseconds). */
    hold: 250,
    /** The icon grows into the background and fades, with no bounce, like an app opening. */
    grow: { response: 0.7, damping: 1 },
    /** The content rises a little, sharpens and fades in, one piece after another. */
    content: { response: 0.55, damping: 0.86, shift: 12, fromBlur: 6, stagger: 45, startAt: 0.4 },
  },
} as const;

/** 2.9 CHARTS */
export const chart = {
  lineStroke: 2.25,
  fadeTop: 0.18,
  fadeBottom: 0,
  ringStroke: 5,
  ringSize: 40,
  lineWidth: 120,
  lineHeight: 30,
  lineDot: 10,
  barRadius: 8,
  barWidth: 32,
  barGap: 8,
  barHeight: 60,
} as const;

/** 2.10 MOTION */
export const motion = {
  standard: 350,
  snappy: 250,
  screen: 200,
  reduced: 150,
  pulse: 1400,
  screenShift: 8,
  press: 0.97,
  /** A spring-like curve with a slight overshoot. */
  spring: 'cubic-bezier(0.32, 1.25, 0.55, 1)',
  ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
  /** Slow in and slow out, for the intro's logo growing into the background. */
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
} as const;

/** GUESS defaults (each becomes an admin setting in Stage 2). */
export const guess = {
  /** A subject mark below this shows "Needs attention" and a warn progress bar. */
  needsAttentionBelow: 65,
  /** A bus within this many minutes of its timetable counts as "On time". */
  busOnTimeMinutes: 5,
  /** Ministry viewer: any figure from fewer than this many children shows as "fewer than 5" (Part 6.1, attorney to confirm). */
  suppressBelow: 5,
  /** Ministry viewer: "chronic absence" means attendance below this percentage this term. Not given in the prompt. */
  chronicBelowPercent: 90,
} as const;

export const tokens = { light, dark, brand, type, space, size, icon, radius, shadow, backdrop, chart, motion, guess } as const;

export const colours: Record<Theme, ColourSet> = { light, dark };

/* ------------------------------------------------------------------ */
/* CSS generation                                                       */
/* ------------------------------------------------------------------ */

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([a-z])([0-9])/g, '$1-$2').toLowerCase();
const px = (n: number) => `${n}px`;
const rem = (n: number) => `${n / 16}rem`;
const em = (pxTracking: number, fontSize: number) => `${+(pxTracking / fontSize).toFixed(5)}em`;

function colourVars(set: ColourSet): string {
  const theme: Theme = set === light ? 'light' : 'dark';
  const b = backdrop.strength[theme];
  return [
    ...Object.entries(set).map(([k, v]) => `  --c-${kebab(k)}: ${v};`),
    `  --backdrop-logo-strength: ${b.logo}; --backdrop-wash-strength: ${b.wash}; --backdrop-wash-blend: ${b.washBlend};`,
  ].join('\n');
}

/** Returns the full tokens stylesheet. Served to the app as "virtual:tokens.css". */
export function tokensToCss(): string {
  const lines: string[] = [];
  const t = type;
  const fixed = [
    `  --font: ${t.family};`,
    `  --t-display-size: ${rem(t.display.size)}; --t-display-line: ${rem(t.display.line)}; --t-display-weight: ${t.display.weight}; --t-display-tracking: ${em(t.display.tracking, t.display.size)};`,
    `  --t-title-size: ${rem(t.title.size)}; --t-title-line: ${rem(t.title.line)}; --t-title-weight: ${t.title.weight}; --t-title-tracking: ${em(t.title.tracking, t.title.size)};`,
    `  --t-body-size: ${rem(t.body.size)}; --t-body-line: ${rem(t.body.line)}; --t-body-weight: ${t.body.weight}; --t-body-strong: ${t.body.strong}; --t-body-tracking: ${em(t.body.tracking, t.body.size)};`,
    `  --t-sub-size: ${rem(t.sub.size)}; --t-sub-line: ${rem(t.sub.line)}; --t-sub-weight: ${t.sub.weight}; --t-sub-tracking: ${em(t.sub.tracking, t.sub.size)};`,
    `  --t-cap-size: ${rem(t.cap.size)}; --t-cap-line: ${rem(t.cap.line)}; --t-cap-weight: ${t.cap.weight}; --t-cap-strong: ${t.cap.strong};`,
    `  --t-eyebrow-tracking: ${t.eyebrowTracking}em;`,
    ...Object.entries(space).map(([k, v]) => `  --s-${k}: ${px(v)};`),
    ...Object.entries(size).map(([k, v]) => `  --z-${kebab(k)}: ${px(v)};`),
    ...Object.entries(radius).map(([k, v]) => `  --r-${kebab(k)}: ${px(v)};`),
    `  --shadow-1: ${shadow[1]};`,
    `  --shadow-2: ${shadow[2]};`,
    `  --material-blur: ${shadow.blur};`,
    `  --icon-stroke: ${icon.stroke}; --icon-tab: ${px(icon.tab)}; --icon-button: ${px(icon.button)}; --icon-row: ${px(icon.row)};`,
    ...Object.entries(chart).map(([k, v]) => `  --chart-${kebab(k)}: ${typeof v === 'number' && k !== 'fadeTop' && k !== 'fadeBottom' && k !== 'lineStroke' && k !== 'ringStroke' ? px(v) : v};`),
    `  --m-standard: ${motion.standard}ms; --m-snappy: ${motion.snappy}ms; --m-screen: ${motion.screen}ms; --m-reduced: ${motion.reduced}ms; --m-pulse: ${motion.pulse}ms;`,
    `  --m-shift: ${px(motion.screenShift)}; --m-press: ${motion.press};`,
    `  --m-spring: ${motion.spring}; --m-ease: ${motion.ease};`,
    ...Object.entries(brand).map(([k, v]) => `  --brand-${kebab(k)}: ${v};`),
    `  --backdrop-logo-blur: ${px(backdrop.logoBlur)}; --backdrop-logo-feather: ${backdrop.logoFeather}%;`,
    `  --backdrop-wash-blur: ${px(backdrop.washBlur)}; --backdrop-wash-zoom: ${backdrop.washZoom};`,
    `  --safe-top: env(safe-area-inset-top, 0px);`,
    `  --safe-bottom: env(safe-area-inset-bottom, 0px);`,
  ];
  lines.push(`/* Generated from src/design/tokens.ts. Do not edit by hand. */`);
  lines.push(`:root {\n${fixed.join('\n')}\n}`);
  lines.push(`:root, [data-theme='light'] {\n  color-scheme: light;\n${colourVars(light)}\n}`);
  lines.push(`[data-theme='dark'] {\n  color-scheme: dark;\n${colourVars(dark)}\n  --shadow-1: none;\n  --shadow-2: none;\n}`);
  lines.push(
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light']) {\n  color-scheme: dark;\n${colourVars(dark)}\n  --shadow-1: none;\n  --shadow-2: none;\n  }\n}`,
  );
  lines.push(
    `@media (prefers-reduced-motion: reduce) {\n  :root { --m-standard: ${motion.reduced}ms; --m-snappy: ${motion.reduced}ms; --m-screen: ${motion.reduced}ms; --m-shift: 0px; --m-press: 1; --m-spring: ${motion.ease}; }\n}`,
  );
  return lines.join('\n\n') + '\n';
}

/* ------------------------------------------------------------------ */
/* Contrast (WCAG 2.x relative luminance)                               */
/* ------------------------------------------------------------------ */

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every text-on-surface pair the app uses, per theme. Used by the design page and the contrast test. */
export const textPairs: Array<{ fg: keyof ColourSet; bg: keyof ColourSet; use: string }> = [
  { fg: 'ink', bg: 'page', use: 'Titles and body on the page' },
  { fg: 'ink', bg: 'card', use: 'Titles and body on cards' },
  { fg: 'ink2', bg: 'page', use: 'Sub lines on the page' },
  { fg: 'ink2', bg: 'card', use: 'Sub lines on cards' },
  { fg: 'ink2', bg: 'fill', use: 'Avatar initials, neutral chips' },
  { fg: 'ink3', bg: 'card', use: 'Captions, chevrons, inactive tabs' },
  { fg: 'ink3', bg: 'page', use: 'Captions on the page' },
  { fg: 'accent', bg: 'card', use: 'Text buttons and links on cards' },
  { fg: 'accent', bg: 'page', use: 'Text buttons and links on the page' },
  { fg: 'onAccent', bg: 'accent', use: 'Primary button label' },
  { fg: 'accent', bg: 'accentTint', use: '"ok" chips, soft buttons' },
  { fg: 'warn', bg: 'warnTint', use: '"warn" chips' },
  { fg: 'warn', bg: 'card', use: 'Warn text and icons on cards' },
  { fg: 'warn', bg: 'page', use: 'Register counts on the page ("1 late")' },
  { fg: 'danger', bg: 'dangerTint', use: '"danger" chips' },
  { fg: 'danger', bg: 'card', use: 'Danger text on cards' },
  { fg: 'danger', bg: 'page', use: 'Register counts on the page ("1 absent")' },
  { fg: 'ink2', bg: 'accentTint', use: 'Chart labels beside tint bars' },
  { fg: 'onToast', bg: 'toast', use: 'Toast' },
  { fg: 'onSchoolMarker', bg: 'schoolMarker', use: 'School pin on the map' },
  { fg: 'onApple', bg: 'apple', use: '"Continue with Apple"' },
];

/** Non-text pairs that must reach 3:1 (WCAG 1.4.11): controls and the parts that show their state. */
export const uiPairs: Array<{ fg: keyof ColourSet; bg: keyof ColourSet; use: string }> = [
  { fg: 'accent', bg: 'page', use: 'Focus ring on the page' },
  { fg: 'accent', bg: 'card', use: 'Focus ring, selected tab, switch on, progress bar' },
  { fg: 'switchOff', bg: 'card', use: 'Switch track when off' },
  { fg: 'warn', bg: 'warnTint', use: '"Late" outline in the register' },
  { fg: 'danger', bg: 'dangerTint', use: '"Absent" outline in the register' },
  { fg: 'accent', bg: 'fill', use: '"Present" segment on its track' },
  { fg: 'ink3', bg: 'card', use: 'Inactive tab icons' },
];
