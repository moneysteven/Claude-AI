// Custom 1.5 px line icons on a 24-unit grid, drawn for this site (no icon library).
const PATHS = {
  arrow: '<path d="M4 12h15"/><path d="M13.5 6.5 19 12l-5.5 5.5"/>',
  external: '<path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/>',
  chevron: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  'chevron-left': '<path d="M14.5 6.5 9 12l5.5 5.5"/>',
  'chevron-right': '<path d="M9.5 6.5 15 12l-5.5 5.5"/>',
  close: '<path d="m6.5 6.5 11 11"/><path d="m17.5 6.5-11 11"/>',
  menu: '<path d="M4 9h16"/><path d="M4 15h16"/>',
  phone: '<path d="M7 3.8h2.6l1.5 3.9-1.9 1.2a10.4 10.4 0 0 0 5.9 5.9l1.2-1.9 3.9 1.5V17a2.2 2.2 0 0 1-2.2 2.2A15 15 0 0 1 4.8 6 2.2 2.2 0 0 1 7 3.8Z"/>',
  play: '<path d="M8.5 5.8v12.4L18.2 12Z"/>',
  pause: '<path d="M9 6v12"/><path d="M15 6v12"/>',
  pin: '<path d="M12 21s-6.2-5.9-6.2-10.6a6.2 6.2 0 0 1 12.4 0C18.2 15.1 12 21 12 21Z"/><circle cx="12" cy="10.3" r="2.1"/>',
  mail: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="m4.2 7 7.8 6 7.8-6"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
};

export function iconMarkup(name, cls = '') {
  const d = PATHS[name];
  if (!d) throw new Error(`[icons] unknown icon "${name}"`);
  return `<svg class="icon${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
}
