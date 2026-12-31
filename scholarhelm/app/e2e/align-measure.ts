// Shared measuring for the alignment checks (owner, Thursday 31 December 2026: "fails if any avatar, icon
// or pill content is more than 1 px off centre"). Used by e2e/alignment.spec.ts (the real app) and
// e2e/alignment-preview.spec.ts (the preview file).
//
// How it measures, in the page itself (getBoundingClientRect, CSS pixels):
//  - The container is the element's box inside its border (the circle, tile, knob track or pill). A gold
//    ring drawn with box-shadow is outside that box, so it never moves the centre.
//  - An icon is its <svg> box: icons are drawn centred in their own square, so the square is what is
//    centred (not the ink of one particular drawing).
//  - Text is measured as the letters are drawn, not as the line box. The baseline is found exactly by
//    putting a zero-size inline box beside the text for a moment (its bottom sits on the baseline; it is
//    taken away again straight after). The capital height comes from the same font, measured with a
//    canvas at 1000 px and scaled, so there is no rounding. The text's vertical box is the capitals:
//    baseline minus cap height to baseline. Initials, counts and words are all judged on their
//    capitals, which is how the eye reads "centred". Left and right are the text's own box (a Range round
//    the text), less the letter spacing the engine adds after the last letter; a word cut with "…" is
//    judged on its own box, which the cut word fills. Where the app trims the text box to the capitals (CSS text-box: trim-both cap
//    alphabetic) or, in an older engine, nudges it by a measured 0.5 px, the measurement sees the
//    result, so the optical correction is accepted exactly as drawn.
//  - A child box (a toggle knob, a dot) is its own box.
// A thing passes when the centre of what is inside is within 1 px of the centre of its container on each
// axis that is meant to be centred.

export type Axis = 'xy' | 'y' | 'x';
export interface Target {
  /** What the owner would call it ("avatar", "tab icon"). */
  name: string;
  /** CSS selector for the container. */
  sel: string;
  /** What is centred inside: the text, the single icon, a child element (selector), the text inside a
   *  child (selector), or a knob drawn with ::before or ::after (its CSS top and height). */
  content: 'text' | 'icon' | { child: string } | { text: string } | { pseudo: '::before' | '::after' };
  /** Measure against this element inside the target instead of the target itself (a ring's own circle). */
  box?: string;
  axes?: Axis;
}
export interface PillTarget {
  name: string;
  sel: string;
  /** Check equal left and right padding. */
  sides?: boolean;
  /** The icon-to-text gap the pill must have (8 by default; null to skip). */
  gap?: number | null;
}
export interface RowTarget {
  name: string;
  /** The controls that must share one centre line (the first visible match of each that is near the top). */
  sels: string[];
  equalHeight?: boolean;
}
export interface Miss { name: string; detail: string }
export interface Audit { centres: number; pills: number; rows: number; misses: Miss[] }

/** Runs in the page. Measures every visible match of every target; returns what is more than `tol` px off. */
export function alignAudit(args: { targets: Target[]; pills: PillTarget[]; rows: RowTarget[]; tol: number }): Audit {
  const { targets, pills, rows, tol } = args;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  type Box = { l: number; t: number; r: number; b: number };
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
  const inner = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { l: r.left + parseFloat(cs.borderLeftWidth), t: r.top + parseFloat(cs.borderTopWidth), r: r.right - parseFloat(cs.borderRightWidth), b: r.bottom - parseFloat(cs.borderBottomWidth) };
  };
  const capOf = (cs: CSSStyleDeclaration) => {
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} 1000px ${cs.fontFamily}`;
    return (ctx.measureText('H').actualBoundingBoxAscent / 1000) * parseFloat(cs.fontSize);
  };
  /** The drawn box of one text node: capitals vertically, ink horizontally. */
  const ink = (n: Text): Box | null => {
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
    if (!rects.length) return null;
    // The baseline: a zero-size inline box beside the text, for a moment.
    const wrap = document.createElement('span');
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;margin:0;padding:0;border:0';
    p.insertBefore(wrap, n);
    wrap.appendChild(probe);
    wrap.appendChild(n);
    const baseline = probe.getBoundingClientRect().bottom;
    p.insertBefore(n, wrap);
    wrap.remove();
    const cap = capOf(cs);
    // Across: the text's own box, less the letter spacing the engine adds after the last letter.
    const spacing = parseFloat(cs.letterSpacing) || 0;
    let l = Math.min(...rects.map((x) => x.left));
    let r = Math.max(...rects.map((x) => x.right)) - spacing;
    // A word cut with "…" fills its own box: judge it on that box.
    if (cs.textOverflow === 'ellipsis' && (p as HTMLElement).scrollWidth > (p as HTMLElement).clientWidth + 0.5) {
      const pb = inner(p);
      const pcs = getComputedStyle(p);
      l = pb.l + parseFloat(pcs.paddingLeft);
      r = pb.r - parseFloat(pcs.paddingRight);
    }
    return { l, t: baseline - cap, r, b: baseline };
  };
  const textBox = (el: Element): Box | null => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n.textContent ?? '').trim() && !readerOnly(n.parentElement) && visible(n.parentElement!)) nodes.push(n as Text);
    let box: Box | null = null;
    for (const n of nodes) {
      const b = ink(n);
      if (b) box = box ? { l: Math.min(box.l, b.l), t: Math.min(box.t, b.t), r: Math.max(box.r, b.r), b: Math.max(box.b, b.b) } : b;
    }
    return box;
  };
  const say = (el: Element) => {
    const c = (el.getAttribute('class') ?? '').split(/\s+/).filter((x) => x && !/[:[\]/()]/.test(x)).slice(0, 3).join('.');
    const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}${label ? ` "${label}"` : ''}`;
  };
  const ringOf = (el: Element) => {
    // A ring drawn with box-shadow (0 0 0 N): the largest spread is how far it reaches.
    const sh = getComputedStyle(el).boxShadow;
    if (!sh || sh === 'none') return 0;
    let max = 0;
    for (const part of sh.split(/,(?![^(]*\))/)) {
      if (/inset/.test(part)) continue;
      const nums = part.replace(/(rgba?|color|oklch|oklab|hsla?)\([^)]*\)|#[0-9a-f]+/gi, '').trim().split(/\s+/).map(parseFloat);
      if (nums.length >= 4 && nums[0] === 0 && nums[1] === 0 && nums[2] === 0) max = Math.max(max, nums[3]!);
    }
    return max;
  };
  const misses: Miss[] = [];

  // 1. Icons and text inside circles and tiles.
  let centres = 0;
  for (const tg of targets) {
    for (const el of document.querySelectorAll(tg.sel)) {
      if (!visible(el)) continue;
      const frame = tg.box ? el.querySelector(tg.box) : el;
      if (!frame || !visible(frame)) continue;
      const box = inner(frame);
      let c: Box | null = null;
      const how = tg.content;
      if (how === 'text') c = textBox(el);
      else if (how === 'icon') {
        const svg = [...el.querySelectorAll('svg')].find((s) => visible(s) && !readerOnly(s));
        if (svg) { const r = svg.getBoundingClientRect(); c = { l: r.left, t: r.top, r: r.right, b: r.bottom }; }
      } else if ('text' in how) {
        const inside = el.querySelector(how.text);
        if (inside && visible(inside)) c = textBox(inside);
      } else if ('pseudo' in how) {
        const ps = getComputedStyle(el, how.pseudo);
        const top = parseFloat(ps.top), h = parseFloat(ps.height);
        if (ps.content !== 'none' && !Number.isNaN(top) && !Number.isNaN(h)) {
          const r = el.getBoundingClientRect();
          const bt = parseFloat(getComputedStyle(el).borderTopWidth);
          c = { l: box.l, r: box.r, t: r.top + bt + top, b: r.top + bt + top + h };
        }
      } else {
        const ch = el.querySelector(how.child);
        if (ch && visible(ch)) { const r = ch.getBoundingClientRect(); c = { l: r.left, t: r.top, r: r.right, b: r.bottom }; }
      }
      if (!c) continue;
      centres++;
      const axes = tg.axes ?? 'xy';
      const dx = (c.l + c.r) / 2 - (box.l + box.r) / 2;
      const dy = (c.t + c.b) / 2 - (box.t + box.b) / 2;
      const off: string[] = [];
      if (axes !== 'y' && Math.abs(dx) > tol) off.push(`across ${dx.toFixed(2)} px`);
      if (axes !== 'x' && Math.abs(dy) > tol) off.push(`up/down ${dy.toFixed(2)} px`);
      if (off.length) misses.push({ name: tg.name, detail: `${say(el)} is off centre: ${off.join(', ')}` });
    }
  }

  // 2. Pills and chips: everything vertically centred, equal sides, the icon-to-text gap.
  let pillCount = 0;
  for (const pt of pills) {
    for (const pill of document.querySelectorAll(pt.sel)) {
      if (!visible(pill)) continue;
      const box = inner(pill);
      const cy = (box.t + box.b) / 2;
      type Item = { kind: 'icon' | 'text'; l: number; r: number; t: number; b: number };
      const items: Item[] = [];
      for (const n of [...pill.childNodes]) {
        if (n.nodeType === 3) {
          const b = ink(n as Text);
          if (!b) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          const rr = range.getBoundingClientRect();
          // Right: where the last letter ends (trailing letter spacing on capitals is not room).
          items.push({ kind: 'text', l: rr.left, r: b.r, t: b.t, b: b.b });
          continue;
        }
        if (n.nodeType !== 1) continue;
        const el = n as Element;
        if (!visible(el) || readerOnly(el)) continue;
        const r = el.getBoundingClientRect();
        const t = textBox(el);
        const tag = el.tagName.toLowerCase();
        const icon = !t || tag === 'svg' || tag === 'img' || el.matches('[data-avatar], [data-school-badge], .sh-top-pill-crest, .v27-av, .v27-crest, .v26-avatar-gold');
        if (icon) {
          const ring = ringOf(el);
          items.push({ kind: 'icon', l: r.left - ring, r: r.right + ring, t: r.top, b: r.bottom });
        } else items.push({ kind: 'text', l: r.left, r: Math.min(r.right, t.r), t: t.t, b: t.b });
      }
      if (!items.length) continue;
      pillCount++;
      const out: string[] = [];
      for (const it of items) {
        const dy = (it.t + it.b) / 2 - cy;
        if (Math.abs(dy) > tol) out.push(`${it.kind === 'icon' ? 'icon' : 'text'} off centre up/down ${dy.toFixed(2)} px`);
      }
      if (pt.sides !== false) {
        const left = items[0]!.l - box.l;
        const right = box.r - items[items.length - 1]!.r;
        if (Math.abs(left - right) > tol) out.push(`sides ${left.toFixed(1)} px left, ${right.toFixed(1)} px right`);
      }
      const gap = pt.gap === undefined ? 8 : pt.gap;
      if (gap != null) {
        for (let i = 0; i + 1 < items.length; i++) {
          const a = items[i]!, b = items[i + 1]!;
          if (a.kind === 'icon' && b.kind === 'text' && Math.abs(b.l - a.r - gap) > tol) out.push(`icon-to-text gap ${(b.l - a.r).toFixed(1)} px (should be ${gap})`);
        }
      }
      if (out.length) misses.push({ name: pt.name, detail: `${say(pill)}: ${out.join('; ')}` });
    }
  }

  // 3. Rows of header controls: one centre line (and equal height where asked).
  let rowCount = 0;
  for (const row of rows) {
    const els: Element[] = [];
    for (const s of row.sels) {
      const e = [...document.querySelectorAll(s)].find((x) => visible(x) && x.getBoundingClientRect().top < 160);
      if (e) els.push(e);
    }
    if (els.length < 2) continue;
    rowCount++;
    const rs = els.map((e) => e.getBoundingClientRect());
    const c0 = (rs[0]!.top + rs[0]!.bottom) / 2;
    rs.forEach((r, i) => {
      const c = (r.top + r.bottom) / 2;
      if (Math.abs(c - c0) > tol) misses.push({ name: row.name, detail: `${say(els[i]!)} sits ${(c - c0).toFixed(2)} px off the row's centre line` });
      if (row.equalHeight && Math.abs(r.height - rs[0]!.height) > tol) misses.push({ name: row.name, detail: `${say(els[i]!)} is ${r.height} px tall, not ${rs[0]!.height}` });
    });
  }
  return { centres, pills: pillCount, rows: rowCount, misses };
}

/** Runs in the page before it loads (ALIGN_FONT): every element in the given font, to check the centring
 *  holds in a font other than the one installed (the trims use each font's own capital height). */
export function fontOverride(family: string) {
  const put = () => {
    const st = document.createElement('style');
    st.textContent = `*, *::before, *::after { font-family: "${family}" !important; }`;
    document.documentElement.appendChild(st);
  };
  if (document.documentElement) put();
  else document.addEventListener('DOMContentLoaded', put);
}
