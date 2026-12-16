/* V15 (step 4c, owner 16 December 2026): permission slips are signed. After
   "I Give Permission" or "I Don't Give Permission" a Sign section opens: draw
   with a finger or mouse (optional, with Clear), type the full name and tick
   "I am the parent or guardian of ...". With a keyboard or screen reader the
   typed name alone is the signature, and the screen says so. Nothing is sent
   until "Sign and Send". Same limits as the real app: a 320 by 120 box,
   whole-number points, at most 40 strokes and 1,200 points. Demo only: the
   answer stays on this phone. */
(function () {
  const W = 320, H = 120, MAX_STROKES = 40, MAX_POINTS = 1200;
  const v15Points = (s) => s.reduce((n, x) => n + x.length / 2, 0);
  const v15Svg = (strokes, name) => `<svg class="v15-sig-view" viewBox="0 0 ${W} ${H}" role="img" aria-label="Signature of ${esc(name)}">${strokes
    .map((s) => s.length === 2 ? `<circle cx="${s[0]}" cy="${s[1]}" r="1.5" />` : `<polyline points="${s.join(" ")}" />`).join("")}</svg>`;
  const slipOf = (did, kid) => { const d = S.docs.find((x) => x.id === did); return d && d.type === "slip" ? { d, k: findStudent(kid) } : null; };

  function v15Pad(host) {
    const c = host.querySelector("canvas"), ctx = c.getContext("2d"), strokes = [];
    const ratio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    c.width = W * ratio; c.height = H * ratio; ctx.scale(ratio, ratio);
    const ink = () => getComputedStyle(host).color || "#000";
    function paint() {
      ctx.clearRect(0, 0, W, H); ctx.strokeStyle = ink(); ctx.fillStyle = ink(); ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
      strokes.forEach((s) => { ctx.beginPath(); ctx.moveTo(s[0], s[1]); for (let i = 2; i < s.length; i += 2) ctx.lineTo(s[i], s[i + 1]); if (s.length === 2) ctx.arc(s[0], s[1], 1.5, 0, 7); s.length === 2 ? ctx.fill() : ctx.stroke(); });
      c.dataset.empty = strokes.length ? "false" : "true";
    }
    let live = null;
    const at = (e) => { const r = c.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(W, (e.clientX - r.left) * W / r.width))), Math.round(Math.max(0, Math.min(H, (e.clientY - r.top) * H / r.height)))]; };
    c.addEventListener("pointerdown", (e) => {
      if (strokes.length >= MAX_STROKES || v15Points(strokes) >= MAX_POINTS) return;
      e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (_) { /* optional */ }
      live = at(e); strokes.push(live); paint();
    });
    c.addEventListener("pointermove", (e) => {
      if (!live || v15Points(strokes) >= MAX_POINTS) return;
      const [x, y] = at(e), n = live.length; if (live[n - 2] === x && live[n - 1] === y) return;
      live.push(x, y); paint();
    });
    const end = () => { live = null; };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end); c.addEventListener("pointerleave", end);
    host.querySelector("[data-v15-clear]").addEventListener("click", () => { strokes.length = 0; paint(); c.focus(); });
    paint();
    return { strokes: () => strokes.filter((s) => s.length >= 2).map((s) => s.slice()) };
  }

  function v15Open(btn) {
    const [did, kid, ans] = btn.dataset.slip.split("|"), x = slipOf(did, kid); if (!x) return;
    const body = btn.closest(".doc-body"); if (!body) return;
    body.querySelectorAll("[data-slip]").forEach((b) => { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); b.classList.toggle("v15-chosen", b === btn); });
    let sec = body.querySelector("#v15-sign"); if (sec) sec.remove();
    const me = whoAmI(), typed = (body.querySelector("#slip-name") || {}).value || (me ? me.name : "");
    sec = document.createElement("form"); sec.id = "v15-sign"; sec.className = "v15-sign"; sec.noValidate = true; sec.setAttribute("aria-labelledby", "v15-sign-h");
    sec.innerHTML = `<h3 id="v15-sign-h" tabindex="-1">Sign</h3>
      <p class="v15-choice">You chose: <b>${ans === "yes" ? "Yes, I give permission" : "No, I don't give permission"}</b> for ${esc(first(x.k.name))}.</p>
      <div class="v15-pad"><span class="field-label" id="v15-pad-l">Draw your signature (optional)</span>
        <canvas role="img" aria-labelledby="v15-pad-l" aria-describedby="v15-pad-help" tabindex="0" data-signature-pad="1" data-empty="true"></canvas>
        <button type="button" class="btn gray small" data-v15-clear="1">Clear</button></div>
      <p class="v15-help" id="v15-pad-help">No drawing? Your typed full name is your signature. With a keyboard or screen reader, type your name: that is enough.</p>
      <label class="field"><span class="field-label">Your full name</span><input class="ios" id="v15-name" autocomplete="name" value="${esc(typed)}" maxlength="80"></label>
      <label class="v15-declare"><input type="checkbox" id="v15-declared"> <span>I am the parent or guardian of ${esc(x.k.name)}.</span></label>
      <div class="form-error" id="v15-error" role="alert"></div>
      <button type="submit" class="btn filled big">Sign and Send</button>
      <button type="button" class="btn gray big" data-v15-cancel="1">Cancel</button>`;
    body.appendChild(sec);
    const pad = v15Pad(sec.querySelector(".v15-pad"));
    sec.querySelector("[data-v15-cancel]").addEventListener("click", () => { sec.remove(); body.querySelectorAll("[data-slip]").forEach((b) => { b.removeAttribute("aria-pressed"); b.classList.remove("v15-chosen"); }); btn.focus(); });
    sec.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = sec.querySelector("#v15-name").value.trim().replace(/\s+/g, " ");
      if (!/^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ .'-]*$/.test(name) || name.split(" ").length < 2) return formError("v15-error", "Type your full name, first and last, to sign.");
      if (!sec.querySelector("#v15-declared").checked) return formError("v15-error", `Tick the box to confirm you are ${first(x.k.name)}'s parent or guardian.`);
      const strokes = pad.strokes();
      x.d.signed[kid] = { ok: ans === "yes", by: name, at: new Date(), strokes: strokes.length ? strokes : null, declared: true };
      closePanel();
      banner({ app: "ScholarHelm JA", title: ans === "yes" ? "Permission given and signed" : "Reply signed and sent", body: `${x.d.title} · ${first(x.k.name)}. The school has your signed answer.` });
      rerenderKeepScroll();
    });
    const h = sec.querySelector("#v15-sign-h"); sec.scrollIntoView({ block: "nearest" }); h.focus({ preventScroll: true });
  }

  // The answer buttons now open the Sign section instead of sending at once.
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#panel [data-slip]"); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); v15Open(b);
  }, true);

  // Every slip panel: the name is asked in the Sign section; a signed slip shows the signature.
  let lastDoc = null;
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("[data-doc]"); if (t) lastDoc = t.dataset.doc; }, true);
  function v15Decorate(p) {
    const body = p.querySelector(".doc-body"); if (!body || body.dataset.v15) return;
    const b = body.querySelector("[data-slip]");
    if (b) {
      body.dataset.v15 = "1";
      const nameField = body.querySelector("#slip-name"); if (nameField) nameField.closest("label").hidden = true;
      const note = document.createElement("p"); note.className = "v15-help"; note.textContent = "Choose your answer, then sign it below. Nothing is sent until you sign.";
      b.parentNode.insertBefore(note, b);
      return;
    }
    if (!lastDoc) return;
    const [did, kid] = lastDoc.split("|"), x = kid && slipOf(did, kid), s2 = x && x.d.signed[kid], ok = body.querySelector(".upl-ok");
    if (!s2 || !ok) return;
    body.dataset.v15 = "1";
    const sig = document.createElement("div"); sig.className = "v15-signed";
    sig.innerHTML = s2.strokes ? v15Svg(s2.strokes, s2.by) : `<p class="v15-help">Signed with the typed name (no drawing).</p>`;
    if (s2.declared) sig.innerHTML += `<p class="v15-help">${esc(s2.by)} confirmed: "I am the parent or guardian of ${esc(x.k.name)}."</p>`;
    ok.insertAdjacentElement("afterend", sig);
  }
  new MutationObserver(() => { const p = document.getElementById("panel"); if (p) v15Decorate(p); }).observe(document.body, { childList: true });
})();
