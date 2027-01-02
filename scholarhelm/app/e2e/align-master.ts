// Master fix Checkpoint 2 (owner, Saturday 2 January 2027): "computes exact bounding-box + canvas glyph ink-bounds
// offsets for every avatar, icon-in-circle/tile, pill, badge, and row accessory, and FAILS if ANY element is >
// 1.0 px off-centre". These checks add to e2e/align-measure.ts (which judges text on its capital height):
// The selectors cover both the preview's classes and the real app's (.sh-avatar, .sh-sheet-row, .sh-home-head,
// [data-quick-actions], .sh-glance), so e2e/alignment.spec.ts runs the same checks on the real app.
//  1. Initials avatars on the real ink of their letters: the canvas draws the exact letters ("SW") in the
//     element's own font and reports how far the ink reaches left, right, up and down from where the text
//     starts and from its baseline. The baseline is found in the page (a zero-size inline box beside the
//     text). The ink's centre must be within 0.5 px of the circle's centre on both axes.
//  2. The gold ring on an avatar: a box-shadow of exactly 2 px of the surface, then gold out to 3.75 px.
//  3. Row accessories: in every list row, the trailing icon (checkmark or chevron) and the text block are on
//     the row's middle line (within 1 px), and any leading avatar or "+" too.
//  4. Leading columns in one list: every avatar and the "+" share one centre line across, and the titles
//     start at the same x.
//  5. Header controls in one row: the same height (44 px) and one centre line.
//  6. A group that should sit in the middle of the screen (quick actions) is centred across it.
//  7. Numbers in a row of cards (the parent's Home glance) sit on one baseline.
//  8. Names in the header (the Home school and child pills, the top bar's school name) are never cut off with
//     "…": the text fits its box.
export interface MasterMiss { name: string; detail: string }

export function masterAudit(args: { tol: number; avatarTol: number }): { measured: number; misses: MasterMiss[] } {
  const { tol, avatarTol } = args;
  const misses: MasterMiss[] = [];
  let measured = 0;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  const readerOnly = (el: Element | null) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.position === 'absolute' && (parseFloat(cs.width) <= 1 || cs.clip !== 'auto')) return true;
    }
    return false;
  };
  const inner = (el: Element) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { l: r.left + parseFloat(cs.borderLeftWidth), t: r.top + parseFloat(cs.borderTopWidth), r: r.right - parseFloat(cs.borderRightWidth), b: r.bottom - parseFloat(cs.borderBottomWidth) };
  };
  const say = (el: Element) => {
    const c = (el.getAttribute('class') ?? '').split(/\s+/).filter((x) => x && !/[:[\]/()]/.test(x)).slice(0, 3).join('.');
    const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}${label ? ` "${label}"` : ''}`;
  };
  /** The ink of one text node, from the canvas, placed in the page. */
  const glyphInk = (n: Text) => {
    const raw = n.textContent ?? '';
    const text = raw.trim();
    if (!text) return null;
    const p = n.parentElement!;
    const cs = getComputedStyle(p);
    const range = document.createRange();
    const lead = raw.length - raw.trimStart().length;
    range.setStart(n, lead);
    range.setEnd(n, lead + text.length);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    if (rects.length !== 1) return null;
    const wrap = document.createElement('span');
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;margin:0;padding:0;border:0';
    p.insertBefore(wrap, n);
    wrap.appendChild(probe);
    wrap.appendChild(n);
    const baseline = probe.getBoundingClientRect().bottom;
    p.insertBefore(n, wrap);
    wrap.remove();
    const size = parseFloat(cs.fontSize);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size * 10}px ${cs.fontFamily}`;
    ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * 10}px`;
    const m = ctx.measureText(text);
    const k = 1 / 10;
    const x0 = rects[0]!.left;
    return { l: x0 - m.actualBoundingBoxLeft * k, r: x0 + m.actualBoundingBoxRight * k, t: baseline - m.actualBoundingBoxAscent * k, b: baseline + m.actualBoundingBoxDescent * k };
  };
  const textNodes = (el: Element) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const out: Text[] = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent ?? '').trim() && !readerOnly(n.parentElement) && visible(n.parentElement!)) out.push(n as Text);
    return out;
  };
  const shadowSpreads = (el: Element) => {
    const sh = getComputedStyle(el).boxShadow;
    if (!sh || sh === 'none') return [];
    const out: number[] = [];
    for (const part of sh.split(/,(?![^(]*\))/)) {
      if (/inset/.test(part)) continue;
      const nums = part.replace(/(rgba?|color|oklch|oklab|hsla?)\([^)]*\)|#[0-9a-f]+/gi, '').trim().split(/\s+/).map(parseFloat);
      if (nums.length >= 4 && nums[0] === 0 && nums[1] === 0 && nums[2] === 0) out.push(nums[3]!);
    }
    return out;
  };

  // 1 and 2. Initials avatars.
  const AV = '.v27-av, .v29-av, .v45-av, .avatar, .v12-av, .set-av, #role-btn.me-btn:not(.gear), [data-avatar]';
  for (const el of document.querySelectorAll(AV)) {
    if (!visible(el) || readerOnly(el)) continue;
    const nodes = textNodes(el);
    if (nodes.length !== 1) continue;
    const ink = glyphInk(nodes[0]!);
    if (!ink) continue;
    measured++;
    const box = inner(el);
    const dx = (ink.l + ink.r) / 2 - (box.l + box.r) / 2;
    const dy = (ink.t + ink.b) / 2 - (box.t + box.b) / 2;
    if (Math.abs(dx) > avatarTol || Math.abs(dy) > avatarTol) misses.push({ name: 'avatar letters (glyph ink)', detail: `${say(el)}: across ${dx.toFixed(2)} px, up/down ${dy.toFixed(2)} px` });
    {
      const s = shadowSpreads(el).sort((a, b) => a - b);
      if (s.length && !(s.length === 2 && Math.abs(s[0]! - 2) < 0.01 && Math.abs(s[1]! - 3.75) < 0.01)) misses.push({ name: 'avatar gold ring', detail: `${say(el)}: ring spreads ${s.join(', ')} px (should be 2 then 3.75)` });
    }
  }

  // 3. Row accessories.
  const ROWS = 'button.row, a.row, .row.tap, .v12-row, .v13-row, .v29-row > button, .v36-hw-list > button.row, .sh-sheet-row';
  for (const row of document.querySelectorAll(ROWS)) {
    if (!visible(row)) continue;
    const box = inner(row);
    if (box.b - box.t > 140) continue; // a card, not a list row
    const cy = (box.t + box.b) / 2;
    const parts: [string, Element][] = [];
    const kids = [...row.children].filter((c) => visible(c) && !readerOnly(c));
    const trailing = kids.at(-1);
    if (trailing && trailing.tagName.toLowerCase() === 'svg' && kids.length > 1) parts.push(['trailing icon', trailing]);
    const main = row.querySelector(':scope .main, :scope .v12-rt, :scope > .lbl, :scope > .flex-1:not(.sr-only)');
    if (main && visible(main)) parts.push(['text block', main]);
    const lead = row.querySelector(':scope .v27-av, :scope .v31-plus, :scope .v45-av, :scope > .sh-avatar, :scope > .sh-sheet-lead');
    if (lead && visible(lead)) parts.push(['leading avatar or +', lead]);
    for (const [what, el] of parts) {
      measured++;
      const r = el.getBoundingClientRect();
      const dy = (r.top + r.bottom) / 2 - cy;
      if (Math.abs(dy) > tol) misses.push({ name: 'row accessory', detail: `${say(row)}: ${what} ${dy.toFixed(2)} px off the row's middle` });
    }
  }

  // 4. Leading columns in one list.
  for (const list of document.querySelectorAll('.card.list, .list, .sh-sheet-list')) {
    if (!visible(list)) continue;
    const leads = [...list.querySelectorAll(':scope > .row .v27-av, :scope > .row .v31-plus, :scope > .row .v45-av, :scope > li > .sh-sheet-row > :is(.sh-avatar, .sh-sheet-lead)')].filter(visible);
    if (leads.length < 2) continue;
    measured++;
    const cx = leads.map((e) => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2; });
    const off = cx.map((x) => x - cx[0]!).filter((d) => Math.abs(d) > tol);
    if (off.length) misses.push({ name: 'leading column', detail: `${say(list)}: avatars and "+" not on one centre line (off by ${off.map((d) => d.toFixed(2)).join(', ')} px)` });
    const titles = leads.map((e) => e.closest('.row')?.querySelector('.title') ?? [...(e.parentElement?.children ?? [])].find((c) => c !== e && c.classList.contains('flex-1') && !c.classList.contains('sr-only'))).filter((t): t is Element => !!t && visible(t)).map((t) => t.getBoundingClientRect().left);
    const toff = titles.map((x) => x - titles[0]!).filter((d) => Math.abs(d) > tol);
    if (toff.length) misses.push({ name: 'leading column', detail: `${say(list)}: titles do not start at one x (off by ${toff.map((d) => d.toFixed(2)).join(', ')} px)` });
  }

  // 5. Header controls.
  for (const head of document.querySelectorAll('.v27-headrow, .sh-home-head')) {
    if (!visible(head)) continue;
    const ctl = [...head.children].filter((c) => visible(c) && !readerOnly(c)).map((c) => (c.matches('[data-helm-slot]') && c.firstElementChild ? c.firstElementChild : c));
    if (ctl.length < 2) continue;
    measured++;
    const rs = ctl.map((c) => c.getBoundingClientRect());
    const c0 = (rs[0]!.top + rs[0]!.bottom) / 2;
    rs.forEach((r, i) => {
      if (Math.abs(r.height - 44) > tol) misses.push({ name: 'header control', detail: `${say(ctl[i]!)} is ${r.height.toFixed(1)} px tall (should be 44)` });
      if (Math.abs((r.top + r.bottom) / 2 - c0) > tol) misses.push({ name: 'header control', detail: `${say(ctl[i]!)} ${((r.top + r.bottom) / 2 - c0).toFixed(2)} px off the row's centre line` });
    });
  }

  // 6. Groups centred across the screen.
  for (const g of document.querySelectorAll('.v13-quick, [data-quick-actions]')) {
    if (!visible(g)) continue;
    const items = [...g.children].filter(visible);
    if (!items.length) continue;
    measured++;
    const box = inner(g);
    const cs = getComputedStyle(g);
    const l = Math.min(...items.map((e) => e.getBoundingClientRect().left)), r = Math.max(...items.map((e) => e.getBoundingClientRect().right));
    const dx = (l + r) / 2 - (box.l + parseFloat(cs.paddingLeft) + box.r - parseFloat(cs.paddingRight)) / 2;
    if (Math.abs(dx) > tol) misses.push({ name: 'centred group', detail: `${say(g)}: the buttons are ${dx.toFixed(2)} px off the middle` });
  }

  // 7. Numbers in a row of cards on one baseline.
  for (const row of document.querySelectorAll('.v50-glance, .sh-glance')) {
    if (!visible(row)) continue;
    const nums = [...row.querySelectorAll('.v50-tile-num, .sh-glance-num')].filter(visible);
    if (nums.length < 2) continue;
    measured++;
    const tops = nums.map((n) => n.getBoundingClientRect().top);
    const off = tops.map((t) => t - tops[0]!).filter((d) => Math.abs(d) > tol);
    if (off.length) misses.push({ name: 'card numbers baseline', detail: `${say(row)}: numbers not on one line (off by ${off.map((d) => d.toFixed(2)).join(', ')} px)` });
  }
  // 8. Header names never cut off.
  for (const el of document.querySelectorAll('.v27-headrow .v27-trunc, #navbar .v36-school, #navbar .nav-school, .sh-home-head .truncate')) {
    if (!visible(el)) continue;
    measured++;
    const h = el as HTMLElement;
    if (h.scrollWidth > h.clientWidth + 0.5) misses.push({ name: 'header name cut off', detail: `${say(el)} needs ${h.scrollWidth} px but has ${h.clientWidth} px` });
  }
  return { measured, misses };
}
