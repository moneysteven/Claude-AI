/* Size guide: the S/M/L table from site.config.js (inches or centimetres)
   and how to measure. Used as a modal from the quick view, and on its own in
   the shop page's size guide section. Numbers the owner has not filled in
   show as marked placeholders. */

import { $, $$, isPlaceholder, isDesktop } from "./utils.js";
import { esc } from "./products.js";
import { createDialog } from "./dialog.js";
import { dragToDismiss } from "./sheet.js";
import { bindWhatsApp } from "./config-bind.js";

const ROWS = [
  { key: "bust", label: "Bust" },
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
];

// A dress form in thin gold lines, with the tape at bust, waist or hips
const FORM = "M50 12V22C50 28 31 30 25 35C20 40 21 50 20 60C19 72 23 86 29 97C34 108 19 124 17 140C16 150 19 158 27 162H93C101 158 104 150 103 140C101 124 86 108 91 97C97 86 101 72 100 60C99 50 100 40 95 35C89 30 70 28 70 22V12M60 162V186M46 190H74";
const TAPE = { bust: [64, 43], waist: [97, 32], hips: [140, 45] };

function figure(key) {
  const [y, rx] = TAPE[key];
  return `<svg class="sg-figure" viewBox="0 0 120 196" aria-hidden="true" focusable="false">` +
    `<path class="sg-figure__form" d="${FORM}"/>` +
    `<ellipse class="sg-figure__tape" cx="60" cy="${y}" rx="${rx}" ry="5"/>` +
  `</svg>`;
}

function cell(row, key, unit) {
  const v = row[`${key}${unit === "in" ? "In" : "Cm"}`];
  if (isPlaceholder(v)) return '<span class="ph">[Owner to fill in]</span>';
  return `${esc(v)}<span class="sg-unit"> ${unit}</span>`;
}

/* The table and the steps. `id` keeps the inputs unique when used twice. */
export function sizeGuideHTML(config, { id = "sg", headingLevel = 3 } = {}) {
  const rows = Array.isArray(config.SIZE_GUIDE) ? config.SIZE_GUIDE : [];
  const h = `h${headingLevel}`;
  const table = (unit) =>
    `<table class="sg-table" data-unit-table="${unit}"${unit === "cm" ? " hidden" : ""}>` +
      `<caption class="visually-hidden">Body measurements by size, in ${unit === "in" ? "inches" : "centimetres"}</caption>` +
      `<thead><tr><th scope="col">Size</th>${ROWS.map((r) => `<th scope="col">${r.label}</th>`).join("")}</tr></thead>` +
      `<tbody>${rows.map((row) =>
        `<tr><th scope="row">${esc(row.size)}</th>${ROWS.map((r) => `<td>${cell(row, r.key, unit)}</td>`).join("")}</tr>`).join("")}` +
      `</tbody>` +
    `</table>`;

  // No measurements filled in yet: say how to get them instead of an empty
  // table (the marked table shows while SHOW_MISSING_DETAILS is true)
  const hasNumbers = rows.some((row) => ROWS.some((r) => !isPlaceholder(row[`${r.key}In`]) || !isPlaceholder(row[`${r.key}Cm`])));
  if (!hasNumbers && config.SHOW_MISSING_DETAILS !== true) {
    return `<div class="sg" data-size-guide>` +
      `<p class="sg__empty">Pieces come in sizes ${rows.map((r) => esc(r.size)).join(", ").replace(/, ([^,]*)$/, " and $1") || "S, M and L"}. ` +
      `For the measurements of a piece, ask on WhatsApp before you order: <a class="link" href="contact.html#whatsapp" data-wa>message the shop</a>.</p>` +
      steps(h) + `</div>`;
  }
  return `<div class="sg" data-size-guide>` +
    `<fieldset class="segmented sg__units" data-segmented>` +
      `<legend class="visually-hidden">Units</legend>` +
      `<span class="segmented__thumb" aria-hidden="true"></span>` +
      `<label class="segmented__opt"><input type="radio" name="${id}-unit" value="in" checked><span>Inches</span></label>` +
      `<label class="segmented__opt"><input type="radio" name="${id}-unit" value="cm"><span>Centimetres</span></label>` +
    `</fieldset>` +
    `<div class="sg__table-wrap">${table("in")}${table("cm")}</div>` +
    `<p class="sg__note">Pieces are sold one at a time, so a size can sell out. Between sizes? Ask on WhatsApp before you order.</p>` +
    steps(h) +
  `</div>`;
}

function steps(h) {
  return `<${h} class="sg__how">How to measure</${h}>` +
    `<ol class="sg__steps">` +
      `<li class="sg-step">${figure("bust")}<div><p class="sg-step__title"><span class="sg-step__no" aria-hidden="true">01</span>Bust</p><p>Around the fullest part of your bust, with the tape level all the way round.</p></div></li>` +
      `<li class="sg-step">${figure("waist")}<div><p class="sg-step__title"><span class="sg-step__no" aria-hidden="true">02</span>Waist</p><p>Around your natural waist, the narrowest part of your middle.</p></div></li>` +
      `<li class="sg-step">${figure("hips")}<div><p class="sg-step__title"><span class="sg-step__no" aria-hidden="true">03</span>Hips</p><p>Around the fullest part of your hips, with your feet together.</p></div></li>` +
    `</ol>`;
}

/* Units switch (inches / centimetres) */
export function bindSizeGuide(root) {
  $$("[data-size-guide]", root).forEach((sg) => {
    if (sg.dataset.bound) return;
    sg.dataset.bound = "1";
    sg.addEventListener("change", (e) => {
      if (!e.target.matches('input[type="radio"]')) return;
      $$("[data-unit-table]", sg).forEach((t) => { t.hidden = t.dataset.unitTable !== e.target.value; });
    });
    initSegmented($("[data-segmented]", sg));
  });
}

/* Segmented control: a thumb slides to the chosen option (iOS style) */
export function initSegmented(group) {
  if (!group || group.dataset.segReady) return;
  group.dataset.segReady = "1";
  const thumb = $(".segmented__thumb", group);
  const place = () => {
    const checked = $("input:checked", group);
    const opt = checked?.closest(".segmented__opt");
    if (!opt || !thumb) return;
    group.style.setProperty("--seg-x", `${opt.offsetLeft}px`);
    group.style.setProperty("--seg-w", `${opt.offsetWidth}px`);
    group.classList.add("has-thumb");
  };
  group.addEventListener("change", place);
  if ("ResizeObserver" in window) new ResizeObserver(place).observe(group);
  place();
  return place;
}

/* ---- The modal -------------------------------------------------------------- */
let modal = null;

export function openSizeGuide(config, trigger) {
  if (!modal) {
    const el = document.createElement("dialog");
    el.className = "sizeguide sheet";
    el.setAttribute("aria-labelledby", "sg-title");
    el.innerHTML =
      `<div class="sheet__scrim" data-dialog-close aria-hidden="true"></div>` +
      `<div class="sheet__panel sizeguide__panel">` +
        `<div class="sheet__grab" data-sheet-handle aria-hidden="true"><span></span></div>` +
        `<div class="sizeguide__head">` +
          `<h2 class="sizeguide__title" id="sg-title">Size <em>guide</em></h2>` +
          `<button class="icon-btn" type="button" aria-label="Close size guide" data-dialog-close>` +
            `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#close"></use></svg></button>` +
        `</div>` +
        `<div class="sizeguide__scroll" data-sheet-scroll>${sizeGuideHTML(config, { id: "sg-modal" })}</div>` +
      `</div>`;
    document.body.append(el);
    bindWhatsApp(config, el);
    const panel = $(".sizeguide__panel", el);
    modal = createDialog(el, { panel });
    dragToDismiss({
      dialog: el,
      panel,
      scrim: $(".sheet__scrim", el),
      scroller: $("[data-sheet-scroll]", el),
      axis: () => (isDesktop() ? null : "y"),
      onDismiss: () => modal.close({ immediate: true }),
    });
    bindSizeGuide(el);
  }
  modal.open(trigger).then(() => {
    // The thumb needs real sizes, which only exist once the dialog shows
    $("[data-segmented]", modal.el)?.dispatchEvent(new Event("change"));
  });
}
