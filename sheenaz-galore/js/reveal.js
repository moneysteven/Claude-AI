/* Scroll reveals: [data-reveal="fade" | "mask" | "lines" | "rule"].
   An element gets .is-in once it is 15% inside the viewport (CSS in base.css
   does the motion; with reduced motion it is a plain opacity change).
   "lines" splits a headline into masked lines, keeping <em> and <br>, and
   leaves an untouched copy for screen readers. */

import { $$, prefersReducedMotion } from "./utils.js";

let observer;

export function initReveals(root = document) {
  // Split headlines once the web fonts are in (line breaks depend on them),
  // but never wait more than 1.2s for that.
  const fontsIn = document.fonts
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))])
    : Promise.resolve();
  fontsIn.then(() => {
    // With reduced motion the headline simply fades in: no need to split it
    if (!prefersReducedMotion()) $$('[data-reveal="lines"]', root).forEach(splitLines);
    observeAll(root);
  });
}

function observeAll(root) {
  if (!("IntersectionObserver" in window)) {
    $$("[data-reveal]", root).forEach((el) => el.classList.add("is-in"));
    return;
  }
  observer ||= new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      if (el.dataset.revealWait === "intro" && document.documentElement.classList.contains("intro")) return;
      el.classList.add("is-in");
      observer.unobserve(el);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });

  $$("[data-reveal]:not(.is-in)", root).forEach((el) => observer.observe(el));
}

/* Re-check after the intro loader lifts (for elements that waited for it) */
export function releaseIntroReveals() {
  $$('[data-reveal-wait="intro"]:not(.is-in)').forEach((el) => {
    observer?.unobserve(el);
    observer?.observe(el);
  });
}

/* ---- Line splitting --------------------------------------------------- */

const lineSplitters = new WeakMap();

export function splitLines(el) {
  if (!lineSplitters.has(el)) {
    const source = el.innerHTML;
    const plain = el.textContent.replace(/\s+/g, " ").trim();
    lineSplitters.set(el, { source, plain, width: 0 });
    let timer;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => build(el), 120);
    }).observe(el);
  }
  build(el);
}

function build(el) {
  const data = lineSplitters.get(el);
  const width = el.clientWidth;
  if (data.width === width && el.querySelector(".line")) return;
  data.width = width;

  // 1. Put the original markup back and wrap every word in a span,
  //    remembering the inline elements (em, strong…) around it.
  el.innerHTML = data.source;
  const words = [];
  // A word only gets a space before it if the markup had one: "@sheenaz<em>.galore</em>"
  // stays one word even though it spans two elements.
  let spaceBefore = false;
  const walk = (node, chain) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.append(document.createTextNode(" "));
            spaceBefore = true;
            return;
          }
          const span = document.createElement("span");
          span.className = "word";
          span.textContent = part;
          frag.append(span);
          words.push({ span, chain, space: spaceBefore });
          spaceBefore = false;
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.tagName === "BR") {
          words.push({ br: true });
          spaceBefore = false;
          return;
        }
        walk(child, chain.concat(child));
      }
    });
  };
  walk(el, []);

  // 2. Group words by their vertical position into lines.
  const lines = [];
  let current = null;
  let lastTop = null;
  words.forEach((w) => {
    if (w.br) {
      current = null;
      lastTop = null;
      return;
    }
    const top = w.span.offsetTop;
    if (current === null || lastTop === null || Math.abs(top - lastTop) > 4) {
      current = [];
      lines.push(current);
      lastTop = top;
    }
    current.push(w);
  });

  // 3. Rebuild: a visually hidden copy for screen readers, then masked lines.
  const sr = document.createElement("span");
  sr.className = "visually-hidden";
  sr.textContent = data.plain;
  const visual = document.createElement("span");
  visual.setAttribute("aria-hidden", "true");
  lines.forEach((line, i) => {
    const outer = document.createElement("span");
    outer.className = "line";
    const inner = document.createElement("span");
    inner.className = "line__inner";
    inner.style.setProperty("--line", i);
    line.forEach((w, j) => {
      let node = document.createTextNode(w.span.textContent);
      // Re-create inline wrappers such as <em> around the word
      for (let k = w.chain.length - 1; k >= 0; k--) {
        const wrapper = w.chain[k].cloneNode(false);
        wrapper.append(node);
        node = wrapper;
      }
      if (j > 0 && w.space) inner.append(document.createTextNode(" "));
      inner.append(node);
    });
    outer.append(inner);
    visual.append(outer);
  });
  el.replaceChildren(sr, visual);
  el.classList.add("is-split");
}
