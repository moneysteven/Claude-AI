  // ======== V21 (25 December 2026): the school admin's screens from the real app ========
  // Alerts (bus SOS, reported messages, data requests, incidents to review, broadcasts),
  // Emergency broadcast with Seen / Not yet seen, School settings (grading scale, incident types,
  // absence-note photos, messaging hours, class names, crest), People (invite a parent with a
  // set-up code, new set-up codes, import, locked accounts, sign out of all devices, extra duties)
  // and Fees (add a fee, students owing, void a receipt). Settings are kept on this phone.
  const V21A = { get: V21.get, set: V21.set };
  const v21Me = () => (whoAmI() || {}).name || "School office";
  const v21Rel = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : fmtTime(new Date(ms)); };
  // ---------- School settings ----------
  const v21Set = (patch) => { const s = { ...V21A.get("sc-v21-school", {}), ...patch }; V21A.set("sc-v21-school", s); return s; };
  const V21_SCALE0 = SCALE.map((x) => x.slice());
  const V21_INC0 = INC_TYPES.map((x) => x.slice());
  function v21ApplySettings() {
    const s = v21School();
    if (Array.isArray(s.scale) && s.scale.length) { SCALE.splice(0, SCALE.length, ...s.scale.map((x) => [Number(x[0]), String(x[1])]).sort((a, b) => b[0] - a[0])); if (SCALE[SCALE.length - 1][0] > 0) SCALE.push([0, SCALE[SCALE.length - 1][1]]); }
    if (Array.isArray(s.inc) && s.inc.length) INC_TYPES.splice(0, INC_TYPES.length, ...s.inc.map((x) => [String(x[0]), Number(x[1]) || 1]));
    const names = V21A.get("sc-v21-cnames", {}); classes.forEach((c) => { if (names[c.id]) c.name = names[c.id]; });
  }
  const v21Hours = () => { const s = v21School(); return s.hours && s.hours.open && s.hours.close ? s.hours : null; };
  function v21MsgOpen() {
    const h = v21Hours(); if (!h) return true;
    const now = new Date(Date.now() - 5 * 3600e3), wd = ((now.getUTCDay() + 6) % 7) + 1, m = now.getUTCHours() * 60 + now.getUTCMinutes(), mm = (t) => { const [a, b] = t.split(":").map(Number); return a * 60 + b; };
    return (h.days || [1, 2, 3, 4, 5]).includes(wd) && m >= mm(h.open) && m < mm(h.close);
  }
  const V21_DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const v21HoursText = () => { const h = v21Hours(); if (!h) return "at any time"; const d = (h.days || [1, 2, 3, 4, 5]).slice().sort(); const run = d.every((x, i) => !i || x === d[i - 1] + 1); return `${run && d.length > 1 ? `${V21_DAYS[d[0]]} to ${V21_DAYS[d[d.length - 1]]}` : d.map((x) => V21_DAYS[x]).join(", ")}, ${t12(h.open)} to ${t12(h.close)}`; };
  const v21Crest = () => V21A.get("sc-v21-crest", {})[lvGet(LV_KEY) || ""] || "";
  function v21SettingsHtml() {
    const s = v21School(), h = v21Hours() || { open: "07:30", close: "16:30", days: [1, 2, 3, 4, 5] };
    const cls = classes.filter((c) => c.schoolId === "dhs").sort((a, b) => (a.grade || 0) - (b.grade || 0) || a.name.localeCompare(b.name));
    return `${toolIntro(I.office, "School settings", `How ${esc(HOME.name)} works in the app. Changes apply to everyone at the school.`)}
      <section class="group"><div class="group-head"><span class="group-title">Grading scale</span></div>
        <form id="v21-scale" class="card list form-card">${SCALE.filter((x, i, a) => !(i === a.length - 1 && x[0] === 0 && a.length > 1 && a[i - 1][1] === x[1])).map(([min, l], i) => `<div class="frow v21-scale-row"><input class="ios" name="l${i}" value="${esc(l)}" maxlength="3" aria-label="Letter"><span>from</span><input class="ios" name="m${i}" value="${min}" inputmode="numeric" maxlength="3" aria-label="From per cent"><span>%</span></div>`).join("")}
          <div class="form-error" id="v21-scale-error" role="alert"></div><div class="tool-actions"><button type="button" class="btn gray small" data-v21a="scale-reset">Use the Standard Scale</button><button class="btn filled small" type="submit">Save Scale</button></div></form></section>
      <section class="group"><div class="group-head"><span class="group-title">Incident types</span></div>
        <div class="card list">${INC_TYPES.map(([t, p], i) => `<div class="row" style="flex-wrap:nowrap"><span class="main"><span class="title">${esc(t)}</span><span class="detail">${plural(p, "point")}</span></span>${INC_TYPES.length > 1 ? `<button type="button" class="btn gray small" data-v21a="inc-del:${i}">Remove</button>` : ""}</div>`).join("")}</div>
        <form id="v21-inc" class="card list form-card"><label class="frow"><span>New type</span><input class="ios" name="t" maxlength="40" placeholder="e.g. Littering"></label><label class="frow"><span>Points</span><select class="ios" name="p">${[1, 2, 3, 4, 5, 8, 10].map((n) => `<option>${n}</option>`).join("")}</select></label><div class="form-error" id="v21-inc-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Add Type</button></form></section>
      <section class="group"><div class="group-head"><span class="group-title">Absence notes</span></div><div class="card list toggles"><label class="row"><span class="main"><span class="title">Photos of notes</span><span class="detail">Parents can add a photo of a doctor's note. Off until the school's attorney agrees.</span></span><input type="checkbox" class="switch" data-v21a-photo="1" ${s.absPhoto ? "checked" : ""}></label></div></section>
      <section class="group"><div class="group-head"><span class="group-title">Messaging hours</span></div>
        <form id="v21-hours" class="card list form-card"><label class="row"><span class="main"><span class="title">Limit messaging to set hours</span><span class="detail">Now: messages can be sent ${esc(v21HoursText())}.</span></span><input type="checkbox" class="switch" name="on" ${v21Hours() ? "checked" : ""}></label>
          <label class="frow"><span>Opens</span><input class="ios" type="time" name="open" value="${h.open}"></label><label class="frow"><span>Closes</span><input class="ios" type="time" name="close" value="${h.close}"></label>
          <div class="frow v21-days">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<label><input type="checkbox" name="d${d}" ${(h.days || []).includes(d) ? "checked" : ""}> ${V21_DAYS[d]}</label>`).join("")}</div>
          <div class="form-error" id="v21-hours-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Save Hours</button></form></section>
      <section class="group"><div class="group-head"><span class="group-title">Class names</span></div>
        <form id="v21-cnames" class="card list form-card">${cls.map((c) => `<label class="frow"><span>${c.grade ? `Grade ${c.grade}` : "Class"}</span><input class="ios" name="${c.id}" value="${esc(c.name)}" maxlength="20"></label>`).join("")}<div class="form-error" id="v21-cnames-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Save Class Names</button></form></section>
      <section class="group"><div class="group-head"><span class="group-title">School crest</span></div><div class="card pad v21-crest-card">${v21Crest() ? `<img src="${v21Crest()}" alt="School crest" class="v21-crest-img">` : `<span class="sub">No crest yet. The app shows the school's initials.</span>`}
        <span class="up-btns"><label class="btn gray small">Choose a Picture<input type="file" accept="image/png,image/jpeg,image/webp" class="vh-input" data-v21a-crest="1"></label>${v21Crest() ? `<button type="button" class="btn gray small" data-v21a="crest-del">Remove</button>` : ""}</span><span class="sub">PNG, JPEG or WebP, up to 1 MB. Square works best.</span></div></section>`;
  }
  // ---------- Reported messages, data requests, broadcasts (kept on this phone) ----------
  const v21Reports = () => V21A.get("sc-v21-reports", []);
  const v21Requests = () => V21A.get("sc-v21-requests", []);
  const v21Bcasts = () => V21A.get("sc-v21-bcasts", []);
  const v21Shared = () => V21A.get("sc-v21-shared", []);
  const V21_REQ = [["received", "Received"], ["working", "Working on it"], ["done", "Done"], ["refused", "Refused"]];
  const V21_TEMPLATES = [["", "Write my own"], ["closure", "School closed today", "School is closed today because of the weather. Please keep your children at home. We will send an update by 3:00 pm."], ["early", "Early dismissal", "School will dismiss early today at 12:00 pm. Please arrange pickup. Buses will run at 12:15 pm."], ["lockdown", "Lockdown", "The school is in lockdown as a safety step. Children are safe inside. Please do not come to the school. We will update you."], ["water", "No water", "There is no water at school today. Children may be sent home at 11:00 am. Please check for updates."]];
  function v21BcastAudience(b) {
    const sch = admSchool(), parents = schoolParents(sch.id).length, staff = schoolTeachers(sch.id).length || 12, drivers = buses.filter((x) => x.schoolId === sch.id).length;
    return (b.who.includes("parents") ? parents : 0) + (b.who.includes("staff") ? staff : 0) + (b.who.includes("drivers") ? drivers : 0);
  }
  // Seen: the people who opened it on this phone, plus everyone else as their phones report it.
  function v21BcastSeen(b) {
    const total = v21BcastAudience(b), mins = (Date.now() - b.at) / 60000;
    const share = Math.min(0.92, 1 - Math.exp(-mins / 4)), seen = Math.min(total, Math.round(total * share) + (b.seenBy || []).length);
    return { total, seen, not: Math.max(0, total - seen) };
  }
  function v21AlertsHtml() {
    const sch = admSchool();
    const sos = S.emergencies.filter((e) => bus(e.busId) && bus(e.busId).schoolId === sch.id && !e.resolved);
    const reps = v21Reports().filter((r) => !r.done), reqs = v21Requests().filter((r) => r.status !== "done" && r.status !== "refused");
    const inc = incidents().filter((x) => !x.reviewed && findStudent(x.kid) && findStudent(x.kid).schoolId === sch.id).slice(0, 8);
    const bc = v21Bcasts().slice(0, 5);
    return `<div class="largetitle"><h1>Alerts</h1><p>Things at ${esc(sch.name)} that need someone to act.</p></div>
      <button type="button" class="card pad v21-bcast-card" data-v21a="bcast-new"><span class="tool-ico" style="background:var(--red)">${I.bell}</span><span class="main"><b>Emergency broadcast</b><span class="sub">${bc.length ? `Last sent ${v21Rel(bc[0].at)}: ${esc(bc[0].title)}` : "Send an urgent message to parents, staff and drivers"}</span></span>${I.chev}</button>
      <section class="group"><div class="group-head"><span class="group-title">Bus SOS</span></div>${sos.length ? sos.map((e) => `<div class="card pad v21-sos"><b>${esc(e.kind)} on ${esc(bus(e.busId).number)}</b><span class="sub">${esc(e.driver)} · ${v21Rel(e.at)} · near ${e.lat.toFixed(4)}, ${e.lng.toFixed(4)}${e.handler ? ` · ${esc(e.handler)} is dealing with it` : e.seen ? ` · seen by ${esc(e.seen)}` : ""}</span>
          <div class="tool-actions">${e.seen ? "" : `<button type="button" class="btn gray small" data-v21a="sos-seen:${e.id}">Seen</button>`}${e.handler ? "" : `<button type="button" class="btn tinted small" data-v21a="sos-mine:${e.id}">I'm Dealing With It</button>`}<button type="button" class="btn filled small" data-v21a="sos-done:${e.id}">Mark Resolved</button></div></div>`).join("") : `<div class="card"><div class="empty">No bus SOS. Drivers' SOS alerts show here straight away.</div></div>`}</section>
      <section class="group"><div class="group-head"><span class="group-title">Reported messages</span></div>${reps.length ? `<div class="card list">${reps.map((r) => `<div class="row v21-note" style="flex-wrap:wrap"><span class="main"><span class="title">“${esc(r.body.slice(0, 120))}”</span><span class="detail">From ${esc(r.sender)} · reported ${v21Rel(r.at)} · reason: ${esc(r.why)}</span></span><span class="v21-note-btns"><button type="button" class="btn filled small" data-v21a="rep-hide:${r.id}">Hide the Message</button><button type="button" class="btn gray small" data-v21a="rep-keep:${r.id}">Keep It</button></span></div>`).join("")}</div>` : `<div class="card"><div class="empty">No reported messages.</div></div>`}</section>
      <section class="group"><div class="group-head"><span class="group-title">Data requests</span></div>${reqs.length ? `<div class="card list">${reqs.map((r) => `<div class="row v21-note" style="flex-wrap:wrap"><span class="main"><span class="title">${esc(r.kind)} · ${esc(r.who)}</span><span class="detail">${esc(r.text || "")} · ${v21Rel(r.at)}</span></span><label class="v21-full"><span class="sr-only">Status</span><select class="ios" data-v21a-req="${r.id}">${V21_REQ.map(([v, l]) => `<option value="${v}" ${r.status === v ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>`).join("")}</div><p class="footnote">Refusing a request needs a reason the law accepts; the person is told and can complain to the Information Commissioner.</p>` : `<div class="card"><div class="empty">No open data requests.</div></div>`}</section>
      <section class="group"><div class="group-head"><span class="group-title">Incidents to review</span></div>${inc.length ? `<div class="card list">${inc.map((x) => `<div class="row v21-note" style="flex-wrap:wrap"><span class="main"><span class="title">${esc(findStudent(x.kid).name)} · ${esc(x.type)}</span><span class="detail">${fmtDate(x.date)} · ${esc(x.place || "")} · reported by ${esc(x.by || "a teacher")}${x.action ? ` · ${esc(x.action)}` : ""}</span></span><span class="v21-note-btns"><button type="button" class="btn filled small" data-v21a="inc-review:${x.id}">Review</button></span></div>`).join("")}</div>` : `<div class="card"><div class="empty">Nothing to review.</div></div>`}</section>
      ${bc.length ? `<section class="group"><div class="group-head"><span class="group-title">Recent broadcasts</span></div><div class="card list">${bc.map((b) => { const s = v21BcastSeen(b); return `<button type="button" class="row tap" data-v21a="bcast-open:${b.id}"><span class="main"><span class="title">${esc(b.title)}</span><span class="detail">${v21Rel(b.at)} · seen by ${s.seen} of ${s.total}</span></span>${I.chev}</button>`; }).join("")}</div></section>` : ""}`;
  }
  views.v21alerts = v21AlertsHtml;
  function v21BcastForm() {
    return `${toolIntro(I.bell, "Emergency broadcast", "Goes at once to everyone you choose, as an urgent alert. Use it for closures and safety only.")}
      <form id="v21-bcast" class="card list form-card"><label class="frow"><span>Ready-made</span><select class="ios" name="tpl" data-v21a-tpl="1">${V21_TEMPLATES.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
        <label class="frow"><span>Type</span><select class="ios" name="type"><option>Closure</option><option>Safety</option><option>Weather</option><option>Other</option></select></label>
        <label class="field"><span class="field-label">Title</span><input class="ios" name="title" maxlength="80" required></label>
        <label class="field"><span class="field-label">Message</span><textarea class="ios" name="body" maxlength="1000" rows="4" required></textarea></label>
        <div class="frow v21-days"><label><input type="checkbox" name="parents" checked> Parents</label><label><input type="checkbox" name="staff" checked> Staff</label><label><input type="checkbox" name="drivers"> Drivers</label></div>
        <div class="form-error" id="v21-bcast-error" role="alert"></div><button class="btn filled big danger-fill" type="submit" style="margin:8px 12px 12px">Send Now</button></form>`;
  }
  function v21BcastPage(id) {
    const b = v21Bcasts().find((x) => x.id === id); if (!b) return `<div class="card"><div class="empty">That broadcast isn't here.</div></div>`;
    const s = v21BcastSeen(b), wa = `${b.title}\n\n${b.body}\n\n${HOME.name}`;
    return `<div class="card pad v21-bc-head"><span class="pill r">${esc(b.type)}</span><b>${esc(b.title)}</b><p>${esc(b.body)}</p><span class="sub">Sent ${fmtTime(new Date(b.at))} by ${esc(b.by)} to ${b.who.join(", ")}</span></div>
      <div class="card pad fee-sum"><div><b>${s.total}</b><span>sent to</span></div><div><b>${s.seen}</b><span>seen</span></div><div><b>${s.not}</b><span>not yet seen</span></div></div>
      <p class="footnote">Updates every 15 seconds while this is open.</p>
      <div class="tool-actions"><button type="button" class="btn gray small" data-v21a="bcast-wa:${b.id}" data-v21-text="${esc(wa)}">Copy for WhatsApp</button></div>`;
  }
  // What a parent, student or teacher sees: an urgent card on top until they tap Got It.
  function v21UrgentCard() {
    if (!S.role || !signedIn(S.role) || S.role === "admin") return "";
    const me = v21Me(), grp = S.role === "teacher" ? "staff" : S.role === "driver" ? "drivers" : "parents";
    const b = v21Bcasts().find((x) => x.who.includes(grp) && Date.now() - x.at < 864e5 && !(x.seenBy || []).includes(me)); if (!b) return "";
    return `<div class="card pad v21-urgent" role="alert"><span class="pill r">Urgent · ${esc(b.type)}</span><b>${esc(b.title)}</b><p>${esc(b.body)}</p><span class="sub">From ${esc(HOME.name)} · ${fmtTime(new Date(b.at))}</span><button type="button" class="btn filled small" data-v21a="bcast-seen:${b.id}">Got It</button></div>`;
  }
  // ---------- People: invite, set-up codes, import, locked accounts, devices, duties ----------
  const v21Code = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");
  const v21Duties = () => V21A.get("sc-v21-duties", {});
  function v21AddCode(o) { const all = V21A.get("sc-v21-codes", []); const it = { code: v21Code(), exp: Date.now() + 7 * 864e5, at: Date.now(), ...o }; all.unshift(it); V21A.set("sc-v21-codes", all.slice(0, 400)); return it; }
  function v21CodeCard(it) {
    const slip = `${HOME.name}\nScholarHelm JA set-up code for ${it.name}\n\nCode: ${it.code}\nSign-in email: ${it.email || ""}\nWorks once, until ${fmtDate(v21Day(it.exp), true)}.\nOpen ScholarHelm JA, choose your role, then Set up your account.`;
    return `<div class="card pad v21-code-card"><span class="sub">Set-up code for ${esc(it.name)} (shown once)</span><b class="v21-code">${esc(it.code)}</b><span class="sub">Works once, for 7 days. Sign-in email: ${esc(it.email || "")}</span>
      <div class="tool-actions"><button type="button" class="btn gray small" data-v21a="code-print" data-v21-text="${esc(slip)}">Print Slip</button><button type="button" class="btn gray small" data-v21a="code-wa" data-v21-text="${esc(slip)}">Copy for WhatsApp</button><button type="button" class="btn filled small" data-v21a="code-mail:${esc(it.code)}">Send by Email</button></div></div>`;
  }
  function v21PeopleHtml() {
    const sch = admSchool(), kids = schoolStudents(sch.id).sort((a, b) => a.name.localeCompare(b.name)), staff = schoolTeachers(sch.id), du = v21Duties();
    const fails = V21A.get("sc-v21-fails", {}), locked = Object.entries(fails).filter(([, f]) => f.until && f.until > Date.now());
    const last = S.v21LastCode;
    return `${toolIntro(I.people, "People and accounts", "Invite parents, give set-up codes, and look after accounts.")}
      ${last ? v21CodeCard(last) : ""}
      <section class="group"><div class="group-head"><span class="group-title">Invite a parent</span></div>
        <form id="v21-invite" class="card list form-card"><label class="frow"><span>First name</span><input class="ios" name="fn" maxlength="40" autocomplete="off"></label><label class="frow"><span>Last name</span><input class="ios" name="ln" maxlength="40" autocomplete="off"></label>
          <label class="frow"><span>Email</span><input class="ios" name="email" type="email" maxlength="80" autocomplete="off"></label><label class="frow"><span>Mobile</span><input class="ios" name="tel" inputmode="tel" maxlength="20" placeholder="876 555 0100" autocomplete="off"></label>
          <label class="frow"><span>Child</span><select class="ios" name="kid">${kids.map((k) => `<option value="${k.id}">${esc(k.name)} · ${esc(cname(k.classId))}</option>`).join("")}</select></label>
          <label class="frow"><span>Relationship</span><select class="ios" name="rel"><option>Mother</option><option>Father</option><option>Guardian</option><option>Grandparent</option><option>Other</option></select></label>
          <div class="form-error" id="v21-invite-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Make a Set-up Code</button></form></section>
      <section class="group"><div class="group-head"><span class="group-title">Import from a spreadsheet</span></div>
        <form id="v21-import" class="card list form-card"><label class="field"><span class="field-label">Paste rows: first name, last name, email, student number</span><textarea class="ios" name="rows" rows="4" placeholder="Andrea, Brown, andrea.brown@example.com, ${esc((kids[0] || {}).no || "")}"></textarea></label>
          <div class="form-error" id="v21-import-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Check the Rows</button></form>
        ${S.v21Import ? `<div class="card list">${S.v21Import.ok.map((r) => `<div class="row"><span class="smart-dot g"></span><span class="main"><span class="title">${esc(r.fn)} ${esc(r.ln)}</span><span class="detail">${esc(r.email)} · parent of ${esc(r.kid.name)}${r.code ? ` · code ${esc(r.code)}` : ""}</span></span></div>`).join("")}${S.v21Import.bad.map((r) => `<div class="row"><span class="smart-dot r"></span><span class="main"><span class="title">Row ${r.n}: not added</span><span class="detail">${esc(r.why)}</span></span></div>`).join("")}</div>
          ${S.v21Import.ok.length && !S.v21Import.made ? `<button type="button" class="btn filled big" data-v21a="import-make">Make ${plural(S.v21Import.ok.length, "Account")} and Codes</button>` : ""}` : ""}</section>
      <section class="group"><div class="group-head"><span class="group-title">Locked accounts</span></div>${locked.length ? `<div class="card list">${locked.map(([k, f]) => `<div class="row" style="flex-wrap:nowrap"><span class="main"><span class="title">${esc(k)}</span><span class="detail">Locked until ${fmtTime(new Date(f.until))}</span></span><button type="button" class="btn gray small" data-v21a="unlock:${esc(k)}">Remove the Lock</button></div>`).join("")}</div>` : `<div class="card"><div class="empty">No locked accounts.</div></div>`}</section>
      <section class="group"><div class="group-head"><span class="group-title">Staff</span></div><div class="card list">${staff.slice(0, 14).map((t) => { const d = du[t.name] || []; return `<div class="row v21-note" style="flex-wrap:wrap"><span class="main"><span class="title">${esc(t.name)}</span><span class="detail">${esc([...(t.forms || []).map((f) => "Form " + f), ...(t.subjects || [])].slice(0, 3).join(" · ") || "Teacher")}${d.length ? ` · ${d.map((x) => x === "fees" ? "Fees clerk" : "Counsellor").join(", ")}` : ""}</span></span>
          <span class="v21-note-btns"><button type="button" class="btn gray small" data-v21a="duty:fees:${esc(t.name)}" aria-pressed="${d.includes("fees")}">${d.includes("fees") ? "Remove Fees Clerk" : "Fees Clerk"}</button><button type="button" class="btn gray small" data-v21a="duty:counsel:${esc(t.name)}" aria-pressed="${d.includes("counsel")}">${d.includes("counsel") ? "Remove Counsellor" : "Counsellor"}</button><button type="button" class="btn gray small" data-v21a="newcode:${esc(t.name)}">New Set-up Code</button><button type="button" class="btn plain danger small" data-v21a="outall:${esc(t.name)}">Sign Out of All Devices</button></span></div>`; }).join("")}</div></section>`;
  }
  // ---------- Fees: add a fee, students owing, void a receipt ----------
  const v21FeeItems = () => V21A.get("sc-v21-fees", []);
  (function v21LoadFees() { v21FeeItems().forEach((it) => { if (!FEE_ITEMS.some((x) => x.id === it.id)) FEE_ITEMS.push(it); }); })();
  const v21Voids = () => V21A.get("sc-v21-voids", {});
  const v21FeeLines0 = feeLines;
  feeLines = function (k) { const vd = v21Voids(); return v21FeeLines0(k).map((l) => { const pays = l.pays.filter((p) => !vd[p.receipt]), paid = pays.reduce((a, p) => a + p.cents, 0); return { ...l, pays, paid, bal: l.it.cents - paid }; }); };
  const v21Fees0 = v10FeesHtml;
  v10FeesHtml = function () {
    let h = v21Fees0(); if (S.role !== "admin" && !(S.role === "teacher" && (v21Duties()[S.auth.teacher] || []).includes("fees"))) return h;
    const sch = admSchool(), grades = [...new Set(classes.filter((c) => c.schoolId === sch.id && c.grade).map((c) => c.grade))].sort((a, b) => a - b);
    const q = (S.v21FeeQ || "").toLowerCase(), owing = schoolStudents(sch.id).map((k) => ({ k, bal: feeBalance(k) })).filter((x) => x.bal > 0 && (!q || x.k.name.toLowerCase().includes(q))).sort((a, b) => b.bal - a.bal).slice(0, 100);
    const st = feeState(), vd = v21Voids(), rec = st.pays.filter((p) => findStudent(p.kid) && findStudent(p.kid).schoolId === sch.id).slice(-8).reverse();
    return h + `<section class="group"><div class="group-head"><span class="group-title">Add a fee</span></div>
        <form id="v21-fee-add" class="card list form-card"><label class="frow"><span>Name</span><input class="ios" name="label" maxlength="60" placeholder="e.g. Sports day"></label><label class="frow"><span>Amount (J$)</span><input class="ios" name="amt" inputmode="decimal" placeholder="e.g. 2500"></label>
          <label class="frow"><span>Due</span><input class="ios" type="date" name="due" value="${addDays(todayISO(), 21)}"></label>
          <label class="frow"><span>Who pays</span><select class="ios" name="who"><option value="all">Everyone</option>${grades.map((g) => `<option value="grade:${g}">Grade ${g}</option>`).join("")}${classes.filter((c) => c.schoolId === sch.id).map((c) => `<option value="class:${c.id}">Class ${esc(c.name)}</option>`).join("")}</select></label>
          <div class="form-error" id="v21-fee-add-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Save and Charge</button></form></section>
      <section class="group"><div class="group-head"><span class="group-title">Students owing</span></div><label class="field"><span class="sr-only">Search</span><input class="ios" type="search" placeholder="Search by name" value="${esc(S.v21FeeQ || "")}" data-v21a-feeq="1"></label>
        <div class="card list">${owing.length ? owing.slice(0, 12).map((x) => `<div class="row"><span class="main"><span class="title">${esc(x.k.name)}</span><span class="detail">${esc(cname(x.k.classId))}</span></span><b class="fee-owe">${money(x.bal)}</b></div>`).join("") : `<div class="empty">No one owes anything${q ? " with that name" : ""}.</div>`}</div>${owing.length > 12 ? `<p class="footnote">Showing 12 of ${owing.length}. Search to find someone.</p>` : ""}</section>
      <section class="group"><div class="group-head"><span class="group-title">Void a receipt</span></div><div class="card list">${rec.map((p) => `<div class="row" style="flex-wrap:nowrap"><span class="main"><span class="title">${esc(p.receipt)} · ${money(p.cents)}</span><span class="detail">${esc(findStudent(p.kid).name)} · ${fmtDate(p.date)}${vd[p.receipt] ? ` · void: ${esc(vd[p.receipt].why)}` : ""}</span></span>${vd[p.receipt] ? `<span class="pill r">Void</span>` : `<button type="button" class="btn gray small" data-v21a="void:${esc(p.receipt)}">Void</button>`}</div>`).join("")}</div><p class="footnote">A void receipt stays on record with its reason, and the principal is told.</p></section>`;
  };
  // ---------- Tools and titles ----------
  Object.assign(TOOL_TITLES, { v21settings: "School Settings", v21bcast: "Emergency Broadcast", v21bpage: "Broadcast", v21people: "People and Accounts", v21alerts: "Alerts" });
  const v21aTool0 = toolHtml;
  toolHtml = function () { const k = S.tool && S.tool.kind; return k === "v21settings" ? v21SettingsHtml() : k === "v21bcast" ? v21BcastForm() : k === "v21bpage" ? v21BcastPage(S.tool.arg) : k === "v21people" ? v21PeopleHtml() : k === "v21alerts" ? v21AlertsHtml() : v21aTool0(); };
  // Admin Overview: the shortcuts to these screens, and the urgent card for everyone else.
  const v21aRender0 = render;
  render = function () {
    v21ApplySettings(); v21aRender0();
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role)) return;
    if (S.role === "admin" && S.tab === "admin" && !v.querySelector(".v21-adm")) {
      const n = S.emergencies.filter((e) => !e.resolved).length + v21Reports().filter((r) => !r.done).length + v21Requests().filter((r) => r.status === "received" || r.status === "working").length + incidents().filter((x) => !x.reviewed).length;
      const html = `<div class="card list v21-adm">${toolRow("v21alerts", I.bell, "Alerts", "SOS, reported messages, data requests, incidents", "var(--red)", n || "")}${toolRow("v21bcast", I.bell, "Emergency broadcast", (v21Bcasts()[0] ? `Last sent ${v21Rel(v21Bcasts()[0].at)}` : "Urgent message to everyone"), "var(--orange)")}${toolRow("v21people", I.people, "People and accounts", "Invite, set-up codes, locked accounts, duties", "var(--tint)")}${toolRow("v21settings", I.office, "School settings", "Grading, incident types, hours, class names, crest", "var(--green)")}</div>`;
      const lt = v.querySelector(".largetitle"); if (lt) lt.insertAdjacentHTML("afterend", html); else v.insertAdjacentHTML("afterbegin", html);
    }
    const u = v21UrgentCard(); if (u && !v.querySelector(".v21-urgent")) v.insertAdjacentHTML("afterbegin", u);
    // The school's own crest, if the admin added one.
    const c = v21Crest(); document.querySelectorAll(".v13-crest").forEach((el) => { el.classList.toggle("v21-has-crest", !!c); let img = el.querySelector(".v21-crest-top"); if (c) { if (!img) { img = document.createElement("img"); img.className = "v21-crest-top"; img.alt = ""; el.appendChild(img); } img.src = c; } else if (img) img.remove(); });
  };
  // ---------- Forms ----------
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || !/^v21-(scale|inc|hours|cnames|bcast|invite|import|fee-add)$/.test(f.id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries());
    if (f.id === "v21-scale") {
      const rows = []; for (let i = 0; i < 40; i++) { if (!(("l" + i) in v)) break; const l = String(v["l" + i]).trim(), m = Number(v["m" + i]); if (!l) continue; if (!(m >= 0 && m <= 100) || !/^\d+$/.test(String(v["m" + i]).trim())) return formError("v21-scale-error", `Row ${i + 1}: the % must be a whole number from 0 to 100.`); rows.push([m, l]); }
      if (!rows.some((r) => r[0] === 0)) return formError("v21-scale-error", "One letter must start from 0%, so every mark gets a letter.");
      if (new Set(rows.map((r) => r[0])).size !== rows.length) return formError("v21-scale-error", "Two letters start from the same %. Each needs its own.");
      v21Set({ scale: rows }); v21ApplySettings(); audit("Grading scale changed"); banner({ app: "ScholarHelm JA", title: "Grading scale saved", body: "Marks now show the new letters everywhere." }); return refreshTool();
    }
    if (f.id === "v21-inc") { const t = String(v.t || "").trim(); if (!t) return formError("v21-inc-error", "Type the name of the incident type."); if (INC_TYPES.some((x) => x[0].toLowerCase() === t.toLowerCase())) return formError("v21-inc-error", "That type is already on the list."); INC_TYPES.splice(INC_TYPES.length - 1, 0, [t, Number(v.p) || 1]); v21Set({ inc: INC_TYPES.map((x) => x.slice()) }); audit(`Incident type added: ${t}`); return refreshTool(); }
    if (f.id === "v21-hours") {
      if (!v.on) { v21Set({ hours: null }); audit("Messaging hours removed"); return refreshTool(); }
      const days = [1, 2, 3, 4, 5, 6, 7].filter((d) => v["d" + d]); if (!days.length) return formError("v21-hours-error", "Choose at least one day.");
      if (!(v.open < v.close)) return formError("v21-hours-error", "Closing time must be after opening time.");
      v21Set({ hours: { open: v.open, close: v.close, days } }); audit(`Messaging hours set: ${v21HoursText()}`); banner({ app: "ScholarHelm JA", title: "Messaging hours saved", body: `Messages can be sent ${v21HoursText()}.` }); return refreshTool();
    }
    if (f.id === "v21-cnames") {
      const names = V21A.get("sc-v21-cnames", {}), seen = new Set();
      for (const [id, n] of Object.entries(v)) { const t = String(n).trim(); if (!t) return formError("v21-cnames-error", "Every class needs a name."); if (seen.has(t.toLowerCase())) return formError("v21-cnames-error", `Two classes are called ${t}.`); seen.add(t.toLowerCase()); names[id] = t; }
      V21A.set("sc-v21-cnames", names); v21ApplySettings(); audit("Class names changed"); banner({ app: "ScholarHelm JA", title: "Class names saved", body: "Teachers, parents and students see the new names." }); return refreshTool();
    }
    if (f.id === "v21-bcast") {
      const who = ["parents", "staff", "drivers"].filter((x) => v[x]), title = String(v.title || "").trim(), body = String(v.body || "").trim();
      if (!title || !body) return formError("v21-bcast-error", "Type a title and the message.");
      if (!who.length) return formError("v21-bcast-error", "Choose who gets it.");
      const draft = { title, body, type: v.type, who };
      return sheet(`<b>Send this now?</b><span class="sub">${esc(title)} goes at once to about ${v21BcastAudience(draft)} people (${who.join(", ")}) as an urgent alert. It can't be taken back.</span><button type="button" class="btn filled big" data-v21a="bcast-send" data-v21-draft="${esc(JSON.stringify(draft))}">Send Now</button>`);
    }
    if (f.id === "v21-invite") {
      const fn = String(v.fn || "").trim(), ln = String(v.ln || "").trim(), email = String(v.email || "").trim().toLowerCase(), k = findStudent(v.kid);
      if (!fn || !ln) return formError("v21-invite-error", "Type the parent's first and last name.");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return formError("v21-invite-error", "Type an email address like name@example.com.");
      if (v.tel && !/^[\d\s+()-]{7,20}$/.test(v.tel)) return formError("v21-invite-error", "Type the mobile number with digits only.");
      S.v21LastCode = v21Invite(fn, ln, email, v.tel, k, v.rel); audit(`Set-up code made for ${fn} ${ln} (parent of ${k.name})`); return refreshTool();
    }
    if (f.id === "v21-import") {
      const kids = schoolStudents(admSchool().id), out = { ok: [], bad: [] };
      String(v.rows || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 300).forEach((line, i) => {
        const [fn, ln, email, no] = line.split(/[,\t]/).map((x) => (x || "").trim()), k = kids.find((x) => x.no === no);
        if (!fn || !ln) return out.bad.push({ n: i + 1, why: "The first and last name are needed." });
        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email || "")) return out.bad.push({ n: i + 1, why: "The email doesn't look right." });
        if (!k) return out.bad.push({ n: i + 1, why: `No student with number ${no || "(blank)"} at this school.` });
        out.ok.push({ fn, ln, email: email.toLowerCase(), kid: k });
      });
      if (!out.ok.length && !out.bad.length) return formError("v21-import-error", "Paste at least one row.");
      S.v21Import = out; return refreshTool();
    }
    if (f.id === "v21-fee-add") {
      const label = String(v.label || "").trim(), raw = String(v.amt || "").replace(/[J$,\s]/g, ""), cents = Math.round(Number(raw) * 100);
      if (!label) return formError("v21-fee-add-error", "Type what the fee is for.");
      if (!/^\d+(\.\d{1,2})?$/.test(raw) || !(cents > 0)) return formError("v21-fee-add-error", "Type the amount in dollars, e.g. 2500.");
      if (!v.due) return formError("v21-fee-add-error", "Choose the due date.");
      const it = { id: "fee-v21-" + Date.now(), schoolId: admSchool().id, label, cents, due: v.due, who: v.who };
      FEE_ITEMS.push(it); V21A.set("sc-v21-fees", [...v21FeeItems(), it]);
      const n = schoolStudents(it.schoolId).filter((k) => feeApplies(it, k)).length; audit(`Fee added: ${label}, ${money(cents)}, ${n} students`);
      banner({ app: "ScholarHelm JA", title: "Fee added", body: `${label}: ${money(cents)} charged to ${plural(n, "student")}. Parents see it now.` }); return refreshTool();
    }
  }, true);
  function v21Invite(fn, ln, email, tel, k, rel) {
    const p = { id: "pv" + Date.now() + Math.floor(Math.random() * 1000), name: `${fn} ${ln}`, phone: tel || "", guardians: [], v21Email: email, v21Kid: k.id, v21Rel: rel || "Parent" };
    S.parents.push(p); const all = V21A.get("sc-v21-invited", []); all.push(p); V21A.set("sc-v21-invited", all);
    return v21AddCode({ role: "parent", email, name: p.name, kid: k.id });
  }
  // Invited parents sign in with the email the school typed, and see the child they were invited for.
  (function v21LoadInvited() { V21A.get("sc-v21-invited", []).forEach((p) => { if (!S.parents.some((x) => x.id === p.id)) S.parents.push(p); }); })();
  const v21AuFind0 = auFind;
  auFind = function (role, email) {
    const hit = v21AuFind0(role, email); if (hit || role !== "parent" || auPrim()) return hit;
    const e = auNorm(email), p = S.parents.find((x) => x.v21Email === e); return p ? { role: "parent", acc: p, email: e, name: p.name } : null;
  };
  const v21Finish0 = finishSignIn;
  finishSignIn = function (role, acc) { const r = v21Finish0(role, acc); if (role === "parent" && acc && acc.v21Kid && !(S.myKids || []).includes(acc.v21Kid)) { S.myKids = [...(S.myKids || []), acc.v21Kid]; render(); } return r; };
  // ---------- Taps and changes ----------
  const v21Copy = (t, what) => { try { navigator.clipboard.writeText(t).then(() => banner({ app: "ScholarHelm JA", title: "Copied", body: `${what} is ready to paste into WhatsApp.` }), () => banner({ app: "ScholarHelm JA", title: "Copy it by hand", body: t.slice(0, 120) })); } catch (_) { banner({ app: "ScholarHelm JA", title: "Copy it by hand", body: t.slice(0, 120) }); } };
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v21a]"); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [act, ...rest] = el.dataset.v21a.split(":"), arg = rest.join(":");
    const again = () => { if (S.tool) refreshTool(); else render(); };
    if (act === "scale-reset") { v21Set({ scale: null }); SCALE.splice(0, SCALE.length, ...V21_SCALE0.map((x) => x.slice())); return refreshTool(); }
    if (act === "inc-del") { INC_TYPES.splice(Number(arg), 1); v21Set({ inc: INC_TYPES.map((x) => x.slice()) }); return refreshTool(); }
    if (act === "crest-del") { const all = V21A.get("sc-v21-crest", {}); delete all[lvGet(LV_KEY) || ""]; V21A.set("sc-v21-crest", all); refreshTool(); return render(); }
    if (act === "bcast-new") return openTool("v21bcast");
    if (act === "bcast-send") {
      const d = JSON.parse(el.dataset.v21Draft), b = { id: "bc" + Date.now(), ...d, at: Date.now(), by: v21Me(), seenBy: [] };
      V21A.set("sc-v21-bcasts", [b, ...v21Bcasts()].slice(0, 20)); closeSheet(); audit(`Emergency broadcast sent: ${b.title}`);
      banner({ app: "ScholarHelm JA", title: "Broadcast sent", body: `${b.title} · to ${v21BcastAudience(b)} people` });
      S.tool = { kind: "v21bpage", arg: b.id }; return openPanel(TOOL_TITLES.v21bpage, toolHtml());
    }
    if (act === "bcast-open") return openTool("v21bpage", arg);
    if (act === "bcast-wa") return v21Copy(el.dataset.v21Text, "The message");
    if (act === "bcast-seen") { const all = v21Bcasts(), b = all.find((x) => x.id === arg); if (b) { b.seenBy = [...new Set([...(b.seenBy || []), v21Me()])]; V21A.set("sc-v21-bcasts", all); } return render(); }
    if (/^sos-/.test(act)) {
      const em = S.emergencies.find((x) => x.id === arg); if (!em) return;
      if (act === "sos-seen") em.seen = v21Me();
      if (act === "sos-mine") { em.handler = v21Me(); em.seen = em.seen || v21Me(); }
      if (act === "sos-done") return sheet(`<b>Mark resolved</b><form id="v21-sos-note" class="group" novalidate data-id="${esc(arg)}"><label class="field"><span class="field-label">What happened (kept on record)</span><textarea class="ios" name="note" rows="3" maxlength="500" required></textarea></label><div class="form-error" id="v21-sos-error" role="alert"></div><button class="btn filled big" type="submit">Mark Resolved</button></form>`);
      audit(`Bus SOS ${act === "sos-seen" ? "seen" : "taken"} by ${v21Me()}`); return again();
    }
    if (act === "rep-hide" || act === "rep-keep") { const all = v21Reports(), r = all.find((x) => x.id === arg); if (r) { r.done = act === "rep-hide" ? "hidden" : "kept"; r.by = v21Me(); V21A.set("sc-v21-reports", all); if (r.done === "hidden") { const m = S.messages.find((x) => x.at === r.msgAt); if (m) m.hidden = true; } audit(`Reported message ${r.done === "hidden" ? "hidden" : "kept"}`); } return again(); }
    if (act === "inc-review") {
      const x = incidents().find((y) => y.id === arg); if (!x) return;
      return sheet(`<b>Review: ${esc(findStudent(x.kid).name)}, ${esc(x.type)}</b><form id="v21-inc-review" class="group" novalidate data-id="${esc(arg)}"><div class="card list form-card"><label class="frow"><span>Status</span><select class="ios" name="status"><option>Reviewed</option><option>Needs a meeting</option><option>Closed</option></select></label>
        <label class="field"><span class="field-label">Action taken</span><input class="ios" name="action" maxlength="120" value="${esc(x.action || "")}"></label>
        <label class="field"><span class="field-label">Summary for the parents (optional; facts only)</span><textarea class="ios" name="share" rows="3" maxlength="400"></textarea></label></div><div class="form-error" id="v21-ir-error" role="alert"></div><button class="btn filled big" type="submit">Save</button></form>`);
    }
    if (act === "code-print") return openPanel("Set-up Slip", `<div class="v21-print"><div class="v21-paper v21-slip"><pre>${esc(el.dataset.v21Text)}</pre></div><button type="button" class="btn filled big" data-v21-rc="doprint:x">Print</button></div>`);
    if (act === "code-wa") return v21Copy(el.dataset.v21Text, "The set-up slip");
    if (act === "code-mail") { const it = V21A.get("sc-v21-codes", []).find((x) => x.code === arg); if (!it) return; const box = V21A.get("sc-v21-inbox", []); box.unshift({ id: "m" + Date.now(), to: it.email, subject: "Your ScholarHelm JA set-up code", body: `${HOME.name} has invited you to ScholarHelm JA.\nYour set-up code is ${it.code}. It works once, for 7 days.\nOpen the app, choose your role, then Set up your account.`, at: Date.now() }); V21A.set("sc-v21-inbox", box); return banner({ app: "ScholarHelm JA", title: "Email sent", body: `The code went to ${it.email}. Open the Test Inbox on the sign-in screen to see it.` }); }
    if (act === "import-make") { S.v21Import.ok.forEach((r) => { r.code = v21Invite(r.fn, r.ln, r.email, "", r.kid, "Parent").code; }); S.v21Import.made = true; audit(`Imported ${plural(S.v21Import.ok.length, "parent")} with set-up codes`); return refreshTool(); }
    if (act === "unlock") { const all = V21A.get("sc-v21-fails", {}); delete all[arg]; V21A.set("sc-v21-fails", all); audit(`Lock removed for ${arg}`); banner({ app: "ScholarHelm JA", title: "Lock removed", body: `${arg} can sign in again.` }); return refreshTool(); }
    if (act === "duty") { const [kind, ...nm] = arg.split(":"), name = nm.join(":"), du = v21Duties(), d = new Set(du[name] || []); d.has(kind) ? d.delete(kind) : d.add(kind); du[name] = [...d]; V21A.set("sc-v21-duties", du); audit(`${name}: ${kind === "fees" ? "fees clerk" : "counsellor"} duty ${d.has(kind) ? "added" : "removed"}`); return refreshTool(); }
    if (act === "newcode") { const cls = classes.find((c) => c.schoolId === "dhs" && c.teacher === arg); S.v21LastCode = v21AddCode({ role: "teacher", name: arg, cls: cls ? cls.id : "", email: cls ? emailOf("teacher", cls) : "" }); audit(`New set-up code for ${arg}`); return refreshTool(); }
    if (act === "outall") { audit(`${arg} signed out of all devices`); banner({ app: "ScholarHelm JA", title: "Signed out everywhere", body: `${arg} must sign in again on every device.` }); return; }
    if (act === "void") return sheet(`<b>Void receipt ${esc(arg)}?</b><span class="sub">It stays on record with your reason, the balance goes back up, and the principal is told.</span><form id="v21-void" class="group" novalidate data-r="${esc(arg)}"><label class="field"><span class="field-label">Reason</span><input class="ios" name="why" maxlength="120" required></label><div class="form-error" id="v21-void-error" role="alert"></div><button class="btn filled big danger-fill" type="submit">Void Receipt</button></form>`);
  }, true);
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || !/^v21-(sos-note|inc-review|void)$/.test(f.id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), again = () => { closeSheet(); if (S.tool) refreshTool(); else render(); };
    if (f.id === "v21-sos-note") { const t = String(v.note || "").trim(); if (!t) return formError("v21-sos-error", "Say what happened."); const em = S.emergencies.find((x) => x.id === f.dataset.id); if (em) { em.resolved = true; em.note = t; em.resolvedBy = v21Me(); } audit(`Bus SOS resolved: ${t}`); return again(); }
    if (f.id === "v21-inc-review") { const x = incidents().find((y) => y.id === f.dataset.id); if (!x) return again(); x.reviewed = v.status; x.action = String(v.action || "").trim() || x.action; const sh = String(v.share || "").trim(); if (sh) { V21A.set("sc-v21-shared", [{ id: "sh" + Date.now(), kid: x.kid, type: x.type, text: sh, date: x.date, at: Date.now() }, ...v21Shared()]); } audit(`Incident reviewed: ${findStudent(x.kid).name}, ${x.type}`); return again(); }
    if (f.id === "v21-void") { const t = String(v.why || "").trim(); if (!t) return formError("v21-void-error", "Give a reason."); const vd = v21Voids(); vd[f.dataset.r] = { why: t, by: v21Me(), at: Date.now() }; V21A.set("sc-v21-voids", vd); audit(`Receipt ${f.dataset.r} voided: ${t}`); banner({ app: "ScholarHelm JA", title: "Receipt void", body: `${f.dataset.r} is void. The principal has been told.` }); return again(); }
  }, true);
  document.addEventListener("change", (e) => {
    const t = e.target, d = t.dataset || {};
    if (d.v21aPhoto) { v21Set({ absPhoto: t.checked }); audit(`Absence-note photos ${t.checked ? "on" : "off"}`); return; }
    if (d.v21aReq) { const all = v21Requests(), r = all.find((x) => x.id === d.v21aReq); if (r) { r.status = t.value; r.by = v21Me(); V21A.set("sc-v21-requests", all); audit(`Data request ${r.kind}: ${t.value}`); if (t.value === "refused") banner({ app: "ScholarHelm JA", title: "Request refused", body: "The person is told, with your reason, and can complain to the Information Commissioner." }); } return refreshTool(); }
    if (d.v21aTpl) { const tp = V21_TEMPLATES.find((x) => x[0] === t.value), f = t.form; if (tp && tp[2]) { f.title.value = tp[1]; f.body.value = tp[2]; } return; }
    if (d.v21aCrest) {
      const file = t.files && t.files[0]; if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 1024 * 1024) return banner({ app: "ScholarHelm JA", title: "Picture not added", body: "Choose a PNG, JPEG or WebP picture up to 1 MB." });
      const r = new FileReader(); r.onload = () => { const all = V21A.get("sc-v21-crest", {}); all[lvGet(LV_KEY) || ""] = r.result; V21A.set("sc-v21-crest", all); audit("School crest changed"); refreshTool(); render(); }; r.readAsDataURL(file); return;
    }
  }, true);
  document.addEventListener("input", (e) => { if (e.target.dataset && e.target.dataset.v21aFeeq) { S.v21FeeQ = e.target.value; clearTimeout(V21A.qt); V21A.qt = setTimeout(() => { refreshTool(); const i = document.querySelector("[data-v21a-feeq]"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); } });
  // The broadcast status page counts up every 15 seconds while it is open.
  // V47 (decision 363): the refresh waits until the page has been still for 300 ms.
  setInterval(() => { if (S.tool && S.tool.kind === "v21bpage" && document.querySelector("#panel.show")) (window.__v47Idle || ((f) => f()))(() => { if (S.tool && S.tool.kind === "v21bpage") refreshTool(); }); }, 15000);
  // ---------- Welfare: teachers report incidents; counsellor notes; parents see shared notes ----------
  const v21Counsel = () => V21A.get("sc-v21-counsel", []);
  function v21WelfareHtml() {
    const me = S.auth.teacher, mine = incidents().filter((x) => x.by === me).slice(0, 10), kids = visibleKids();
    const isC = (v21Duties()[me] || []).includes("counsel");
    return `${toolIntro(I.shield, "Welfare", "Report an incident in facts only. The school office reviews it and decides what parents are told.")}
      <form id="v21-welfare" class="card list form-card"><label class="frow"><span>Pupil</span><select class="ios" name="kid">${kids.map((k) => `<option value="${k.id}">${esc(k.name)} · ${esc(cname(k.classId))}</option>`).join("")}</select></label>
        <label class="frow"><span>When</span><input class="ios" type="date" name="date" value="${todayISO()}" max="${todayISO()}"></label>
        <label class="frow"><span>Type</span><select class="ios" name="type">${INC_TYPES.map(([t]) => `<option>${esc(t)}</option>`).join("")}</select></label>
        <label class="frow"><span>Where</span><input class="ios" name="place" maxlength="40" placeholder="e.g. Classroom"></label>
        <label class="field"><span class="field-label">What happened (facts only)</span><textarea class="ios" name="facts" rows="3" maxlength="600"></textarea></label>
        <label class="field"><span class="field-label">What you did</span><input class="ios" name="action" maxlength="120"></label>
        <div class="form-error" id="v21-welfare-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Report Incident</button></form>
      <section class="group"><div class="group-head"><span class="group-title">Incidents you reported</span></div><div class="card list">${mine.length ? mine.map((x) => `<div class="row"><span class="main"><span class="title">${esc(findStudent(x.kid).name)} · ${esc(x.type)}</span><span class="detail">${fmtDate(x.date)}${x.place ? ` · ${esc(x.place)}` : ""}</span></span><span class="pill ${x.reviewed ? "g" : "o"}">${x.reviewed ? esc(x.reviewed) : "Waiting for review"}</span></div>`).join("") : `<div class="empty">None yet.</div>`}</div></section>
      ${isC ? `<section class="group"><div class="group-head"><span class="group-title">Counsellor notes (confidential)</span></div>${S.v21CounselOpen ? `<div class="card list">${v21Counsel().map((n) => `<div class="row"><span class="main"><span class="title">${esc(findStudent(n.kid) ? findStudent(n.kid).name : "")}</span><span class="detail">${esc(n.text)} · ${fmtDate(n.date)}</span></span></div>`).join("") || `<div class="empty">No notes yet.</div>`}</div>
        <form id="v21-counsel" class="card list form-card"><label class="frow"><span>Pupil</span><select class="ios" name="kid">${kids.map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select></label><label class="field"><span class="field-label">Note</span><textarea class="ios" name="text" rows="3" maxlength="800"></textarea></label><div class="form-error" id="v21-counsel-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Save Note</button></form>` : `<button type="button" class="btn gray big" data-v21w="open">Open Counsellor Notes</button>`}</section>` : ""}`;
  }
  function v21NotesHtml() {
    const kids = myKids(), list = v21Shared().filter((n) => kids.some((k) => k.id === n.kid));
    return `${toolIntro(I.doc, "Notes from the school", "Summaries the school chose to share with you about something that happened.")}<div class="card list">${list.length ? list.map((n) => `<div class="row"><span class="main"><span class="title">${esc(findStudent(n.kid).name)} · ${esc(n.type)}</span><span class="detail">${esc(n.text)} · ${fmtDate(n.date, true)}</span></span></div>`).join("") : `<div class="empty">No notes from the school.</div>`}</div>`;
  }
  Object.assign(TOOL_TITLES, { v21welfare: "Welfare", v21notes: "Notes from the School" });
  const v21wTool0 = toolHtml;
  toolHtml = function () { const k = S.tool && S.tool.kind; return k === "v21welfare" ? v21WelfareHtml() : k === "v21notes" ? v21NotesHtml() : v21wTool0(); };
  const v21wRender0 = render;
  render = function () {
    v21wRender0();
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role) || v.querySelector(".v21-wf")) return;
    const first0 = tabsFor()[0] && tabsFor()[0][0]; if (S.tab !== first0) return;
    const row = S.role === "teacher" ? toolRow("v21welfare", I.shield, "Welfare", "Report an incident; counsellor notes", "var(--orange)") : S.role === "parent" && v21Shared().some((n) => myKids().some((k) => k.id === n.kid)) ? toolRow("v21notes", I.doc, "Notes from the school", "What the school shared with you", "var(--tint)", v21Shared().filter((n) => myKids().some((k) => k.id === n.kid)).length) : "";
    if (!row) return;
    const sp = v.querySelector(".tab-space"), html = `<div class="card list v21-wf">${row}</div>`;
    if (sp) sp.insertAdjacentHTML("beforebegin", html); else v.insertAdjacentHTML("beforeend", html);
  };
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || !/^v21-(welfare|counsel)$/.test(f.id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), k = findStudent(v.kid);
    if (f.id === "v21-welfare") {
      const facts = String(v.facts || "").trim(); if (!k) return formError("v21-welfare-error", "Choose the pupil."); if (facts.length < 10) return formError("v21-welfare-error", "Say what happened, in a sentence or two.");
      const ty = INC_TYPES.find((x) => x[0] === v.type) || INC_TYPES[0];
      incidents().unshift({ id: "in" + Date.now(), kid: k.id, type: ty[0], points: ty[1], place: String(v.place || "").trim(), time: "", date: v.date || todayISO(), witnesses: "", facts, action: String(v.action || "").trim(), by: S.auth.teacher, alerted: false });
      audit(`Incident reported: ${k.name}, ${ty[0]}`); banner({ app: "ScholarHelm JA", title: "Incident reported", body: "The school office will review it." }); return refreshTool();
    }
    const t = String(v.text || "").trim(); if (!t) return formError("v21-counsel-error", "Type the note.");
    V21A.set("sc-v21-counsel", [{ kid: k.id, text: t, date: todayISO(), by: S.auth.teacher }, ...v21Counsel()]); audit("Counsellor note added"); return refreshTool();
  }, true);
  document.addEventListener("click", (e) => { const el = e.target.closest && e.target.closest("[data-v21w]"); if (!el) return; e.preventDefault(); e.stopImmediatePropagation(); window.auConfirm("Counsellor notes are confidential", () => { S.v21CounselOpen = true; refreshTool(); }); }, true);
  // ---------- Messages: kept on record, Report, and closed outside the school's hours ----------
  const v21mRender0 = render;
  render = function () {
    v21mRender0();
    const v = $("#view"); if (!v) return;
    const comp = v.querySelector(".composer"); if (!comp || v.querySelector(".v21-msg-note")) return;
    const hasIn = v.querySelectorAll(".tb.in").length;
    comp.insertAdjacentHTML("beforebegin", `<p class="footnote v21-msg-note">Messages are kept on record and the school can review them. Students cannot be messaged privately.${hasIn ? ` <button type="button" class="link-btn" data-v21m="report">Report a message</button>` : ""}</p>`);
    if (!v21MsgOpen() && S.role !== "admin") {
      comp.insertAdjacentHTML("beforebegin", `<div class="card pad v21-closed" role="status"><b>Messaging is closed right now</b><span class="sub">Messages can be sent ${esc(v21HoursText())}. You can still read earlier messages. For an emergency, phone the school.</span></div>`);
      comp.querySelectorAll("textarea, input, button").forEach((x) => { x.disabled = true; }); comp.classList.add("v21-off");
    }
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v21m]"); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const ins = [...document.querySelectorAll("#view .tb.in")].map((x) => x.textContent.trim()).slice(-6).reverse();
    const who = (document.querySelector("#view .thread-who b") || {}).textContent || (S.role === "parent" ? "the school" : "a parent");
    sheet(`<b>Report this message?</b><span class="sub">The school office will see the message and your reason. The sender is not told who reported it.</span>
      <form id="v21-report" class="group" novalidate data-who="${esc(who)}"><div class="card list form-card">${ins.map((t, i) => `<label class="row"><input type="radio" name="m" value="${i}" ${i ? "" : "checked"}><span class="main"><span class="detail">${esc(t.slice(0, 140))}</span></span></label>`).join("")}
        <label class="frow"><span>Why are you reporting it?</span><select class="ios" name="why"><option>Rude or threatening</option><option>Not about school</option><option>Shares private information</option><option>Spam</option><option>Something else</option></select></label></div>
        <div class="form-error" id="v21-report-error" role="alert"></div><button class="btn filled big" type="submit">Report</button></form>`);
    V21A.reportList = ins;
  }, true);
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || f.id !== "v21-report") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), body = (V21A.reportList || [])[Number(v.m)]; if (!body) return formError("v21-report-error", "Choose the message.");
    V21A.set("sc-v21-reports", [{ id: "rp" + Date.now(), body, sender: f.dataset.who, why: v.why, at: Date.now(), by: v21Me() }, ...v21Reports()]);
    audit("A message was reported"); closeSheet(); banner({ app: "ScholarHelm JA", title: "Reported", body: "The school office will look at it." });
  }, true);
  // ---------- Privacy requests become Data requests on the admin's Alerts screen ----------
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || f.id !== "correct-form") return;
    const t = (f.text && f.text.value || "").trim(); if (!t) return;
    V21A.set("sc-v21-requests", [{ id: "rq" + Date.now(), kind: "Correct my information", who: v21Me(), text: t, status: "received", at: Date.now() }, ...v21Requests()]);
  }, true);
  // ---------- Privacy for every role: the notice, per-child consent, and requests ----------
  const V21_CONSENTS = [["photos", "Photos in school news", "Pictures of your child in the school's own newsletters and notices"], ["contact", "Contact by the class representative", "Your name and phone shared with the PTA class representative"], ["trips", "Trip reminders by WhatsApp", "Reminders about trips and slips to your WhatsApp"]];
  const v21Key = () => { try { const m = auMe(); return m ? m.email : S.role || "guest"; } catch (_) { return S.role || "guest"; } };
  const v21Notice = () => V21A.get("sc-v21-notice", {});
  function v21PrivacyHtml() {
    const key = v21Key(), read = v21Notice()[key], kids = S.role === "parent" ? myKids() : [], cons = V21A.get("sc-v21-consent", {});
    const mine = v21Requests().filter((r) => r.key === key);
    return `${toolIntro(I.shield, "Privacy", `How ${esc(HOME.name)} and ScholarHelm JA use your information.`)}
      <div class="card pad v21-notice"><span class="pill">Draft notice · version 1</span><b>How we use your information</b>
        <p>The school uses your information to run the school: registers, marks, messages, fees and the bus. Only people at the school who need it can see it. We never sell it. Messages are kept on record. You can ask to see, correct or delete your information at any time.</p>
        <p class="sub">Data protection contact: [Owner to fill in]. Designed to support the Data Protection Act 2020.</p>
        ${read ? `<span class="sub">You read this on ${fmtDate(v21Day(read), true)}.</span>` : `<button type="button" class="btn filled small" data-v21p="read">I Have Read This</button>`}</div>
      ${kids.map((k) => { const c = cons[k.id] || {}; return `<section class="group"><div class="group-head"><span class="group-title">Consent for ${esc(first(k.name))}</span></div><form class="card list form-card v21-consent" data-kid="${k.id}">${V21_CONSENTS.map(([id, t, d]) => `<label class="row"><span class="main"><span class="title">${t}</span><span class="detail">${d}</span></span><input type="checkbox" class="switch" name="${id}" ${c[id] ? "checked" : ""}></label>`).join("")}
        <div class="tool-actions"><button type="button" class="btn gray small" data-v21p="withdraw:${k.id}" ${Object.values(c).some(Boolean) ? "" : "disabled"}>Withdraw Consent</button><button class="btn filled small" type="submit">Save My Decision</button></div>${c.at ? `<span class="sub" style="padding:0 12px 10px">Saved ${fmtDate(v21Day(c.at), true)}.</span>` : ""}</form></section>`; }).join("")}
      <section class="group"><div class="group-head"><span class="group-title">Ask about your information</span></div><div class="card list">${[["see", "Ask to see my information"], ["correct", "Ask to correct something"], ["delete", "Ask to delete my information"]].map(([k, l]) => `<button type="button" class="row tap" data-v21p="ask:${k}"><span class="main"><span class="title">${l}</span></span>${I.chev}</button>`).join("")}</div></section>
      ${mine.length ? `<section class="group"><div class="group-head"><span class="group-title">Your requests</span></div><div class="card list">${mine.map((r) => `<div class="row"><span class="main"><span class="title">${esc(r.kind)}</span><span class="detail">Sent ${fmtDate(v21Day(r.at), true)}</span></span><span class="pill ${r.status === "done" ? "g" : r.status === "refused" ? "r" : "o"}">${esc((V21_REQ.find((x) => x[0] === r.status) || ["", r.status])[1])}</span></div>`).join("")}</div></section>` : ""}`;
  }
  TOOL_TITLES.v21privacy = "Privacy";
  const v21pTool0 = toolHtml;
  toolHtml = function () { return S.tool && S.tool.kind === "v21privacy" ? v21PrivacyHtml() : v21pTool0(); };
  const v21pRender0 = render;
  render = function () {
    v21pRender0();
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role)) return;
    if (S.tab === "settings" && !v.querySelector("[data-v21p-open]")) { const acct = v.querySelector(".v21-acct"); if (acct) acct.insertAdjacentHTML("afterbegin", `<button class="row tap" data-tool="v21privacy" data-v21p-open="1"><span class="main"><span class="title">Privacy</span><span class="detail">The notice, consent, and your requests</span></span>${I.chev}</button>`); }
    const first0 = tabsFor()[0] && tabsFor()[0][0];
    if (S.tab === first0 && !v21Notice()[v21Key()] && !v.querySelector(".v21-notice-card")) v.insertAdjacentHTML("afterbegin", `<button type="button" class="card pad v21-notice-card" data-tool="v21privacy"><b>Before you start: how we use your information</b><span class="sub">Read the school's privacy notice${S.role === "parent" ? " and choose what you agree to for each child" : ""}.</span></button>`);
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v21p]"); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [act, arg] = el.dataset.v21p.split(":");
    if (act === "read") { const n = v21Notice(); n[v21Key()] = Date.now(); V21A.set("sc-v21-notice", n); audit("Privacy notice read"); refreshTool(); return; }
    if (act === "withdraw") { const c = V21A.get("sc-v21-consent", {}); c[arg] = { at: Date.now() }; V21A.set("sc-v21-consent", c); audit(`Consent withdrawn for ${findStudent(arg).name}`); banner({ app: "ScholarHelm JA", title: "Consent withdrawn", body: "The school has been told." }); return refreshTool(); }
    if (act === "ask") { const kinds = { see: "See my information", correct: "Correct my information", delete: "Delete my information" };
      return sheet(`<b>${kinds[arg]}</b><form id="v21-ask" class="group" novalidate data-kind="${esc(kinds[arg])}"><label class="field"><span class="field-label">${arg === "correct" ? "What's wrong, and what should it say?" : "Anything the school should know (optional)"}</span><textarea class="ios" name="text" rows="3" maxlength="500"></textarea></label><div class="form-error" id="v21-ask-error" role="alert"></div><button class="btn filled big" type="submit">Send Request</button><p class="footnote">The school answers within 30 days. [Owner to fill in: the deadline the attorney confirms]</p></form>`); }
  }, true);
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f) return;
    if (f.classList && f.classList.contains("v21-consent")) { e.preventDefault(); e.stopImmediatePropagation(); const v = Object.fromEntries(new FormData(f).entries()), c = V21A.get("sc-v21-consent", {}); c[f.dataset.kid] = { ...Object.fromEntries(V21_CONSENTS.map(([id]) => [id, !!v[id]])), at: Date.now() }; V21A.set("sc-v21-consent", c); audit(`Consent saved for ${findStudent(f.dataset.kid).name}`); banner({ app: "ScholarHelm JA", title: "Decision saved", body: "You can change it at any time." }); return refreshTool(); }
    if (f.id !== "v21-ask") return; e.preventDefault(); e.stopImmediatePropagation();
    const t = String(new FormData(f).get("text") || "").trim(); if (f.dataset.kind.startsWith("Correct") && !t) return formError("v21-ask-error", "Say what's wrong.");
    V21A.set("sc-v21-requests", [{ id: "rq" + Date.now(), key: v21Key(), kind: f.dataset.kind, who: v21Me(), text: t, status: "received", at: Date.now() }, ...v21Requests()]);
    audit(`Data request: ${f.dataset.kind}`); closeSheet(); banner({ app: "ScholarHelm JA", title: "Request sent", body: "The school office has it. You'll see its progress here." }); refreshTool();
  }, true);
