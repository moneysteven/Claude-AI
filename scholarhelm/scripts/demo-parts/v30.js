  // ======== V30: sign-in with Google, Apple or email for everyone (owner, 27 December 2026) ========
  // The owner: "everyone should have an option that says sign in with Gmail or email ... And please
  // remove to sign up with student ID and all of that." After "Who are you?" every role (Parent,
  // Student, Teacher, School admin) sees the same: Continue with Apple, Continue with Google, then
  // email and password with "Forgot your password?". Apple stays because the App Store asks for it
  // wherever Google sign-in is offered. Face ID / fingerprint quick sign-in stays. The school code,
  // student number and PIN sign-in is gone; the student number stays on school records only.
  // Google and Apple only sign in an email the school has put on an account (the real app: Supabase
  // with sign-ups off and a check in the access token hook). Simulated here: no real account is used.
  const V30_NOT_LINKED = (kind) => `This ${kind === "apple" ? "Apple" : "Google"} account isn't linked to a school account yet. Ask your school to add this email.`;
  // A student's sign-in email: the one the school typed, or none ("No sign-in email yet").
  const v30StuEmail = (k) => (k && !k.noEmail ? auNorm(k.email || emailOf("student", k)) : "");
  const v30AccountFor0 = accountFor;
  accountFor = function (role, email) {
    if (role !== "student") return v30AccountFor0(role, email);
    const e = auNorm(email); if (!e) return null;
    if (mineFor && mineFor(role, e)) return v30AccountFor0(role, e);
    return everyone().find((k) => v30StuEmail(k) === e) || null;
  };
  ssoButtons = function () {
    return `<div class="sso v30-sso">
      <button type="button" class="sso-btn apple" data-v30-sso="apple"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.6-3.9zM14 5.3c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z"/></svg>Continue with Apple</button>
      <button type="button" class="sso-btn google" data-v30-sso="google"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.7H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14c-.2-.7-.4-1.3-.4-2s.1-1.4.4-2V7.2H2.1a11 11 0 0 0 0 9.6L5.7 14z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7.2L5.7 10c.9-2.6 3.4-4.6 6.3-4.6z"/></svg>Continue with Google</button>
      <p class="sso-note">Simulated in this preview: no real Apple or Google account is used. Only an email the school has added can sign in.</p>
    </div><div class="or v30-or"><span>or continue with email</span></div>`;
  };
  // The account picker: one account the school has added, and one it hasn't.
  function v30Picker(kind) {
    const role = S.role;
    let good = "";
    try {
      if (auPrim()) good = role === "parent" ? (PR.parents.find((p) => p.phone === "876-555-0170") || {}).email : role === "teacher" ? (PR.teachers.find((x) => x.staffId === "DPS-3B") || {}).email : PR.admin.email;
      else good = role === "student" ? v30StuEmail(everyone().find((k) => k.name === "Tajay Brown") || findStudent("st0")) : role === "parent" ? emailOf("parent", S.parents.find((x) => x.phone === "876-555-0101")) : role === "teacher" ? emailOf("teacher", classes.find((c) => c.id === "c11b")) : (S.staff.find((x) => x.adminId === "ADM-DHS-01") || S.staff[0]).email;
    } catch (_) { good = ""; }
    const accounts = [...(good ? [auNorm(good)] : []), "new.person@gmail.com"];
    const el = sheet(`<b>${kind === "apple" ? "Sign in with Apple" : "Choose a Google account"}</b><span class="sub">to continue to ScholarHelm JA</span>
      <div class="card list">${accounts.map((a) => `<button type="button" class="row tap sso-acc" data-v30-acc="${esc(a)}"><span class="avatar" style="--av:${avColor(a)};width:34px;height:34px;font-size:13px">${esc(a[0].toUpperCase())}</span><span class="main"><span class="title">${esc(a)}</span></span></button>`).join("")}</div>
      <form class="v30-other"><label class="field"><span class="field-label">Use another account</span><input class="ios" type="email" name="e" autocomplete="off" placeholder="you@gmail.com"></label><button class="btn gray small" type="submit">Continue</button></form>
      <span class="sub">Simulated in this preview: no real ${kind === "apple" ? "Apple" : "Google"} account is used.</span>`);
    el.classList.add("v30-sso-sheet");
    const pick = (email) => {
      closeSheet(el);
      const hit = auFind(role, email);
      if (!hit) return formError("au-error", V30_NOT_LINKED(kind));
      auClearFails("pw:" + auNorm(email)); AU.shared = false; AU.show = false;
      return auAfterPassword(hit);
    };
    el.addEventListener("click", (e) => { const a = e.target.closest("[data-v30-acc]"); if (a) pick(a.dataset.v30Acc); });
    el.querySelector(".v30-other").addEventListener("submit", (e) => { e.preventDefault(); e.stopPropagation(); const v = String(e.target.querySelector("input").value || "").trim(); if (v) pick(v); });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-v30-sso]"); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); v30Picker(b.dataset.v30Sso);
  }, true);
  // Students: the same screen as everyone (the old landing had the student ID, sign-up and finder).
  signinView = function () {
    if (AU.view) return auScreens();
    const back = ROLE_LOCK ? "" : `<div class="thread-head"><button class="back" data-role-back="1">${I.chev}Back</button></div>`;
    const note = ROLE_LOCK ? "" : `<p class="role-remembered">Signing in as <b>Student</b>. This phone remembers. <button type="button" class="link-btn" data-role-back="1">Change role</button></p>`;
    return `${back}<div class="auth">${authHero("Sign In", `to ScholarHelm JA for ${ROLE_FOR.student}`).replace("<!--bio-->", "")}${note}
      ${bioButton() ? `${bioButton()}<div class="or"><span>or</span></div>` : ""}${auSignInForm("student")}
      <p class="footnote v30-foot">No sign-in email yet? Ask your school office to add one. A parent's Gmail is fine for a younger pupil.</p></div>`;
  };
  studentLanding = function () { return signinView(); };
  // The old student sign-up screens are not reachable any more.
  const v30StuGo0 = stuGo;
  stuGo = function (view, id) { return v30StuGo0(view === "activate" || view === "signin" ? "list" : view, id); };
  // Test Accounts: the student row shows an email like everyone's.
  const v30Demo0 = demoAccounts;
  demoAccounts = function () {
    v30Demo0();
    const sh = $(".demo-acc-sheet"); if (!sh) return;
    const t = everyone().find((k) => k.name === "Tajay Brown"), b = sh.querySelector('[data-demo-acc="student"]'), row = b && b.closest(".demo-acc-row"), m = row && row.querySelector(".au-acc-mail code");
    if (m && t) m.textContent = v30StuEmail(t);
  };
