// In-page checks for e2e/audit-all.spec.ts. Plain browser JavaScript,
// read as text and run inside the page, so it needs no DOM types in the
// test's TypeScript settings. Each function returns plain data; the spec
// decides what passes.

/* eslint-disable */
// eslint-disable-next-line no-unused-vars
var __audit = {
  describe(el) {
    const tag = el.tagName.toLowerCase();
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.getAttribute('placeholder') || el.getAttribute('name') || el.getAttribute('href') || '')
      .replace(/\s+/g, ' ').trim().slice(0, 50);
    const id = el.id ? `#${el.id}` : '';
    return `${tag}${id} "${name}"`;
  },

  hidden(el) {
    if (el.closest('[aria-hidden="true"], [inert]')) return true;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') return true;
    const r = el.getBoundingClientRect();
    return r.width === 0 && r.height === 0;
  },

  /** Visually hidden but still there for screen readers (the sr-only pattern). */
  srOnly(el) {
    const r = el.getBoundingClientRect();
    return r.width <= 1 && r.height <= 1;
  },

  /** A link inside a sentence (WCAG 2.5.8 "inline" exception). */
  inlineLink(el) {
    if (el.tagName !== 'A') return false;
    if (getComputedStyle(el).display !== 'inline') return false;
    const parent = el.parentElement;
    if (!parent) return false;
    const own = (el.textContent || '').trim().length;
    const all = (parent.textContent || '').trim().length;
    return all > own + 2;
  },

  /** Everything one look at the page can tell. */
  page(expectDark) {
    const out = {};
    const vw = document.documentElement.clientWidth;
    out.dark = matchMedia('(prefers-color-scheme: dark)').matches;
    out.expectDark = expectDark;
    // What the page actually painted: the page colour of the whole app.
    const bg = getComputedStyle(document.body).backgroundColor;
    out.bodyBackground = bg;
    const m = bg.match(/\d+(\.\d+)?/g) || [];
    const [r, g, b] = m.map(Number);
    out.bodyLuminance = m.length >= 3 ? (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 : null;
    out.scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    out.viewportWidth = vw;
    // The widest things that stick out to the right, to help fix a fault.
    out.wide = [];
    if (out.scrollWidth > vw) {
      for (const el of document.querySelectorAll('body *')) {
        const rr = el.getBoundingClientRect();
        if (rr.right > vw + 1) out.wide.push(`${__audit.describe(el)} right edge ${Math.round(rr.right)}px`);
        if (out.wide.length >= 5) break;
      }
      // Long words stick out of their box without making the box wider.
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode()) && out.wide.length < 10) {
        const range = document.createRange();
        range.selectNodeContents(n);
        const rr = range.getBoundingClientRect();
        if (rr.right > vw + 1) out.wide.push(`text "${n.textContent.trim().slice(0, 40)}" right edge ${Math.round(rr.right)}px`);
      }
    }

    // Tap targets.
    const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"]';
    out.targets = 0;
    out.smallTargets = [];
    out.inlineLinks = 0;
    const seen = new Set();
    for (const el of document.querySelectorAll(sel)) {
      if (__audit.hidden(el)) continue;
      let target = el;
      if (__audit.srOnly(el)) {
        // A hidden checkbox or radio is tapped through its label.
        if (el.tagName === 'INPUT' && /checkbox|radio/.test(el.type)) {
          target = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
          if (!target) {
            out.smallTargets.push(`${__audit.describe(el)} is hidden and has no label to tap`);
            continue;
          }
        } else continue; // e.g. the "Skip to main content" link before it is focused
      }
      // A checkbox or radio is tapped through its whole label (tapping the
      // label ticks the box), so the label is the target to measure.
      if (target === el && el.tagName === 'INPUT' && /checkbox|radio/.test(el.type)) {
        const label = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
        if (label && !__audit.hidden(label)) target = label;
      }
      if (__audit.inlineLink(target)) {
        out.inlineLinks++;
        continue;
      }
      if (seen.has(target)) continue;
      seen.add(target);
      out.targets++;
      const rr = target.getBoundingClientRect();
      // 0.5 px allowed for sub-pixel rounding only.
      if (rr.width < 43.5 || rr.height < 43.5) out.smallTargets.push(`${__audit.describe(target)} ${Math.round(rr.width * 10) / 10}x${Math.round(rr.height * 10) / 10}px`);
    }

    // Text inside inputs.
    out.inputs = 0;
    out.smallInputs = [];
    for (const el of document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]), textarea, select, [contenteditable="true"]')) {
      if (__audit.hidden(el) || __audit.srOnly(el)) continue;
      out.inputs++;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 16) out.smallInputs.push(`${__audit.describe(el)} ${size}px`);
    }

    // The demo label, on screen without scrolling.
    out.demoLabel = false;
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length) continue;
      if ((el.textContent || '').trim() !== 'Demo data - not real') continue;
      const rr = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (!__audit.hidden(el) && rr.height > 4 && rr.bottom > 0 && rr.top < innerHeight && s.opacity !== '0') out.demoLabel = true;
    }

    out.notFound = !!document.querySelector('#page-title') && /^Page not found$/.test((document.querySelector('#page-title').textContent || '').trim());
    out.title = (document.querySelector('#page-title') || {}).textContent || '';
    return out;
  },

  /** Before tabbing: remember how each control looks without focus. */
  markControls() {
    let i = 0;
    for (const el of document.querySelectorAll('*')) {
      if (el.tabIndex < 0 && !el.matches('a[href], button, input, select, textarea, summary')) continue;
      const s = getComputedStyle(el);
      el.setAttribute('data-audit-i', String(i++));
      el.__auditBefore = { boxShadow: s.boxShadow, outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}` };
    }
    // Start tabbing from the very top of the page.
    const start = document.createElement('span');
    start.id = '__audit_start';
    start.tabIndex = -1;
    document.body.prepend(start);
    start.focus();
    return i;
  },

  /** After each Tab: is focus on something you can see, with a ring you can see? */
  focused() {
    const el = document.activeElement;
    if (!el || el === document.body || el.id === '__audit_start') return { done: true };
    // Controls drawn after the walk started get their own number now, so two
    // that look the same are never mistaken for one (which would end the walk early).
    if (!el.hasAttribute('data-audit-i')) el.setAttribute('data-audit-i', `late-${(window.__auditLate = (window.__auditLate || 0) + 1)}`);
    const key = el.getAttribute('data-audit-i');
    const s = getComputedStyle(el);
    const rr = el.getBoundingClientRect();
    const visibleBox = rr.width > 1 && rr.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0';
    const outlineWidth = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth);
    const outlineColor = s.outlineColor;
    const transparent = /rgba\([^)]*,\s*0\)$/.test(outlineColor) || outlineColor === 'transparent';
    const before = el.__auditBefore || { boxShadow: 'none' };
    const ring = (outlineWidth >= 2 && !transparent) || (s.boxShadow !== 'none' && s.boxShadow !== before.boxShadow);
    return { done: false, key, desc: __audit.describe(el), visibleBox, ring, outline: `${s.outlineStyle} ${s.outlineWidth} ${outlineColor}` };
  },

  /** Controls you can see and use that Tab never reached. */
  unreached(seenKeys) {
    const seen = new Set(seenKeys);
    const reachedRadioGroups = new Set();
    for (const k of seen) {
      const el = document.querySelector(`[data-audit-i="${k}"]`);
      if (el && el.type === 'radio' && el.name) reachedRadioGroups.add(el.name);
    }
    const out = [];
    const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"]';
    for (const el of document.querySelectorAll(sel)) {
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      if (__audit.hidden(el)) continue;
      if (el.closest('dialog:not([open])')) continue;
      const key = el.getAttribute('data-audit-i');
      if (key && seen.has(key)) continue;
      // A group of radio buttons is one Tab stop; the arrow keys move inside it.
      if (el.type === 'radio' && el.name && reachedRadioGroups.has(el.name)) continue;
      // Hidden-until-focused links (the "Skip to main content" link) were reached if focus went there.
      if (__audit.srOnly(el) && !/checkbox|radio/.test(el.type || '')) continue;
      out.push(__audit.describe(el));
      if (out.length >= 10) break;
    }
    return out;
  },

  unmark() {
    document.getElementById('__audit_start')?.remove();
    for (const el of document.querySelectorAll('[data-audit-i]')) el.removeAttribute('data-audit-i');
  },

  /** Wait until arrival animations (finite ones) have finished. */
  settled() {
    return document.getAnimations().every((a) => {
      const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
      if (t && t.iterations === Infinity) return true;
      // A scroll-linked animation (the ambient light's drift, immersive Checkpoint 1) follows the scroll
      // position, not the clock: it is "running" for as long as the page is open, and never finishes.
      if (a.timeline && typeof DocumentTimeline !== 'undefined' && !(a.timeline instanceof DocumentTimeline)) return true;
      return a.playState !== 'running';
    });
  },
};
