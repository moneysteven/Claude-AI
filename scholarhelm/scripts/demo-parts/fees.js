
  // ===============================================================================================
  // v10 F1. Fees and balance (replaces the old fee tool that was removed). Demo amounts only.
  // Items (school, label, amount, due date, who it applies to) and payments (child, item, amount,
  // date, receipt, recorded by). Balance = items due − payments, kept in cents so it is exact.
  // Receipts are numbered in order per school. No card payments in the app.
  // [Owner to fill in: payment provider]
  const FEE_ITEMS = [
    { id: "fee-sch", schoolId: "dhs", label: "School fee 2026–27 (demo)", cents: 1200000, due: "2026-10-02", who: "all" },
    { id: "fee-csec", schoolId: "dhs", label: "CSEC exam fee (demo)", cents: 850050, due: "2027-01-15", who: "grade:11" },
    { id: "fee-trip", schoolId: "dhs", label: "Field trip: Hope Gardens (demo)", cents: 150000, due: "2026-12-15", who: "class:c11b" },
    { id: "fee-dwh", schoolId: "DWH", label: "School fee 2026–27 (demo)", cents: 1100000, due: "2026-10-02", who: "all" },
  ];
  const FEE_PREFIX = { dhs: "DHS", DWH: "DWH" };
  const FEE_METHODS = [["cash", "Cash"], ["bank", "Bank transfer"], ["cheque", "Cheque"], ["card_office", "Card, at the school office"]];
  const money = (c) => "J$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const feeApplies = (it, k) => it.schoolId === k.schoolId && (it.who === "all" || (it.who.startsWith("grade:") && getClass(k.classId).grade === Number(it.who.slice(6))) || it.who === "class:" + k.classId);
  function feeState() {
    if (S.v10Fees) return S.v10Fees;
    const st = (S.v10Fees = { pays: [], seq: {} });
    // Seeded payments, the same every time: the school fee paid in full, in part, or not yet.
    const kids = everyone().filter((k) => FEE_PREFIX[k.schoolId]).sort((a, c) => a.id.localeCompare(c.id)), rows = [];
    kids.forEach((k) => FEE_ITEMS.filter((it) => feeApplies(it, k) && it.due <= "2026-12-31").forEach((it) => {
      const r = rnd(k.id + it.id + "paid");
      const cents = r < 0.5 ? it.cents : r < 0.8 ? Math.round(it.cents / 2) : 0;
      if (!cents) return;
      let date = addDays(it.due, -Math.floor(rnd(k.id + it.id + "day") * 20)); // a weekday, never in the future
      if (date >= todayISO()) date = addDays(todayISO(), -1);
      while ([0, 6].includes(new Date(date + "T12:00:00Z").getUTCDay())) date = addDays(date, -1);
      rows.push({ k, it, cents, date });
    }));
    rows.sort((a, c) => a.date.localeCompare(c.date) || a.k.id.localeCompare(c.k.id)).forEach((x) => feeRecord(x.k, x.it, x.cents, x.date, "cash", "Bursary (demo)", true));
    return st;
  }
  function feeRecord(k, it, cents, date, method, by, quiet) {
    const st = S.v10Fees, n = (st.seq[k.schoolId] = (st.seq[k.schoolId] || 0) + 1);
    const p = { id: `pay${k.schoolId}${n}`, kid: k.id, item: it.id, cents, date, method, by, receipt: `${FEE_PREFIX[k.schoolId]}-${String(n).padStart(6, "0")}` };
    st.pays.push(p);
    if (!quiet) audit(`Payment ${p.receipt}: ${money(cents)} for ${k.name}, ${it.label}`);
    return p;
  }
  function feeLines(k) {
    const st = feeState();
    return FEE_ITEMS.filter((it) => feeApplies(it, k)).map((it) => {
      const pays = st.pays.filter((p) => p.kid === k.id && p.item === it.id), paid = pays.reduce((a, p) => a + p.cents, 0);
      return { it, pays, paid, bal: it.cents - paid };
    });
  }
  const feeBalance = (k) => feeLines(k).reduce((a, l) => a + l.bal, 0);
  function feeKidCard(k) {
    const lines = feeLines(k), bal = lines.reduce((a, l) => a + l.bal, 0);
    if (!lines.length) return `<div class="card pad"><b>${esc(k.name)}</b><span class="sub">${esc(schoolById(k.schoolId).name)} hasn't put its fees on ScholarHelm JA yet.</span></div>`;
    return `<div class="card list fee-kid">
      <div class="row"><span class="main"><span class="title">${esc(k.name)}</span><span class="detail">${esc(cname(k.classId))} · ${esc(schoolById(k.schoolId).name)}</span></span><b class="fee-bal ${bal ? "owe" : "ok"}">${bal ? `${money(bal)} to pay` : "Paid up"}</b></div>
      ${lines.map((l) => `<div class="row"><span class="main"><span class="title">${esc(l.it.label)}</span><span class="detail">${money(l.it.cents)} · due ${fmtDate(l.it.due, true)}${l.pays.length ? ` · paid ${money(l.paid)}` : ""}</span>
        ${l.pays.map((p) => `<span class="detail fee-rcpt">Receipt ${p.receipt} · ${money(p.cents)} · ${fmtDate(p.date, true)} · ${esc((FEE_METHODS.find((m) => m[0] === p.method) || ["", p.method])[1])}</span>`).join("")}</span>
        <b class="${l.bal ? "fee-owe" : "fee-ok"}">${l.bal ? money(l.bal) : "Paid"}</b></div>`).join("")}</div>`;
  }
  function v10FeesHtml() {
    if (S.role === "parent") {
      const kids = myKids();
      return `${toolIntro(I.doc, "Fees and balance", "What each child owes, what you've paid, and your receipts.")}
        <section class="group">${kids.map(feeKidCard).join("")}</section>
        <p class="footnote">Pay at the school's bursary (cash, cheque, bank transfer, or card at the office). The bursary records it here and you get a receipt number. Paying in the app isn't available yet. [Owner to fill in: payment provider]</p>`;
    }
    const sch = admSchool(), kids = schoolStudents(sch.id).filter((k) => FEE_ITEMS.some((it) => feeApplies(it, k))).sort((a, c) => a.name.localeCompare(c.name));
    if (!kids.length) return `${toolIntro(I.doc, "Fees", "Fee items, payments and balances.")}<div class="hint">${esc(sch.name)} hasn't put its fees on ScholarHelm JA yet.</div>`;
    const st = feeState(), d = S.feeRec || (S.feeRec = { kid: kids[0].id, item: "", cents: "", date: todayISO(), method: "cash" });
    const k = kids.find((x) => x.id === d.kid) || kids[0], lines = feeLines(k), owing = lines.filter((l) => l.bal > 0);
    const total = kids.reduce((a, x) => a + feeBalance(x), 0), paidUp = kids.filter((x) => !feeBalance(x)).length;
    const recent = st.pays.filter((p) => p.receipt.startsWith(FEE_PREFIX[sch.id] + "-")).slice(-5).reverse();
    return `${toolIntro(I.doc, "Fees", "Record payments made at the bursary. Each one gets the next receipt number, and the parent is told.")}
      <div class="card pad fee-sum"><div><b>${money(total)}</b><span>still to collect</span></div><div><b>${paidUp} of ${kids.length}</b><span>students paid up</span></div></div>
      <form id="v10-fee-form" class="group" novalidate><div class="group-head"><span class="group-title">Record a payment</span></div><div class="card list form-card">
        <label class="frow"><span>Student</span><select class="ios" name="kid" data-v10-fee-kid>${kids.map((x) => `<option value="${x.id}" ${x.id === k.id ? "selected" : ""}>${esc(x.name)} · ${esc(cname(x.classId))}${feeBalance(x) ? ` · owes ${money(feeBalance(x))}` : ""}</option>`).join("")}</select></label>
        <label class="frow"><span>For</span><select class="ios" name="item">${owing.length ? owing.map((l) => `<option value="${l.it.id}">${esc(l.it.label)} · ${money(l.bal)} left</option>`).join("") : `<option value="">Nothing owed</option>`}</select></label>
        <label class="frow"><span>Amount (J$)</span><input class="ios" name="amt" inputmode="decimal" placeholder="e.g. 6000" autocomplete="off"></label>
        <label class="frow"><span>Paid on</span><input class="ios" name="date" type="date" max="${todayISO()}" value="${todayISO()}"></label>
        <label class="frow"><span>How</span><select class="ios" name="method">${FEE_METHODS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label></div>
        <div class="form-error" id="v10-fee-error" role="alert"></div>
        <button class="btn filled big" type="submit" ${owing.length ? "" : "disabled"}>Record Payment</button></form>
      <section class="group"><div class="group-head"><span class="group-title">${esc(first(k.name))}'s fees</span></div>${feeKidCard(k)}</section>
      ${recent.length ? `<section class="group"><div class="group-head"><span class="group-title">Latest receipts</span></div><div class="card list">${recent.map((p) => { const x = findStudent(p.kid), it = FEE_ITEMS.find((i) => i.id === p.item); return `<div class="row"><span class="main"><span class="title">${p.receipt} · ${money(p.cents)}</span><span class="detail">${esc(x ? x.name : "")} · ${esc(it.label)} · ${fmtDate(p.date, true)}</span></span></div>`; }).join("")}</div></section>` : ""}
      <p class="footnote">Teachers can't see fees. Parents see only their own children. No card payments in the app yet. [Owner to fill in: payment provider]</p>`;
  }
  TOOL_TITLES.fees = "Fees and Balance";
  const v10ToolHtml0 = toolHtml;
  toolHtml = function () { return S.tool && S.tool.kind === "fees" ? v10FeesHtml() : v10ToolHtml0(); };
  document.addEventListener("change", (e) => {
    if (!e.target.matches || !e.target.matches("[data-v10-fee-kid]")) return;
    (S.feeRec || (S.feeRec = {})).kid = e.target.value; refreshTool();
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target; if (f.id !== "v10-fee-form") return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (S.role !== "admin") return;
    const v = Object.fromEntries(new FormData(f).entries()), k = findStudent(v.kid), line = feeLines(k).find((l) => l.it.id === v.item);
    const raw = String(v.amt || "").replace(/[J$,\s]/g, ""), cents = Math.round(Number(raw) * 100);
    if (!line) return formError("v10-fee-error", "Choose what the payment is for.");
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || !(cents > 0)) return formError("v10-fee-error", "Type the amount in dollars, e.g. 6000 or 6000.50.");
    if (cents > line.bal) return formError("v10-fee-error", `That's more than the ${money(line.bal)} still owed for this item.`);
    if (!v.date || v.date > todayISO()) return formError("v10-fee-error", "Choose the day it was paid (not in the future).");
    const p = feeRecord(k, line.it, cents, v.date, v.method, (myAdmin() || { name: "School office" }).name), par = parentOf(k);
    if (par) send(par, `${SCHOOL}: Payment of ${money(cents)} received for ${first(k.name)} (${line.it.label}). Receipt ${p.receipt}. Balance now ${money(feeBalance(k))}.`, "Fees");
    banner({ app: "ScholarHelm JA", title: `Receipt ${p.receipt}`, body: `${money(cents)} for ${k.name}. ${feeBalance(k) ? `${money(feeBalance(k))} still to pay.` : "Now paid up."}` });
    refreshTool();
  }, true);
