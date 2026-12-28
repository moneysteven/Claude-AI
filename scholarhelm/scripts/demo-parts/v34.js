  // ======== V34: Checkpoint 6 (owner, 28 December 2026) ========
  // The bug fixes (the two Westmoreland pins, clean stop names, student IDs from the picked school,
  // one status for Tia) are made at their source layers (demo-v34-patches.py, live.js, v11.js,
  // v13.js, v22.js). This part adds the owner-approved "Print parent link slip" for the school
  // admin (owner, 28 December 2026: "Young pupils without a login: YES, let School Admins print the
  // student's permanent QR/link code slip"). Per student only, never a whole class (class exports
  // stay off until the attorney's review). The admin of that student's own school only. Every print
  // is written in the audit log. The slip has the school, the student's name, the class, the QR,
  // the code and short steps for the parent, and never the date of birth. It opens the browser's
  // print dialog; nothing is downloaded.
  const V34_STEPS = "Open ScholarHelm JA, go to My Children, tap + Add child, scan this code and confirm your child's date of birth. Keep this slip private.";
  function v34CanPrint(k) { try { return S.role === "admin" && !!k && k.schoolId === admSchool().id; } catch (_) { return false; } }
  function v34SlipHtml(k) {
    const code = v31Code(k), sc = schoolById(k.schoolId) || {};
    return `<div class="v34-slip" data-link-slip="">
      <p class="v34-slip-school">${v31Esc(sc.name || "")}</p>
      <h2 class="v34-slip-title">Parent link slip</h2>
      <dl class="v34-slip-who"><div><dt>Student</dt><dd data-slip-name="">${v31Esc(k.name)}</dd></div><div><dt>Class</dt><dd>${v31Esc(cname(k.classId))}</dd></div></dl>
      <div class="v34-slip-qr" role="img" aria-label="QR code for parent code ${v31Esc(code)}">${v31Qr(code)}</div>
      <p class="v34-slip-code" data-slip-code="">${v31Esc(code)}</p>
      <p class="v34-slip-steps">${v31Esc(V34_STEPS)}</p>
    </div>`;
  }
  function v34OpenSlip(k) {
    if (!v34CanPrint(k)) return;
    audit(`Parent link slip printed for ${k.name} (the code is not logged)`);
    let el = document.getElementById("v34-slip-page");
    if (el) el.remove();
    el = document.createElement("div");
    el.id = "v34-slip-page"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `Parent link slip for ${k.name}`);
    el.innerHTML = `<div class="v34-slip-bar" data-v34-noprint=""><button type="button" class="btn gray small" data-v34-slip-close="">Close</button><button type="button" class="btn filled small" data-v34-slip-print="${v31Esc(k.id)}">Print</button></div>${v34SlipHtml(k)}`;
    document.body.appendChild(el);
    document.body.classList.add("v34-slip-open");
    el.querySelector("[data-v34-slip-print]").focus();
    try { window.print(); } catch (_) { /* no print dialog in this viewer */ }
  }
  function v34CloseSlip() {
    const el = document.getElementById("v34-slip-page"); if (el) el.remove();
    document.body.classList.remove("v34-slip-open");
  }
  const v34Admin0 = v31AdminCard;
  v31AdminCard = function () {
    let h = v34Admin0();
    const k = V31.adminKid && findStudent(V31.adminKid);
    if (!k) return h;
    const btn = v34CanPrint(k)
      ? `<div class="v34-slip-row"><button type="button" class="btn tinted small v31-press" data-v34-slip="${v31Esc(k.id)}">Print parent link slip</button><span class="sub">For a pupil with no login: a slip with the QR and code, so a parent can add ${v31Esc(first(k.name))} straight away. Each print goes in the audit log.</span></div>`
      : `<div class="v34-slip-row"><span class="sub">Only ${v31Esc((schoolById(k.schoolId) || {}).name || "the school")}'s admins can print ${v31Esc(first(k.name))}'s parent link slip.</span></div>`;
    return h.replace('<button type="button" class="link-btn v31-left" data-v31-admin-kid="">', `${btn}<button type="button" class="link-btn v31-left" data-v31-admin-kid="">`);
  };
  document.addEventListener("click", (e) => {
    const hit = (s) => e.target.closest && e.target.closest(s);
    let el;
    if ((el = hit("[data-v34-slip]"))) { e.preventDefault(); v34OpenSlip(findStudent(el.dataset.v34Slip)); return; }
    if ((el = hit("[data-v34-slip-print]"))) { e.preventDefault(); const k = findStudent(el.dataset.v34SlipPrint); if (!v34CanPrint(k)) return; audit(`Parent link slip printed for ${k.name} (the code is not logged)`); try { window.print(); } catch (_) { /* no print dialog */ } return; }
    if (hit("[data-v34-slip-close]")) { e.preventDefault(); v34CloseSlip(); }
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.getElementById("v34-slip-page")) v34CloseSlip(); });
  window.__v34 = { slipAudits: (name) => (S.audit || []).filter((r) => r.text === `Parent link slip printed for ${name} (the code is not logged)`).length, auditHasCode: (code) => (S.audit || []).some((r) => String(r.text).includes(code)), cleanStop: lvCleanStopName, studentNo: (id) => { const k = findStudent(id); return k ? k.no : null; }, onApp: (id) => kidOnApp(findStudent(id)),
    school: (name) => { const x = SCHOOLS.find((s) => s.name === name); return x ? { name: x.name, lat: x.lat, lng: x.lng, approx: !!x.approx, noPin: !!x.noPin, town: x.town || "" } : null; } };
