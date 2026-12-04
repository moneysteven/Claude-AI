/*
  StreetLight dashboard.
  Everything you change here is saved to the server and shows on the website straight away.
*/
(function () {
  "use strict";

  var H = window.SLHours;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var money = function (n) { return Number(n || 0).toLocaleString("en-US"); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* ---------- Icons ---------- */
  var ICONS = {
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    menu: '<path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17 21V3c-2.2 1.2-3.5 3.6-3.5 7v3H17"/>',
    bar: '<path d="M7 3h10l-1 6a4 4 0 0 1-8 0L7 3ZM12 13v8M8 21h8"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    envelope: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
    gear: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/></g>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    signout: '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h10"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    phone: '<path d="M5 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    message: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>'
  };
  var icon = function (n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || "") + "</svg>"; };

  var NAV = [
    { id: "tonight", label: "Tonight", icon: "moon" },
    { id: "bookings", label: "Bookings", icon: "calendar", badge: true },
    { id: "menu", label: "Menu", icon: "menu", sep: true },
    { id: "bar", label: "Bar", icon: "bar" },
    { id: "specials", label: "Specials", icon: "star" },
    { id: "hours", label: "Hours", icon: "clock", sep: true },
    { id: "subscribers", label: "Mailing list", icon: "envelope" },
    { id: "settings", label: "Settings", icon: "gear" }
  ];
  var TABS = [
    { id: "tonight", label: "Tonight", icon: "moon" },
    { id: "bookings", label: "Bookings", icon: "calendar", badge: true },
    { id: "menu", label: "Menu", icon: "menu" },
    { id: "specials", label: "Specials", icon: "star" },
    { id: "more", label: "More", icon: "more" }
  ];
  var MORE = ["bar", "hours", "subscribers", "settings", "more"];
  var TAGS = [["V", "Vegetarian"], ["VG", "Vegan"], ["GF", "Gluten-free"], ["H", "Scotch bonnet"]];
  var LABEL = { pending: "Waiting", confirmed: "Confirmed", seated: "Seated", "no-show": "No-show", declined: "Declined", cancelled: "Cancelled" };
  var STATUS_ORDER = ["pending", "confirmed", "seated", "no-show", "declined", "cancelled"];
  var OCCASIONS = ["", "Birthday", "Anniversary", "Date night", "Business", "Private event"];
  var SOURCES = ["Phone", "WhatsApp", "Walk-in", "Email", "Website"];
  var BAR_LISTS = [["cocktails", "Cocktails"], ["rum", "Rum shelf"], ["more", "Beer and more"]];

  /* ---------- State ---------- */
  var C = null, bookings = [], subs = [], view = "tonight", sheetCtx = null;
  var ui = { bkFilter: "upcoming", bkSearch: "", menuCat: 0, barList: "cocktails" };
  var seenPending = {};
  var lastHours = {}; // so switching a day off and on again brings its times back
  var dlg = $("#sheet");

  function normalise(c) {
    c.menu = c.menu || [];
    c.bar = c.bar || {};
    BAR_LISTS.forEach(function (l) { c.bar[l[0]] = c.bar[l[0]] || []; });
    c.week = c.week && c.week.length === 7 ? c.week : [{}, {}, {}, {}, {}, {}, {}];
    c.hours = c.hours && c.hours.length === 7 ? c.hours : [null, null, null, null, null, null, null];
    c.closedDates = c.closedDates || [];
    c.notice = c.notice || { text: "", until: "" };
    c.goldenHour = c.goldenHour || { days: [], time: "", text: "" };
    c.contact = c.contact || {};
    c.contact.social = c.contact.social || [];
    c.booking = c.booking || { slotMinutes: 30, lastSlot: "22:00", maxGuests: 10, daysAhead: 60 };
    c.festive = c.festive || { mode: "auto", title: "", text: "", dates: [] };
    c.festive.dates = c.festive.dates || [];
    return c;
  }
  var nowV = function () { return H.venueNow((C && C.timeZone) || "America/Jamaica"); };
  // Time and date fields open the glass pickers in picker.js.
  var P = window.SLPicker;
  P.today = function () { return nowV().date; };

  /* ---------- Server ---------- */
  function api(method, url, body) {
    var opt = { method: method, credentials: "same-origin", headers: {} };
    if (body !== undefined) { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(body); }
    return fetch(url, opt).catch(function () {
      throw new Error("Can’t reach the server. Check the connection and try again.");
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (r.status === 401 && !/\/(login|me)$/.test(url)) { showLogin(); throw new Error("Please sign in again."); }
        if (r.status === 404 && /\/me$/.test(url)) throw new Error("The dashboard needs the StreetLight server running. See the README.");
        if (!r.ok) throw new Error((j && j.error) || "Something went wrong.");
        return j;
      });
    });
  }
  function loadAll() {
    return Promise.all([api("GET", "/api/admin/content"), api("GET", "/api/admin/bookings"), api("GET", "/api/admin/subscribers")])
      .then(function (r) { C = normalise(r[0]); bookings = r[1]; subs = r[2]; });
  }

  // Autosave: a short pause after the last change, then one request per section.
  var timers = {};
  function save(section) {
    setSave("saving");
    clearTimeout(timers[section]);
    timers[section] = setTimeout(function () {
      api("PUT", "/api/admin/content/" + section, { value: C[section] })
        .then(function () { setSave("saved"); })
        .catch(function (e) { setSave("error", e.message); toast(e.message, true); });
    }, 450);
  }
  function setSave(state, msg) {
    var el = $("#save-state");
    if (!el) return;
    el.setAttribute("data-state", state);
    el.textContent = state === "saving" ? "Saving…" : state === "saved" ? "Saved, live on the website" : state === "error" ? (msg || "Couldn’t save") : "Changes save automatically";
  }

  /* ---------- Toast ---------- */
  var toastTimer = 0;
  function toast(msg, isErr, action) {
    var t = $("#toast");
    t.innerHTML = "<span>" + esc(msg) + "</span>" + (action ? '<a href="' + esc(action.href) + '"' + (action.external ? ' target="_blank" rel="noopener"' : "") + ">" + esc(action.label) + "</a>" : "");
    t.classList.toggle("err", !!isErr);
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, action ? 7000 : 2600);
  }

  /* ---------- Sign in ---------- */
  function showLogin() {
    $("#app").hidden = true;
    $("#login").hidden = false;
    if (dlg.open) dlg.close();
    setTimeout(function () { $("#pw").focus(); }, 50);
  }
  $("#login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#login-err"), card = $(".login-card");
    err.textContent = "";
    api("POST", "/api/admin/login", { password: $("#pw").value })
      .then(function () { $("#pw").value = ""; return loadAll(); })
      .then(showApp)
      .catch(function (ex) {
        err.textContent = ex.message;
        card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
        $("#pw").select();
      });
  });

  var appStarted = false;
  function showApp() {
    $("#login").hidden = true;
    $("#app").hidden = false;
    buildNav();
    route();
    if (!appStarted) { appStarted = true; startPolling(); }
  }

  function buildNav() {
    $("#sb-nav").innerHTML = NAV.map(function (n) {
      return (n.sep ? '<div class="sb-sep"></div>' : "") +
        '<a class="sb-item" href="#' + n.id + '" data-nav="' + n.id + '">' + icon(n.icon) + "<span>" + n.label + "</span>" +
        (n.badge ? '<span class="count" data-badge hidden></span>' : "") + "</a>";
    }).join("");
    $("#sb-foot").innerHTML =
      '<a class="sb-item" href="/" target="_blank" rel="noopener">' + icon("external") + "<span>View website</span></a>" +
      '<button class="sb-item" type="button" data-act="logout">' + icon("signout") + "<span>Sign out</span></button>";
    $("#tabbar").innerHTML = TABS.map(function (n) {
      return '<a href="#' + n.id + '" data-nav="' + n.id + '">' + icon(n.icon) + "<span>" + n.label + "</span>" +
        (n.badge ? '<span class="count" data-badge hidden></span>' : "") + "</a>";
    }).join("");
  }

  /* ---------- Routing ---------- */
  window.addEventListener("hashchange", route);
  function route() {
    if (!C) return;
    var v = location.hash.replace("#", "") || "tonight";
    if (!VIEWS[v]) v = "tonight";
    view = v;
    $$("#sb-nav [data-nav]").forEach(function (a) {
      var on = a.getAttribute("data-nav") === v;
      a.classList.toggle("active", on);
      on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    });
    $$("#tabbar [data-nav]").forEach(function (a) {
      var id = a.getAttribute("data-nav");
      a.classList.toggle("active", id === v || (id === "more" && MORE.indexOf(v) !== -1));
    });
    render(true);
    window.scrollTo(0, 0);
  }
  function render(animate) {
    var main = $("#view");
    P.close();
    main.innerHTML = VIEWS[view]();
    if (animate) { main.classList.remove("enter"); void main.offsetWidth; main.classList.add("enter"); }
    badges();
  }
  function badges() {
    var n = pendingList().length;
    $$("[data-badge]").forEach(function (b) { b.textContent = n; b.hidden = !n; });
    document.title = (n ? "(" + n + ") " : "") + "StreetLight Dashboard";
  }

  /* ---------- Building blocks ---------- */
  // A dish with no price yet shows no price on the website.
  var priceText = function (it) { return it.soldOut ? "Sold out" : !it.price ? "No price" : (it.from ? "from " : "") + money(it.price); };
  function head(title, sub, actions) {
    return '<header class="v-head"><div><h1 class="v-title">' + title + "</h1>" + (sub ? '<p class="v-sub">' + sub + "</p>" : "") + "</div>" +
      (actions ? '<div class="v-actions">' + actions + "</div>" : "") + "</header>";
  }
  var saveState = function () { return '<span class="save-state" id="save-state" data-state="idle">Changes save automatically</span>'; };
  function group(title, body, o) {
    o = o || {};
    return '<section class="group">' + (title || o.right ? '<div class="group-h"><span>' + (title || "") + "</span>" + (o.right ? '<span class="r">' + o.right + "</span>" : "") + "</div>" : "") +
      '<div class="list">' + body + "</div>" + (o.foot ? '<p class="group-f">' + o.foot + "</p>" : "") + "</section>";
  }
  var empty = function (t, s) { return '<div class="empty"><strong>' + t + "</strong>" + (s || "") + "</div>"; };
  var stat = function (k, n, hot) { return '<div class="stat' + (hot ? " hot" : "") + '"><p class="k">' + k + '</p><p class="n">' + n + "</p></div>"; };
  var uid = 0;
  function frow(label, control) {
    var own = /id="([^"{}]+)"/.exec(control);
    var id = own ? own[1] : "f" + (++uid);
    return '<div class="row frow"><label for="' + id + '">' + label + "</label>" + control.replace("{id}", id) + "</div>";
  }
  function switchRow(label, id, on, sub) {
    return '<div class="row"><label class="grow" for="' + id + '"><div class="t">' + label + "</div>" + (sub ? '<div class="s">' + sub + "</div>" : "") + "</label>" +
      '<span class="switch"><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + "><span></span></span></div>";
  }
  /* ---------- Dish photos, from public/assets/img/<name>-800.webp ---------- */
  var PHOTOS = [
    ["oxtail", "Braised oxtail"], ["ribeye", "Ribeye"], ["wings", "Wings"], ["lobster", "Lobster"], ["shrimp", "Shrimp"],
    ["pork-belly", "Smoked pork"], ["snapper", "Whole fish"], ["mixed-grill", "Mixed grill"], ["grill", "Jerk chicken"],
    ["ribs", "Ribs"], ["steak", "Steak"]
  ];
  var thumb = function (p) {
    return p ? '<img class="thumb" src="/assets/img/' + esc(p) + '-800.webp" alt="" loading="lazy" decoding="async">' : '<span class="thumb none"></span>';
  };
  function photoPicker(name, current) {
    current = current || "";
    var opts = [["", "No photo"]].concat(PHOTOS);
    if (current && !PHOTOS.some(function (p) { return p[0] === current; })) opts.push([current, current]);
    return '<div class="row photo-pick" role="radiogroup" aria-label="Photo">' + opts.map(function (p) {
      return '<label class="pp"><input type="radio" name="' + name + '" value="' + esc(p[0]) + '"' + (current === p[0] ? " checked" : "") + ">" +
        thumb(p[0]) + "<span>" + esc(p[1]) + "</span></label>";
    }).join("") + "</div>";
  }

  var addRow = function (label, act) { return '<div class="row tap add-row" role="button" tabindex="0" data-act="' + act + '">' + icon("plus") + label + "</div>"; };

  /* ---------- Bookings helpers ---------- */
  var covers = function (b) { return parseInt(b.guests, 10) || 0; };
  var isActive = function (b) { return b.status !== "declined" && b.status !== "cancelled"; };
  var clock = function (t) { return H.hm(H.toMin(t)); };
  var shortDate = function (ds) { return H.longDate(ds, { weekday: "short", month: "short" }); };
  var when = function (b) { return H.longDate(b.date) + " at " + clock(b.time); };
  var party = function (b) { return /\+$/.test(b.guests) ? "party of " + b.guests : b.guests === "1" ? "1 guest" : b.guests + " guests"; };
  var pill = function (s) { return '<span class="st st-' + esc(s) + '">' + (LABEL[s] || esc(s)) + "</span>"; };
  function pendingList() {
    var today = nowV().date;
    return bookings.filter(function (b) { return b.status === "pending" && b.date >= today; });
  }
  function waNumber(phone) {
    var d = String(phone || "").replace(/\D/g, "");
    if (d.length === 7) d = "1876" + d;
    else if (d.length === 10) d = "1" + d;
    return d;
  }
  function waLink(b, kind) {
    var first = String(b.name || "").split(/\s+/)[0];
    var name = (C && C.name) || "StreetLight Bar & Grill";
    var text = kind === "confirm"
      ? "Hi " + first + ", it’s " + name + ". Your table for " + b.guests + " on " + when(b) + " is confirmed. We’ll hold it for 15 minutes. See you then!"
      : kind === "decline"
        ? "Hi " + first + ", it’s " + name + ". Sorry, we’re fully booked on " + when(b) + ". Would another time work for you?"
        : "Hi " + first + ", it’s " + name + " about your booking on " + when(b) + ".";
    return "https://wa.me/" + waNumber(b.phone) + "?text=" + encodeURIComponent(text);
  }
  function fmtStamp(iso) {
    try {
      return new Date(iso).toLocaleString("en-GB", { timeZone: C.timeZone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
    } catch (e) { return String(iso).slice(0, 10); }
  }
  function bookingRow(b, withDate) {
    var sub = [party(b), b.occasion, b.table ? "Table " + b.table : "", b.notes].filter(Boolean).join(", ");
    return '<div class="row tap" role="button" tabindex="0" data-act="open-booking" data-id="' + esc(b.id) + '">' +
      '<div class="time">' + clock(b.time) + (withDate ? "<small>" + esc(shortDate(b.date)) + "</small>" : "") + "</div>" +
      '<div class="grow"><div class="t">' + esc(b.name) + '</div><div class="s">' + esc(sub) + "</div></div>" +
      pill(b.status) + '<span class="chev"></span></div>';
  }
  function pendingRow(b) {
    return '<div class="row"><div class="time">' + clock(b.time) + "<small>" + esc(shortDate(b.date)) + "</small></div>" +
      '<div class="grow tap" role="button" tabindex="0" data-act="open-booking" data-id="' + esc(b.id) + '"><div class="t">' + esc(b.name) + ' <span class="muted">' + esc(party(b)) + "</span></div>" +
      '<div class="s">' + esc([b.phone, b.occasion, b.notes].filter(Boolean).join(", ")) + "</div></div>" +
      '<button class="btn btn-sm btn-plain hide-sm" type="button" data-act="decline" data-id="' + esc(b.id) + '">Decline</button>' +
      '<button class="btn btn-sm btn-primary" type="button" data-act="confirm" data-id="' + esc(b.id) + '">Confirm</button></div>';
  }

  /* ---------- Menu and bar helpers ---------- */
  function refStr(r) { return r.sec === "menu" ? "menu." + r.ci + "." + r.ii : "bar." + r.list + "." + r.ii; }
  function parseRef(s) {
    var p = String(s).split(".");
    return p[0] === "menu" ? { sec: "menu", ci: +p[1], ii: +p[2] } : { sec: "bar", list: p[1], ii: +p[2] };
  }
  function itemsOf(r) { return r.sec === "menu" ? C.menu[r.ci].items : C.bar[r.list]; }
  function itemRow(it, r) {
    var tags = (it.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
    return '<div class="row' + (it.soldOut ? " off" : "") + '">' +
      '<div class="grow tap" role="button" tabindex="0" data-act="item-edit" data-ref="' + refStr(r) + '"><div class="t">' + esc(it.name) +
      (it.fav ? '<span class="fav" title="House favourite"></span>' : "") + tags + "</div>" + (it.desc ? '<div class="s">' + esc(it.desc) + "</div>" : "") + "</div>" +
      '<span class="v">' + priceText(it) + "</span>" +
      '<span class="switch"><input type="checkbox" data-act="avail" data-ref="' + refStr(r) + '"' + (it.soldOut ? "" : " checked") + ' aria-label="' + esc(it.name) + ' available today"><span></span></span></div>';
  }
  function soldOut() {
    var out = [];
    C.menu.forEach(function (c, ci) { c.items.forEach(function (it, ii) { if (it.soldOut) out.push({ it: it, where: c.title, r: { sec: "menu", ci: ci, ii: ii } }); }); });
    BAR_LISTS.forEach(function (l) { C.bar[l[0]].forEach(function (it, ii) { if (it.soldOut) out.push({ it: it, where: l[1], r: { sec: "bar", list: l[0], ii: ii } }); }); });
    return out;
  }
  function specialFor(d, ds) {
    var sp = C.week[d] || {};
    var m = Number(String(ds).split("-")[1]);
    if (sp.offSeason && !H.inSeason(sp, m)) return { dish: sp.offSeason.dish, desc: sp.offSeason.desc, price: sp.offSeason.price, night: sp.night };
    return sp;
  }

  /* ---------- Views ---------- */
  var VIEWS = {};

  VIEWS.tonight = function () {
    var n = nowV(), sd = H.serviceDay(C, n), st = H.status(C, n);
    var tonight = bookings.filter(function (b) { return b.date === sd.date && isActive(b); });
    var pending = pendingList();
    var sp = specialFor(sd.wd, sd.date), sold = soldOut();
    var guests = tonight.reduce(function (a, b) { return a + covers(b); }, 0);
    return head("Tonight", esc(H.longDate(sd.date) + ". " + st.text), '<button class="btn btn-primary" type="button" data-act="new-booking">' + icon("add") + "New booking</button>") +
      '<div class="stats">' + stat("Tables tonight", tonight.length) + stat("Guests expected", guests) + stat("Waiting for a reply", pending.length, pending.length > 0) + stat("Mailing list", subs.length) + "</div>" +
      (pending.length ? group("Waiting for a reply", pending.map(pendingRow).join(""), { right: "Oldest first" }) : "") +
      group("Tonight’s tables", tonight.length ? tonight.map(function (b) { return bookingRow(b); }).join("") : empty("No tables booked yet.", "New requests from the website appear here as they arrive.")) +
      '<div class="cols">' +
      group("Tonight’s special",
        '<div class="row tap" role="button" tabindex="0" data-act="edit-special" data-day="' + sd.wd + '"><div class="grow"><div class="t">' + esc(sp.dish || "No special set") + '</div><div class="s">' + esc(sp.night || "") + "</div></div>" +
        '<span class="v">' + (sp.price ? money(sp.price) : "") + '</span><span class="chev"></span></div>') +
      group("Sold out right now", sold.length ? sold.map(function (s) {
        return '<div class="row off"><div class="grow"><div class="t">' + esc(s.it.name) + '</div><div class="s">' + esc(s.where) + "</div></div>" +
          '<span class="switch"><input type="checkbox" data-act="avail" data-ref="' + refStr(s.r) + '" aria-label="' + esc(s.it.name) + ' available today"><span></span></span></div>';
      }).join("") : empty("Everything is available.", "Switch a dish off in Menu or Bar when it runs out.")) +
      "</div>";
  };

  VIEWS.bookings = function () {
    var today = nowV().date;
    var upcoming = bookings.filter(function (b) { return b.date >= today && isActive(b); }).length;
    var F = { upcoming: "Upcoming", today: "Today", past: "Past", all: "All" };
    return head("Bookings", upcoming + " upcoming " + (upcoming === 1 ? "booking" : "bookings"), '<button class="btn btn-primary" type="button" data-act="new-booking">' + icon("add") + "New booking</button>") +
      '<div class="toolbar"><div class="seg" role="group" aria-label="Show">' +
      Object.keys(F).map(function (f) { return '<button type="button" data-act="bk-filter" data-f="' + f + '" aria-pressed="' + (ui.bkFilter === f) + '">' + F[f] + "</button>"; }).join("") +
      '</div><label class="search">' + icon("search") + '<span class="sr-only">Search bookings</span><input class="inp" type="search" id="bk-search" placeholder="Search name or phone" value="' + esc(ui.bkSearch) + '"></label></div>' +
      '<div id="bk-list">' + bookingsList() + "</div>";
  };
  function bookingsList() {
    var today = nowV().date, f = ui.bkFilter, q = ui.bkSearch.trim().toLowerCase(), qd = q.replace(/\D/g, "");
    var list = bookings.filter(function (b) {
      if (f === "upcoming" && b.date < today) return false;
      if (f === "today" && b.date !== today) return false;
      if (f === "past" && b.date >= today) return false;
      if (q && !(b.name.toLowerCase().indexOf(q) !== -1 || (b.email || "").toLowerCase().indexOf(q) !== -1 || (qd.length >= 3 && b.phone.replace(/\D/g, "").indexOf(qd) !== -1))) return false;
      return true;
    });
    if (f === "past") list.reverse();
    if (!list.length) return group("", empty(q ? "No bookings match “" + esc(ui.bkSearch) + "”." : "Nothing here yet.", q ? "" : "Bookings from the website and the ones you add appear here."));
    var byDate = {}, order = [];
    list.forEach(function (b) { if (!byDate[b.date]) { byDate[b.date] = []; order.push(b.date); } byDate[b.date].push(b); });
    return order.map(function (d) {
      var arr = byDate[d], act = arr.filter(isActive);
      var g = act.reduce(function (a, b) { return a + covers(b); }, 0);
      return group(esc(H.longDate(d)) + (d === today ? " (today)" : ""), arr.map(function (b) { return bookingRow(b); }).join(""),
        { right: act.length + (act.length === 1 ? " table, " : " tables, ") + g + (g === 1 ? " guest" : " guests") });
    }).join("");
  }

  VIEWS.menu = function () {
    if (!C.menu.length) {
      return head("Menu", "", saveState()) + group("", empty("Your menu is empty.", "") + addRow("Add a section", "menu-add-cat"));
    }
    ui.menuCat = Math.min(ui.menuCat, C.menu.length - 1);
    var cat = C.menu[ui.menuCat], n = cat.items.length;
    return head("Menu", "Tap a dish to edit it. Switch it off when it runs out and the website shows it as sold out.",
      saveState() + '<a class="btn" href="/#menu" target="_blank" rel="noopener">' + icon("external") + "View on website</a>") +
      '<div class="toolbar"><div class="seg" role="group" aria-label="Menu section">' + C.menu.map(function (c, i) {
        return '<button type="button" data-act="menu-cat" data-i="' + i + '" aria-pressed="' + (i === ui.menuCat) + '">' + esc(c.title) + "</button>";
      }).join("") + '</div><button class="btn btn-sm" type="button" data-act="menu-add-cat">' + icon("add") + "Section</button></div>" +
      group(n + (n === 1 ? " dish" : " dishes"), cat.items.map(function (it, ii) { return itemRow(it, { sec: "menu", ci: ui.menuCat, ii: ii }); }).join("") + addRow("Add a dish", "item-add"), { right: "Available today" }) +
      group("Section", frow("Name", '<input class="inp-r" id="{id}" data-bind="menu-title" value="' + esc(cat.title) + '" maxlength="40">') +
        frow("Note", '<input class="inp-r" id="{id}" data-bind="menu-note" value="' + esc(cat.note || "") + '" maxlength="200" placeholder="A line under the section, optional">')) +
      group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="menu-del-cat">Delete this section</div>');
  };

  VIEWS.bar = function () {
    var list = C.bar[ui.barList], g = C.goldenHour, n = list.length;
    return head("Bar", "Cocktails, the rum shelf and golden hour.", saveState() + '<a class="btn" href="/#bar" target="_blank" rel="noopener">' + icon("external") + "View on website</a>") +
      '<div class="toolbar"><div class="seg" role="group" aria-label="Bar list">' + BAR_LISTS.map(function (l) {
        return '<button type="button" data-act="bar-list" data-l="' + l[0] + '" aria-pressed="' + (ui.barList === l[0]) + '">' + l[1] + "</button>";
      }).join("") + "</div></div>" +
      group(n + (n === 1 ? " drink" : " drinks"), list.map(function (it, ii) { return itemRow(it, { sec: "bar", list: ui.barList, ii: ii }); }).join("") + addRow("Add a drink", "item-add"), { right: "Available today" }) +
      group("Golden hour",
        frow("Time", '<input class="inp-r" id="{id}" data-bind="goldenHour.time" value="' + esc(g.time) + '" maxlength="30" placeholder="5 to 7pm">') +
        frow("Offer", '<textarea class="inp-r" id="{id}" data-bind="goldenHour.text" maxlength="200" rows="2">' + esc(g.text) + "</textarea>") +
        '<div class="row frow"><span class="lbl">Days</span><div class="chips end">' + [1, 2, 3, 4, 5, 6, 0].map(function (d) {
          return '<button type="button" class="chip" data-act="golden-day" data-d="' + d + '" aria-pressed="' + (g.days.indexOf(d) !== -1) + '">' + H.SHORT[d] + "</button>";
        }).join("") + "</div></div>",
        { foot: "Golden hour shows on the bar section and on the specials for those nights." });
  };

  VIEWS.specials = function () {
    var sd = H.serviceDay(C, nowV());
    return head("Specials", "One plate for each night of the week. Tap a night to change it.", saveState() + '<a class="btn" href="/#tonight" target="_blank" rel="noopener">' + icon("external") + "View on website</a>") +
      group("This week", [1, 2, 3, 4, 5, 6, 0].map(function (d) {
        var sp = C.week[d] || {};
        return '<div class="row tap" role="button" tabindex="0" data-act="edit-special" data-day="' + d + '">' +
          '<div class="time">' + H.SHORT[d] + (d === sd.wd ? "<small>Tonight</small>" : "") + "</div>" + thumb(sp.photo) +
          '<div class="grow"><div class="t">' + esc(sp.dish || "Not set") + '</div><div class="s">' + esc(sp.night || sp.desc || "") + "</div></div>" +
          '<span class="v">' + (sp.price ? money(sp.price) : "") + '</span><span class="chev"></span></div>';
      }).join(""), { foot: "Specials show on the website as seven cards, starting with tonight." }) +
      christmasGroup();
  };

  function christmasGroup() {
    var f = C.festive, today = nowV().date, on = H.festiveOn(C, nowV());
    var M = { auto: "Auto", on: "On", off: "Off" };
    return group("Christmas",
      '<div class="row frow"><span class="lbl">Christmas look</span><div class="seg end" role="group" aria-label="Christmas look">' +
      Object.keys(M).map(function (m) { return '<button type="button" data-act="festive-mode" data-m="' + m + '" aria-pressed="' + (f.mode === m) + '">' + M[m] + "</button>"; }).join("") + "</div></div>" +
      frow("Heading", '<input class="inp-r" id="{id}" data-bind="festive.title" value="' + esc(f.title) + '" maxlength="80" placeholder="Christmas at StreetLight.">') +
      frow("Text", '<textarea class="inp-r" id="{id}" data-bind="festive.text" maxlength="300" rows="3">' + esc(f.text) + "</textarea>"),
      { right: on ? "Showing now" : "Not showing", foot: "Auto shows the lights, snow, wreaths and Christmas section from 1 December to 6 January." }) +
      group("Christmas dates", f.dates.map(function (d, i) {
        return '<div class="row fd' + (d.date && d.date < today ? " off" : "") + '">' + P.field("date", d.date, { title: "Christmas date", attrs: ' data-bind="festive-date" data-i="' + i + '" data-k="date"' }) +
          '<input class="inp" data-bind="festive-date" data-i="' + i + '" data-k="title" value="' + esc(d.title) + '" maxlength="60" placeholder="Name, for example Christmas Eve" aria-label="Name" style="max-width:220px">' +
          '<input class="inp" data-bind="festive-date" data-i="' + i + '" data-k="text" value="' + esc(d.text) + '" maxlength="160" placeholder="One line about the night" aria-label="Details">' +
          '<button class="btn btn-sm btn-danger" type="button" data-act="festive-del" data-i="' + i + '">Remove</button></div>';
      }).join("") + addRow("Add a date", "festive-add"),
        { foot: "Each date shows as a card, with a countdown to the next one. Past dates hide by themselves." });
  }

  /* ---------- The week at a glance: each day drawn on a line from 6am to 6am ---------- */
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  function daySummary(d) {
    var w = H.windowFor(C.hours, d);
    if (!w) return "Closed";
    return cap(H.hm(w.o) + " to " + H.hm(w.c)) + (w.k < w.c ? '<span class="hk">, kitchen until ' + H.hm(w.k) + "</span>" : "");
  }
  function dayBar(d) {
    var w = H.windowFor(C.hours, d);
    var pct = function (m) { return Math.max(0, Math.min(100, (m - 360) / 14.4)); };
    var span = function (cls, a, b) { return '<span class="' + cls + '" style="left:' + a.toFixed(2) + "%;width:" + Math.max(0, b - a).toFixed(2) + '%"></span>'; };
    return '<div class="hbar" aria-hidden="true">' + (w ? span("hb-open", pct(w.o), pct(w.c)) + span("hb-kit", pct(w.o), pct(w.k)) : "") + "</div>";
  }
  function dayRow(d) {
    var h = C.hours[d], today = H.serviceDay(C, nowV()).wd === d;
    return '<div class="row hrow' + (h ? "" : " off") + '" data-day="' + d + '">' +
      '<div class="hday"><div class="t">' + H.DAYS[d] + (today ? ' <span class="htoday">Today</span>' : "") + '</div><div class="s hsum">' + daySummary(d) + "</div></div>" +
      dayBar(d) +
      (h ? '<div class="hchips">' + [["open", "Opens"], ["close", "Closes"], ["kitchen", "Kitchen"]].map(function (k) {
        return '<label class="tp"><span>' + k[1] + "</span>" + P.field("time", h[k[0]], { step: 5, title: H.DAYS[d] + " " + (k[0] === "kitchen" ? "kitchen closes" : k[1].toLowerCase()),
          attrs: ' data-bind="hours" data-d="' + d + '" data-k="' + k[0] + '"' }) + "</label>";
      }).join("") + "</div>" : '<div class="hchips hclosed">Closed all day</div>') +
      '<span class="switch"><input type="checkbox" data-act="day-open" data-d="' + d + '"' + (h ? " checked" : "") + ' aria-label="Open on ' + H.DAYS[d] + '"><span></span></span></div>';
  }

  VIEWS.hours = function () {
    var today = nowV().date, nt = C.notice;
    var axis = '<div class="row haxis" aria-hidden="true"><span></span><div class="hax"><span>6am</span><span>Noon</span><span>6pm</span><span>Midnight</span><span>6am</span></div></div>';
    var legend = '<span class="hlegend"><i class="hl-k"></i>Kitchen open<i class="hl-o"></i>Bar only</span>';
    return head("Hours", "Opening times, closures and the notice across the top of the website.", saveState()) +
      group("Every week", axis + [1, 2, 3, 4, 5, 6, 0].map(dayRow).join(""),
        { right: legend, foot: "A closing time earlier than the opening time means after midnight. Online booking stops an hour before the kitchen closes." }) +
      group("Closed dates", C.closedDates.map(function (c) {
        var p = c.date.split("-");
        return '<div class="row' + (c.date < today ? " off" : "") + '"><span class="cal" aria-hidden="true"><span>' + MONTHS[+p[1] - 1] + "</span><b>" + (+p[2]) + "</b></span>" + '<div class="grow"><div class="t">' + esc(H.longDate(c.date)) + (c.date < today ? " (past)" : "") + '</div><div class="s">' + esc(c.note || "No reason given") + "</div></div>" +
          '<button class="btn btn-sm btn-danger" type="button" data-act="closed-del" data-date="' + esc(c.date) + '">Remove</button></div>';
      }).join("") +
        '<div class="row cd-add">' + P.field("date", "", { min: today, title: "Date to close", attrs: ' id="cd-date"' }) + '<input class="inp inp-soft" id="cd-note" placeholder="Reason, for example Christmas Day" maxlength="80" aria-label="Reason"><button class="btn btn-sm btn-primary" type="button" data-act="closed-add">Add</button></div>',
        { foot: "Guests can’t book on these dates, and the website shows you as closed." }) +
      group("Notice banner",
        frow("Message", '<input class="inp-r" id="{id}" data-bind="notice.text" value="' + esc(nt.text) + '" maxlength="200" placeholder="Nothing showing">') +
        frow("Show until", P.field("date", nt.until, { cls: "end", clear: true, ph: "No end date", title: "Show until", attrs: ' id="{id}" data-bind="notice.until"' })),
        { foot: '<span class="ribbon-preview" id="notice-preview" style="display:block">' + esc(nt.text || "No notice is showing on the website.") + "</span>" });
  };

  VIEWS.subscribers = function () {
    var n = subs.length;
    return head("Mailing list", n + (n === 1 ? " person gets" : " people get") + " the Monday specials email.",
      (n ? '<button class="btn" type="button" data-act="copy-emails">' + icon("copy") + 'Copy emails</button><a class="btn" href="/api/admin/subscribers.csv" download>' + icon("download") + "Export CSV</a>" : "")) +
      group("", n ? subs.map(function (s) {
        return '<div class="row"><div class="grow"><div class="t">' + esc(s.email) + '</div><div class="s">Joined ' + esc(fmtStamp(s.createdAt)) + "</div></div>" +
          '<button class="btn btn-sm btn-danger" type="button" data-act="sub-del" data-email="' + esc(s.email) + '">Remove</button></div>';
      }).join("") : empty("No sign-ups yet.", "Guests join from the footer of the website."));
  };

  VIEWS.settings = function () {
    var c = C.contact, b = C.booking;
    var f = function (label, key, ph, type) {
      return frow(label, '<input class="inp-r" id="{id}" type="' + (type || "text") + '" data-bind="contact.' + key + '" value="' + esc(c[key] || "") + '" placeholder="' + esc(ph || "") + '">');
    };
    return head("Settings", "Contact details and booking rules used across the website.", saveState()) +
      group("Address", f("Street", "street", "Optional") + f("Area", "area", "Optional") + f("Country", "country") +
        f("Map link", "mapsUrl", "https://maps.app.goo.gl/…", "url") + f("Map search", "mapsQuery", "Used only without a map link"),
        { foot: "Paste the share link from Google Maps. Get directions on the website opens it at your exact spot." }) +
      group("Contact", f("Phone to dial", "phone", "+18765550142", "tel") + f("Phone as shown", "phoneDisplay", "(876) 555-0142") + f("WhatsApp number", "whatsapp", "18765550142", "tel") +
        f("Email", "email", "", "email") + f("Events email", "eventsEmail", "", "email") + f("Parking", "parking")) +
      group("Social links", c.social.map(function (s, i) {
        return '<div class="row"><input class="inp" data-bind="social" data-i="' + i + '" data-k="label" value="' + esc(s.label) + '" placeholder="Name" aria-label="Link name" style="max-width:140px">' +
          '<input class="inp" data-bind="social" data-i="' + i + '" data-k="url" value="' + esc(s.url) + '" placeholder="https://" aria-label="Link address">' +
          '<button class="btn btn-sm btn-danger" type="button" data-act="social-del" data-i="' + i + '">Remove</button></div>';
      }).join("") + addRow("Add a link", "social-add"), { foot: "Links must start with https://" }) +
      group("Online booking",
        '<div class="row frow"><span class="lbl">Times every</span><div class="seg end" role="group" aria-label="Booking interval">' + [15, 30, 60].map(function (m) {
          return '<button type="button" data-act="slot" data-m="' + m + '" aria-pressed="' + (b.slotMinutes === m) + '">' + m + " min</button>";
        }).join("") + "</div></div>" +
        frow("Last booking time", P.field("time", b.lastSlot, { cls: "end", step: 15, title: "Last booking time", attrs: ' id="{id}" data-bind="booking.lastSlot"' })) +
        frow("Largest party online", '<input class="inp-r" id="{id}" type="number" min="1" max="30" data-bind="booking.maxGuests" value="' + esc(b.maxGuests) + '">') +
        frow("Book up to (days)", '<input class="inp-r" id="{id}" type="number" min="7" max="365" data-bind="booking.daysAhead" value="' + esc(b.daysAhead) + '">'),
        { foot: "Bigger parties choose the last option on the website and your events team calls them." }) +
      group("Account", '<div class="row"><span class="grow">Password</span><span class="v">Set on the server, in .env</span></div>' +
        '<div class="row tap danger-row" role="button" tabindex="0" data-act="logout">Sign out</div>');
  };

  VIEWS.more = function () {
    var r = function (href, ic, label, ext) {
      return '<a class="row tap" href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ' style="color:inherit;text-decoration:none">' +
        '<span style="color:var(--tint);display:flex">' + icon(ic) + '</span><span class="grow">' + label + '</span><span class="chev"></span></a>';
    };
    return head("More", "") + group("", r("#bar", "bar", "Bar") + r("#hours", "clock", "Hours and closures") + r("#subscribers", "envelope", "Mailing list") + r("#settings", "gear", "Settings")) +
      group("", r("/", "external", "View website", true) + '<div class="row tap danger-row" role="button" tabindex="0" data-act="logout">Sign out</div>');
  };

  /* ---------- Sheets ---------- */
  function openSheet(o) {
    dlg.innerHTML = '<div class="sheet-head"><button type="button" class="btn btn-plain start" data-act="sheet-close">' + (o.left || "Cancel") + "</button>" +
      '<h2 id="sheet-title">' + esc(o.title) + "</h2>" +
      (o.right ? '<button type="button" class="btn btn-plain end" data-act="' + o.rightAct + '">' + o.right + "</button>" : "<span></span>") +
      '</div><div class="sheet-body">' + o.body + "</div>";
    if (!dlg.open) dlg.showModal();
    var first = $(".sheet-body input, .sheet-body textarea", dlg);
    if (o.focus && first) first.focus();
  }
  function closeSheet() { P.close(); if (dlg.open) dlg.close(); }
  dlg.addEventListener("close", function () { sheetCtx = null; P.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) closeSheet(); });

  function detailsForm(b, isNew) {
    var opt = function (list, cur) { return list.map(function (v) { return "<option" + (v === cur ? " selected" : "") + ' value="' + esc(v) + '">' + esc(v || "None") + "</option>"; }).join(""); };
    return group("Details",
      frow("Date", P.field("date", b.date, { cls: "end", title: "Date", attrs: ' id="bk-date"' })) +
      frow("Time", P.field("time", b.time, { cls: "end", step: 15, title: "Time", attrs: ' id="bk-time"' })) +
      frow("Guests", '<input class="inp-r" id="bk-guests" inputmode="numeric" value="' + esc(b.guests) + '" placeholder="2">') +
      frow("Name", '<input class="inp-r" id="bk-name" value="' + esc(b.name) + '" maxlength="80" placeholder="Required">') +
      frow("Phone", '<input class="inp-r" id="bk-phone" type="tel" value="' + esc(b.phone) + '" maxlength="25" placeholder="Required">') +
      frow("Email", '<input class="inp-r" id="bk-email" type="email" value="' + esc(b.email || "") + '" maxlength="120" placeholder="Optional">') +
      frow("Occasion", '<select class="inp-r" id="bk-occasion">' + opt(OCCASIONS, b.occasion || "") + "</select>") +
      frow("Guest notes", '<textarea class="inp-r" id="bk-notes" maxlength="500" rows="2">' + esc(b.notes || "") + "</textarea>")) +
      group("For the team",
        frow("Table", '<input class="inp-r" id="bk-table" value="' + esc(b.table || "") + '" maxlength="20" placeholder="For example 12">') +
        frow("Staff note", '<textarea class="inp-r" id="bk-staff" maxlength="300" rows="2">' + esc(b.staffNote || "") + "</textarea>") +
        (isNew ? frow("Came in by", '<select class="inp-r" id="bk-source">' + opt(SOURCES, "Phone") + "</select>") : ""));
  }
  function readDetails() {
    var v = function (id) { var el = $("#" + id, dlg); return el ? el.value.trim() : undefined; };
    var out = { date: v("bk-date"), time: v("bk-time"), guests: v("bk-guests"), name: v("bk-name"), phone: v("bk-phone"), email: v("bk-email"),
      occasion: v("bk-occasion"), notes: v("bk-notes"), table: v("bk-table"), staffNote: v("bk-staff") };
    if ($("#bk-source", dlg)) out.source = v("bk-source");
    return out;
  }

  function openBooking(id) {
    var b = bookings.find(function (x) { return x.id === id; });
    if (!b) return;
    sheetCtx = { kind: "booking", id: id };
    openSheet({
      title: "Booking", left: "Close", right: "Save", rightAct: "bk-save",
      body: '<div class="sheet-hero"><h3>' + esc(b.name) + "</h3><p>" + esc(when(b)) + ", " + esc(party(b)) + "</p>" + pill(b.status) + "</div>" +
        '<div class="quick"><a href="tel:' + esc(String(b.phone).replace(/[^\d+]/g, "")) + '">' + icon("phone") + "Call</a>" +
        '<a href="' + esc(waLink(b, b.status === "pending" ? "confirm" : "note")) + '" target="_blank" rel="noopener">' + icon("message") + "WhatsApp</a>" +
        (b.email ? '<a href="mailto:' + esc(b.email) + '">' + icon("envelope") + "Email</a>" : '<button type="button" disabled>' + icon("envelope") + "No email</button>") + "</div>" +
        group("Status", '<div class="status-grid">' + STATUS_ORDER.map(function (s) {
          return '<button type="button" data-act="bk-status" data-s="' + s + '" aria-pressed="' + (b.status === s) + '">' + LABEL[s] + "</button>";
        }).join("") + "</div>") +
        detailsForm(b, false) +
        group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="bk-delete">Delete booking</div>') +
        '<p class="group-f">Received ' + esc(fmtStamp(b.createdAt)) + " from " + esc(b.source || "the website") + ".</p>"
    });
  }
  function newBooking() {
    var sd = H.serviceDay(C, nowV());
    sheetCtx = { kind: "new-booking" };
    openSheet({ title: "New booking", right: "Add", rightAct: "bk-create", focus: false,
      body: detailsForm({ date: sd.date, time: "19:00", guests: "2", name: "", phone: "" }, true) });
    setTimeout(function () { var n = $("#bk-name", dlg); if (n) n.focus(); }, 60);
  }

  function setStatus(id, status) {
    return api("PATCH", "/api/admin/bookings/" + encodeURIComponent(id), { status: status }).then(function (b) {
      bookings = bookings.map(function (x) { return x.id === b.id ? b : x; });
      if (status === "confirmed") toast("Confirmed " + b.name + ".", false, { label: "Message on WhatsApp", href: waLink(b, "confirm"), external: true });
      else if (status === "declined") toast("Declined.", false, { label: "Let them know", href: waLink(b, "decline"), external: true });
      else toast("Marked " + LABEL[status].toLowerCase() + ".");
      return b;
    });
  }

  function openItem(r, isNew) {
    var arr = itemsOf(r);
    var it = isNew ? { name: "", desc: "", price: 0, tags: [], fav: false, soldOut: false } : clone(arr[r.ii]);
    it.tags = it.tags || [];
    sheetCtx = { kind: "item", r: r, isNew: isNew, draft: it };
    var noun = r.sec === "bar" ? "drink" : "dish";
    openSheet({
      title: isNew ? "New " + noun : "Edit " + noun, right: "Done", rightAct: "item-done", focus: isNew,
      body: group("",
        frow("Name", '<input class="inp-r" id="it-name" value="' + esc(it.name) + '" maxlength="80" placeholder="Required">') +
        frow("Price (JMD)", '<input class="inp-r" id="it-price" inputmode="numeric" value="' + esc(it.price || "") + '" placeholder="0">') +
        frow("Description", '<textarea class="inp-r" id="it-desc" maxlength="240" rows="2" placeholder="Optional">' + esc(it.desc) + "</textarea>")) +
        group("Dietary", '<div class="row"><div class="chips">' + TAGS.map(function (t) {
          return '<button type="button" class="chip" data-act="it-tag" data-t="' + t[0] + '" aria-pressed="' + (it.tags.indexOf(t[0]) !== -1) + '">' + t[1] + "</button>";
        }).join("") + "</div></div>") +
        group("", switchRow("House favourite", "it-fav", it.fav, "Marked with an orange dot") + switchRow("Available today", "it-avail", !it.soldOut, "Switch off when it runs out") +
          (r.sec === "bar" && r.list !== "cocktails" ? switchRow("Show as a starting price", "it-from", !!it.from, "Shows “from” before the price") : "")) +
        (isNew ? "" : group("Order", '<div class="row"><span class="grow">Move in the list</span><button class="btn btn-sm" type="button" data-act="it-move" data-d="-1">' + icon("up") + 'Up</button><button class="btn btn-sm" type="button" data-act="it-move" data-d="1">' + icon("down") + "Down</button></div>") +
          group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="it-delete">Delete ' + noun + "</div>"))
    });
  }

  function openSpecial(d) {
    var sp = clone(C.week[d] || {});
    sheetCtx = { kind: "special", d: d };
    var off = sp.offSeason;
    var outMonths = off ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(function (m) { return (sp.season || []).indexOf(m) === -1; })
      .map(function (m) { return new Date(Date.UTC(2026, m - 1, 1)).toLocaleString("en-GB", { month: "long", timeZone: "UTC" }); }) : [];
    openSheet({
      title: H.DAYS[d], right: "Done", rightAct: "special-done",
      body: group("Special",
        frow("Dish", '<input class="inp-r" id="sp-dish" value="' + esc(sp.dish) + '" maxlength="80">') +
        frow("Price (JMD)", '<input class="inp-r" id="sp-price" inputmode="numeric" value="' + esc(sp.price || "") + '">') +
        frow("Description", '<textarea class="inp-r" id="sp-desc" maxlength="240" rows="3">' + esc(sp.desc) + "</textarea>") +
        frow("After dark", '<input class="inp-r" id="sp-night" value="' + esc(sp.night) + '" maxlength="120" placeholder="Live music, DJ, quiz">')) +
        group("Photo", photoPicker("sp-photo", sp.photo), { foot: "Shown at the top of the night’s card on the website." }) +
        (off ? group("Out of season", frow("Dish", '<input class="inp-r" id="sp-off-dish" value="' + esc(off.dish) + '" maxlength="80">') +
          frow("Price (JMD)", '<input class="inp-r" id="sp-off-price" inputmode="numeric" value="' + esc(off.price || "") + '">') +
          frow("Description", '<textarea class="inp-r" id="sp-off-desc" maxlength="240" rows="3">' + esc(off.desc) + "</textarea>") +
          photoPicker("sp-off-photo", off.photo),
          { foot: "Shown instead in " + outMonths.join(", ") + "." }) : "")
    });
    // Bring the chosen photo into view in each picker.
    $$(".photo-pick", dlg).forEach(function (row) {
      var on = $("input:checked", row);
      if (on) row.scrollLeft = Math.max(0, on.parentNode.offsetLeft - 16); // .row is the offset parent
    });
  }

  function openAddSection() {
    sheetCtx = { kind: "section" };
    openSheet({ title: "New section", right: "Add", rightAct: "section-done", focus: true,
      body: group("", frow("Name", '<input class="inp-r" id="sec-name" maxlength="40" placeholder="For example Brunch">')) });
  }

  /* ---------- Actions ---------- */
  var num = function (s) { var n = parseInt(String(s || "").replace(/[^\d]/g, ""), 10); return isNaN(n) ? 0 : n; };

  var ACTIONS = {
    logout: function () { api("POST", "/api/admin/logout").then(function () { location.hash = ""; location.reload(); }); },
    "sheet-close": closeSheet,
    "new-booking": newBooking,
    "open-booking": function (el) { openBooking(el.getAttribute("data-id")); },
    confirm: function (el) { setStatus(el.getAttribute("data-id"), "confirmed").then(function () { render(); }).catch(function (e) { toast(e.message, true); }); },
    decline: function (el) { setStatus(el.getAttribute("data-id"), "declined").then(function () { render(); }).catch(function (e) { toast(e.message, true); }); },
    "bk-status": function (el) {
      var id = sheetCtx && sheetCtx.id, s = el.getAttribute("data-s");
      setStatus(id, s).then(function () { openBooking(id); render(); }).catch(function (e) { toast(e.message, true); });
    },
    "bk-save": function () {
      var id = sheetCtx.id;
      api("PATCH", "/api/admin/bookings/" + encodeURIComponent(id), readDetails()).then(function (b) {
        bookings = bookings.map(function (x) { return x.id === b.id ? b : x; }).sort(function (a, c) { return (a.date + a.time).localeCompare(c.date + c.time); });
        closeSheet(); render(); toast("Booking saved.");
      }).catch(function (e) { toast(e.message, true); });
    },
    "bk-create": function () {
      api("POST", "/api/admin/bookings", Object.assign(readDetails(), { status: "confirmed" })).then(function (b) {
        bookings.push(b);
        bookings.sort(function (a, c) { return (a.date + a.time).localeCompare(c.date + c.time); });
        closeSheet(); render(); toast("Added " + b.name + ", " + when(b) + ".");
      }).catch(function (e) { toast(e.message, true); });
    },
    "bk-delete": function () {
      if (!window.confirm("Delete this booking? This can’t be undone.")) return;
      var id = sheetCtx.id;
      api("DELETE", "/api/admin/bookings/" + encodeURIComponent(id)).then(function () {
        bookings = bookings.filter(function (x) { return x.id !== id; });
        closeSheet(); render(); toast("Booking deleted.");
      }).catch(function (e) { toast(e.message, true); });
    },
    "bk-filter": function (el) { ui.bkFilter = el.getAttribute("data-f"); render(); },

    "menu-cat": function (el) { ui.menuCat = +el.getAttribute("data-i"); render(); },
    "menu-add-cat": openAddSection,
    "section-done": function () {
      var name = $("#sec-name", dlg).value.trim();
      if (!name) return toast("Give the section a name.", true);
      C.menu.push({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36), title: name, note: "", items: [] });
      ui.menuCat = C.menu.length - 1;
      save("menu"); closeSheet(); render();
    },
    "menu-del-cat": function () {
      var cat = C.menu[ui.menuCat];
      if (!window.confirm("Delete “" + cat.title + "” and its " + cat.items.length + " dishes? This can’t be undone.")) return;
      C.menu.splice(ui.menuCat, 1); ui.menuCat = 0;
      save("menu"); render(); toast("Section deleted.");
    },
    "bar-list": function (el) { ui.barList = el.getAttribute("data-l"); render(); },
    "item-add": function () { openItem(view === "bar" ? { sec: "bar", list: ui.barList, ii: -1 } : { sec: "menu", ci: ui.menuCat, ii: -1 }, true); },
    "item-edit": function (el) { openItem(parseRef(el.getAttribute("data-ref")), false); },
    "it-tag": function (el) { el.setAttribute("aria-pressed", el.getAttribute("aria-pressed") !== "true"); },
    "item-done": function () {
      var ctx = sheetCtx, it = ctx.draft;
      it.name = $("#it-name", dlg).value.trim();
      if (!it.name) { $("#it-name", dlg).focus(); return toast("Add a name first.", true); }
      it.price = num($("#it-price", dlg).value);
      it.desc = $("#it-desc", dlg).value.trim();
      it.tags = $$('[data-act="it-tag"][aria-pressed="true"]', dlg).map(function (b) { return b.getAttribute("data-t"); });
      it.fav = $("#it-fav", dlg).checked;
      it.soldOut = !$("#it-avail", dlg).checked;
      if ($("#it-from", dlg)) { if ($("#it-from", dlg).checked) it.from = true; else delete it.from; }
      var arr = itemsOf(ctx.r);
      if (ctx.isNew) arr.push(it); else arr[ctx.r.ii] = it;
      save(ctx.r.sec); closeSheet(); render();
      toast(ctx.isNew ? "Added " + it.name + "." : "Saved " + it.name + ".");
    },
    "it-move": function (el) {
      var ctx = sheetCtx, arr = itemsOf(ctx.r), i = ctx.r.ii, j = i + Number(el.getAttribute("data-d"));
      if (j < 0 || j >= arr.length) return;
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t; ctx.r.ii = j;
      save(ctx.r.sec); render(); toast("Moved " + (j < i ? "up." : "down."));
    },
    "it-delete": function () {
      var ctx = sheetCtx, arr = itemsOf(ctx.r), it = arr[ctx.r.ii];
      if (!window.confirm("Delete " + it.name + "?")) return;
      arr.splice(ctx.r.ii, 1);
      save(ctx.r.sec); closeSheet(); render(); toast("Deleted " + it.name + ".");
    },
    "edit-special": function (el) { openSpecial(+el.getAttribute("data-day")); },
    "special-done": function () {
      var d = sheetCtx.d, sp = C.week[d] = C.week[d] || {};
      var pick = function (n) { var r = $('input[name="' + n + '"]:checked', dlg); return r ? r.value : ""; };
      sp.dish = $("#sp-dish", dlg).value.trim();
      sp.photo = pick("sp-photo");
      sp.price = num($("#sp-price", dlg).value);
      sp.desc = $("#sp-desc", dlg).value.trim();
      sp.night = $("#sp-night", dlg).value.trim();
      if (sp.offSeason && $("#sp-off-dish", dlg)) {
        sp.offSeason = { dish: $("#sp-off-dish", dlg).value.trim(), price: num($("#sp-off-price", dlg).value), desc: $("#sp-off-desc", dlg).value.trim(), photo: pick("sp-off-photo") };
      }
      save("week"); closeSheet(); render(); toast(H.DAYS[d] + "’s special saved.");
    },
    "golden-day": function (el) {
      var d = +el.getAttribute("data-d"), days = C.goldenHour.days, i = days.indexOf(d);
      if (i === -1) days.push(d); else days.splice(i, 1);
      el.setAttribute("aria-pressed", i === -1);
      save("goldenHour");
    },
    "closed-add": function () {
      var d = $("#cd-date").value, note = $("#cd-note").value.trim();
      if (!d) return toast("Pick a date first.", true);
      if (C.closedDates.some(function (c) { return c.date === d; })) return toast("That date is already closed.", true);
      C.closedDates.push({ date: d, note: note });
      C.closedDates.sort(function (a, b) { return a.date.localeCompare(b.date); });
      save("closedDates"); render(); toast("Closed on " + H.longDate(d) + ".");
    },
    "closed-del": function (el) {
      var d = el.getAttribute("data-date");
      C.closedDates = C.closedDates.filter(function (c) { return c.date !== d; });
      save("closedDates"); render();
    },
    "sub-del": function (el) {
      var em = el.getAttribute("data-email");
      if (!window.confirm("Remove " + em + " from the mailing list?")) return;
      api("DELETE", "/api/admin/subscribers/" + encodeURIComponent(em)).then(function () {
        subs = subs.filter(function (s) { return s.email !== em; }); render(); toast("Removed.");
      }).catch(function (e) { toast(e.message, true); });
    },
    "copy-emails": function () {
      var text = subs.map(function (s) { return s.email; }).join(", ");
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast("Copied " + subs.length + " email addresses."); })
        .catch(function () { window.prompt("Copy these addresses:", text); });
    },
    "social-add": function () { C.contact.social.push({ label: "", url: "https://" }); render(); },
    "social-del": function (el) { C.contact.social.splice(+el.getAttribute("data-i"), 1); save("contact"); render(); },
    slot: function (el) { C.booking.slotMinutes = +el.getAttribute("data-m"); save("booking"); render(); },
    "festive-mode": function (el) { C.festive.mode = el.getAttribute("data-m"); save("festive"); render(); },
    "festive-add": function () { C.festive.dates.push({ date: "", title: "", text: "" }); render(); },
    "festive-del": function (el) { C.festive.dates.splice(+el.getAttribute("data-i"), 1); save("festive"); render(); }
  };

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el || el.tagName === "INPUT") return;
    var fn = ACTIONS[el.getAttribute("data-act")];
    if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('[role="button"][data-act]')) {
      e.preventDefault(); e.target.click();
    }
  });

  // Switches and inline fields.
  document.addEventListener("change", function (e) {
    var el = e.target, act = el.getAttribute("data-act");
    if (act === "avail") {
      var r = parseRef(el.getAttribute("data-ref")), it = itemsOf(r)[r.ii];
      it.soldOut = !el.checked;
      save(r.sec);
      toast(it.soldOut ? it.name + " is sold out on the website." : it.name + " is back on.");
      var row = el.closest(".row");
      if (view === "tonight") setTimeout(render, 350);
      else if (row) { row.classList.toggle("off", it.soldOut); $(".v", row).textContent = priceText(it); }
    }
    if (act === "day-open") {
      var d = +el.getAttribute("data-d");
      if (el.checked) C.hours[d] = lastHours[d] || { open: "12:00", close: "23:00", kitchen: "22:00" };
      else { lastHours[d] = C.hours[d]; C.hours[d] = null; }
      save("hours"); setTimeout(render, 250);
    }
  });
  document.addEventListener("input", function (e) {
    var el = e.target, bind = el.getAttribute && el.getAttribute("data-bind");
    if (el.id === "bk-search") { ui.bkSearch = el.value; $("#bk-list").innerHTML = bookingsList(); return; }
    if (!bind) return;
    if (bind === "menu-title") {
      C.menu[ui.menuCat].title = el.value;
      var b = $('[data-act="menu-cat"][aria-pressed="true"]'); if (b) b.textContent = el.value || "Untitled";
      return save("menu");
    }
    if (bind === "menu-note") { C.menu[ui.menuCat].note = el.value; return save("menu"); }
    if (bind === "hours") {
      var hd = +el.getAttribute("data-d"), h = C.hours[hd], hr = el.closest(".hrow");
      if (h && el.value) {
        h[el.getAttribute("data-k")] = el.value; save("hours");
        if (hr) { $(".hsum", hr).innerHTML = daySummary(hd); $(".hbar", hr).outerHTML = dayBar(hd); }
      }
      return;
    }
    if (bind === "festive-date") {
      C.festive.dates[+el.getAttribute("data-i")][el.getAttribute("data-k")] = el.value.trim();
      return save("festive");
    }
    if (bind === "social") {
      C.contact.social[+el.getAttribute("data-i")][el.getAttribute("data-k")] = el.value.trim();
      return save("contact");
    }
    var p = bind.split("."), sec = p[0], key = p[1];
    if (!C[sec]) return;
    C[sec][key] = el.type === "number" ? Number(el.value) : el.value;
    if (sec === "notice") { var pv = $("#notice-preview"); if (pv) pv.textContent = C.notice.text || "No notice is showing on the website."; }
    save(sec);
  });

  /* ---------- New bookings arrive while you work ---------- */
  function startPolling() {
    bookings.forEach(function (b) { if (b.status === "pending") seenPending[b.id] = 1; });
    setInterval(function () {
      if (document.hidden || $("#app").hidden) return;
      api("GET", "/api/admin/bookings").then(function (fresh) {
        var news = fresh.filter(function (b) { return b.status === "pending" && !seenPending[b.id]; });
        news.forEach(function (b) { seenPending[b.id] = 1; });
        bookings = fresh;
        badges();
        if (news.length) {
          toast(news.length === 1 ? "New booking request from " + news[0].name + "." : news.length + " new booking requests.", false, { label: "View", href: "#tonight" });
          var typing = P.isOpen() || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
          if ((view === "tonight" || view === "bookings") && !dlg.open && !typing) render();
        }
      }).catch(function () {});
    }, 30000);
  }

  /* ---------- Start ---------- */
  api("GET", "/api/admin/me").then(function (me) {
    if (!me.signedIn) return showLogin();
    return loadAll().then(showApp);
  }).catch(function (e) {
    showLogin();
    $("#login-err").textContent = e.message;
  }).then(function () { $("#boot").hidden = true; });
})();
