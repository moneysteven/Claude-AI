// Meet Conroy · inline stroke icons (24px grid, 2px round stroke, currentColor). No emoji; no brand logos except below.
// The exception, Welcome's "How did you hear about us?" list (docs/CHANGES-2026-12-26.md): brand-x, google, linkedin,
// instagram, facebook, youtube and reddit ARE simplified line redraws of those companies' trademarked logos, drawn in
// this stroke and recoloured with the app's accent. Those brands' guidelines do not allow a logo to be redrawn, altered
// or recoloured, so these are for the preview only (they show the owner which row is which, next to the written name).
// The real app must not copy them: it uses each brand's own official one-colour glyph exactly as its guidelines allow,
// or neutral icons (review P5).
// icon('download')                       → decorative <svg aria-hidden="true">
// icon('download', { size: 20 })          → width/height 20
// icon('close', { label: 'Close' })       → role="img" with a <title> (prefer aria-label on the BUTTON instead)
// Tab icons ('home','conroy','create','library','tools') carry a .i-fill shape that the active tab fades in.
const P = {
  home: '<path class="i-fill" d="M5.5 9.5 12 4.2l6.5 5.3v10a1 1 0 0 1-1 1H14v-6h-4v6H6.5a1 1 0 0 1-1-1Z" fill="currentColor" fill-opacity=".22" stroke="none"/><path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v10.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9"/>',
  conroy: '<path class="i-fill" d="M9 3.5h6c3.6 0 5.5 1.9 5.5 5.5v2.5c0 3.6-1.9 5.5-5.5 5.5H9.5l-3.9 3.2c-.5.4-1.2 0-1.1-.6l.6-3.2C3.9 15.3 3.5 13.7 3.5 11.5V9c0-3.6 1.9-5.5 5.5-5.5Z" fill="currentColor" fill-opacity=".22" stroke="none"/><path d="M9 3.5h6c3.6 0 5.5 1.9 5.5 5.5v2.5c0 3.6-1.9 5.5-5.5 5.5H9.5l-3.9 3.2c-.5.4-1.2 0-1.1-.6l.6-3.2C3.9 15.3 3.5 13.7 3.5 11.5V9c0-3.6 1.9-5.5 5.5-5.5Z"/><path d="M12 7.2c.3 1.6 1.1 2.4 2.7 2.7-1.6.3-2.4 1.1-2.7 2.7-.3-1.6-1.1-2.4-2.7-2.7 1.6-.3 2.4-1.1 2.7-2.7Z" fill="currentColor" stroke-width="1.2"/>',
  create: '<path class="i-fill" d="M11 4c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" fill="currentColor" fill-opacity=".22" stroke="none"/><path d="M11 4c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/><path d="M19 3v4M17 5h4"/>',
  library: '<rect class="i-fill" x="3.5" y="7.5" width="13" height="13" rx="2.5" fill="currentColor" fill-opacity=".22" stroke="none"/><rect x="3.5" y="7.5" width="13" height="13" rx="2.5"/><path d="M7.5 3.5H18a2.5 2.5 0 0 1 2.5 2.5v10.5"/>',
  tools: '<rect class="i-fill" x="3" y="7.5" width="18" height="12.5" rx="2.5" fill="currentColor" fill-opacity=".22" stroke="none"/><rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><path d="M3 13h18"/><path d="M10 13v2h4v-2"/>',
  // Run my business: the same briefcase as its sidebar link (index.html), so Home and the sidebar show one picture for it
  briefcase: '<rect x="3.5" y="7" width="17" height="12.5" rx="2"/><path d="M9 7V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3.5 12.5h17"/>',
  sparkle: '<path d="M11 4c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/><path d="M19 3v4M17 5h4"/>',
  chat: '<path d="M9 3.5h6c3.6 0 5.5 1.9 5.5 5.5v2.5c0 3.6-1.9 5.5-5.5 5.5H9.5l-3.9 3.2c-.5.4-1.2 0-1.1-.6l.6-3.2C3.9 15.3 3.5 13.7 3.5 11.5V9c0-3.6 1.9-5.5 5.5-5.5Z"/>',
  download: '<path d="M12 3.5v11"/><path d="m7.5 10 4.5 4.5 4.5-4.5"/><path d="M4 14.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-3.5"/>',
  share: '<path d="M12 14.5v-11"/><path d="M7.5 8 12 3.5 16.5 8"/><path d="M8 11H6.5A2.5 2.5 0 0 0 4 13.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-4.5a2.5 2.5 0 0 0-2.5-2.5H16"/>',
  check: '<path d="M5 12.5l5 5 9-10"/>',
  'check-circle': '<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.3 2.6 2.6 5-5.4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2"/>',
  shield: '<path d="M12 3 5 5.8v5.4c0 4.3 2.9 8 7 9.3 4.1-1.3 7-5 7-9.3V5.8Z"/><path d="m9 12 2 2 4-4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
  send: '<path d="M12 19.5v-15"/><path d="m5.5 11 6.5-6.5 6.5 6.5"/>',
  play: '<path d="M8 5.6v12.8a1 1 0 0 0 1.5.9l10.2-6.4a1 1 0 0 0 0-1.7L9.5 4.7A1 1 0 0 0 8 5.6Z"/>',
  pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
  file: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9Z"/><path d="M14 3.5V9h5.5"/>',
  pdf: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9Z"/><path d="M14 3.5V9h5.5"/><path d="M8 13.5h8M8 16.5h5"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.75"/><path d="m20.5 15-4.5-4.5-9 9"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3"/>',
  cube: '<path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3Z"/><path d="M4 7.3l8 4.5 8-4.5"/><path d="M12 11.8v9.4"/>',
  clip: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="M8.6 7.9 20 16.5M8.6 16.1 20 7.5"/>',
  note: '<path d="M6.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v9.5l-6 6H6.5A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5Z"/><path d="M13 20.5v-4.5a1.5 1.5 0 0 1 1.5-1.5H19"/><path d="M8.5 8h7M8.5 11.5h4"/>',
  receipt: '<path d="M5.5 3.5h13v17l-2.6-1.6-2.6 1.6-2.6-1.6-2.6 1.6-2.6-1.6Z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
  card: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><circle cx="8" cy="10.5" r="2"/><path d="M5.5 15.5c.6-1.2 1.5-1.8 2.5-1.8s1.9.6 2.5 1.8"/><path d="M14 10h4.5M14 13.5h3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.3-5.5 6.5-5.5s5.7 2.1 6.5 5.5"/><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4"/><path d="M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1-3.9 4.1-6.2 8-6.2s7 2.3 8 6.2"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.5"/><path d="M14 14h2.5v2.5H14ZM18 18h2.5v2.5H18ZM14 20.5h1M20.5 14v1.5"/>',
  chart: '<path d="M4 20.5h16"/><rect x="5.5" y="11" width="3" height="6.5" rx="1"/><rect x="10.5" y="6" width="3" height="11.5" rx="1"/><rect x="15.5" y="13" width="3" height="4.5" rx="1"/>',
  pulse: '<path d="M3 12.5h4l2.5-6 4.5 12 2.5-6H21"/>',
  bag: '<path d="M5 8.5h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3Z"/><path d="M8.5 8.5V7a3.5 3.5 0 0 1 7 0v1.5"/>',
  send2: '<path d="M20.5 3.5 10 14"/><path d="M20.5 3.5 14 20.5l-4-6.5-6.5-4Z"/>',
  autopost: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m10 13.5 4 2-4 2Z" fill="currentColor"/>',
  zip: '<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M10 13h4"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
  edit: '<path d="M4 20h4.5L19.3 9.2a2.1 2.1 0 0 0 0-3L17.8 4.7a2.1 2.1 0 0 0-3 0L4 15.5Z"/><path d="m13.5 6 4.5 4.5"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2"/><path d="M6.5 7l.9 12a1.8 1.8 0 0 0 1.8 1.5h5.6a1.8 1.8 0 0 0 1.8-1.5l.9-12"/>',
  pin: '<path d="M12 16.5V21"/><path d="M8.5 3.5h7"/><path d="M9.5 3.5v6.2l-2.8 3.1a1 1 0 0 0 .7 1.7h9.2a1 1 0 0 0 .7-1.7l-2.8-3.1V3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  'chevron-left': '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  'chevron-right': '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  'chevron-down': '<path d="m5.5 9.5 6.5 6.5 6.5-6.5"/>',
  'arrow-right': '<path d="M4.5 12h15"/><path d="m13.5 6 6 6-6 6"/>',
  'arrow-up-right': '<path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.6l1.7-2.1"/><path d="M20 20v-4.5h-4.5"/>',
  wifi: '<path d="M2.8 9.2a13.5 13.5 0 0 1 18.4 0"/><path d="M5.9 12.6a9 9 0 0 1 12.2 0"/><path d="M9 16a4.6 4.6 0 0 1 6 0"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/>',
  'wifi-off': '<path d="M3.5 3.5l17 17"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M5 12.5a10 10 0 0 1 4-2.4M19 12.5a10 10 0 0 0-3.2-2.1"/><path d="M2 9a15 15 0 0 1 4.3-2.8M22 9a15 15 0 0 0-9-3.4"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.2 4.7 4.7 0 0 0 7 18.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".9" fill="currentColor"/>',
  bolt: '<path d="M13 3 5 13.5h6l-1 7.5 8-10.5h-6Z"/>',
  hammer: '<path d="m14 6 4 4"/><path d="M12.5 4.5 15 2l7 7-2.5 2.5"/><path d="m14 10-9.5 9.5a1.8 1.8 0 0 1-2.5-2.5L11.5 7.5"/>',
  wand: '<path d="m4 20 11-11"/><path d="m13.5 7.5 3 3"/><path d="M18 3v3M16.5 4.5h3M20 9v2M19 10h2M10 3v2M9 4h2"/>',
  phone: '<path d="M6.6 3.5h2.6l1.5 4-2 1.3a11 11 0 0 0 6.5 6.5l1.3-2 4 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"/>',
  'message-share': '<path d="M9 3.5h6c3.6 0 5.5 1.9 5.5 5.5v2.5c0 3.6-1.9 5.5-5.5 5.5H9.5l-3.9 3.2c-.5.4-1.2 0-1.1-.6l.6-3.2C3.9 15.3 3.5 13.7 3.5 11.5V9c0-3.6 1.9-5.5 5.5-5.5Z"/><path d="M9 10.5h6M12.5 8l2.5 2.5-2.5 2.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  'map-pin': '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5Z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0L5 13.3A4 4 0 0 0 10.7 19l1-1"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M3.5 3.5 20.5 20.5"/><path d="M10.4 5.6c.5-.1 1-.1 1.6-.1 6 0 9.5 6.5 9.5 6.5a17.6 17.6 0 0 1-2.9 3.7"/><path d="M6.7 6.8C4.1 8.5 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.3-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',   /* the password box's "Hide" (js/lock.js) */
  palette: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.3 0 1.9-.8 1.9-1.7 0-1.2-1-1.6-1-2.7 0-1 .8-1.6 1.8-1.6h2.1a3.7 3.7 0 0 0 3.7-3.7C20.5 6.7 16.7 3.5 12 3.5Z"/><circle cx="7.8" cy="11" r="1.1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1.1" fill="currentColor"/><circle cx="15" cy="7.8" r="1.1" fill="currentColor"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  select: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8 12.3 2.8 2.7 5.2-5.6"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>',
  logout: '<path d="M9.5 20.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5h3.5"/><path d="M15.5 16.5 20 12l-4.5-4.5"/><path d="M20 12H9"/>',
  gear: '<path d="M10 5.4 10.2 3h3.6l.2 2.4 1.2.5 1.9-1.6 2.6 2.6-1.6 1.9.5 1.2 2.4.2v3.6l-2.4.2-.5 1.2 1.6 1.9-2.6 2.6-1.9-1.6-1.2.5-.2 2.4h-3.6l-.2-2.4-1.2-.5-1.9 1.6-2.6-2.6 1.6-1.9-.5-1.2-2.4-.2v-3.6l2.4-.2.5-1.2-1.6-1.9 2.6-2.6 1.9 1.6Z"/><circle cx="12" cy="12" r="3"/>',
  scissors: '<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8 8l12 9M8 16l12-9"/>',
  wave: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
  layers: '<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8Z"/><path d="m3.5 12 8.5 4.5 8.5-4.5"/><path d="m3.5 16 8.5 4.5 8.5-4.5"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
  'face-id': '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1.2M15 9.5v1.2"/><path d="M12 9.5v3.5h-1"/><path d="M9.2 15.6c1.6 1.3 4 1.3 5.6 0"/>',
  fingerprint: '<path d="M7.5 19.5c1.4-1.9 2-4.2 2-7a2.5 2.5 0 0 1 5 0c0 1.2-.1 2.4-.3 3.5"/><path d="M12 12.5c0 3.6-.9 6.2-2.6 8"/><path d="M17.3 17.8c.4-1.7.7-3.4.7-5.3a6 6 0 0 0-10.6-3.9"/><path d="M5.6 15.5c.3-1 .4-2 .4-3a6 6 0 0 1 .3-1.9"/><path d="M14 20.3c.4-.7.7-1.5.9-2.3"/><path d="M4.1 7.4A9 9 0 0 1 20.8 10"/>',
  backspace: '<path d="M9 5h10.5A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6-7Z"/><path d="m12.5 9.5 5 5M17.5 9.5l-5 5"/>',
  'color-wheel': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5V9M12 15v5.5M3.5 12H9M15 12h5.5"/>',
  'chevron-up-down': '<path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4"/>',
  brain: '<path d="M9.5 4.2A2.8 2.8 0 0 0 6.6 7v.2A3 3 0 0 0 4.5 10a3 3 0 0 0 .9 2.1 3 3 0 0 0-.4 1.5 3 3 0 0 0 2.2 2.9A3 3 0 0 0 9.8 19.8a2.6 2.6 0 0 0 2.2-1.2V6.4a2.6 2.6 0 0 0-2.5-2.2Z"/><path d="M14.5 4.2A2.8 2.8 0 0 1 17.4 7v.2a3 3 0 0 1 2.1 2.8 3 3 0 0 1-.9 2.1 3 3 0 0 1 .4 1.5 3 3 0 0 1-2.2 2.9 3 3 0 0 1-2.6 3.3 2.6 2.6 0 0 1-2.2-1.2"/><path d="M8.2 9.6c.9 0 1.6.5 1.9 1.3M15.8 9.6c-.9 0-1.6.5-1.9 1.3M8.6 14.6c.8-.2 1.6.1 2 .8M15.4 14.6c-.8-.2-1.6.1-2 .8"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 11.5v8.5h13v-8.5"/><path d="M10 20v-5h4v5"/>',
  // round 3: CRM & Accounting (an organisation chart: the owner, then the departments)
  org: '<rect x="9" y="3" width="6" height="5" rx="1.5"/><rect x="3" y="16" width="6" height="5" rx="1.5"/><rect x="15" y="16" width="6" height="5" rx="1.5"/><path d="M12 8v4M6 16v-2.5A1.5 1.5 0 0 1 7.5 12h9a1.5 1.5 0 0 1 1.5 1.5V16"/>',
  // 26 December 2026: "How did you hear about us?" (Welcome, docs/CHANGES-2026-12-26.md). Preview only: see the header.
  'brand-x': '<path d="M4.5 4h4L19.5 20h-4Z"/><path d="m19.5 4-6.3 7.1M10.8 12.9 4.5 20"/>',
  google: '<path d="M18.5 6.6A8.5 8.5 0 1 0 20.5 12h-8"/>',
  linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M8 10.5v6M8 7.6v.1M11.5 16.5v-6M11.5 13.2c0-1.7 1.1-2.7 2.5-2.7s2.5 1 2.5 2.7v3.3"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><path d="M17 7v.1"/>',
  facebook: '<path d="M15.5 3.8h-2A3.5 3.5 0 0 0 10 7.3v13.2"/><path d="M7 10.5h7.5"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10.2 9.3 4.6 2.7-4.6 2.7Z" fill="currentColor"/>',
  reddit: '<ellipse cx="12" cy="14.5" rx="7.5" ry="5"/><path d="m12 9.5 1.2-5 3.6.9"/><circle cx="18.4" cy="5.7" r="1.5"/><path d="M9.3 13.4v.1M14.7 13.4v.1M9.4 16.5c1.6 1 3.6 1 5.2 0"/>',
  // a live broadcast (a point with waves both sides): "Steven's live stream"
  live: '<circle cx="12" cy="12" r="2"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.3 5.3a9.5 9.5 0 0 0 0 13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4"/>',
};

export const ICONS = Object.keys(P);

export function icon(name, { size = 24, cls = '', label = '', stroke = 2 } = {}) {
  const body = P[name];
  if (!body) { console.warn('[icons] unknown icon:', name); return ''; }
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="i i-${name}${cls ? ' ' + cls : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
}
