// Live business data (loaded only when the backend is configured).
// Reads public_products / public_branches / public_settings and updates the
// already-rendered static page IN PLACE: prices ("Price on request"), product
// names/specs, products hidden from the website, branch phones / addresses /
// faxes / pins / hours, the hours tables (+ per-branch hours on the cards and
// under the footer/FAQ tables), e-mail, and the review permission.
// BUSINESS (src/config.js) is mutated so every later render (estimator, open
// badges, booking closed days, mailto text) uses the database values, then
// 'site:data' is dispatched for sections that keep their own state.
// If any read fails the static build stays as it is.
import { rpc } from "./backend.js";
import { esc, priceLabel, phoneDisplay, telHref } from "./format.js";
import { hoursTable, hoursSummary, sameHours } from "./hours.js";
import { directionsUrl } from "../sections/branches/util.js";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const isHours = (h) => h && typeof h === "object" && DAYS.every((k) => h[k] === null || h[k] === undefined || (Array.isArray(h[k]) && h[k].length === 2));
const normHours = (h, tz) => Object.fromEntries([["tz", tz], ...DAYS.map((k) => [k, Array.isArray(h[k]) ? [String(h[k][0]).slice(0, 5), String(h[k][1]).slice(0, 5)] : null])]);

/** Replace `from` with `to` in text nodes and selected attributes under `root` (skips form fields and scripts). */
function swap(from, to, root = document.body, attrs = ["href", "aria-label", "title"]) {
  if (!from || from === to) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("script,style,textarea,input,select") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.includes(from)) n.nodeValue = n.nodeValue.split(from).join(to);
  for (const a of attrs) {
    const els = [...root.querySelectorAll(`[${a}]`)];
    if (root.hasAttribute?.(a)) els.push(root);
    els.forEach((el) => {
      const v = el.getAttribute(a);
      if (v.includes(from)) el.setAttribute(a, v.split(from).join(to));
    });
  }
}

function retel(el, from, to) {
  swap(phoneDisplay(from), phoneDisplay(to), el);
  swap(telHref(from), telHref(to), el);
}

// ------------------------------------------------------------ products
function applyProducts(B, rows, quote) {
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  for (const p of B.products) {
    const r = bySlug.get(p.id);
    const card = document.querySelector(`.cat-card[data-id="${CSS.escape(p.id)}"]`);
    if (!r) { p.off = true; continue; } // inactive or hidden from the website
    p.off = false;
    const price = r.sell_price === null || r.sell_price === undefined ? null : Number(r.sell_price);
    if (Number.isFinite(price)) p.priceJMD = price; else delete p.priceJMD;
    if (r.name && r.name !== p.name) p.name = r.name;
    p.spec = r.spec || undefined;
    if (Array.isArray(r.finishes_allowed)) { p.finishes = r.finishes_allowed; p.finishKind = r.finish_kind || ""; }
    if (!card) continue;
    const priceEl = card.querySelector(".cat-card__price");
    if (priceEl) {
      priceEl.textContent = priceLabel(p);
      priceEl.classList.toggle("is-priced", typeof p.priceJMD === "number");
      priceEl.classList.toggle("tnum", typeof p.priceJMD === "number");
    }
    const nameEl = card.querySelector(".cat-card__name");
    if (nameEl && nameEl.textContent !== p.name) nameEl.textContent = p.name;
    let specEl = card.querySelector(".cat-card__spec");
    if (p.spec) {
      if (!specEl) { specEl = document.createElement("p"); specEl.className = "cat-card__spec"; nameEl?.after(specEl); }
      specEl.textContent = p.spec;
    } else specEl?.remove();
    // A photo uploaded in the dashboard (public product-photos URL) replaces the built-in image.
    if (r.image_path && /^https?:\/\//.test(r.image_path)) {
      const img = card.querySelector(".cat-card__img");
      if (img && img.getAttribute("src") !== r.image_path) {
        img.closest("picture")?.querySelectorAll("source").forEach((s) => s.remove());
        img.removeAttribute("srcset");
        img.src = r.image_path;
      }
    }
  }
  // Basket lines show the current price (the database prices every line anyway).
  // Lines whose product was hidden or deactivated are flagged (the estimator shows
  // "No longer available" on them and blocks sending until they are removed).
  for (const it of quote.getItems()) {
    const p = B.products.find((x) => x.id === it.productId);
    if (!p || p.off) {
      if (!it.unavailable) quote.update(it.key, { unavailable: true });
      continue;
    }
    const want = typeof p.priceJMD === "number" ? p.priceJMD : undefined;
    if (it.priceJMD !== want || it.unavailable) quote.update(it.key, { priceJMD: want, unavailable: false });
  }
}

// ------------------------------------------------------------ branches + hours
function applyBranches(B, rows) {
  for (const r of rows) {
    const b = B.branches.find((x) => x.id === r.slug);
    if (!b) continue; // a branch added in the dashboard needs a rebuild to get its own card
    const old = { ...b, phones: [...b.phones] };
    const phones = Array.isArray(r.phones) ? r.phones.filter(Boolean) : b.phones;
    // phones: replace pairwise, drop removed ones, clone the last link for added ones
    old.phones.forEach((from, i) => {
      const to = phones[i];
      if (to) { if (to !== from) document.querySelectorAll(`a[href="${telHref(from)}"]`).forEach((a) => retel(a, from, to)); }
      else document.querySelectorAll(`a[href="${telHref(from)}"]`).forEach((a) => a.remove());
    });
    const last = phones[old.phones.length - 1];
    if (last) for (const extra of phones.slice(old.phones.length)) {
      document.querySelectorAll(`a[href="${telHref(last)}"]`).forEach((a) => {
        const c = a.cloneNode(true);
        retel(c, last, extra);
        a.after(c);
      });
    }
    b.phones = phones;
    if (r.address && r.address !== b.address) { swap(b.address, r.address); b.address = r.address; }
    if ((r.fax || "") !== (b.fax || "")) {
      document.querySelectorAll(`[data-br-card="${CSS.escape(b.id)}"] .br-card__fax`).forEach((el) => {
        if (r.fax) el.querySelector(".tnum").textContent = r.fax; else el.remove();
      });
      b.fax = r.fax || undefined;
    }
    if (r.name && r.name !== b.name) {
      document.querySelectorAll(`#br-name-${CSS.escape(b.id)}, .ft-branch__name, .csheet__name strong`).forEach((el) => { if (el.textContent === b.name) el.textContent = r.name; });
      document.querySelectorAll(`option[value="${CSS.escape(b.id)}"]`).forEach((o) => { o.textContent = o.textContent.replace(b.name, r.name); });
      swap(`Call ${b.name},`, `Call ${r.name},`);
      b.name = r.name;
    }
    const dirOld = directionsUrl(old);
    if (typeof r.lat === "number" || typeof r.lat === "string") { b.lat = Number(r.lat); b.lng = Number(r.lng); }
    b.approx = !!r.location_approximate;
    const dirNew = directionsUrl(b);
    if (dirOld !== dirNew) document.querySelectorAll(`a[href="${CSS.escape(dirOld)}"]`).forEach((a) => a.setAttribute("href", dirNew));
    // NULL hours = the branch uses the business hours (settings.hours).
    if (isHours(r.hours)) b.hours = normHours(r.hours, B.hours.tz); else delete b.hours;
  }
}

/** Branches whose own hours differ from the business hours. */
const ownHoursBranches = (B) => B.branches.filter((b) => b.hours && !sameHours(b.hours, B.hours));
const summaryHtml = (h) => hoursSummary(h).map((g) => `<span class="br-card__hours-g">${esc(g.days)} <span class="tnum">${esc(g.text)}</span></span>`).join(" · ");

/** The "Hours at this branch" line on each branch card (hidden while it uses the business hours). */
function applyBranchCardHours(B) {
  for (const b of B.branches) {
    document.querySelectorAll(`[data-br-card="${CSS.escape(b.id)}"] [data-br-hours]`).forEach((el) => {
      const own = b.hours && !sameHours(b.hours, B.hours);
      el.innerHTML = own ? `<span class="br-card__hours-h">Hours at this branch:</span> ${summaryHtml(b.hours)}` : "";
      el.hidden = !own;
    });
  }
}

function applyHoursTables(B) {
  const rows = hoursTable(B.hours);
  const html = rows.map((r) => `<tr><th scope="row">${esc(r.day)}</th><td class="tnum">${esc(r.text)}</td></tr>`).join("");
  document.querySelectorAll(".ft-hours tbody, .faq-hours tbody").forEach((tb) => { tb.innerHTML = html; });
  // Branches with their own hours are listed under the business-hours tables.
  const own = ownHoursBranches(B);
  const note = own.length
    ? `<h4>Branches with different hours</h4><ul role="list">${own.map((b) => `<li><strong>${esc(b.name)}:</strong> ${summaryHtml(b.hours)}</li>`).join("")}</ul>`
    : "";
  document.querySelectorAll("[data-branch-hours]").forEach((el) => { el.innerHTML = note; el.hidden = !own.length; });
  applyBranchCardHours(B);
}

// ------------------------------------------------------------ settings
function applySettings(B, s) {
  if (!s || typeof s !== "object") return;
  if (isHours(s.hours)) {
    const tz = s.timezone || B.hours.tz;
    Object.assign(B.hours, normHours(s.hours, tz));
    applyHoursTables(B);
  }
  if (s.email && s.email !== B.email) { swap(`mailto:${B.email}`, `mailto:${s.email}`); swap(B.email, s.email); B.email = s.email; }
  if (s.price_source && s.price_source !== B.priceSource) {
    const el = document.querySelector(".cat-source");
    if (el) el.textContent = `Prices: ${s.price_source}`;
    B.priceSource = s.price_source;
  }
  if (s.finishes?.swatches) Object.assign(B.finishes.swatches, s.finishes.swatches);
  // [Owner to fill in: review permission] — reviews stay hidden until the owner says they may be shown.
  if (s.reviews_permission !== true) {
    const rev = document.getElementById("reviews");
    if (rev) rev.hidden = true;
    document.querySelectorAll('a[href="#reviews"]').forEach((a) => { (a.closest("li") || a).hidden = true; });
  }
}

/** Fetch everything in parallel; apply what arrives. Resolves to true when anything was applied. */
export async function load(B, quote) {
  const [products, branches, settings] = await Promise.allSettled([
    rpc("public_products", {}, { timeout: 6000 }),
    rpc("public_branches", {}, { timeout: 6000 }),
    rpc("public_settings", {}, { timeout: 6000 }),
  ]);
  let any = false;
  const run = (name, fn) => { try { fn(); any = true; } catch (err) { console.warn(`[live] ${name} not applied`, err); } };
  // Settings first: branch hours fall back to the business hours.
  if (settings.status === "fulfilled") run("settings", () => applySettings(B, settings.value));
  if (branches.status === "fulfilled" && Array.isArray(branches.value)) run("branches", () => { applyBranches(B, branches.value); applyHoursTables(B); });
  if (products.status === "fulfilled" && Array.isArray(products.value) && products.value.length) run("products", () => applyProducts(B, products.value, quote));
  if (any) window.dispatchEvent(new CustomEvent("site:data", { detail: { B } }));
  return any;
}

