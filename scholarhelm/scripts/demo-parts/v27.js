  // ======== V27: Checkpoint 3 of the owner's FINAL LOCKED DESIGN prompt (27 December 2026) ========
  // SCREEN 1, the parent's Home: "The Living School Day" + live registration, the same design as the
  // real app (app/src/screens/home/FamilyHome.tsx, DayArc.tsx, lib/schoolDay.ts):
  // - warm sunlight with faint sun rays and leaves (drawn here, nothing downloaded);
  // - a glass pill with the child's school (the school picked on this phone) and a glass pill with the
  //   child's initials in a gold ring and "First name · Gr N"; tapping it opens the family sheet;
  // - the School Day Arc from registration (7:45 AM) to dismissal, the sun orb at the time now, the
  //   registration pill (Present / On time green, Late orange, Absent red, always with the word),
  //   the headline and the lesson now; calm states before school, after dismissal and on days with
  //   no school (weekend, public holiday, between terms);
  // - one floating card with the latest teacher note, and the bus strip only when the child has a bus;
  // - the parent dock: Home, Map, Progress, Notes. Attendance, Messages, More, Fees and the rest are in
  //   the family sheet, Notes and More.
  // The register comes from the teacher's register on this phone (S.attendance, and the time it was
  // saved, kept here from now on); primary schools from the class register (PR.today). Settings ›
  // Test controls can show any state, at any time of day, for trying the preview (decision 175).
  const V27_W = 360, V27_H = 200, V27_CX = 180, V27_CY = 186, V27_R = 150, V27_TRACK = 14, V27_INNER = V27_R - V27_TRACK / 2;
  const V27_MAP = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/></svg>';
  const V27_RING = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/></svg>';
  const V27_NOTE = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 5.5h15v10h-9l-4.5 3.5v-3.5h-1.5z"/><path d="M8 9h8M8 12h5"/></svg>';
  const V27_CAP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4"/></svg>';
  const V27_CHEV = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const V27_BUS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 20v-3M16 20v-3"/><circle cx="8" cy="14" r=".6"/><circle cx="16" cy="14" r=".6"/></svg>';

  // ---------- The dock: Home, Map, Progress, Notes (the real app's lib/nav.ts) ----------
  ROLES.parent.tabs = [["home", "Home", I.home], ["bus", "Map", V27_MAP], ["grades", "Progress", V27_RING], ["v27notes", "Notes", V27_NOTE]];
  ROLES.pparent.tabs = [["p_home", "Home", I.home], ["v27map", "Map", V27_MAP], ["p_progress", "Progress", V27_RING], ["v27notes", "Notes", V27_NOTE]];
  // The old tabs are still a tap or two away (the family sheet, Notes and More), so they become sub-screens.
  SUB_TABS.parent = [...new Set([...(SUB_TABS.parent || []).filter((t) => t !== "grades"), "v22att", "v22msgs", "v22more"])];
  SUB_TABS.pparent = [...new Set([...(SUB_TABS.pparent || []), "p_att", "p_msgs", "p_more"])];
  Object.assign(TITLES, { home: "Home", p_home: "Home", v27notes: "Notes", v27map: "Map" });

  // ---------- Time: "10:15 AM" (the owner's locked design writes times in capitals, decision 169) ----------
  const v27Clock = (m) => { const h = Math.floor(m / 60) % 24, mm = Math.round(m % 60); return `${h % 12 || 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const v27Iso = (iso, add) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10); };
  const v27Dow = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();
  const v27Sim = () => (S.v27sim = S.v27sim || { day: "", time: "", reg: "" });
  function v27Closed(iso) {
    const dow = v27Dow(iso);
    if (dow === 0 || dow === 6) return { reason: "weekend" };
    const hol = (typeof V10_CLOSED !== "undefined" && V10_CLOSED[iso]) || null;
    if (hol) return { reason: "holiday", name: hol };
    if (typeof v10Term === "function" && !v10Term(iso)) return { reason: "term_break" };
    return null;
  }
  // Today, as the phone's clock (or Test controls) has it.
  function v27Today() {
    const sim = v27Sim(), iso = todayISO(), m = sim.time ? mins(sim.time) : jmMins();
    if (sim.day === "school") return { iso, m, school: true, wd: isSchoolDay() ? todayWd() : 2 };
    const no = v27Closed(iso);
    let next = null;
    if (no) for (let i = 1; i <= 120; i++) { const d = v27Iso(iso, i); if (!v27Closed(d)) { next = d; break; } }
    return { iso, m, school: !no, wd: todayWd(), reason: no && no.reason, reasonName: no && no.name, next };
  }

  // ---------- The day for one child: the timetable window and today's register ----------
  const v27IsPrimKid = (k) => !!(k && typeof PR !== "undefined" && PR.kids && PR.kids.some((x) => x.id === k.id));
  function v27Slots(k, wd) {
    if (v27IsPrimKid(k) || k.schoolId !== "dhs") return []; // only the school with a timetable on this phone
    try { return daySlots(k.classId, wd).filter((x) => x.start != null && x.end != null && x.end > x.start); } catch (_) { return []; }
  }
  function v27Mark(k, day) {
    const sim = v27Sim();
    if (sim.reg === "none") return null;
    if (sim.reg) return { status: sim.reg, at: sim.reg === "present" ? mins("7:52") : sim.reg === "late" ? mins("8:12") : null }; // Test controls (decision 175)
    if (v27IsPrimKid(k)) {
      const t = PR.today[k.id] || {};
      if (!t.st) return null;
      const m = /(\d{1,2}):(\d{2})\s*([ap])m/i.exec(String(t.at || ""));
      const at = m ? ((Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0)) * 60 + Number(m[2]) : null;
      return { status: t.st, at };
    }
    const st = S.attendance[k.id];
    if (!st) return null;
    const times = (S.v27regAt || {})[day.iso] || {};
    return { status: st, at: times[k.id] != null ? times[k.id] : null };
  }
  const v27Lesson = (s) => s.kind === "lesson" ? (s.room ? `${s.sub}\u00a0·\u00a0${String(s.room).replace(/ /g, "\u00a0")}` : s.sub)
    : s.kind === "free" ? "Free period" : /undefined/.test(s.label || "") ? "" : s.label;
  function v27State(k) {
    const day = v27Today();
    const base = { pillTime: "", pillTimeLabel: "", line2Tone: "neutral", action: "", window: null, fill: 0, fillTone: "neutral", orb: null, orbLabel: "" };
    if (!day.school) {
      const why = day.reason === "weekend" ? "It's the weekend" : day.reason === "term_break" ? "Between terms" : (day.reasonName || "No school today");
      return { ...base, kind: "no_school", tone: "neutral", pill: "No school today", headline: "No school today", line1: why, line2: day.next ? `Back on ${fmtDate(day.next, true)}` : "" };
    }
    const slots = v27Slots(k, day.wd), win = slots.length ? { start: slots[0].start, end: slots[slots.length - 1].end } : null;
    const n = day.m, frac = win ? Math.max(0, Math.min(1, (n - win.start) / (win.end - win.start))) : 0;
    const mark = v27Mark(k, day), nowL = v27Clock(n);
    const cur = slots.find((s) => s.start <= n && n < s.end), next = slots.find((s) => s.start > n && s.kind === "lesson");
    const lessonNow = cur ? v27Lesson(cur) : next ? `Next: ${next.sub} at ${v27Clock(next.start)}` : "No more lessons today";
    const firstL = slots.find((s) => s.kind === "lesson"), firstLine = firstL ? `First: ${firstL.sub} at ${v27Clock(firstL.start)}` : "";
    if (win && n >= win.end) {
      const st = mark && mark.status;
      const a = !mark ? ["No register today", "neutral"] : st === "present" ? ["Present today", "present"] : st === "late" ? ["Late today", "late"] : st === "absent" ? ["Absent today", "absent"] : ["Excused today", "neutral"];
      const fillTone = st === "present" || st === "late" ? st : "neutral";
      return { ...base, window: win, kind: "after", tone: "neutral", pill: "School's out", pillTime: v27Clock(win.end), pillTimeLabel: `Dismissed at ${v27Clock(win.end)}`,
        headline: "School's out", line1: `Dismissed at ${v27Clock(win.end)}`, line2: a[0], line2Tone: a[1], fill: fillTone === "neutral" ? 0 : 1, fillTone, orb: 1 };
    }
    const before = !!win && n < win.start;
    if (mark) {
      const live = win ? { window: win, orb: frac, orbLabel: before ? "" : nowL } : {};
      const lesson = win ? (before ? firstLine : lessonNow) : "";
      const at = mark.at != null ? v27Clock(mark.at) : "";
      if (mark.status === "present") return { ...base, ...live, kind: "present", tone: "present", pill: "Present · On time", pillTime: at, pillTimeLabel: at ? `Register taken at ${at}` : "",
        headline: "Safe in class", line1: lesson, line2: "All clear today", fill: win ? frac : 0, fillTone: "present" };
      if (mark.status === "late") return { ...base, ...live, kind: "late", tone: "late", pill: "Late", pillTime: at, pillTimeLabel: at ? `Marked late at ${at}` : "",
        headline: "Arrived late", line1: lesson, line2: "Marked late at registration", fill: win ? frac : 0, fillTone: "late" };
      if (mark.status === "absent") return { ...base, ...live, kind: "absent", tone: "absent", pill: "Absent", headline: "Not in school today", line1: "Marked absent at registration", line2: "", action: "absence-note" };
      return { ...base, ...live, kind: "excused", tone: "neutral", pill: "Excused absence", headline: "Off school today", line1: "The school has accepted the absence", line2: "" };
    }
    if (!win) return { ...base, kind: "unknown", tone: "neutral", pill: "School day", headline: "Times not set yet", line1: "The school has not added the timetable for this day", line2: "" };
    if (before) return { ...base, window: win, kind: "before", tone: "neutral", pill: "Before school", pillTime: v27Clock(win.start), pillTimeLabel: `School starts at ${v27Clock(win.start)}`,
      headline: "Not at school yet", line1: firstLine, line2: "The register is taken in class", orb: 0 };
    return { ...base, window: win, kind: "waiting", tone: "neutral", pill: "Register not taken yet", headline: "School has started", line1: lessonNow,
      line2: "The register shows here once the teacher takes it", orb: frac, orbLabel: nowL };
  }
  const V27_SHORT = { present: "Present", late: "Late", excused: "Excused", waiting: "No register yet" };
  const v27ToneFill = (t) => (t === "neutral" ? "var(--v27-arc-neutral)" : v26Reg(t).fill);
  const v27ToneInk = (t) => (t === "neutral" ? "var(--ck2-ink2)" : v26Reg(t).ink);

  // ---------- The arc (solid colours only: the track, one green, the orb) ----------
  const v27Pt = (f, r) => ({ x: V27_CX - r * Math.cos(Math.PI * f), y: V27_CY - r * Math.sin(Math.PI * f) });
  const v27Path = (a, b, r = V27_R) => { const p = v27Pt(a, r), q = v27Pt(b, r); return `M${p.x.toFixed(2)} ${p.y.toFixed(2)} A${r} ${r} 0 0 1 ${q.x.toFixed(2)} ${q.y.toFixed(2)}`; };
  const v27U = (n) => `${((n * 100) / V27_W).toFixed(3)}cqw`;
  function v27Arc(st) {
    const win = st.window, fill = Math.max(0, Math.min(1, st.fill)), orb = st.orb != null && win ? v27Pt(st.orb, V27_R) : null;
    const label = win ? `School day from ${v27Clock(win.start)} to ${v27Clock(win.end)}.${st.orbLabel ? ` Now ${st.orbLabel}.` : ""}` : st.kind === "no_school" ? "No school today." : "School day times are not set yet.";
    const ticks = Array.from({ length: 25 }, (_, i) => { const f = i / 24, maj = i % 6 === 0, a = v27Pt(f, V27_R + V27_TRACK / 2 + 5), b = v27Pt(f, V27_R + V27_TRACK / 2 + (maj ? 14 : 9));
      return `<line x1="${a.x.toFixed(2)}" y1="${a.y.toFixed(2)}" x2="${b.x.toFixed(2)}" y2="${b.y.toFixed(2)}" class="${maj ? "v27-tick-major" : "v27-tick"}"/>`; }).join("");
    const short = V27_SHORT[st.kind];
    return `<div class="v27-arc" data-day-kind="${st.kind}" data-tone="${st.tone}">
      <div class="v27-arc-box" style="height:${v27U(V27_H)}">
        <svg class="v27-arc-svg" viewBox="0 0 ${V27_W} ${V27_H}" role="img" aria-label="${esc(label)}" data-arc="">
          ${ticks}<path d="${v27Path(0, 1, V27_R - V27_TRACK / 2 - 12)}" class="v27-guide"/>
          <path d="${v27Path(0, 1)}" class="v27-groove" stroke-width="${V27_TRACK + 1.5}"/><path d="${v27Path(0, 1)}" class="v27-track" stroke-width="${V27_TRACK - 3}" transform="translate(0 1)"/>
          ${fill > 0.001 ? `<g class="v27-fillg" data-arc-fill="${fill.toFixed(3)}"><path d="${v27Path(0, fill)}" class="v27-fill" stroke-width="${V27_TRACK - 3}" data-fill-tone="${st.fillTone}"/><path d="${v27Path(0, fill, V27_R - 2.5)}" class="v27-shine"/></g>` : ""}
          ${orb ? `<g class="v27-orb" style="transform:translate(${orb.x.toFixed(2)}px,${orb.y.toFixed(2)}px)" data-orb="${st.orb.toFixed(3)}"><g class="v27-orb-in"><circle r="27" class="v27-orb-halo"/><circle r="19" class="v27-orb-halo2"/><circle r="15.5" class="v27-orb-ring"/><circle cy="1.6" r="13" class="v27-orb-shadow"/><circle r="13" class="v27-orb-body"/><circle cx="2.5" cy="3.5" r="8.5" class="v27-orb-deep"/><circle cx="-4" cy="-4.6" r="4.6" class="v27-orb-shine"/></g></g>` : ""}
        </svg>
        ${orb && st.orbLabel ? `<span class="v27-orb-label" aria-hidden="true" data-orb-label="" style="transform:translate(calc(${v27U(orb.x)} - 50%), calc(${v27U(orb.y - 31)} - 50%))">${st.orbLabel}</span>` : ""}
        <div class="v27-arc-inner" style="bottom:${v27U(V27_H - V27_CY + 8)}">
          <span class="v27-pill v27-swap" data-day-pill="${st.kind}" style="color:${v27ToneInk(st.tone)}"><i aria-hidden="true" class="v27-dot" style="background:${v27ToneFill(st.tone)}"></i><span class="v27-pill-word">${esc(st.pill)}</span>${short && short !== st.pill ? `<span class="v27-pill-short">${short}</span>` : ""}${st.pillTime ? `<span aria-hidden="true" class="v27-pill-bar"></span><span class="v27-pill-time" aria-hidden="true">${st.pillTime}</span><span class="sr-only">${esc(st.pillTimeLabel)}</span>` : ""}</span>
          <h1 class="v27-head v27-swap" data-day-head="" tabindex="-1">${esc(st.headline)}</h1>
        </div>
      </div>
      <div class="v27-row"><span class="v27-end" data-arc-start="">${win ? v27Clock(win.start) : ""}</span><p class="v27-line1 v27-swap">${esc(st.line1)}</p><span class="v27-end" data-arc-end="">${win ? v27Clock(win.end) : ""}</span></div>
      ${st.line2 || st.action ? `<div class="v27-line2 v27-swap">${st.line2 ? `<span style="${st.line2Tone !== "neutral" ? `color:${v27ToneInk(st.line2Tone)}` : ""}">${st.line2Tone !== "neutral" ? `<i aria-hidden="true" class="v27-dot" style="background:${v27ToneFill(st.line2Tone)}"></i>` : ""}${esc(st.line2)}</span>` : ""}${st.action ? `<button type="button" class="v27-action" data-tool="absnote">Send an absence note${V27_CHEV}</button>` : ""}</div>` : ""}
    </div>`;
  }
  // Keeps the pill and the headline inside the arc at every width (the real app's DayArc does the same).
  const v27Chord = (rise, r) => (rise >= r ? 0 : 2 * Math.sqrt(r * r - Math.max(0, rise) ** 2));
  function v27Fit() {
    const box = $(".v27-arc-box"); if (!box) return;
    const h = box.querySelector(".v27-head"), p = box.querySelector(".v27-pill"), st = box.querySelector(".v27-arc-inner"), row = $(".v27-row");
    const s = box.clientWidth / V27_W; if (!h || !s) return;
    const r = V27_INNER * s - 12 * s, rp = V27_INNER * s - 6 * s, base = 8 * s, space = parseFloat(getComputedStyle(st).rowGap) || 12; // the pill may come a little nearer the arc than the headline
    h.style.removeProperty("font-size"); if (p) { p.style.removeProperty("font-size"); delete p.dataset.compact; }
    let hs = parseFloat(getComputedStyle(h).fontSize), ps = p ? parseFloat(getComputedStyle(p).fontSize) : 0, drop = 0;
    const minHead = Math.min(hs, 28), maxDrop = () => base + h.offsetHeight * 0.55;
    for (let i = 0; i < 60; i++) {
      const top = base - drop + h.offsetHeight, hOver = h.scrollWidth > v27Chord(top, r), pOver = !!p && p.offsetWidth > v27Chord(top + space + p.offsetHeight, rp);
      if (!hOver && !pOver) break;
      if (hOver && hs > minHead) hs = Math.max(minHead, Math.floor(hs * Math.max(0.85, (v27Chord(top, r) / h.scrollWidth) * 0.98)));
      else if (drop < maxDrop()) drop = Math.min(maxDrop(), drop + 4 * s);
      else if (pOver && ps > 11) ps = Math.max(11, Math.floor(ps * 0.93 * 10) / 10);
      else if (pOver && p && p.dataset.compact === undefined && p.querySelector(".v27-pill-short")) p.dataset.compact = "";
      else if (hs > 20) hs = Math.max(20, Math.floor(hs * 0.94));
      else if (ps > 9) ps = Math.max(9, Math.floor(ps * 0.93 * 10) / 10);
      else break;
      h.style.setProperty("font-size", `${hs}px`, "important"); if (p) p.style.setProperty("font-size", `${ps}px`, "important"); // the page's h1 rule is !important
    }
    st.style.transform = drop ? `translateY(${drop.toFixed(1)}px)` : "";
    if (row) row.style.marginTop = drop ? `${(6 + drop).toFixed(1)}px` : "";
  }
  window.addEventListener("resize", () => requestAnimationFrame(v27Fit));

  // ---------- The latest teacher note, and the bus ----------
  // Demo notes from the form's subject teachers (demo data, like every name here). Teachers' notes to a
  // parent sent on this phone (Report to parent) come first when they are newer.
  const V27_DEMO_NOTES = [
    { kid: "st0", sub: "English A", at: "9:40", text: "Shanique read her poem aloud with real confidence today. Please keep encouraging her reading at home." },
    { kid: "st13", sub: "Mathematics", at: "10:05", text: "Jaden worked hard on fractions this week. Keep showing your working." },
  ];
  function v27TeacherFor(k, sub) {
    for (let wd = 0; wd < 5; wd++) { let t = []; try { t = timetable(k.classId, wd) || []; } catch (_) { t = []; } const l = t.find((x) => x && x.sub === sub && x.teacher); if (l) return l.teacher; }
    return "";
  }
  function v27Notes(k) {
    const day = v27Today(), out = [];
    if (v27IsPrimKid(k)) {
      const ov = PR.overall[k.id], te = prTeacherOf(k);
      if (ov && ov.text) out.push({ teacher: te ? te.name : "Class teacher", subject: "", text: ov.text, date: ov.at, m: null });
      (PR.reports || []).filter((r) => r.kidId === k.id && r.comment).forEach((r) => out.push({ teacher: r.teacher, subject: "", text: r.comment, date: new Date(r.at).toISOString().slice(0, 10), m: null }));
    } else {
      // A demo note is dated the latest school day up to now (never in the future).
      V27_DEMO_NOTES.filter((n) => n.kid === k.id && k.schoolId === "dhs").forEach((n) => {
        let d = day.iso, tm = mins(n.at);
        for (let i = 0; i < 30 && (v27Closed(d) || (d === day.iso && day.m < tm)); i++) d = v27Iso(d, -1);
        out.push({ teacher: v27TeacherFor(k, n.sub) || "Subject teacher", subject: n.sub, text: n.text, date: d, m: tm });
      });
      (S.reports || []).filter((r) => r.kid === k.id && r.parentId === S.auth.parent).forEach((r) => {
        const cat = (REPORT_CATS.find((c) => c[0] === r.cat) || [])[1] || "";
        const at = new Date(r.at || Date.now());
        out.push({ teacher: r.by || "Teacher", subject: r.subject || "", text: r.body || cat, date: at.toISOString().slice(0, 10), m: at.getHours() * 60 + at.getMinutes() });
      });
    }
    return out.sort((a, b) => (b.date + String(b.m == null ? 0 : b.m).padStart(4, "0")).localeCompare(a.date + String(a.m == null ? 0 : a.m).padStart(4, "0")));
  }
  // Checkpoint 4 adds Settings › "School Bus Tracking & Zone Alerts"; off hides this strip (the hook is here).
  const V27_LIVE_BUS_ON_HOME = false;
  const v27BusOnHome = () => S.v27busHome !== false;
  function v27BusStrip(k) {
    // Owner, 28 December 2026: no bus line on Home until real GPS trackers are connected.
    if (V27_LIVE_BUS_ON_HOME !== true) return "";
    if (!k.busId || !v27BusOnHome()) return "";
    const b = bus(k.busId); if (!b) return "";
    const live = S.trip && (S.trip.busId === b.id || S.driverBus === b.id) ? "On the way" : ""; // a status only while a trip is running
    const what = [b.number, b.short].filter(Boolean).join(" · ");
    return `<button type="button" class="v27-bus" data-go="bus" data-bus-strip="" aria-label="${esc(what)}${live ? `, ${live}` : ""}. Open the map">${V27_BUS}<span class="v27-bus-txt" aria-hidden="true"><b>${esc(b.number)}</b>${b.short ? `<span> · ${esc(b.short)}</span>` : ""}${live ? `<span class="v27-bus-live"> · ${live}</span>` : ""}</span>${V27_CHEV}</button>`;
    // TODO(Checkpoint 4): the bus's departure time, once the preview's buses keep a timetable (the real app shows it).
  }
  function v27NoteCard(k) {
    const n = v27Notes(k)[0], day = v27Today();
    const when = n ? (n.date === day.iso && n.m != null ? v27Clock(n.m) : "") : "";
    const main = n ? `<span class="sr-only">Latest note: </span><span class="v27-note-text"><span class="v27-note-top"><span class="v27-trunc"><b>${esc(n.teacher)}</b>${n.subject ? `<span class="v27-sub"> · ${esc(n.subject)}</span>` : ""}</span>${when ? `<span class="v27-when">${when}</span>` : ""}</span><span class="v27-quote">“${esc(n.text)}”</span>${when ? "" : `<span class="v27-date">${fmtDate(n.date, true)}</span>`}</span>`
      : `<span class="v27-note-text v27-note-empty">No notes from teachers yet</span>`;
    return `<div class="v27-card" data-note-card=""><button type="button" class="v27-note" data-go="v27notes" data-note=""><span class="v27-bar" aria-hidden="true"></span>${main}<span class="sr-only">. Open Notes</span></button>${v27BusStrip(k)}</div>`;
  }

  // ---------- Home ----------
  function v27Kids() { return S.role === "pparent" ? (prMeParent() ? prParentKids(prMeParent()) : []) : myKids(); }
  function v27Kid() { const ks = v27Kids(); return S.role === "pparent" ? ks.find((x) => x.id === S.prKid) || ks[0] : curKid(); }
  function v27School(k) { return v27IsPrimKid(k) ? PRIM_SCHOOL.name : (schoolById(k.schoolId) || {}).name || ""; }
  function v27Grade(k) { const g = /(\d+)/.exec(v27IsPrimKid(k) ? prKidLabel(k) : v13Grade(k)); return g ? g[1] : ""; }
  const v27Initials = (n) => String(n || "").split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  function v27Things() {
    if (S.role === "pparent") { const p = prMeParent(); return p ? prNotesFor(p).filter((n) => !n.read).length : 0; }
    try { return v13Todo(myKids()).length; } catch (_) { return 0; }
  }
  function v27Home() {
    const k = v27Kid(); if (!k) return "";
    const st = v27State(k), g = v27Grade(k), pill = g ? `${first(k.name)} · Gr ${g}` : first(k.name), school = v27School(k), n = v27Things();
    S.v27sig = `${k.id}|${st.kind}|${st.orbLabel}|${st.pillTime}|${st.line1}`;
    return `<div class="v27-home" data-home="">
      <div class="v27-sky" aria-hidden="true">${v27Sky()}</div>
      <div class="v27-headrow">
        <p class="v27-top v26-glass v27-school" data-home-school=""><span class="v27-crest" aria-hidden="true">${V27_CAP}</span><span class="sr-only">School: ${esc(school)}</span><span class="v27-trunc" aria-hidden="true">${esc(school)}</span></p>
        <button type="button" class="v27-top v26-glass v27-kid" data-child-pill="" aria-haspopup="dialog"><span class="v27-av v26-avatar-gold" aria-hidden="true">${esc(v27Initials(k.name))}</span><span class="sr-only">${esc(k.name)}, </span><span class="v27-trunc">${esc(pill)}</span><span class="sr-only">. Switch child, settings and more</span></button>
      </div>
      <span class="demo-pill v27-demo" role="note">Demo data – not real</span>
      <p class="v25-school" hidden></p>
      ${v27Arc(st)}
      ${n ? `<button type="button" class="v27-quiet" data-things="">${S.role === "pparent" ? (n === 1 ? "1 new update" : `${n} new updates`) : (n === 1 ? "1 thing to do" : `${n} things to do`)}${V27_CHEV}</button>` : ""}
      ${v27NoteCard(k)}
      <div class="tab-space"></div></div>`;
  }
  function v27Sky() {
    const rays = Array.from({ length: 23 }, (_, i) => -66 + i * 6).map((deg) => { const a = (deg * Math.PI) / 180; return `<line x1="200" y1="-30" x2="${(200 + Math.sin(a) * 700).toFixed(1)}" y2="${(-30 + Math.cos(a) * 700).toFixed(1)}" stroke-width="${deg % 12 === 0 ? 7 : 3}"/>`; }).join("");
    return `<svg viewBox="0 0 400 620" preserveAspectRatio="xMidYMin slice"><g class="v27-rays">${rays}</g><g class="v27-leaves"><path d="M-30 520c40-90 95-150 150-178-22 70-75 140-150 178z"/><path d="M-12 300c30-60 70-96 104-108-14 48-52 92-104 108z"/><path d="M18 168c4-52 26-92 52-116 6 46-12 92-52 116z"/><path d="M430 470c-44-80-96-128-150-146 24 66 78 124 150 146z"/><path d="M420 250c-26-56-64-92-102-104 14 48 52 90 102 104z"/><path d="M376 160c-2-48-20-86-44-110-8 42 8 86 44 110z"/></g></svg>`;
  }
  // On Home the school pill names the child's school, so V25's line under the title is left out (the
  // empty, hidden .v25-school above tells it so), and the Academics and School life rows live in More.
  const v27Life0 = lifeSection;
  lifeSection = function () { return v27OnHome() ? "" : v27Life0.apply(this, arguments); };
  const v27OnHome = () => signedIn(S.role) && ((S.role === "parent" && S.tab === "home" && myKids().length) || (S.role === "pparent" && S.tab === "p_home" && !!prMeParent()));
  const v27Home0 = views.home, v27PHome0 = views.p_home;
  views.home = function () { return S.role === "parent" && signedIn("parent") && myKids().length ? v27Home() : v27Home0.apply(this, arguments); };
  views.p_home = function () { return prMeParent() ? v27Home() : v27PHome0.apply(this, arguments); };

  // ---------- Map for primary families (no school bus in the primary preview) ----------
  views.v27map = () => {
    const k = v27Kid(), sch = k ? v27School(k) : "";
    return `<div class="largetitle"><h1>Map</h1>${sch ? `<p>${esc(sch)}</p>` : ""}</div><div class="card"><div class="empty">No school bus for ${k ? esc(first(k.name)) : "your child"}. The live bus map shows here when ${sch ? esc(sch) : "the school"} adds a bus.</div></div><div class="tab-space"></div>`;
  };

  // ---------- Notes: teacher notes, then Messages, Notices and Alerts ----------
  views.v27notes = () => {
    const k = v27Kid(); if (!k) return "";
    const list = v27Notes(k), kids = v27Kids();
    const rows = list.map((n) => `<div class="row v27-note-row"><span class="v27-bar" aria-hidden="true"></span><span class="main"><span class="title"><b>${esc(n.teacher)}</b>${n.subject ? `<span class="v27-sub"> · ${esc(n.subject)}</span>` : ""}</span><span class="v27-quote-s">“${esc(n.text)}”</span><span class="detail">${fmtDate(n.date, true)}${n.m != null ? ` at ${v27Clock(n.m)}` : ""}</span></span></div>`).join("");
    const msgs = S.role === "pparent" ? "p_msgs" : "v22msgs", notices = S.role === "pparent" ? "p_school" : "school";
    return `<div class="largetitle"><h1>Notes</h1><p>${esc(k.name)}</p></div>
      ${kids.length > 1 ? `<div class="v27-kidseg" role="group" aria-label="Child">${kids.map((x) => `<button type="button" class="chip" data-v27-kid="${x.id}" aria-pressed="${x.id === k.id}">${esc(first(x.name))}</button>`).join("")}</div>` : ""}
      <section class="group"><div class="group-head"><span class="group-title">From teachers</span></div><div class="card list" data-notes-list="">${rows || `<div class="empty">No notes from teachers yet. Teachers' notes about ${esc(first(k.name))} show here.</div>`}</div></section>
      <section class="group"><div class="card list">
        <button class="row tap" data-go="${msgs}"><span class="lbl"><span class="main"><span class="title">Messages</span><span class="detail">Write to a teacher or the office</span></span></span>${V27_CHEV}</button>
        <button class="row tap" data-go="${notices}"><span class="lbl"><span class="main"><span class="title">Notices</span><span class="detail">From the school, newest first</span></span></span>${V27_CHEV}</button>
        <button class="row tap" data-v27="alerts"><span class="lbl"><span class="main"><span class="title">Alerts</span><span class="detail">Attendance, bus and urgent alerts</span></span></span>${V27_CHEV}</button>
      </div></section><div class="tab-space"></div>`;
  };

  // ---------- The family sheet: switch child, and every page the old tabs reached ----------
  function v27Sheet() {
    const kids = v27Kids(), k = v27Kid(), prim = S.role === "pparent";
    const row = (act, label, extra = "") => `<button type="button" class="row tap v27-srow" ${act} ${extra}><span class="lbl"><span class="main"><span class="title">${label}</span></span></span>${V27_CHEV}</button>`;
    const kidsHtml = kids.length > 1 ? `<section class="group"><div class="group-head"><span class="group-title">Children</span></div><div class="card list">${kids.map((x) => `<button type="button" class="row tap v27-srow" data-v27-switch="${x.id}" data-switch-child="${esc(first(x.name))}" aria-pressed="${x.id === k.id}" aria-label="${x.id === k.id ? `Showing ${esc(first(x.name))}` : `Switch to ${esc(first(x.name))}`}"><span class="lbl"><span class="v27-av v26-avatar-gold" aria-hidden="true">${esc(v27Initials(x.name))}</span><span class="main"><span class="title">${esc(x.name)}</span><span class="detail">${esc(v27School(x))}</span></span></span>${x.id === k.id ? '<svg class="v27-tick-on" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' : ""}</button>`).join("")}</div></section>` : "";
    const forKid = prim
      ? [row('data-go="p_att"', "Attendance", 'data-sheet-row="attendance"'), row('data-go="p_progress"', "Progress and reports", 'data-sheet-row="marks"'), row('data-go="p_msgs"', "Messages", 'data-sheet-row="messages"'), row('data-v27="alerts"', "Alerts", 'data-sheet-row="alerts"')]
      : [row('data-go="v22att"', "Attendance", 'data-sheet-row="attendance"'), row('data-go="grades"', "Marks", 'data-sheet-row="marks"'), row('data-go="timetable"', "Timetable and calendar", 'data-sheet-row="timetable"'),
        row('data-tool="fees"', "Fees", 'data-sheet-row="fees"'), row('data-go="v22msgs"', "Messages", 'data-sheet-row="messages"'), row('data-go="school"', "Notices and term reports", 'data-sheet-row="report"'), row('data-v27="alerts"', "Alerts", 'data-sheet-row="alerts"')];
    return `<div class="v27-sheet" data-family-sheet="">${kidsHtml}
      <section class="group"><div class="group-head"><span class="group-title">For ${esc(first(k.name))}</span></div><div class="card list">${forKid.join("")}</div></section>
      <section class="group"><div class="group-head"><span class="group-title">Account</span></div><div class="card list">
        ${row(`data-go="${prim ? "p_more" : "v22more"}"`, "Settings and more", 'data-sheet-row="more"')}${prim ? "" : row('data-go="child"', "Add or manage children", 'data-sheet-row="children"')}
        <button type="button" class="row tap danger v27-srow" id="sign-out" data-sheet-row="sign-out">Sign Out</button></div></section></div>`;
  }

  // ---------- Taps ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    if (t.closest("[data-child-pill]")) { e.preventDefault(); openPanel("Your family", v27Sheet()); return; }
    const sw = t.closest("[data-v27-switch]");
    if (sw) {
      e.preventDefault(); e.stopImmediatePropagation();
      const id = sw.dataset.v27Switch, was = v27Kid();
      if (!was || was.id !== id) v26Tap();
      if (S.role === "pparent") S.prKid = id; else S.curKid = id;
      closePanel(); return rerenderKeepScroll();
    }
    const kb = t.closest("[data-v27-kid]");
    if (kb) { e.preventDefault(); if (S.role === "pparent") S.prKid = kb.dataset.v27Kid; else S.curKid = kb.dataset.v27Kid; return rerenderKeepScroll(); }
    if (t.closest("[data-things]")) {
      e.preventDefault();
      if (S.role === "pparent") return go("v27notes");
      let list = []; try { list = v13Todo(myKids()); } catch (_) { list = []; }
      S.v13All = true; openPanel("Things to do", `<div class="v27-things">${v13TodoSection(list, "Things to do")}</div>`); return;
    }
    const a = t.closest("[data-v27]");
    if (a && a.dataset.v27 === "alerts") { e.preventDefault(); closePanel(); const b = $("#note-btn"); if (b) b.click(); return; }
    // A row in the family sheet or Things to do closes the sheet as it opens its page.
    if (t.closest("#panel .v27-sheet [data-go], #panel .v27-sheet [data-tool], #panel .v27-things [data-go], #panel .v27-things [data-tool]")) closePanel();
    if (t.closest("#panel .v27-sheet #sign-out")) closePanel();
  }, true);
  // Primary families: the old tabs are sub-screens now, with a Home button at the top.
  const V27_PSUBS = ["p_att", "p_msgs", "p_more"];

  // ---------- Registration time: kept when the teacher saves the morning register on this phone ----------
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#save-reg"); if (!b) return;
    let lesson = false; try { lesson = !!currentLesson(); } catch (_) { lesson = false; }
    if (lesson) return;
    const before = { ...S.attendance }, iso = todayISO(), m = jmMins();
    setTimeout(() => {
      const times = ((S.v27regAt = S.v27regAt || {})[iso] = (S.v27regAt[iso] || {}));
      Object.keys(S.attendance).forEach((id) => { if (S.attendance[id] && (times[id] == null || before[id] !== S.attendance[id])) times[id] = m; });
    }, 0);
  }, true);

  // ---------- Settings › Test controls: show any state of the school day (decision 175) ----------
  function v27TestHtml() {
    const sim = v27Sim(), opt = (k, v, label) => `<button type="button" class="chip" data-v27-sim="${k}:${v}" aria-pressed="${sim[k] === v}">${label}</button>`;
    return `<section class="group" id="v27-test"><div class="group-head"><span class="group-title">Test controls: the school day on Home</span></div>
      <div class="card pad v27-test">
        <div class="v27-test-row"><span>Day</span><div role="group" aria-label="Day">${opt("day", "", "Today as it is")}${opt("day", "school", "A school day")}</div></div>
        <div class="v27-test-row"><span>Time</span><div role="group" aria-label="Time">${opt("time", "", "Now")}${opt("time", "7:00", "7:00 AM")}${opt("time", "10:15", "10:15 AM")}${opt("time", "4:00", "4:00 PM")}</div></div>
        <div class="v27-test-row"><span>Register</span><div role="group" aria-label="Register">${opt("reg", "", "As the teacher saves it")}${opt("reg", "present", "Present")}${opt("reg", "late", "Late")}${opt("reg", "absent", "Absent")}${opt("reg", "none", "Not taken yet")}</div></div>
      </div><p class="footnote">For trying this preview only: Home shows the chosen day, time and register. The real app always follows the phone's clock and the school's register.</p></section>`;
  }
  const v27Settings0 = views.settings;
  views.settings = function () {
    const h = v27Settings0.apply(this, arguments);
    if (!((S.role === "parent" || S.role === "pparent") && signedIn(S.role)) || h.includes('id="v27-test"')) return h;
    const at = h.lastIndexOf('<div class="tab-space">');
    return at < 0 ? h + v27TestHtml() : h.slice(0, at) + v27TestHtml() + h.slice(at);
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-v27-sim]"); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [k, v] = b.dataset.v27Sim.split(/:(.*)/s); v27Sim()[k] = v; rerenderKeepScroll();
  }, true);

  // ---------- After each draw: the Home class, the Home button on primary sub-screens, the fit ----------
  const v27Render0 = render;
  render = function () {
    v27Render0();
    const home = v27OnHome();
    document.body.classList.toggle("v27-onhome", !!home);
    if (S.role === "pparent" && signedIn("pparent") && V27_PSUBS.includes(S.tab) && !$("#view .thread-head")) $("#view").insertAdjacentHTML("afterbegin", `<div class="thread-head"><button class="back" data-go="p_home" data-back-home="1">${I.chev}Home</button></div>`);
    if (home) { v27Fit(); requestAnimationFrame(v27Fit); setTimeout(v27Fit, 450); }
  };
  // The orb follows the clock: redraw Home when what it shows changes (checked every 30 seconds).
  setInterval(() => {
    if (!v27OnHome() || $("#panel") || document.hidden) return;
    const k = v27Kid(); if (!k) return;
    const st = v27State(k);
    // V47 (decision 363): never in the middle of a scroll; it waits until the page has been still for 300 ms.
    if (`${k.id}|${st.kind}|${st.orbLabel}|${st.pillTime}|${st.line1}` !== S.v27sig) (window.__v47Idle || ((f) => f()))(rerenderKeepScroll);
  }, 30000);
  window.__v27 = { state: () => { const k = v27Kid(); return k ? v27State(k) : null; }, sim: v27Sim };
