  // ---------- Picker: every drop-down opens a smooth glass sheet ----------
  // The browser's own drop-down list is a plain white box. Each <select> is
  // kept (hidden) so the app's code still reads and hears it, and a button
  // in its place opens an iOS-style sheet: spring up, blur behind, search
  // for long lists, a tick on the current choice, swipe down to close.
  (function picker() {
    const CHEV = '<svg class="pk-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>';
    const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    const escp = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    function labelFor(sel) {
      if (sel.getAttribute("aria-label")) return sel.getAttribute("aria-label");
      if (sel.id) { const l = document.querySelector(`label[for="${CSS.escape(sel.id)}"]`); if (l) return l.textContent.trim(); }
      const wrap = sel.closest("label"); if (wrap) return wrap.textContent.replace(sel.textContent, "").trim();
      const first = sel.options[0]; if (first && !first.value) return first.textContent.replace(/…$/, "").replace(/^Or /, "").replace(/^./, (c) => c.toUpperCase()).trim();
      return "Choose";
    }
    function text(sel) {
      const o = sel.options[sel.selectedIndex];
      return o ? o.textContent.trim() : "";
    }
    function sync(sel) {
      const b = sel._pk; if (!b) return;
      const o = sel.options[sel.selectedIndex];
      const t = text(sel);
      const ph = !o || (!o.value && sel.selectedIndex === 0);
      const span = b.querySelector(".pk-val");
      if (span.textContent !== t) span.textContent = t;
      b.classList.toggle("pk-ph", ph);
      b.disabled = sel.disabled;
    }
    function enhance(sel) {
      if (sel._pk || sel.multiple || sel.size > 1 || sel.closest(".pk-sheet")) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pk-btn" + (sel.className ? " " + sel.className.replace(/\bios\b/, "").trim() : "");
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-label", `${labelFor(sel)}: ${text(sel)}`);
      if (sel.getAttribute("style")) b.setAttribute("style", sel.getAttribute("style"));
      b.innerHTML = `<span class="pk-val"></span>${CHEV}`;
      b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); open(sel, b); });
      sel._pk = b;
      sel.classList.add("pk-native");
      sel.tabIndex = -1;
      sel.setAttribute("aria-hidden", "true");
      sel.insertAdjacentElement("afterend", b);
      sel.addEventListener("change", () => sync(sel));
      // A label pointing at the select now opens the picker.
      if (sel.id) document.querySelectorAll(`label[for="${CSS.escape(sel.id)}"]`).forEach((l) => l.addEventListener("click", (e) => { e.preventDefault(); b.focus(); }));
      sync(sel);
    }
    function scan(root) {
      (root.querySelectorAll ? root.querySelectorAll("select") : []).forEach(enhance);
      document.querySelectorAll("select.pk-native").forEach((s) => {
        sync(s);
        // The app re-drew the page: put a button back if ours was lost.
        if (s._pk && !s._pk.isConnected) { s._pk = null; s.classList.remove("pk-native"); enhance(s); }
      });
    }

    let openSheet = null;
    function close(how) {
      const o = openSheet; if (!o) return;
      openSheet = null;
      o.root.classList.add("pk-out");
      document.documentElement.classList.remove("pk-lock");
      setTimeout(() => o.root.remove(), reduce() ? 0 : 340);
      if (how !== "silent" && o.btn.isConnected) o.btn.focus({ preventScroll: true });
    }
    function choose(sel, i) {
      if (sel.selectedIndex !== i) {
        sel.selectedIndex = i;
        sel.dispatchEvent(new Event("input", { bubbles: true }));
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      sync(sel);
      try { navigator.vibrate && navigator.vibrate(6); } catch (e) { /* not every phone */ }
      setTimeout(() => close(), reduce() ? 0 : 140);
    }
    function open(sel, btn) {
      if (sel.disabled) return;
      close("silent");
      const title = labelFor(sel);
      const opts = [...sel.options];
      const long = opts.length > 8;
      const groupOf = (o) => (o.parentElement && o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : "");
      let rows = "", last = null;
      opts.forEach((o, i) => {
        if (o.hidden) return;
        if (i === 0 && !o.value && /…$/.test(o.textContent.trim())) return; // "Choose…" placeholder
        const g = groupOf(o);
        if (g !== last) { if (g) rows += `<li class="pk-group" role="presentation">${escp(g)}</li>`; last = g; }
        const on = i === sel.selectedIndex;
        rows += `<li role="option" aria-selected="${on}" ${o.disabled ? 'aria-disabled="true"' : ""} data-i="${i}" tabindex="-1" class="pk-row${on ? " on" : ""}${!o.value ? " pk-none" : ""}"><span>${escp(o.textContent.trim())}</span><i>${on ? TICK : ""}</i></li>`;
      });
      const root = document.createElement("div");
      root.className = "pk-root";
      root.innerHTML = `<div class="pk-dim"></div>
        <div class="pk-sheet" role="dialog" aria-modal="true" aria-label="${escp(title)}">
          <div class="pk-grab"><span></span></div>
          <div class="pk-head"><b>${escp(title)}</b><button type="button" class="pk-done">Done</button></div>
          ${long ? `<div class="pk-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" placeholder="Search" aria-label="Search ${escp(title)}"></div>` : ""}
          <ul class="pk-list" role="listbox" aria-label="${escp(title)}">${rows}</ul>
        </div>`;
      document.body.appendChild(root);
      document.documentElement.classList.add("pk-lock");
      openSheet = { root, btn, sel };
      const sheet = root.querySelector(".pk-sheet");
      const list = root.querySelector(".pk-list");
      const onRow = list.querySelector(".pk-row.on");
      if (onRow) onRow.scrollIntoView({ block: "center" });
      (root.querySelector(".pk-search input") || onRow || list.querySelector(".pk-row") || sheet).focus({ preventScroll: true });
      root.querySelector(".pk-dim").addEventListener("click", () => close());
      root.querySelector(".pk-done").addEventListener("click", () => close());
      list.addEventListener("click", (e) => {
        const r = e.target.closest(".pk-row"); if (!r || r.getAttribute("aria-disabled")) return;
        list.querySelectorAll(".pk-row.on").forEach((x) => { x.classList.remove("on"); x.setAttribute("aria-selected", "false"); x.querySelector("i").innerHTML = ""; });
        r.classList.add("on"); r.setAttribute("aria-selected", "true"); r.querySelector("i").innerHTML = TICK;
        choose(sel, Number(r.dataset.i));
      });
      const search = root.querySelector(".pk-search input");
      if (search) search.addEventListener("input", () => {
        const q = search.value.trim().toLowerCase();
        list.querySelectorAll(".pk-row").forEach((r) => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); });
        list.querySelectorAll(".pk-group").forEach((g) => { g.hidden = !!q; });
      });
      root.addEventListener("keydown", (e) => {
        const rowsNow = [...list.querySelectorAll(".pk-row:not([hidden])")];
        const at = rowsNow.indexOf(document.activeElement);
        if (e.key === "Escape") { e.preventDefault(); close(); }
        else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const n = rowsNow[Math.max(0, Math.min(rowsNow.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))];
          if (n) n.focus();
        } else if ((e.key === "Enter" || e.key === " ") && at >= 0) { e.preventDefault(); rowsNow[at].click(); }
        else if (e.key === "Tab") { e.preventDefault(); (search || rowsNow[0] || sheet).focus(); }
      });
      // Swipe the sheet down to close it.
      let y0 = null, dy = 0;
      sheet.addEventListener("pointerdown", (e) => {
        if (!e.target.closest(".pk-grab, .pk-head") && list.scrollTop > 0) return;
        if (e.target.closest("input, button")) return;
        y0 = e.clientY; dy = 0; sheet.style.transition = "none";
      });
      window.addEventListener("pointermove", function mv(e) {
        if (!openSheet || openSheet.root !== root) return window.removeEventListener("pointermove", mv);
        if (y0 == null) return;
        dy = Math.max(0, e.clientY - y0);
        if (dy > 4) sheet.style.transform = `translateY(${dy}px)`;
      });
      window.addEventListener("pointerup", function up() {
        if (!openSheet || openSheet.root !== root) return window.removeEventListener("pointerup", up);
        if (y0 == null) return;
        y0 = null; sheet.style.transition = "";
        if (dy > 90) close(); else sheet.style.transform = "";
      });
    }

    scan(document);
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === "SELECT") enhance(n); else if (n.querySelector && n.querySelector("select")) scan(n); }
      document.querySelectorAll("select.pk-native").forEach(sync);
    }).observe(document.body, { childList: true, subtree: true });
    // Code that sets a select's value without an event: keep the button's words right.
    document.addEventListener("input", (e) => { if (e.target && e.target.tagName === "SELECT") sync(e.target); }, true);
    setInterval(() => document.querySelectorAll("select.pk-native").forEach(sync), 800);
  })();

