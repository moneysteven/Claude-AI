  // Calendar (owner, 9 December 2026): a month grid like the iPhone's Calendar app.
  // A green dot marks every date with something on it. Tapping a date opens it
  // underneath with a soft spring; tapping it again closes it. Swipe or use the
  // arrows to change month. Same items, wording and reminder bells as before.
  // Weeks start on Sunday, as on an iPhone set to Jamaica (GUESS: the owner's
  // phone may be set to Monday).
  let CAL = { byDay: {}, canRemind: false };
  const calLong = (iso) => fmtDate(iso, true);
  const calWhen = (iso) => { const du = daysUntil(iso); return du === 0 ? "Today" : du === 1 ? "Tomorrow" : du < 0 ? "" : `In ${du} days`; };
  function calRowHtml(x, i) {
    const [tl, col] = EV_TYPES[x.type] || EV_TYPES.event;
    return `<div class="row cal-ev" style="--i:${i};--c:${col};flex-wrap:nowrap"><span class="cal-bar" aria-hidden="true"></span>
      <span class="main"><span class="title">${esc(x.title)}</span><span class="detail"><span class="cal-type" style="color:${col}">${tl}</span>${x.sub ? " · " + esc(x.sub) : ""}${x.audience ? " · " + esc(x.audience) : ""}</span></span>
      ${CAL.canRemind && !x.auto ? `<button class="bell ${S.reminders[x.id] ? "on" : ""}" data-remind="${x.id}" aria-label="${S.reminders[x.id] ? "Reminder on" : "Remind me"}">${I.bell}</button>` : ""}</div>`;
  }
  function calDayHtml(iso) {
    const list = CAL.byDay[iso] || [], when = calWhen(iso);
    return `<div class="cal-day-head"><b>${esc(calLong(iso))}</b>${when ? `<span>${when}</span>` : ""}</div>
      ${list.length ? `<div class="card list cal-list">${list.map(calRowHtml).join("")}</div>` : `<div class="card cal-list"><div class="empty">Nothing on this day.</div></div>`}`;
  }
  function calMonthHtml(ym, dir) {
    const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)), first = new Date(Date.UTC(y, m - 1, 1)), lead = first.getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate(), today = todayISO(), cells = [];
    for (let i = 0; i < lead; i++) cells.push(`<span class="cal-d blank" aria-hidden="true"></span>`);
    for (let d = 1; d <= days; d++) {
      const iso = `${ym}-${String(d).padStart(2, "0")}`, n = (CAL.byDay[iso] || []).length;
      const cls = ["cal-d", iso === today ? "today" : "", iso === S.calSel ? "sel" : "", n ? "has" : "", iso < today ? "past" : ""].filter(Boolean).join(" ");
      cells.push(`<button class="${cls}" data-cal-day="${iso}" aria-pressed="${iso === S.calSel}" aria-label="${esc(calLong(iso))}${n ? `, ${n} item${n > 1 ? "s" : ""}` : ""}${iso === today ? ", today" : ""}"><span class="n">${d}</span><span class="dot" aria-hidden="true"></span></button>`);
    }
    const isNow = ym === today.slice(0, 7);
    return `<div class="cal-head"><button class="cal-nav prev" data-cal-nav="-1" aria-label="Previous month">${I.chev}</button>
        <h2 class="cal-title" aria-live="polite">${monthName(m, true)} <span>${y}</span></h2>
        <button class="cal-today ${isNow && S.calSel === today ? "hide" : ""}" data-cal-today="1">Today</button>
        <button class="cal-nav next" data-cal-nav="1" aria-label="Next month">${I.chev}</button></div>
      <div class="cal-wk" aria-hidden="true">${["S", "M", "T", "W", "T", "F", "S"].map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="cal-grid ${dir ? "slide-" + dir : ""}">${cells.join("")}</div>`;
  }
  function calendarView(people) {
    const items = calendarItems(people, 400), byDay = {}, today = todayISO();
    items.forEach((x) => (byDay[x.date] = byDay[x.date] || []).push(x));
    CAL = { byDay, canRemind: S.role === "parent" || S.role === "student" };
    if (!S.calMonth) S.calMonth = today.slice(0, 7);
    if (S.calSel === undefined) S.calSel = today;
    return `<div class="card pad cal" id="cal"><div class="cal-month">${calMonthHtml(S.calMonth)}</div></div>
      <div class="cal-panel ${S.calSel ? "open" : ""}" id="cal-panel" aria-live="polite"><div class="cal-panel-in">${S.calSel ? calDayHtml(S.calSel) : ""}</div></div>
      <p class="footnote">A green dot means something is on that day: exams, meetings, events, holidays and deadlines from the school, plus homework and SBA due dates. Tap a date to see it.${CAL.canRemind ? " Tap the bell to get a reminder the day before." : ""}</p>`;
  }
  const calTap = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
  function calSelect(iso) {
    const panel = document.getElementById("cal-panel"); if (!panel) return;
    const closing = S.calSel === iso; S.calSel = closing ? null : iso;
    document.querySelectorAll("#cal .cal-d[data-cal-day]").forEach((b) => { const on = b.dataset.calDay === S.calSel; b.classList.toggle("sel", on); b.setAttribute("aria-pressed", String(on)); if (on) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); } });
    const inner = panel.firstElementChild;
    if (closing) { panel.classList.remove("open"); calTap(5); return; }
    if (panel.classList.contains("open")) { inner.classList.add("swap"); setTimeout(() => { inner.innerHTML = calDayHtml(iso); inner.classList.remove("swap"); }, 120); }
    else { inner.innerHTML = calDayHtml(iso); void panel.offsetHeight; panel.classList.add("open"); }
    const t = document.querySelector("#cal .cal-today"); if (t) t.classList.toggle("hide", iso === todayISO());
    calTap(8);
  }
  function calMove(step) {
    const [y, m] = S.calMonth.split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + step, 1));
    S.calMonth = d.toISOString().slice(0, 7);
    const box = document.querySelector("#cal .cal-month"); if (box) box.innerHTML = calMonthHtml(S.calMonth, step > 0 ? "l" : "r");
    calTap(5);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-cal-day],[data-cal-nav],[data-cal-today]"); if (!b || !b.closest("#cal")) return;
    e.stopPropagation(); e.preventDefault();
    if (b.dataset.calDay) return calSelect(b.dataset.calDay);
    if (b.dataset.calNav) return calMove(Number(b.dataset.calNav));
    const t = todayISO(); if (S.calMonth !== t.slice(0, 7)) { S.calMonth = t.slice(0, 7); const box = document.querySelector("#cal .cal-month"); if (box) box.innerHTML = calMonthHtml(S.calMonth, "r"); }
    if (S.calSel !== t) calSelect(t);
  }, true);
  let calX = null, calY = null;
  document.addEventListener("touchstart", (e) => { if (!e.target.closest || !e.target.closest("#cal")) return; calX = e.touches[0].clientX; calY = e.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchend", (e) => { if (calX === null) return; const dx = e.changedTouches[0].clientX - calX, dy = e.changedTouches[0].clientY - calY; calX = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) calMove(dx < 0 ? 1 : -1); }, { passive: true });
  document.addEventListener("keydown", (e) => {
    const b = document.activeElement; if (!b || !b.dataset || !b.dataset.calDay) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return;
    e.preventDefault(); const next = addDays(b.dataset.calDay, step);
    if (next.slice(0, 7) !== S.calMonth) calMove(next > b.dataset.calDay ? 1 : -1);
    const nb = document.querySelector(`#cal [data-cal-day="${next}"]`); if (nb) nb.focus();
  });
