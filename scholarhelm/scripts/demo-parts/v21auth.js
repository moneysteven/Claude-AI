  // ======== V21 (25 December 2026): signing in works as it does in the real app ========
  // The coordinator's decisions on the real-app audit: email (or school code and student number)
  // and a password with the real rules; Show or Hide; a Caps Lock warning; "Shared computer, don't
  // save"; lock for 15 minutes after 5 wrong passwords, with growing waits before that; forgot
  // password by an emailed link (a test inbox stands in for email) that works once for 15 minutes;
  // set-up codes; an authenticator app with a QR code, a set-up key and 10 backup codes (required
  // for staff, optional for families); people stay signed in until they tap Sign Out, and a
  // Face ID lock when the app opens. Apple, Google and texted codes stay hidden until the school
  // switches them on, as in the real app. Everything is kept on this phone only.
  var AU_PW = "ScholarHelm-2027-JA";
  var AU = { show: false, view: null, ctx: null, err: "" };
  const auLs = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* this phone won't remember */ } } };
  const auHash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return "h" + h.toString(36) + s.length; };
  const auNorm = (e) => String(e || "").trim().toLowerCase();
  const auCommon = ["password", "qwerty", "123456", "letmein", "welcome", "iloveyou", "jamaica", "scholarhelm", "admin", "monkey", "dragon", "football", "sunshine", "princess"];
  // The real rules: at least 15 characters, letters and numbers, not common, not your name or school.
  function auRule(pw, name) {
    const p = String(pw || ""), low = p.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (p.length < 15) return "Use at least 15 characters. Three or four words with a number work well.";
    if (!/[a-z]/i.test(p) || !/\d/.test(p)) return "Use letters and at least one number.";
    if (auCommon.some((w) => low === w || (low.startsWith(w) && low.length - w.length <= 4 && !/[a-z]{4,}/.test(low.slice(w.length))))) return "That password is too common. Choose another.";
    const words = [...String(name || "").split(/\s+/), ...String(HOME.name || "").split(/\s+/)].map((w) => w.toLowerCase().replace(/[^a-z]/g, "")).filter((w) => w.length > 3 && !/^(high|school|primary|junior)$/.test(w));
    if (words.some((w) => low.includes(w))) return "Don't use your own name or your school's name.";
    return "";
  }
  // ---------- Who an email or student number belongs to ----------
  const auPrim = () => lvLevel(lvAssign().main) === "primary";
  function auFind(role, email) {
    const e = auNorm(email); if (!e) return null;
    if (auPrim()) {
      if (role === "parent") { const p = PR.parents.find((x) => auNorm(x.email) === e && PR.kids.some((k) => k.parentIds.includes(x.id))); return p && { prim: "pparent", id: p.id, name: p.name, email: e }; }
      if (role === "teacher") { const t = PR.teachers.find((x) => auNorm(x.email) === e); return t && { prim: "pteacher", id: t.id, name: t.name, email: e, staff: true }; }
      if (role === "admin") return auNorm(PR.admin.email) === e ? { prim: "padmin", id: PR.admin.id, name: PR.admin.name, email: e, staff: true } : null;
      return null;
    }
    const acc = accountFor(role, e); if (!acc) return null;
    return { role, acc, email: e, staff: role === "teacher" || role === "admin", name: role === "teacher" ? acc.teacher : acc.name };
  }
  // A student signs in with the school code and their student number.
  const auSchoolCode = () => `${lvInitials(HOME.name)}-${HOME.parish}`;
  function auFindStudent(no) {
    const n = String(no || "").trim().toUpperCase().replace(/\s+/g, "");
    const st = [...S.students, ...S.registry].find((x) => String(x.no).toUpperCase().replace(/\s+/g, "") === n && x.schoolId === "dhs");
    return st ? { role: "student", acc: st, email: "student:" + st.no, name: st.name, student: true } : null;
  }
  const auPwOk = (hit, pw) => { const own = auLs.get("sc-v21-pw", {})[hit.email]; return own ? own === auHash(pw) : pw === AU_PW; };
  // ---------- Lock after 5 wrong passwords, growing waits before that ----------
  function auLock(key) {
    const f = auLs.get("sc-v21-fails", {})[key]; if (!f) return "";
    if (f.until && f.until > Date.now()) return `Account locked for 15 minutes, until ${fmtTime(new Date(f.until))}. You can reset your password while you wait.`;
    if (f.wait && f.wait > Date.now()) { const s = Math.ceil((f.wait - Date.now()) / 1000); return `Please wait ${s} second${s === 1 ? "" : "s"} and try again.`; }
    return "";
  }
  function auFail(key) {
    const all = auLs.get("sc-v21-fails", {}), f = all[key] && !(all[key].until && all[key].until < Date.now()) ? all[key] : { n: 0 };
    f.n = (f.n || 0) + 1;
    if (f.n >= 5) { f.until = Date.now() + 15 * 60e3; f.n = 0; try { audit(`Account locked after 5 wrong passwords`); } catch (_) { /* fine */ } }
    else if (f.n >= 3) f.wait = Date.now() + 2 ** (f.n - 2) * 1000;
    all[key] = f; auLs.set("sc-v21-fails", all);
    return f.until ? auLock(key) : f.n >= 3 ? `That password isn't right. ${auLock(key)}` : "The email or password isn't right.";
  }
  const auClearFails = (key) => { const all = auLs.get("sc-v21-fails", {}); delete all[key]; auLs.set("sc-v21-fails", all); };
  // ---------- The test inbox (stands in for email in this preview) ----------
  function auMail(to, subject, body, link) {
    const box = auLs.get("sc-v21-inbox", []); box.unshift({ id: "m" + Date.now() + Math.floor(Math.random() * 999), to, subject, body, link: link || null, at: Date.now() }); auLs.set("sc-v21-inbox", box.slice(0, 40));
    banner({ app: "Mail", title: subject, body: `To ${to}. Open Test Inbox to read it.` });
  }
  function auInbox(openId) {
    const box = auLs.get("sc-v21-inbox", []), m = openId && box.find((x) => x.id === openId);
    if (m) return sheet(`<b>${esc(m.subject)}</b><span class="sub">To ${esc(m.to)} · ${esc(fmtDate(new Date(m.at).toISOString().slice(0, 10), true))}, ${esc(fmtTime(new Date(m.at)))}</span>
      <div class="card pad au-mail">${m.body.split("\n").map((l) => `<p>${esc(l)}</p>`).join("")}</div>
      ${m.link ? `<button type="button" class="btn filled big" data-au-link="${esc(m.id)}">${esc(m.link.label)}</button>` : ""}<button type="button" class="btn gray big" data-au="inbox">All Emails</button>`);
    sheet(`<b>Test Inbox</b><span class="sub">Emails the app sends land here in this preview. In the real app they go to the person's own email.</span>
      ${box.length ? `<div class="card list">${box.map((x) => `<button type="button" class="row tap" data-au-mail="${esc(x.id)}"><span class="main"><span class="title">${esc(x.subject)}</span><span class="detail">To ${esc(x.to)} · ${esc(fmtTime(new Date(x.at)))}</span></span>${I.chev}</button>`).join("")}</div>` : `<div class="card"><div class="empty">No emails yet.</div></div>`}`);
  }
  // ---------- Authenticator app (TOTP, RFC 6238), checked for real ----------
  const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const auSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => B32[b % 32]).join("");
  function auB32(s) { let bits = "", out = []; for (const c of s.replace(/\s/g, "")) bits += B32.indexOf(c).toString(2).padStart(5, "0"); for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return new Uint8Array(out); }
  async function auTotp(secret, step) {
    const c = new ArrayBuffer(8), v = new DataView(c); v.setUint32(4, step >>> 0); v.setUint32(0, Math.floor(step / 2 ** 32));
    const key = await crypto.subtle.importKey("raw", auB32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, c)), o = h[h.length - 1] & 15;
    return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
  }
  async function auTotpOk(secret, code) { const t = Math.floor(Date.now() / 30000); for (const d of [0, -1, 1]) if (await auTotp(secret, t + d) === String(code || "").replace(/\s/g, "")) return true; return false; }
  const auTfa = (email) => auLs.get("sc-v21-tfa", {})[email] || null;
  const auSaveTfa = (email, v) => { const all = auLs.get("sc-v21-tfa", {}); if (v) all[email] = v; else delete all[email]; auLs.set("sc-v21-tfa", all); };
  const auBackup = () => Array.from({ length: 10 }, () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "23456789abcdefghjkmnpqrstuvwxyz"[b % 31]).join("").replace(/^(.{4})/, "$1-"));
  function auQr(secret, email) {
    try { const q = window.qrcode(0, "M"); q.addData(`otpauth://totp/ScholarHelm%20JA:${encodeURIComponent(email)}?secret=${secret}&issuer=ScholarHelm%20JA`); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) { return ""; }
  }
  // ---------- Signed in until Sign Out; a Face ID lock when the app opens ----------
  function auRemember(sess) { if (AU.shared) { try { sessionStorage.setItem("sc-v21-session", JSON.stringify(sess)); } catch (_) { /* fine */ } return; } auLs.set("sc-v21-session", sess); }
  function auForget() { try { localStorage.removeItem("sc-v21-session"); sessionStorage.removeItem("sc-v21-session"); } catch (_) { /* fine */ } }
  const auSession = () => { try { return JSON.parse(sessionStorage.getItem("sc-v21-session") || "null") || auLs.get("sc-v21-session", null); } catch (_) { return null; } };
  // ---------- Finishing a sign-in ----------
  function auFinish(hit) {
    AU.view = null; AU.ctx = null; AU.err = "";
    auRemember({ how: "email", role: hit.prim || hit.role, email: hit.email, school: lvGet(LV_KEY) });
    if (hit.prim) return primEnter(hit.prim, hit.id);
    if (hit.role === "student") { if (S.role !== "student") enterRole("student", true); return finishSignIn("student", hit.acc); }
    if (S.role !== hit.role) enterRole(hit.role, true);
    finishSignIn(hit.role, hit.acc);
  }
  // After the password: staff must have an authenticator; families use one if they set it up.
  function auAfterPassword(hit) {
    const t = auTfa(hit.email);
    if (t) { AU.view = "code"; AU.ctx = hit; return render(); }
    if (hit.staff) { AU.view = "setup"; AU.ctx = { ...hit, secret: auSecret() }; return render(); }
    auFinish(hit);
  }
  const auBack = (to) => `<div class="thread-head"><button class="back" type="button" data-au="${to || "cancel"}">${I.chev}Back</button></div>`;
  const auPwField = (name, label, auto) => `<label class="field au-pw"><span class="field-label">${label}</span><span class="au-pw-wrap"><input class="big-input" name="${name}" type="${AU.show ? "text" : "password"}" autocomplete="${auto}" spellcheck="false"><button type="button" class="link-btn au-show" data-au="show" aria-pressed="${AU.show}">${AU.show ? "Hide" : "Show"}</button></span></label>`;
  const auCaps = `<p class="au-caps" id="au-caps" hidden>Caps Lock is on.</p>`;
  const ROLE_FOR = { parent: "Parents", teacher: "Teachers", admin: "School Admins", student: "Students" };
  const auHero = (t, sub) => authHero(t, sub).replace("<!--bio-->", "");
  function auScreens(roleLabel) {
    const v = AU.view, c = AU.ctx || {};
    if (v === "forgot") return `${auBack()}<div class="auth">${auHero("Forgot your password?", "We'll email you a link to set a new one.")}
      <form id="au-forgot" class="group" novalidate><label class="field"><span class="field-label">Email</span><input class="big-input" name="email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com"></label>
      <div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Send Reset Link</button>
      <p class="footnote">Students: ask your form teacher to reset your password.</p></form></div>`;
    if (v === "sent") return `${auBack()}<div class="auth">${auHero("Check your email", `If ${esc(c.email)} has an account, a link is on its way. It works once and lasts 15 minutes.`)}
      <div class="group"><button type="button" class="btn filled big" data-au="inbox">Open Test Inbox</button><button type="button" class="btn gray big" data-au="cancel">Back to Sign In</button></div></div>`;
    if (v === "reset") return `${auBack()}<div class="auth">${auHero("Set a new password", c.tfa ? "First, the 6-digit code from your authenticator app." : `For ${esc(c.email)}.`)}
      <form id="au-reset" class="group" novalidate>${c.tfa ? `<label class="field"><span class="field-label">Authenticator code</span><input class="big-input" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••"></label>` : ""}
      ${auPwField("pw", "New password", "new-password")}${auPwField("pw2", "New password again", "new-password")}${auCaps}
      <p class="au-rule">At least 15 characters, with letters and numbers. Not a common password, and not your name or school.</p>
      <div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Save New Password</button>
      <p class="footnote">Every other device signed in to this account is signed out.</p></form></div>`;
    if (v === "badlink") return `${auBack()}<div class="auth">${auHero("Link not valid", "This link has been used or is more than 15 minutes old.")}<div class="group"><button type="button" class="btn filled big" data-au="forgot">Send a New Link</button></div></div>`;
    if (v === "setupcode") {
      const stu = c.kind === "student";
      return `${auBack()}<div class="auth">${auHero("Set up your account", "With the set-up code the school gave you. It works once, for 7 days.")}
      <div class="seg lg" role="radiogroup" aria-label="Who is setting up" style="--n:2;--i:${stu ? 1 : 0}"><span class="seg-thumb" aria-hidden="true"></span><button type="button" role="radio" aria-checked="${!stu}" data-au-kind="family">Parent or staff</button><button type="button" role="radio" aria-checked="${stu}" data-au-kind="student">Student</button></div>
      <form id="au-setup" class="group" novalidate>${stu ? `<label class="field"><span class="field-label">School code</span><input class="big-input" name="school" value="${esc(auSchoolCode())}" autocapitalize="characters"></label><label class="field"><span class="field-label">Student number</span><input class="big-input" name="no" autocapitalize="characters"></label>`
        : `<label class="field"><span class="field-label">Email</span><input class="big-input" name="email" type="email" inputmode="email" autocomplete="email"></label>`}
      <label class="field"><span class="field-label">Set-up code</span><input class="big-input" name="code" maxlength="10" autocapitalize="characters" placeholder="10 letters and numbers" spellcheck="false"></label>
      <div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Continue</button>
      <p class="footnote">No code? Ask the school office. Codes the school makes arrive in Test Inbox in this preview.</p></form></div>`;
    }
    if (v === "choose") return `${auBack("setupcode")}<div class="auth">${auHero("Choose a password", `For ${esc(c.name)}.`)}
      <form id="au-choose" class="group" novalidate>${auPwField("pw", "Password", "new-password")}${auPwField("pw2", "Password again", "new-password")}${auCaps}
      <p class="au-rule">At least 15 characters, with letters and numbers. Not a common password, and not your name or school.</p>
      <div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Save Password</button></form></div>`;
    if (v === "allset") return `<div class="auth">${auHero("All set", `Your account is ready. Sign in with ${c.student ? "your school code, student number" : esc(c.email)} and your new password.`)}<div class="group"><button type="button" class="btn filled big" data-au="cancel">Sign In</button></div></div>`;
    if (v === "setup") return `${auBack()}<div class="auth">${auHero("Protect your account", c.staff ? "Staff accounts need an authenticator app, such as Google Authenticator or Microsoft Authenticator." : "Add an authenticator app for a 6-digit code when you sign in.")}
      <div class="card pad au-qr"><div class="au-qr-img" aria-label="QR code for your authenticator app" role="img">${auQr(c.secret, c.email)}</div>
      <p>Scan this with your authenticator app, or type the set-up key:</p><code class="au-key">${esc(c.secret.replace(/(.{4})/g, "$1 ").trim())}</code><button type="button" class="link-btn" data-copy="${esc(c.secret)}">Copy Key</button></div>
      <form id="au-tfa-setup" class="group" novalidate><label class="field"><span class="field-label">6-digit code from the app</span><input class="big-input" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••"></label>
      <div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Turn On</button>
      <button type="button" class="link-btn" data-au="peek">No authenticator on this phone? Show the current code</button><p class="au-peek" id="au-peek" aria-live="polite"></p></form></div>`;
    if (v === "backup") return `<div class="auth">${auHero("Save your backup codes", "Each one works once, if you lose your phone. Keep them somewhere safe.")}
      <div class="card pad"><ol class="au-codes">${c.codes.map((x) => `<li><code>${esc(x)}</code></li>`).join("")}</ol>
      <div class="au-code-btns"><button type="button" class="btn gray small" data-copy="${esc(c.codes.join("\n"))}">Copy</button><button type="button" class="btn gray small" data-au="file">Save as a File</button></div></div>
      <form id="au-backup" class="group" novalidate><label class="au-check"><input type="checkbox" name="ok"> I have saved them</label><div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Continue</button></form></div>`;
    if (v === "code") return `${auBack()}<div class="auth">${auHero("Enter your code", c.useBackup ? "Type one of your backup codes. Each works once." : "Open your authenticator app and type the 6-digit code for ScholarHelm JA.")}
      <form id="au-code" class="group" novalidate><label class="field"><span class="field-label">${c.useBackup ? "Backup code" : "Code"}</span><input class="big-input" name="code" ${c.useBackup ? 'autocapitalize="none" placeholder="xxxx-xxxx"' : 'inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••"'}></label>
      <div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Sign In</button>
      <button type="button" class="link-btn" data-au="${c.useBackup ? "usecode" : "usebackup"}">${c.useBackup ? "Use the authenticator code" : "Use a backup code instead"}</button>
      ${c.useBackup ? "" : `<button type="button" class="link-btn" data-au="peek">No authenticator on this phone? Show the current code</button><p class="au-peek" id="au-peek" aria-live="polite"></p>`}</form></div>`;
    void roleLabel; return "";
  }
  function auSignInForm(role) {
    const isStu = role === "student";
    return `<form id="au-signin" class="group" novalidate data-role="${role}">
      ${isStu ? `<label class="field"><span class="field-label">School code</span><input class="big-input" name="school" value="${esc(auSchoolCode())}" autocapitalize="characters" spellcheck="false"></label>
        <label class="field"><span class="field-label">Student number</span><input class="big-input" name="no" autocapitalize="characters" spellcheck="false" placeholder="On your ID card"></label>`
        : `<label class="field"><span class="field-label">Email</span><input class="big-input" name="email" type="email" inputmode="email" autocomplete="username" placeholder="you@example.com"></label>`}
      ${auPwField("pw", "Password", "current-password")}${auCaps}
      <label class="au-check"><input type="checkbox" name="shared"> Shared computer, don't save</label>
      <div class="form-error" id="au-error" role="alert"></div>
      <button class="btn filled big" type="submit">Sign In</button>
      <div class="au-links"><button type="button" class="link-btn" data-au="forgot">Forgot your password?</button><button type="button" class="link-btn" data-au="setupcode">Set up your account</button></div>
    </form>`;
  }
  // Parents, teachers and admins (primary schools too): email and password.
  const auSigninBody0 = signinBody;
  signinBody = function (back) {
    if (!["parent", "teacher", "admin"].includes(S.role)) return auSigninBody0(back);
    if (AU.view) return auScreens();
    return `${back}<div class="auth">${authHero("Sign In", `to ScholarHelm JA for ${ROLE_FOR[S.role]}`)}<!--bio-->${auSignInForm(S.role)}
      ${S.role === "admin" ? `<div class="auth-new"><span>School not on ScholarHelm JA yet?</span><button class="link-btn" data-onboard="1">Register your school</button></div>` : ""}</div>`;
  };
  // Students: school code, student number and password.
  const auSigninView0 = signinView;
  signinView = function () {
    if (AU.view) return auScreens();
    void auSigninView0;
    return `${backBtn("Students", "list")}<div class="auth">${authHero("Sign In", "with your school code, student number and password")}
      ${stuSchoolPick()}${bioButton() ? `${bioButton()}<div class="or"><span>or</span></div>` : ""}${auSignInForm("student")}</div>`;
  };
  // Apple, Google and texted codes are off until the school switches them on.
  ssoButtons = function () { return ""; };
  const auCodeEmail = (it) => it.email || (it.cls ? emailOf("teacher", getClass(it.cls)) : "");
  // ---------- Submitting the forms ----------
  document.addEventListener("submit", async (e) => {
    const f = e.target; if (!f || !f.id || !f.id.startsWith("au-")) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), err = (m) => formError("au-error", m), c = AU.ctx || {};
    if (f.id === "au-signin") {
      const role = f.dataset.role, hit = role === "student" ? (String(v.school || "").trim().toUpperCase() === auSchoolCode() ? auFindStudent(v.no) : null) : auFind(role, v.email);
      const key = role === "student" ? "stu:" + String(v.no || "").trim().toUpperCase() : "pw:" + auNorm(v.email);
      const lk = auLock(key); if (lk) return err(lk);
      if (role === "student" && String(v.school || "").trim().toUpperCase() !== auSchoolCode()) return err(`That school code isn't right. ${HOME.name}'s code is ${auSchoolCode()}.`);
      if (role !== "student" && !/^\S+@\S+\.\S+$/.test(v.email || "")) return err("Enter your email address.");
      if (!v.pw) return err("Enter your password.");
      if (!hit || !auPwOk(hit, v.pw)) return err(auFail(key));
      auClearFails(key); AU.shared = !!v.shared; AU.show = false;
      return auAfterPassword(hit);
    }
    if (f.id === "au-forgot") {
      const email = auNorm(v.email); if (!/^\S+@\S+\.\S+$/.test(email)) return err("Enter your email address.");
      const hit = auFind(S.role, email);
      if (hit) { const tok = Math.random().toString(36).slice(2, 10); auMail(email, "Reset your ScholarHelm JA password", `Someone asked to reset the password for ${email}.\nThe link works once and lasts 15 minutes. If this wasn't you, ignore this email; your password stays the same.`, { label: "Set a New Password", kind: "reset", tok, exp: Date.now() + 15 * 60e3, role: S.role, email }); }
      AU.view = "sent"; AU.ctx = { email }; return render();
    }
    if (f.id === "au-reset") {
      if (c.tfa && !(await auTotpOk(c.tfa.secret, v.code))) return err("That code isn't right. Check your authenticator app.");
      if (v.pw !== v.pw2) return err("The two passwords don't match.");
      const r = auRule(v.pw, c.name); if (r) return err(r);
      const all = auLs.get("sc-v21-pw", {}); all[c.email] = auHash(v.pw); auLs.set("sc-v21-pw", all);
      auClearFails("pw:" + c.email); auForget(); try { audit("Password reset by email link; other devices signed out"); } catch (_) { /* fine */ }
      AU.view = null; AU.ctx = null; banner({ app: "ScholarHelm JA", title: "Password changed", body: "Sign in with your new password. Every other device was signed out." }); return render();
    }
    if (f.id === "au-setup") {
      const codes = auLs.get("sc-v21-codes", []), code = String(v.code || "").trim().toUpperCase();
      const it = codes.find((x) => x.code === code);
      if (!it || it.used || it.exp < Date.now()) return err(it && it.used ? "That code has been used. Ask the school for a new one." : it ? "That code is more than 7 days old. Ask the school for a new one." : "That set-up code isn't right. Check each letter and number.");
      const who = c.kind === "student" ? (String(v.school || "").trim().toUpperCase() === auSchoolCode() && it.no && it.no.toUpperCase() === String(v.no || "").trim().toUpperCase() ? auFindStudent(v.no) : null) : (auNorm(v.email) === auCodeEmail(it) ? auFind(it.role, auCodeEmail(it)) : null);
      if (!who) return err(c.kind === "student" ? "The school code or student number doesn't match this set-up code." : "That email doesn't match this set-up code.");
      AU.view = "choose"; AU.ctx = { ...who, codeId: it.code, kind: c.kind }; return render();
    }
    if (f.id === "au-choose") {
      if (v.pw !== v.pw2) return err("The two passwords don't match.");
      const r = auRule(v.pw, c.name); if (r) return err(r);
      const all = auLs.get("sc-v21-pw", {}); all[c.email] = auHash(v.pw); auLs.set("sc-v21-pw", all);
      const codes = auLs.get("sc-v21-codes", []); const it = codes.find((x) => x.code === c.codeId); if (it) it.used = Date.now(); auLs.set("sc-v21-codes", codes);
      AU.view = "allset"; return render();
    }
    if (f.id === "au-tfa-setup") {
      if (!(await auTotpOk(c.secret, v.code))) return err("That code isn't right. Wait for a new code in the app and try again.");
      const codes = auBackup(); auSaveTfa(c.email, { secret: c.secret, backup: codes.map(auHash), at: Date.now() });
      try { audit("Authenticator app turned on"); } catch (_) { /* fine */ }
      AU.view = "backup"; AU.ctx = { ...c, codes }; return render();
    }
    if (f.id === "au-backup") {
      if (!v.ok) return err("Tick \u201cI have saved them\u201d first.");
      if (c.fromSettings) { AU.view = null; AU.ctx = null; return render(); }
      return auFinish(c);
    }
    if (f.id === "au-code") {
      const t = auTfa(c.email); if (!t) return auFinish(c);
      const key = "tfa:" + c.email, lk = auLock(key); if (lk) return err(lk);
      if (c.useBackup) {
        const hc = auHash(String(v.code || "").trim().toLowerCase()), i = t.backup.indexOf(hc);
        if (i < 0) return err(auFail(key).replace("The email or password isn't right.", "That backup code isn't right."));
        t.backup.splice(i, 1); auSaveTfa(c.email, t); auClearFails(key);
        banner({ app: "ScholarHelm JA", title: "Backup code used", body: `${t.backup.length} of 10 left. Make new ones in Security.` });
        return auFinish(c);
      }
      if (!(await auTotpOk(t.secret, v.code))) return err(auFail(key).replace("The email or password isn't right.", "That code isn't right."));
      auClearFails(key); return auFinish(c);
    }
    if (f.id === "au-chpw") {
      const me = auMe(); if (!me) return;
      if (!auPwOk(me, v.old)) return err("Your current password isn't right.");
      if (v.pw !== v.pw2) return err("The two new passwords don't match.");
      const r = auRule(v.pw, me.name); if (r) return err(r);
      const all = auLs.get("sc-v21-pw", {}); all[me.email] = auHash(v.pw); auLs.set("sc-v21-pw", all);
      closeSheet(); try { audit("Password changed"); } catch (_) { /* fine */ } banner({ app: "ScholarHelm JA", title: "Password changed", body: "Use it next time you sign in." }); return;
    }
    if (f.id === "au-chemail") {
      const me = auMe(), to = auNorm(v.email); if (!me) return;
      if (!/^\S+@\S+\.\S+$/.test(to)) return err("Enter the new email address.");
      if (!auPwOk(me, v.pw)) return err("Your password isn't right.");
      closeSheet(); auMail(to, "Confirm your new email", `Tap the button to use ${to} for ScholarHelm JA. Until then, keep signing in with ${me.email}.`, { label: "Confirm New Email", kind: "email", from: me.email, to, exp: Date.now() + 24 * 3600e3 });
      return;
    }
    if (f.id === "au-rmtfa") {
      const me = auMe(), t = me && auTfa(me.email); if (!t) return closeSheet();
      if (!auPwOk(me, v.pw)) return err("Your password isn't right.");
      if (!(await auTotpOk(t.secret, v.code))) return err("That code isn't right.");
      auSaveTfa(me.email, null); closeSheet(); try { audit("Authenticator app removed"); } catch (_) { /* fine */ } render(); return;
    }
  }, true);
  // Who is signed in now, as an email account (for Security).
  function auMe() {
    try {
      const r = S.role; if (!r || !signedIn(r)) return null;
      if (isPrimRole(r)) { const p = r === "pparent" ? PR.parents.find((x) => x.id === S.auth.pparent) : r === "pteacher" ? PR.teachers.find((x) => x.id === S.auth.pteacher) : PR.admin; return p && { email: auNorm(p.email), name: p.name, staff: r !== "pparent" }; }
      if (r === "student") { const st = findStudent(S.stu.signedIn); return st && { email: "student:" + st.no, name: st.name, student: true }; }
      if (r === "parent") { const p = S.parents.find((x) => x.id === S.auth.parent); return p && { email: emailOf("parent", p), name: p.name }; }
      if (r === "teacher") { const c = classes.find((x) => x.schoolId === "dhs" && x.teacher === S.auth.teacher); return { email: c ? emailOf("teacher", c) : auNorm(S.auth.teacher).replace(/[^a-z]+/g, ".") + "@" + lvDomain("dhs"), name: S.auth.teacher, staff: true }; }
      if (r === "admin") { const a = S.staff.find((x) => x.id === S.auth.admin); return a && { email: auNorm(a.email), name: a.name, staff: true }; }
    } catch (_) { return null; }
    return null;
  }
  // ---------- Taps ----------
  document.addEventListener("click", async (e) => {
    const el = e.target.closest && e.target.closest("[data-au],[data-au-kind],[data-au-mail],[data-au-link]"); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const d = el.dataset, a = d.au;
    if (d.auKind) { AU.ctx = { ...(AU.ctx || {}), kind: d.auKind }; return render(); }
    if (d.auMail) { closeSheet(); return setTimeout(() => auInbox(d.auMail), 380); }
    if (d.auLink) {
      const box = auLs.get("sc-v21-inbox", []), m = box.find((x) => x.id === d.auLink), L = m && m.link; closeSheet(); if (!L) return;
      if (L.kind === "reset") {
        if (L.used || L.exp < Date.now()) { AU.view = "badlink"; AU.ctx = {}; }
        else { L.used = Date.now(); auLs.set("sc-v21-inbox", box); const hit = auFind(L.role, L.email); AU.view = "reset"; AU.ctx = { email: L.email, name: hit ? hit.name : "", tfa: auTfa(L.email) }; }
        if (L.role && S.role !== L.role && !signedIn(S.role)) { try { enterRole(L.role, true); } catch (_) { /* fine */ } }
        return render();
      }
      if (L.kind === "email") {
        if (L.used || L.exp < Date.now()) return banner({ app: "ScholarHelm JA", title: "Link not valid", body: "Ask for a new one in Security." });
        L.used = Date.now(); auLs.set("sc-v21-inbox", box);
        const moves = auLs.get("sc-v21-email", {}); moves[L.from] = L.to; auLs.set("sc-v21-email", moves);
        return banner({ app: "ScholarHelm JA", title: "Email changed", body: `Sign in with ${L.to} from now on.` });
      }
      return;
    }
    if (a === "show") { AU.show = !AU.show; document.querySelectorAll(".au-pw input").forEach((i) => { i.type = AU.show ? "text" : "password"; }); document.querySelectorAll(".au-show").forEach((b) => { b.textContent = AU.show ? "Hide" : "Show"; b.setAttribute("aria-pressed", String(AU.show)); }); return; }
    if (a === "cancel") { AU.view = null; AU.ctx = null; return render(); }
    if (a === "forgot") { AU.view = "forgot"; AU.ctx = {}; return render(); }
    if (a === "setupcode") { AU.view = "setupcode"; AU.ctx = { kind: S.role === "student" ? "student" : "family" }; return render(); }
    if (a === "inbox") { closeSheet(); return setTimeout(() => auInbox(), 50); }
    if (a === "usebackup" || a === "usecode") { AU.ctx.useBackup = a === "usebackup"; return render(); }
    if (a === "peek") { const c = AU.ctx || {}, t = c.secret || (auTfa(c.email) || {}).secret, p = $("#au-peek"); if (t && p) p.textContent = `Current code: ${await auTotp(t, Math.floor(Date.now() / 30000))} (for testing; it changes every 30 seconds).`; return; }
    if (a === "file") { try { const b = new Blob([`ScholarHelm JA backup codes\n${(AU.ctx.codes || []).join("\n")}\n`], { type: "text/plain" }), u = URL.createObjectURL(b), l = document.createElement("a"); l.href = u; l.download = "scholarhelm-backup-codes.txt"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); } catch (_) { /* downloads may be blocked here */ } banner({ app: "ScholarHelm JA", title: "Backup codes", body: "Saved as a file where this viewer allows downloads. Copy them too." }); return; }
    // Security page actions
    const me = auMe();
    if (a === "chpw") return me && me.student ? sheet(`<b>Change your password</b><span class="sub">Ask your form teacher to reset it for you.</span><button type="button" class="btn gray big" data-panel-close="1">OK</button>`)
      : sheet(`<b>Change your password</b><form id="au-chpw" class="group" novalidate>${auPwField("old", "Current password", "current-password")}${auPwField("pw", "New password", "new-password")}${auPwField("pw2", "New password again", "new-password")}<p class="au-rule">At least 15 characters, with letters and numbers.</p><div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Change Password</button></form>`);
    if (a === "chemail") return sheet(`<b>Change your email</b><span class="sub">We send a link to the new address. It changes once you open it.</span><form id="au-chemail" class="group" novalidate><label class="field"><span class="field-label">New email</span><input class="big-input" name="email" type="email" inputmode="email"></label>${auPwField("pw", "Your password", "current-password")}<div class="form-error" id="au-error" role="alert"></div><button class="btn filled big" type="submit">Send Link</button></form>`);
    if (a === "tfaon" && me) { AU.view = "setup"; AU.ctx = { ...me, secret: auSecret(), fromSettings: true }; closeSheet(); return auSettingsScreen(); }
    if (a === "newcodes" && me) { const t = auTfa(me.email); if (!t) return; const codes = auBackup(); t.backup = codes.map(auHash); auSaveTfa(me.email, t); AU.view = "backup"; AU.ctx = { ...me, codes, fromSettings: true }; return auSettingsScreen(); }
    if (a === "rmtfa" && me) return me.staff ? sheet(`<b>Authenticator app</b><span class="sub">Staff accounts must keep an authenticator app. Ask the principal if you changed phones.</span><button type="button" class="btn gray big" data-panel-close="1">OK</button>`)
      : sheet(`<b>Remove authenticator?</b><span class="sub">You'll only need your password to sign in.</span><form id="au-rmtfa" class="group" novalidate>${auPwField("pw", "Your password", "current-password")}<label class="field"><span class="field-label">Code from the app</span><input class="big-input" name="code" inputmode="numeric" maxlength="6"></label><div class="form-error" id="au-error" role="alert"></div><button class="btn filled big danger" type="submit">Remove</button></form>`);
    if (a === "outall") { auForget(); try { audit("Signed out of all devices"); } catch (_) { /* fine */ } return signOut(); }
  }, true);
  // Caps Lock warning on password boxes.
  document.addEventListener("keyup", (e) => { if (!e.target.closest || !e.target.closest(".au-pw")) return; const c = $("#au-caps"); if (c && e.getModifierState) c.hidden = !e.getModifierState("CapsLock"); }, true);
  // The authenticator set-up opened from Security shows as its own screen.
  function auSettingsScreen() {
    const v = $("#view"); if (!v) return;
    v.innerHTML = `<div class="au-settings">${auScreens()}</div>`;
  }
  // ---------- Security page: password, email, authenticator, devices ----------
  const auSecurity0 = securityHtml;
  securityHtml = function () {
    let html = auSecurity0();
    html = html.replace(/<div class="row"><span class="main"><span class="title">Automatic sign-out<\/span>[\s\S]*?<\/span><\/span><\/div>/, `<div class="row"><span class="main"><span class="title">Stay signed in</span><span class="detail">You stay signed in on this phone until you tap Sign Out.</span></span></div>`);
    html = html.replace(/<button class="row tap" data-forgot="1"><span class="title">Change my PIN<\/span>[\s\S]*?<\/button>/, "");
    html = html.replace(/<button class="row tap" data-pw="1">[\s\S]*?<\/button>/, `<button class="row tap" data-au="chpw"><span class="main"><span class="title">Change your password</span><span class="detail">${auMe() && auMe().student ? "Ask your form teacher" : "At least 15 characters"}</span></span>${I.chev}</button>${auMe() && !auMe().student ? `<button class="row tap" data-au="chemail"><span class="main"><span class="title">Change your email</span><span class="detail">${esc(auMe().email)}</span></span>${I.chev}</button>` : ""}`);
    const me = auMe();
    if (me && !me.student) {
      const t = auTfa(me.email);
      html = html.replace(/<div class="row"><span class="main"><span class="title">Two-step verification<\/span>[\s\S]*?<\/div>\n/, `<div class="row"><span class="main"><span class="title">Authenticator app</span><span class="detail">${t ? `Switched on · backup codes left: ${t.backup.length} of 10` : me.staff ? "Required for staff. Set it up now." : "Optional. Adds a 6-digit code when you sign in."}</span></span>${t ? `<span class="pill g">On</span>` : `<button type="button" class="btn tinted small" data-au="tfaon">Set Up</button>`}</div>
        ${t ? `<button class="row tap" data-au="newcodes"><span class="title">Make new backup codes</span>${I.chev}</button><button class="row tap" data-au="rmtfa"><span class="title">Remove authenticator</span>${I.chev}</button>` : ""}\n`);
    }
    html = html.replace(/<button class="btn plain danger" data-dev-out="others">Sign out of all other devices<\/button>/, `<button class="btn plain danger" data-au="outall">Sign out of all devices (including this one)</button>`);
    html = html.replace(/It will need your PIN or c[^<]*/, "It will need the password to get back in.");
    return html;
  };
  // ---------- Remember the sign-in; restore it (with the Face ID lock) when the app opens ----------
  const auUse0 = useDemo;
  useDemo = function (k) { auUse0(k); if (signedIn(S.role) || isPrimRole()) auRemember({ how: "acc", k, school: lvGet(LV_KEY) }); };
  const auOut0 = signOut;
  signOut = function () { auForget(); AU.view = null; AU.ctx = null; const r = auOut0(); if (!S.role && S.tab === "settings") { S.tab = "role"; render(); } return r; };
  function auRestore(sess) {
    if (sess.how === "acc") return auUse0(sess.k);
    const hit = sess.role === "student" ? auFindStudent(String(sess.email).replace(/^student:/, "")) : auFind(String(sess.role).replace(/^p(?=parent|teacher|admin)/, ""), sess.email);
    if (hit) auFinish(hit);
  }
  function auLockScreen(sess) {
    const el = document.createElement("div"); el.className = "au-lock"; el.id = "au-lock"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "ScholarHelm is locked");
    el.innerHTML = `<div class="au-lock-in"><div class="app-icon brand" aria-hidden="true"></div><h1>ScholarHelm is locked</h1><p>Open it with ${esc(bioName())}.</p>
      <button type="button" class="btn filled big" data-lock="bio">Open with ${esc(bioName())}</button><button type="button" class="btn gray big" data-lock="code">Use Passcode</button><button type="button" class="link-btn" data-lock="pw">Sign in with password</button>
      <form id="au-lock-code" hidden novalidate><label class="field"><span class="field-label">This phone's passcode</span><input class="big-input" name="code" type="password" inputmode="numeric" maxlength="6" placeholder="••••••"></label><p class="footnote">Your phone checks its own passcode; ScholarHelm JA never sees it.</p><button class="btn filled big" type="submit">Unlock</button></form></div>`;
    document.body.appendChild(el);
    const done = () => { el.remove(); auRestore(sess); };
    el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-lock]"); if (!b) return;
      if (b.dataset.lock === "bio") { try { await bioGet([{ cred: "demo" }]); } catch (_) { /* simulated */ } return done(); }
      if (b.dataset.lock === "code") { el.querySelector("#au-lock-code").hidden = false; el.querySelector("#au-lock-code input").focus(); return; }
      if (b.dataset.lock === "pw") { auForget(); el.remove(); render(); }
    });
    el.addEventListener("submit", (e) => { e.preventDefault(); e.stopPropagation(); if (String(new FormData(e.target).get("code") || "").length >= 4) done(); });
  }
  // Face ID is on for this person when they turned it on (Settings, or the offer after sign-in).
  const auBioOn = () => { try { return Object.keys(bioaLoad()).length > 0 || Object.keys(bioLoad()).length > 0; } catch (_) { return false; } };
  setTimeout(() => {
    const sess = auSession(); if (!sess || sess.school !== lvGet(LV_KEY) || !lvAssign().main) return;
    if (auBioOn()) auLockScreen(sess); else auRestore(sess);
  }, 0);
  // The Test Accounts sheet lists each account's email (or school code and number) and the shared test password.
  const auAcc0 = demoAccounts;
  demoAccounts = function () {
    auAcc0(); const sh = $(".demo-acc-sheet"); if (!sh) return;
    const mail = {
      parent: () => emailOf("parent", S.parents.find((x) => x.phone === "876-555-0101")),
      student: () => { const t = everyone().find((k) => k.name === "Tajay Brown"); return t ? `School code ${auSchoolCode()}, number ${t.no}` : ""; },
      teacher: () => emailOf("teacher", classes.find((x) => x.id === "c11b")),
      admin: () => (S.staff.find((x) => x.adminId === "ADM-DHS-01") || {}).email,
      "prim-parent": () => (PR.parents.find((p) => p.phone === "876-555-0170") || {}).email,
      "prim-teacher": () => (PR.teachers.find((x) => x.staffId === "DPS-3B") || {}).email,
      "prim-admin": () => PR.admin.email,
    };
    Object.entries(mail).forEach(([k, f]) => { const b = sh.querySelector(`[data-demo-acc="${k}"]`), row = b && b.closest(".demo-acc-row"), main = row && row.querySelector(".main"); if (!main || main.querySelector(".au-acc-mail")) return; let t = ""; try { t = f() || ""; } catch (_) { t = ""; } if (t) main.insertAdjacentHTML("beforeend", `<span class="detail au-acc-mail"><code>${esc(t)}</code></span>`); });
    const sub = sh.querySelector(".sub"); if (sub && !sh.querySelector(".au-acc-pw")) sub.insertAdjacentHTML("afterend", `<span class="sub au-acc-pw">Tap Use, or sign in yourself with the details shown. Every test account's password is <code>${AU_PW}</code>. <button type="button" class="link-btn" data-au="inbox">Test Inbox</button></span>`);
  };
  // A set-up code to try straight away: Ms. Grant (11C) is invited by the school office.
  (() => {
    if (auLs.get("sc-v21-seeded", 0)) return; auLs.set("sc-v21-seeded", 1);
    try {
      const c = classes.find((x) => x.id === "c11c"); if (!c) return;
      const code = "GRNT7K2Q9X";
      auLs.set("sc-v21-codes", [{ code, role: "teacher", cls: c.id, name: c.teacher, exp: Date.now() + 7 * 864e5, at: Date.now() }]);
      const box = auLs.get("sc-v21-inbox", []); box.unshift({ id: "m-seed", to: `${c.teacher} (form teacher, ${c.name})`, subject: "Your ScholarHelm JA set-up code", body: `The school office has invited you to ScholarHelm JA.\nYour set-up code is ${code}. It works once and lasts 7 days.\nYour sign-in email is the school email the office has for you.\nOpen the app, choose Teacher, then Set up your account.`, link: null, at: Date.now() }); auLs.set("sc-v21-inbox", box);
    } catch (_) { /* fine */ }
  })();
  // ---------- "Confirm it's you" before private records and downloads (real app: FreshCheck) ----------
  // Face ID first if this phone has it; otherwise the authenticator code, or the password.
  window.auConfirm = function (what, then) {
    const me = auMe(); if (!me) return then();
    const t = auTfa(me.email);
    const el = sheet(`<b>Confirm it's you</b><span class="sub">${esc(what)}. ${t ? "Type the 6-digit code from your authenticator app, or your password." : "Type your password."}</span>
      <form id="au-fresh" class="group" novalidate><div class="card list form-card">${t ? `<label class="field"><span class="field-label">Code or password</span><input class="ios" name="v" autocomplete="one-time-code" required></label>` : auPwField("v", "Password", "current-password")}</div>
      <div class="form-error" id="au-fresh-error" role="alert"></div><button class="btn filled big" type="submit">Confirm</button>
      <p class="footnote">Every test account's password is ${AU_PW}${t ? ", or tap “Show the current code” on the Security screen" : ""}.</p></form>`);
    AU.fresh = { what, then, me, t, el };
    setTimeout(() => { const i = el.querySelector("[name=v]"); if (i) i.focus(); }, 300);
  };
  window.addEventListener("submit", async (e) => {
    const f = e.target; if (!f || f.id !== "au-fresh") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const fr = AU.fresh; if (!fr) return;
    const v = String(new FormData(f).get("v") || "").trim(); if (!v) return formError("au-fresh-error", fr.t ? "Type the code or your password." : "Type your password.");
    const ok = (fr.t && /^\d{6}$/.test(v) && await auTotpOk(fr.t.secret, v)) || auPwOk({ email: fr.me.email }, v);
    if (!ok) return formError("au-fresh-error", fr.t ? "That code or password isn't right." : "That password isn't right.");
    AU.fresh = null; closeSheet(fr.el); try { audit(`Confirmed it's them: ${fr.what}`); } catch (_) { /* fine */ } fr.then();
  }, true);
  reverify = async function (what, then) {
    const me = bioIdentity(), enrolled = me && bioaLoad()[me.key];
    if (enrolled) { try { const ok = await bioGet([enrolled]); if (ok) { audit(`Opened ${what} (confirmed with ${bioName()})`); return then(); } } catch (_) { /* fall through to the password */ } }
    window.auConfirm(`${what} ${what.endsWith("s") ? "are" : "is"} private`, then);
  };
