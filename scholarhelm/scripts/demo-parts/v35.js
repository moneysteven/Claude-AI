  // ======== V35: Checkpoint 7 (owner, 28 December 2026) ========
  // "7. Delete my account, privacy policy route, safe areas."
  //  - Settings, every role: "Delete my account". The sheet says what is deleted and what the school
  //    keeps, asks the person to confirm it is them (password, or the authenticator code when they
  //    have one), to type DELETE, and to confirm once more. Every account in this preview is a test
  //    account, so the answer is always "Demo account: nothing was deleted" (the real app deletes at
  //    once with its Edge Function, and refuses the same way for demo accounts on the server).
  //  - The Privacy Policy: the same words as the real app's page and its static file (V35_POLICY is
  //    read from app/src/legal/privacy-policy.json at build time), with the draft banner. Opened from
  //    the welcome and sign-in footers, Settings, Privacy and the Delete my account sheet.
  //  - Safe areas: every inset in the stylesheet goes through --sh-safe-* (demo-v35-patches.py).
  const v35Esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function v35PolicyHtml() {
    const P = V35_POLICY;
    return `<div class="v35-pp" data-privacy-policy="">
      <p class="v35-pp-banner" role="note"><b>${v35Esc(P.banner)}</b></p>
      <h1 class="v35-pp-title">${v35Esc(P.title)}</h1>
      <p class="v35-pp-dates">${v35Esc(P.draftDate)}. ${v35Esc(P.effective)}.</p>
      ${P.sections.map((s) => `<section class="card pad v35-pp-sec" id="v35-pp-${v35Esc(s.id)}"><h2>${v35Esc(s.heading)}</h2>
        ${(s.paragraphs || []).map((p) => `<p>${v35Esc(p)}</p>`).join("")}
        ${s.list && s.list.length ? `<ul>${s.list.map((p) => `<li>${v35Esc(p)}</li>`).join("")}</ul>` : ""}
        ${(s.after || []).map((p) => `<p>${v35Esc(p)}</p>`).join("")}</section>`).join("")}
      <p class="footnote">The same page is published as a plain web page for the app store listings (${v35Esc(P.staticPath)}).</p>
    </div>`;
  }
  function v35OpenPolicy() {
    let el = document.getElementById("v35-policy-page"); if (el) el.remove();
    el = document.createElement("div");
    el.id = "v35-policy-page"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Privacy Policy");
    el.innerHTML = `<div class="v35-pp-bar"><button type="button" class="btn gray small" data-v35-policy-close="">Close</button></div>${v35PolicyHtml()}`;
    document.body.appendChild(el); document.body.classList.add("v35-policy-open");
    el.querySelector("[data-v35-policy-close]").focus();
  }
  function v35ClosePolicy() { const el = document.getElementById("v35-policy-page"); if (el) el.remove(); document.body.classList.remove("v35-policy-open"); }
  const V35_FOOT = `<p class="v35-policy-foot"><button type="button" class="link-btn" data-v35-policy="">Privacy Policy</button></p>`;

  // ---------- Delete my account ----------
  const V35 = { step: "about", typed: "", err: "" };
  function v35Gone() {
    const r = S.role;
    return `<b class="v35-h">Deleted at once</b><ul class="v35-list">
      <li>Your sign-in account, so you can no longer sign in</li>
      <li>The phones and computers you are signed in on, and any Face ID, fingerprint or PIN set up to open the app</li>
      <li>Push alerts on your devices</li>
      <li>Your personal settings, My Bus Zone and bus notify-me requests</li>
      ${r === "parent" || r === "pparent" ? "<li>Your links to your children (the school is told)</li>" : ""}
      ${r === "student" ? "<li>Your sign-in on your student record (your parents are told)</li>" : ""}</ul>
      <b class="v35-h">Kept by the school</b><p class="v35-p">School records such as attendance, marks, reports and messages belong to the school and are kept under the school's own retention rules. Where they name you, they will show "Deleted account".</p>
      <p class="v35-p">You will be signed out on every phone and computer.</p>`;
  }
  function v35StepHtml() {
    const me = auMe(), tfa = me && auTfa(me.email), n = { about: 1, reauth: 2, type: 3, final: 4 }[V35.step];
    const err = V35.err ? `<div class="form-error v35-err" role="alert"><b>Your account was not deleted.</b> ${v35Esc(V35.err)}</div>` : "";
    const step = n ? `<span class="v35-step">Step ${n} of 4</span>` : "";
    if (V35.step === "about") return `<b>Delete my account</b>${step}${v35Gone()}<button type="button" class="link-btn v35-left" data-v35-policy="">Read the Privacy Policy</button>${err}<button type="button" class="btn big v35-danger" data-v35-del="continue">Continue</button>`;
    if (V35.step === "reauth") return `<b>Delete my account</b>${step}<b class="v35-h">Confirm it's you</b><form id="v35-reauth" class="v35-form" novalidate>
      ${tfa ? `<label class="field"><span class="field-label">6-digit code from your authenticator app</span><input class="big-input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>`
            : `<label class="field"><span class="field-label">Password</span><input class="big-input" name="pw" type="password" autocomplete="current-password"></label>`}
      ${err}<button class="btn filled big" type="submit">Confirm</button></form>`;
    if (V35.step === "type") return `<b>Delete my account</b>${step}<label class="field"><span class="field-label">Type DELETE to confirm</span><input class="big-input" id="v35-type" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${v35Esc(V35.typed)}"></label><span class="sub">In capital letters.</span>${err}<button type="button" class="btn big v35-danger" data-v35-del="type" ${V35.typed === "DELETE" ? "" : "disabled"}>Continue</button>`;
    if (V35.step === "final") return `<b>Delete my account</b>${step}<b class="v35-h">Delete your account now?</b><p class="v35-p">This cannot be undone. To use ScholarHelm JA again, your school would have to give you a new account.</p>${err}<button type="button" class="btn big v35-danger" data-v35-del="final">Yes, delete my account</button>`;
    return `<b>Demo account: nothing was deleted</b><p class="v35-p" role="status">Every account in this preview is a test account, so it was kept. On a real account, everything listed would now be deleted and you would be signed out everywhere.</p>`;
  }
  function v35Draw() {
    const box = document.querySelector(".v35-del-sheet .sso-box"); if (!box) return;
    const cancel = box.querySelector(".sso-cancel");
    box.querySelectorAll(":scope > :not(.sso-cancel)").forEach((x) => x.remove());
    cancel.insertAdjacentHTML("beforebegin", `<div class="v35-del" data-delete-step="${V35.step === "done" ? "demo" : V35.step}">${v35StepHtml()}</div>`);
    cancel.textContent = V35.step === "done" ? "Close" : "Keep my account";
    const f = box.querySelector("input"); if (f) f.focus();
  }
  function v35OpenDelete() {
    V35.step = "about"; V35.typed = ""; V35.err = "";
    const el = sheet(""); el.classList.add("v35-del-sheet"); v35Draw();
  }
  const v35Settings0 = views.settings;
  views.settings = function () {
    const h = v35Settings0.apply(this, arguments);
    if (!S.role || !signedIn(S.role) || h.includes('id="v35-delete"')) return h;
    const card = `<section class="group" id="v35-delete"><div class="group-head"><span class="group-title">Delete my account</span></div><div class="card list">
      <button type="button" class="row tap danger" data-v35-del="open"><span class="main"><span class="title">Delete my account</span><span class="detail">Deletes your sign-in and everything that is yours alone. School records stay with the school.</span></span>${I.chev}</button>
      <button type="button" class="row tap" data-v35-policy=""><span class="main"><span class="title">Privacy Policy</span><span class="detail">What is kept, why, who sees it and your rights</span></span>${I.chev}</button></div></section>`;
    const at = h.lastIndexOf('<div class="tab-space">');
    return at < 0 ? h + card : h.slice(0, at) + card + h.slice(at);
  };
  // Privacy (the tool): a link to the full Privacy Policy and to Delete my account.
  const v35Tool0 = toolHtml;
  toolHtml = function () {
    const h = v35Tool0();
    return S.tool && S.tool.kind === "v21privacy" && !h.includes("data-v35-policy")
      ? h + `<section class="group"><div class="group-head"><span class="group-title">Privacy Policy</span></div><div class="card list"><button type="button" class="row tap" data-v35-policy=""><span class="main"><span class="title">Read the Privacy Policy</span></span>${I.chev}</button><button type="button" class="row tap" data-go="settings" data-v35-to-delete=""><span class="main"><span class="title">Delete my account (in Settings)</span></span>${I.chev}</button></div></section>`
      : h;
  };
  // The welcome and sign-in footers.
  const v35Render0 = render;
  render = function () {
    v35Render0();
    const v = $("#view"); if (!v) return;
    v.querySelectorAll(".brand-foot").forEach((b) => { if (!(b.nextElementSibling && b.nextElementSibling.classList.contains("v35-policy-foot"))) b.insertAdjacentHTML("afterend", V35_FOOT); });
    if (!(S.role && signedIn(S.role)) && !v.querySelector(".v35-policy-foot")) v.insertAdjacentHTML("beforeend", V35_FOOT);
  };
  document.addEventListener("click", (e) => {
    const hit = (s) => e.target.closest && e.target.closest(s);
    let el;
    if (hit("[data-v35-policy]")) { e.preventDefault(); e.stopImmediatePropagation(); v35OpenPolicy(); return; }
    if (hit("[data-v35-policy-close]")) { e.preventDefault(); v35ClosePolicy(); return; }
    if ((el = hit("[data-v35-del]"))) {
      e.preventDefault(); e.stopImmediatePropagation();
      const a = el.dataset.v35Del; V35.err = "";
      if (a === "open") return v35OpenDelete();
      if (a === "continue") { V35.step = "reauth"; return v35Draw(); }
      if (a === "type" && V35.typed === "DELETE") { V35.step = "final"; return v35Draw(); }
      if (a === "final") { try { audit("Delete my account on a test account: nothing was deleted"); } catch (_) { /* fine */ } V35.step = "done"; return v35Draw(); }
    }
  }, true);
  document.addEventListener("input", (e) => {
    if (!e.target || e.target.id !== "v35-type") return;
    V35.typed = e.target.value.trim();
    const b = document.querySelector('[data-v35-del="type"]'); if (b) b.disabled = V35.typed !== "DELETE";
  });
  window.addEventListener("submit", async (e) => {
    const f = e.target; if (!f || f.id !== "v35-reauth") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const me = auMe(), v = Object.fromEntries(new FormData(f).entries()), t = me && auTfa(me.email);
    if (!me) { V35.err = "Your session has ended. Please sign in again."; return v35Draw(); }
    if (t) { if (!(await auTotpOk(t.secret, String(v.code || "")))) { V35.err = "That code isn't right."; return v35Draw(); } }
    else if (!auPwOk(me, String(v.pw || ""))) { V35.err = "That password isn't right."; return v35Draw(); }
    V35.err = ""; V35.step = "type"; v35Draw();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.getElementById("v35-policy-page")) v35ClosePolicy(); });
  window.__v35 = { policy: () => V35_POLICY, step: () => V35.step, tabs: () => tabsFor().map((t) => t[0]), audits: () => (S.audit || []).filter((r) => r.text === "Delete my account on a test account: nothing was deleted").length };
