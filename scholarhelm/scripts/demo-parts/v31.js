  // ======== V31: Student QR code and instant parent linking (owner, 28 December 2026) ========
  // Every student has one permanent parent code (like SH-8K4M-92QX-7P) and its QR on Me, with Copy
  // code and a read-only list of linked parents. Students have no camera and no scanner anywhere.
  // Parents add a child from My Children or "+ Add child" in the family sheet: scan the QR (the
  // camera, read with the phone's own QR reader where it has one) or type the code, then confirm the
  // child's date of birth. 5 wrong tries pause adding for 15 minutes; a wrong code and a wrong date
  // of birth get the same answer. Only a parent removes a child; a student can only ask. The school
  // admin has an emergency Unlink guardian with a reason. Everything here is simulated in the
  // browser with invented records; the real app does it in the database (link_child_by_code).
  const V31_ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const V31 = { links: {}, removed: {}, requests: [], fails: 0, lockUntil: 0, step: null, code: "", typed: "", dob: "", answer: null, done: null, adminQ: "", adminKid: null, cam: null };
  function v31Hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function v31Code(k) {
    let h = v31Hash("code:" + k.id), out = "";
    for (let i = 0; i < 10; i++) { out += V31_ALPHA[h & 31]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; if (h === 0) h = v31Hash(out); }
    return `SH-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
  }
  // A date of birth for each invented child (none is stored in this preview): the school's record.
  function v31Dob(k) {
    if (k.dob) return k.dob;
    const g = Number(typeof v27Grade === "function" ? v27Grade(k) : "") || 7, h = v31Hash("dob:" + k.id);
    return `${2026 - 5 - g}-${String((h % 12) + 1).padStart(2, "0")}-${String(((h >>> 8) % 28) + 1).padStart(2, "0")}`;
  }
  function v31Norm(raw) {
    let v = String(raw || "").trim().toUpperCase();
    if (/^SH[^A-Z0-9]/.test(v)) v = v.slice(2);
    v = v.replace(/[^A-Z0-9]/g, ""); if (v.length === 12 && v.startsWith("SH")) v = v.slice(2);
    v = v.replace(/[IL]/g, "1").replace(/O/g, "0");
    if (!/^[0-9A-HJKMNP-TV-Z]{10}$/.test(v)) return null;
    return `SH-${v.slice(0, 4)}-${v.slice(4, 8)}-${v.slice(8)}`;
  }
  function v31Typed(raw) {
    const up = String(raw || "").toUpperCase(); if (up === "S") return "S";
    let v = up.replace(/[^A-Z0-9]/g, ""); if (v.startsWith("SH")) v = v.slice(2); v = v.slice(0, 10);
    if (!v) return up.startsWith("SH") ? "SH-" : "";
    return "SH-" + [v.slice(0, 4), v.slice(4, 8), v.slice(8)].filter(Boolean).join("-");
  }
  const v31Long = (iso) => { try { return new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); } catch (_) { return iso; } };
  const v31Me = () => S.parents.find((x) => x.id === S.auth.parent);
  // The child a tester can add: not on this parent's account, at another school where possible.
  function v31Spare() {
    const mine = new Set(S.myKids || []), all = everyone().filter((k) => !mine.has(k.id));
    return all.find((k) => k.schoolId !== "dhs") || all[0] || null;
  }
  function v31Guardians(k) {
    const list = [];
    const p = parentOf(k); if (p && !V31.removed[k.id + ":" + p.id]) list.push({ id: p.id, name: p.name, source: "school" });
    (V31.links[k.id] || []).forEach((l) => { if (!list.some((x) => x.id === l.id)) list.push(l); });
    return list;
  }
  const v31Esc = (s) => esc(String(s == null ? "" : s));
  function v31Qr(text) {
    try { const q = window.qrcode(0, "M"); q.addData(text, "Alphanumeric"); q.make(); return q.createSvgTag({ cellSize: 6, margin: 4, scalable: true }); } catch (_) { return ""; }
  }

  // ---------- Student: My Parent Code on Me (no camera, no scanner) ----------
  function v31CodeCard() {
    const k = findStudent(S.me); if (!k) return "";
    const code = v31Code(k), g = v31Guardians(k);
    const req = (pid) => V31.requests.find((r) => r.kidId === k.id && r.parentId === pid && r.status === "pending");
    return `<section class="group v31-code" data-v31-code-card=""><div class="group-head"><span class="group-title">My Parent Code</span></div>
      <div class="card pad v31-code-body"><p class="v31-intro">Show this to your parent or guardian. They scan it in their ScholarHelm JA app, then confirm your date of birth.</p>
        <div class="v31-qr" role="img" aria-label="QR code of your parent code, ${v31Esc(code)}" data-parent-qr="${v31Esc(code)}">${v31Qr(code)}</div>
        <p class="v31-code-text" data-parent-code="">${v31Esc(code)}</p>
        <button type="button" class="btn gray small v31-press" data-v31-copy="${v31Esc(code)}">Copy code</button>
        <p class="footnote v31-perm">This code is yours for good. It never expires. Only share it with your own parents or guardians.</p></div></section>
      <section class="group" data-linked-guardians=""><div class="group-head"><span class="group-title">Linked Parents / Guardians</span></div>
      <div class="card list">${g.length ? g.map((x) => `<div class="row v31-grow" data-guardian-row="${v31Esc(x.name)}"><span class="main"><span class="title">${v31Esc(x.name)}</span><span class="detail">${x.source === "qr_code" ? "Linked with your code" : "Linked by the school"}</span>
          ${req(x.id) ? `<span class="detail v31-pending" data-request-pending="">Unlink requested. Waiting for ${v31Esc(x.name)} to answer.</span>` : ""}</span>
          ${req(x.id) ? "" : `<button type="button" class="btn gray small v31-press" data-v31-ask="${x.id}" aria-label="Request to unlink ${v31Esc(x.name)}">Request to unlink</button>`}</div>`).join("")
        : `<div class="empty">No parent or guardian is linked yet.</div>`}</div>
      <p class="footnote">Only a parent can remove a link. You can ask: they decide, and nothing changes until they do.</p></section>`;
  }
  const v31Me0 = views.v22me;
  views.v22me = function () { return v31Me0().replace(/(<\/div>)/, `$1${v31CodeCard()}`); };

  // ---------- Parent: My Children ----------
  function v31Banners() {
    const kids = myKids().map((k) => k.id), me = S.auth.parent;
    return V31.requests.filter((r) => r.status === "pending" && r.parentId === me && kids.includes(r.kidId)).map((r) => {
      const k = findStudent(r.kidId);
      return `<div class="card pad v31-banner" role="status" data-unlink-banner="${v31Esc(first(k.name))}"><b>${v31Esc(k.name)} requested to unlink your account.</b>
        <span class="sub">Accept to remove the link, or decline to keep it. Nothing changes until you choose.</span>
        <div class="v31-actions"><button type="button" class="btn filled small v31-danger v31-press" data-v31-accept="${r.id}">Accept</button><button type="button" class="btn gray small v31-press" data-v31-decline="${r.id}">Decline</button></div></div>`;
    }).join("");
  }
  function v31TryLine() {
    const spare = v31Spare(); if (!spare) return "";
    return `<p class="footnote v31-try-line" data-v31-try="">Try it in this preview: <b>${v31Esc(spare.name)}</b>, code <code>${v31Esc(v31Code(spare))}</code>, date of birth <b>${v31Esc(v31Long(v31Dob(spare)))}</b>. Invented records only.</p>`;
  }
  function v31MyChildren() {
    const kids = myKids(), spare = v31Spare();
    return `<div class="largetitle"><h1>My Children</h1><p>Children linked to your account.</p></div>
      <div class="stu-actions"><button type="button" class="btn filled big v31-press" data-v31-add="scan">Add child</button></div>
      ${V31.note ? `<div class="card pad v31-note" role="status">${v31Esc(V31.note)}</div>` : ""}
      ${v31Banners()}
      ${kids.length ? `<div class="card list">${kids.map((k) => `<div class="row v31-grow" data-child-row="${v31Esc(first(k.name))}"><span class="avatar" style="--av:${avColor(k.name)};width:40px;height:40px;font-size:15px">${v31Esc(initials(k.name))}</span>
          <span class="main"><span class="title">${v31Esc(k.name)}</span><span class="detail">${v31Esc(cname(k.classId))} · ${v31Esc(v27School(k))}</span><span class="detail">${(V31.links[k.id] || []).some((l) => l.id === S.auth.parent) ? "Added with the parent code" : "Linked by the school"}</span></span>
          <button type="button" class="btn gray small v31-press" data-v31-remove="${k.id}" aria-label="Remove ${v31Esc(k.name)}">Remove child</button></div>`).join("")}</div>`
        : `<div class="card pad"><b>No children linked yet</b><span class="sub">Add a child with the parent code from their app.</span></div>`}
      <p class="footnote">Your child's parent code is in their own app: Me, then My Parent Code.</p>
      <section class="group"><div class="group-head"><span class="group-title">Try it in this preview</span></div><div class="card pad v31-try">
        ${spare ? `<span>Add <b>${v31Esc(spare.name)}</b> (${v31Esc(v27School(spare))}): code <code>${v31Esc(v31Code(spare))}</code>, date of birth <b>${v31Esc(v31Long(v31Dob(spare)))}</b>.</span>` : ""}
        ${kids.length ? `<button type="button" class="btn gray small v31-press" data-v31-sample="1">Show a sample unlink request</button>` : ""}
        <span class="sub">Invented children and records only.</span></div></section>`;
  }

  // ---------- Parent: Add child (type the code, then the date of birth) ----------
  function v31AddView() {
    const back = `<div class="thread-head"><button class="back" data-v31-cancel="1">${I.chev}My Children</button></div>`;
    if (V31.step === "type") {
      return `${back}<div class="largetitle"><h1>Add child</h1></div>
        <form class="card pad v31-form" data-v31-type-form="" novalidate autocomplete="off"><label class="field"><span class="field-label">Parent code</span>
          <input class="ios v31-code-in" type="text" name="v31parentcode" data-code-input="" value="${v31Esc(V31.typed)}" placeholder="SH-XXXX-XXXX-XX" autocapitalize="characters" spellcheck="false" inputmode="text" maxlength="16"></label>
          <span class="sub">Like SH-8K4M-92QX-7P. The capitals and dashes are added for you.</span>
          ${V31.typedErr ? `<div class="form-error" role="alert" style="display:block">${v31Esc(V31.typedErr)}</div>` : ""}
          <button class="btn filled big v31-press" type="submit">Next</button>
          <button type="button" class="btn gray big v31-press" data-v31-add="scan">Scan instead</button></form>${v31TryLine()}`;
    }
    if (V31.step === "dob") {
      const a = V31.answer, locked = V31.lockUntil > Date.now();
      return `${back}<div class="largetitle"><h1>Add child</h1></div>
        <form class="card pad v31-form" data-v31-dob-form="" novalidate><p class="v31-found" data-code-found="">Code ${v31Esc(V31.code)}</p>
          <button type="button" class="link-btn v31-left" data-v31-add="type">Change code</button>
          <b class="v31-h2">Confirm your child's date of birth</b><span class="sub">For your child's safety, enter their date of birth as the school has it.</span>
          <label class="field"><span class="field-label">Date of birth</span><input class="ios" type="date" name="dob" data-dob-input="" value="${v31Esc(V31.dob)}" max="${todayISO()}"></label>
          ${locked ? `<div class="form-error" role="alert" style="display:block" data-link-error="locked">Too many tries. Adding a child is paused for 15 minutes. Try again after ${new Date(V31.lockUntil).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}.<br><button type="button" class="link-btn" data-v31-clear-pause="1">Testing only: clear the pause</button></div>`
            : a && a.err ? `<div class="form-error" role="alert" style="display:block" data-link-error="no_match">${v31Esc(a.err)}${a.left ? `<br><span data-tries-left="${a.left}">${a.left === 1 ? "1 try left" : `${a.left} tries left`} before adding a child is paused for 15 minutes.</span>` : ""}</div>` : ""}
          <button class="btn filled big v31-press" type="submit" data-link-child="" ${locked ? "disabled" : ""}>Add child</button></form>`;
    }
    const d = V31.done, k = d && findStudent(d);
    if (V31.step === "done" && k) {
      return `<div class="largetitle"><h1>Add child</h1></div>
        <div class="card pad v31-done" data-linked-child="${v31Esc(first(k.name))}"><div class="v31-tick" aria-hidden="true">${I.check || ""}</div><b class="v31-h2">${v31Esc(first(k.name))} is linked</b>
          <span class="sub">${v31Esc(first(k.name))} at ${v31Esc(v27School(k))} is on your account now. Switch between your children from the pill at the top of Home.</span>
          <span class="sub">${v31Esc(first(k.name))}, any other parent and the school were told: "A new parent account linked to ${v31Esc(first(k.name))}."</span>
          <button type="button" class="btn filled big v31-press" data-v31-cancel="1">Done</button><button type="button" class="btn gray big v31-press" data-v31-add="scan">Add another child</button></div>`;
    }
    return v31MyChildren();
  }
  const v31Child0 = views.child;
  views.child = function () { if (S.role !== "parent") return v31Child0(); return V31.step && V31.step !== "scan" ? v31AddView() : v31MyChildren(); };

  function v31Link() {
    const now = Date.now();
    if (V31.lockUntil > now) return render();
    const dob = String(V31.dob || "");
    const k = everyone().find((x) => v31Code(x) === V31.code);
    if (k && /^\d{4}-\d{2}-\d{2}$/.test(dob) && v31Dob(k) === dob) {
      V31.fails = 0; V31.answer = null;
      if (!(S.myKids || []).includes(k.id)) S.myKids = [...(S.myKids || []), k.id];
      const me = v31Me(); if (me) { V31.links[k.id] = [...(V31.links[k.id] || []).filter((l) => l.id !== me.id), { id: me.id, name: me.name, source: "qr_code" }]; delete V31.removed[k.id + ":" + me.id]; }
      S.curKid = k.id; V31.done = k.id; V31.step = "done"; v26Tap();
      banner({ app: "ScholarHelm JA", title: `A new parent account linked to ${first(k.name)}.`, body: `${first(k.name)}, any other parent and the school office see this notice.` });
      return render();
    }
    V31.fails += 1;
    if (V31.fails >= 5) { V31.lockUntil = now + 15 * 60 * 1000; V31.fails = 0; V31.answer = null; }
    else V31.answer = { err: "That code and date of birth don't match. Check both and try again.", left: 5 - V31.fails };
    return render();
  }

  // ---------- Parent: the scanner (full screen, over everything) ----------
  function v31CloseScan() {
    const c = V31.cam; V31.cam = null;
    if (c) { c.live = false; try { (c.stream && c.stream.getTracks() || []).forEach((t) => t.stop()); } catch (_) { /* already stopped */ } }
    const el = $("#v31-scan"); if (el) el.remove();
    document.body.classList.remove("v31-scanning");
  }
  function v31Found(code) { v31CloseScan(); v26Tap(); V31.code = code; V31.answer = null; V31.dob = ""; V31.step = "dob"; if (S.tab !== "child") go("child"); else render(); }
  function v31Scan() {
    v31CloseScan();
    V31.step = "scan";
    const spare = v31Spare();
    const el = document.createElement("div"); el.id = "v31-scan"; el.className = "v31-scan"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Add child"); el.dataset.scanner = "";
    el.innerHTML = `<video class="v31-video" playsinline muted aria-hidden="true"></video><div class="v31-shade" aria-hidden="true"></div>
      <div class="v31-top"><button type="button" class="v31-round v26-glass v31-press" data-v31-close="1" aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><b class="v31-title">Add child</b>
        <button type="button" class="v31-round v26-glass v31-press" data-v31-torch="1" aria-label="Turn the torch on" hidden><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><path d="M6 6h12"/><path d="M12 12v0"/></svg></button></div>
      <div class="v31-middle"><div class="v31-frame" data-viewfinder="" role="img" aria-label="Viewfinder. Hold your child's parent code inside the frame."><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div>
        <p class="v31-hint" aria-live="polite" data-scan-hint="">Starting the camera…</p><p class="v31-where">Your child finds it in their app: Me, then My Parent Code.</p></div>
      <div class="v31-bottom">${spare ? `<button type="button" class="v31-pill v26-glass v31-press" data-v31-sim="${v31Esc(v31Code(spare))}">Scan ${v31Esc(first(spare.name))}'s code (preview)</button>` : ""}
        <button type="button" class="v31-pill v26-glass v31-press" data-v31-add="type" data-type-instead="">Type code instead</button></div>`;
    document.body.appendChild(el); document.body.classList.add("v31-scanning");
    const hint = el.querySelector(".v31-hint"), video = el.querySelector("video"), torch = el.querySelector("[data-v31-torch]");
    const cam = { live: true, stream: null }; V31.cam = cam;
    const say = (t) => { if (hint) hint.textContent = t; };
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say("The camera needs the app or a secure (https) page. Type the code instead."); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).then((stream) => {
      if (!cam.live) { stream.getTracks().forEach((t) => t.stop()); return; }
      cam.stream = stream; video.srcObject = stream; video.play().catch(() => {});
      const track = stream.getVideoTracks()[0], caps = track && track.getCapabilities ? track.getCapabilities() : {};
      if (caps && caps.torch) { torch.hidden = false; let on = false; torch.addEventListener("click", () => { on = !on; track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); torch.setAttribute("aria-pressed", String(on)); torch.setAttribute("aria-label", on ? "Turn the torch off" : "Turn the torch on"); }); }
      say("Point the camera at your child's parent code");
      if (!("BarcodeDetector" in window)) { say("Point the camera at the code. This browser can't read QR codes here: type the code instead."); return; }
      let det; try { det = new window.BarcodeDetector({ formats: ["qr_code"] }); } catch (_) { return; }
      const look = () => {
        if (!cam.live) return;
        det.detect(video).then((codes) => {
          const raw = codes && codes[0] && codes[0].rawValue, m = raw && /SH[-\s]?[0-9A-Z]{4}[-\s]?[0-9A-Z]{4}[-\s]?[0-9A-Z]{2}/i.exec(raw), c = m && v31Norm(m[0]);
          if (c) return v31Found(c);
          if (raw) say("That QR isn't a ScholarHelm JA parent code. Scan the code on your child's Me screen.");
          setTimeout(look, 150);
        }).catch(() => setTimeout(look, 300));
      };
      look();
    }).catch((err) => {
      const n = err && err.name;
      say(n === "NotAllowedError" || n === "SecurityError" ? "Camera access is off. Allow the camera for ScholarHelm JA in Settings, or type the code instead."
        : n === "NotFoundError" || n === "OverconstrainedError" ? "No camera was found on this device. Type the code instead."
        : "The camera is in use by another app, or can't start. Close other apps that use it, or type the code instead.");
      el.querySelector(".v31-frame").classList.add("off");
    });
    setTimeout(() => { const b = el.querySelector("[data-v31-close]"); if (b) b.focus(); }, 60);
  }

  // ---------- School admin: emergency Unlink guardian (People) ----------
  function v31AdminCard() {
    const q = V31.adminQ.trim().toLowerCase();
    const hits = q ? everyone().filter((k) => k.name.toLowerCase().includes(q)).slice(0, 5) : [];
    const k = V31.adminKid && findStudent(V31.adminKid);
    return `<section class="group" data-v31-admin=""><div class="group-head"><span class="group-title">Parents and guardians</span></div>
      <div class="card pad v31-admin"><span class="sub">Find a student to see who is linked, and how. For emergencies (a court order, a custody matter or a wrong link) the school can unlink a guardian. Every unlink needs a reason and goes in the audit log.</span>
        <input class="search" type="search" placeholder="Find a student by name" aria-label="Find a student by name" data-v31-admin-q="" value="${v31Esc(V31.adminQ)}">
        ${hits.length && !k ? `<div class="card list">${hits.map((x) => `<button type="button" class="row tap" data-v31-admin-kid="${x.id}"><span class="main"><span class="title">${v31Esc(x.name)}</span><span class="detail">${v31Esc(cname(x.classId))} · ${v31Esc(v27School(x))}</span></span>${I.chev}</button>`).join("")}</div>` : ""}
        ${k ? `<b>Linked to ${v31Esc(k.name)}</b><div class="card list">${v31Guardians(k).map((g) => `<div class="row v31-grow" data-guardian-link="${v31Esc(g.name)}"><span class="main"><span class="title">${v31Esc(g.name)}</span><span class="detail">${g.source === "qr_code" ? "Linked with the parent code" : "Linked by the school"}</span></span>
            <button type="button" class="btn gray small v31-press" data-v31-unlink="${g.id}" aria-label="Unlink ${v31Esc(g.name)}">Unlink guardian</button></div>`).join("") || `<div class="empty">No parent or guardian is linked.</div>`}</div>
          <button type="button" class="link-btn v31-left" data-v31-admin-kid="">Find another student</button>` : ""}
      </div></section>`;
  }
  const v31People0 = views.v22people;
  views.v22people = function () { return v31People0().replace(/<div class="tab-space"><\/div>\s*$/, "") + v31AdminCard() + `<div class="tab-space"></div>`; };

  // ---------- The family sheet: "+ Add child" always, and My Children ----------
  const v31Sheet0 = v27Sheet;
  v27Sheet = function () {
    let h = v31Sheet0();
    if (S.role === "pparent") return h;
    const add = `<button type="button" class="row tap v27-srow" data-v31-add="scan" data-sheet-row="add-child"><span class="lbl"><span class="v31-plus" aria-hidden="true">+</span><span class="main"><span class="title">Add child</span></span></span>${V27_CHEV}</button>`;
    if (h.includes('data-switch-child="')) h = h.replace(/(<\/button>)(<\/div><\/section>)/, `$1${add}$2`);
    else h = h.replace('<div class="v27-sheet" data-family-sheet="">', `<div class="v27-sheet" data-family-sheet=""><section class="group"><div class="group-head"><span class="group-title">Children</span></div><div class="card list">${add}</div></section>`);
    return h.replace(/Add or manage children/, "My Children").replace('data-sheet-row="children"', 'data-sheet-row="my-children"');
  };

  // ---------- Taps ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    const hit = (sel) => t.closest(sel);
    let el;
    if ((el = hit("[data-v31-copy]"))) {
      e.preventDefault(); const code = el.dataset.v31Copy;
      const ok = () => { el.textContent = "Copied"; setTimeout(() => { el.textContent = "Copy code"; }, 1800); };
      try { navigator.clipboard.writeText(code).then(ok, () => { el.textContent = "Couldn't copy. Write the code down instead."; }); } catch (_) { el.textContent = "Couldn't copy. Write the code down instead."; }
      return;
    }
    if ((el = hit("[data-v31-ask]"))) {
      e.preventDefault(); const k = findStudent(S.me), g = k && v31Guardians(k).find((x) => x.id === el.dataset.v31Ask); if (!g) return;
      const sh = sheet(`<b>Ask ${v31Esc(g.name)} to unlink?</b><span class="sub">${v31Esc(g.name)} gets a message in their app and decides. Until they accept, they can still see your school information.</span>
        <button type="button" class="btn filled small" data-v31-ask-yes="1">Send request</button>`);
      sh.querySelector("[data-v31-ask-yes]").addEventListener("click", () => {
        V31.requests.push({ id: "r" + Date.now(), kidId: k.id, parentId: g.id, status: "pending" }); closeSheet(sh); v26Tap();
        banner({ app: "ScholarHelm JA", title: "Request sent", body: `${g.name} will see it in their app.` }); rerenderKeepScroll();
      });
      return;
    }
    if ((el = hit("[data-v31-add]"))) {
      e.preventDefault(); e.stopImmediatePropagation(); V31.note = null;
      const how = el.dataset.v31Add;
      if (how === "scan") { if ($("#panel")) closePanel(); return v31Scan(); }
      if (how === "type") { v31CloseScan(); V31.typed = V31.code || V31.typed; V31.typedErr = null; V31.step = "type"; if (S.tab !== "child") return go("child"); return render(); }
    }
    if (hit("[data-v31-close]")) { e.preventDefault(); v31CloseScan(); V31.step = null; return; }
    if ((el = hit("[data-v31-sim]"))) { e.preventDefault(); return v31Found(el.dataset.v31Sim); }
    if (hit("[data-v31-cancel]")) { e.preventDefault(); V31.step = null; V31.answer = null; return render(); }
    if (hit("[data-v31-clear-pause]")) { e.preventDefault(); V31.lockUntil = 0; V31.fails = 0; return render(); }
    if ((el = hit("[data-v31-remove]"))) {
      e.preventDefault(); e.stopImmediatePropagation(); const k = findStudent(el.dataset.v31Remove); if (!k) return;
      const sh = sheet(`<b>Remove ${v31Esc(first(k.name))}?</b><span class="sub">${v31Esc(first(k.name))} will no longer show in your app: no attendance, marks, timetable, notes or bus. You can add ${v31Esc(first(k.name))} again later with their parent code.</span>
        <button type="button" class="btn filled small v31-danger" data-confirm-remove="">Remove child</button>`);
      sh.querySelector("[data-confirm-remove]").addEventListener("click", () => {
        S.myKids = (S.myKids || []).filter((id) => id !== k.id); if (S.curKid === k.id) S.curKid = null;
        const me = v31Me(); if (me) { V31.links[k.id] = (V31.links[k.id] || []).filter((l) => l.id !== me.id); V31.removed[k.id + ":" + me.id] = true; }
        V31.requests.forEach((r) => { if (r.kidId === k.id && r.status === "pending") r.status = "accepted"; });
        closeSheet(sh); V31.note = `${first(k.name)} was removed from your account.`; rerenderKeepScroll();
      });
      return;
    }
    if ((el = hit("[data-v31-accept]")) || (el = hit("[data-v31-decline]"))) {
      e.preventDefault(); const accept = !!el.dataset.v31Accept, r = V31.requests.find((x) => x.id === (el.dataset.v31Accept || el.dataset.v31Decline)); if (!r) return;
      const k = findStudent(r.kidId); r.status = accept ? "accepted" : "declined";
      if (accept) { S.myKids = (S.myKids || []).filter((id) => id !== k.id); if (S.curKid === k.id) S.curKid = null; V31.removed[k.id + ":" + r.parentId] = true; V31.links[k.id] = (V31.links[k.id] || []).filter((l) => l.id !== r.parentId); }
      V31.note = accept ? `${k.name} is no longer linked to your account.` : `The link stays. ${first(k.name)} has been told.`;
      v26Tap(); return rerenderKeepScroll();
    }
    if (hit("[data-v31-sample]")) {
      e.preventDefault(); const k = myKids()[0], me = v31Me(); if (!k || !me) return;
      if (!V31.requests.some((r) => r.kidId === k.id && r.parentId === me.id && r.status === "pending")) V31.requests.push({ id: "r" + Date.now(), kidId: k.id, parentId: me.id, status: "pending" });
      V31.note = null; return rerenderKeepScroll();
    }
    if ((el = hit("[data-v31-admin-kid]"))) { e.preventDefault(); V31.adminKid = el.dataset.v31AdminKid || null; return rerenderKeepScroll(); }
    if ((el = hit("[data-v31-unlink]"))) {
      e.preventDefault(); const k = findStudent(V31.adminKid), g = k && v31Guardians(k).find((x) => x.id === el.dataset.v31Unlink); if (!g) return;
      const sh = sheet(`<b>Unlink ${v31Esc(g.name)}?</b><span class="sub">For emergencies only, such as a court order, a custody matter or a wrong link. ${v31Esc(g.name)} loses access to ${v31Esc(k.name)} at once and is told the school removed the link. Your reason goes in the audit log.</span>
        <label class="field"><span class="field-label">Reason (kept in the audit log)</span><input class="ios" name="why" maxlength="300" data-unlink-reason=""></label>
        <button type="button" class="btn filled small v31-danger" data-confirm-unlink="" disabled>Unlink guardian</button>`);
      const inp = sh.querySelector("input"), btn = sh.querySelector("[data-confirm-unlink]");
      inp.addEventListener("input", () => { btn.disabled = inp.value.trim().length < 3; });
      btn.addEventListener("click", () => {
        V31.removed[k.id + ":" + g.id] = true; V31.links[k.id] = (V31.links[k.id] || []).filter((l) => l.id !== g.id);
        if (g.id === S.auth.parent) S.myKids = (S.myKids || []).filter((id) => id !== k.id);
        closeSheet(sh); banner({ app: "ScholarHelm JA", title: `${g.name} is no longer linked to ${k.name}.`, body: `Logged in the audit log: ${inp.value.trim()}` }); rerenderKeepScroll();
      });
      return;
    }
  }, true);
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches("[data-code-input]")) { const v = v31Typed(t.value); if (v !== t.value) t.value = v; V31.typed = v; }
    if (t && t.matches && t.matches("[data-dob-input]")) V31.dob = t.value;
    if (t && t.matches && t.matches("[data-v31-admin-q]")) { V31.adminQ = t.value; V31.adminKid = null; const pos = t.selectionStart; rerenderKeepScroll(); const n = $("[data-v31-admin-q]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) { /* not a text box */ } } }
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (f.matches("[data-v31-type-form]")) {
      e.preventDefault(); e.stopImmediatePropagation();
      const c = v31Norm(V31.typed || f.querySelector("input").value);
      if (!c) { V31.typedErr = "Check the code. It has 10 letters and numbers after SH, like SH-8K4M-92QX-7P."; return render(); }
      V31.typedErr = null; V31.code = c; V31.answer = null; V31.dob = ""; V31.step = "dob"; return render();
    }
    if (f.matches("[data-v31-dob-form]")) {
      e.preventDefault(); e.stopImmediatePropagation();
      V31.dob = f.querySelector("input").value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(V31.dob) || V31.dob > todayISO()) { V31.answer = { err: "Enter your child's date of birth." }; return render(); }
      return v31Link();
    }
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#v31-scan")) { v31CloseScan(); V31.step = null; } });
  // Signing out, or another role: the camera stops and the add-child steps reset.
  const v31Enter0 = enterRole;
  enterRole = function () { v31CloseScan(); V31.step = null; V31.answer = null; V31.note = null; return v31Enter0.apply(this, arguments); };
