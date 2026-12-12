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
    bag: '<path d="M5.5 8h13l-1 12.5h-11L5.5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    party: '<path d="M4 20 9 7l8 8-13 5Z"/><path d="M14 4.5c.5 1.5 0 2.5-1 3M19.5 10c-1.5-.5-2.5 0-3 1M17 3.5v1.5M20.5 6.5H19"/>',
    down: '<path d="m6 9 6 6 6-6"/>'
  };
  var icon = function (n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || "") + "</svg>"; };

  var NAV = [
    { id: "tonight", label: "Tonight", icon: "moon" },
    { id: "bookings", label: "Bookings", icon: "calendar", badge: "bookings" },
    { id: "orders", label: "Orders", icon: "bag", badge: "orders" },
    { id: "requests", label: "Event requests", icon: "party", badge: "requests" },
    { id: "menu", label: "Menu", icon: "menu", sep: true },
    { id: "plates", label: "Plates", icon: "star" },
    { id: "bar", label: "Bar", icon: "bar" },
    { id: "hours", label: "Hours", icon: "clock", sep: true },
    { id: "subscribers", label: "Mailing list", icon: "envelope" },
    { id: "settings", label: "Settings", icon: "gear" }
  ];
  var TABS = [
    { id: "tonight", label: "Tonight", icon: "moon" },
    { id: "bookings", label: "Bookings", icon: "calendar", badge: "bookings" },
    { id: "orders", label: "Orders", icon: "bag", badge: "orders" },
    { id: "menu", label: "Menu", icon: "menu" },
    { id: "more", label: "More", icon: "more", badge: "requests" }
  ];
  var MORE = ["plates", "requests", "bar", "hours", "subscribers", "settings", "more"];
  var TAGS = [["V", "Vegetarian"], ["VG", "Vegan"], ["GF", "Gluten-free"], ["H", "Scotch bonnet"]];
  var LABEL = { pending: "Waiting", confirmed: "Confirmed", seated: "Seated", "no-show": "No-show", declined: "Declined", cancelled: "Cancelled" };
  var STATUS_ORDER = ["pending", "confirmed", "seated", "no-show", "declined", "cancelled"];
  // Orders from the website, and requests for private events.
  var OLABEL = { "new": "New", confirmed: "Confirmed", ready: "Ready", collected: "Collected", cancelled: "Cancelled" };
  var O_ORDER = ["new", "confirmed", "ready", "collected", "cancelled"];
  var RLABEL = { "new": "New", contacted: "Contacted", booked: "Booked", declined: "Declined" };
  var R_ORDER = ["new", "contacted", "booked", "declined"];
  var OCCASIONS = ["", "Birthday", "Anniversary", "Date night", "Business", "Private event"];
  var SOURCES = ["Phone", "WhatsApp", "Walk-in", "Email", "Website"];
  // The Menu and Bar screens: both are sections of items.
  var LISTS = {
    menu: { title: "Menu", one: "dish", many: "dishes", empty: "Your menu is empty.", intro: "Tap a dish to edit it. Switch it off when it runs out and the website shows it as sold out.", eg: "Brunch", note: "A line under the section, optional" },
    bar: { title: "Bar", one: "drink", many: "drinks", empty: "Your bar list is empty.", intro: "Tap a drink to edit it. Each one shows with the same photo as on the website. Switch it off when it runs out and the website shows it as sold out.", eg: "Wine", note: "Beside the name, such as per shot" }
  };

  /* ---------- State ---------- */
  var C = null, bookings = [], orders = [], reqs = [], subs = [], view = "tonight", sheetCtx = null;
  var ui = { bkFilter: "upcoming", bkSearch: "", ordFilter: "upcoming", cat: { menu: 0, bar: 0 } };
  var seenPending = {}, seenOrders = {}, seenReqs = {};
  var alertsOn = false; // whether the server sends each order to the orders WhatsApp
  var lastHours = {}; // so switching a day off and on again brings its times back
  var dlg = $("#sheet");

  function normalise(c) {
    c.menu = c.menu || [];
    c.bar = Array.isArray(c.bar) ? c.bar : [];
    c.plates = Array.isArray(c.plates) ? c.plates : [];
    c.hours = c.hours && c.hours.length === 7 ? c.hours : [null, null, null, null, null, null, null];
    c.closedDates = c.closedDates || [];
    c.notice = c.notice || { text: "", until: "" };
    c.contact = c.contact || {};
    c.contact.social = c.contact.social || [];
    c.booking = c.booking || { slotMinutes: 30, lastSlot: "22:00", maxGuests: 10, daysAhead: 60 };
    if (c.booking.leadDays == null) c.booking.leadDays = 1;
    c.order = c.order || {};
    c.order.whatsapp = c.order.whatsapp || "";
    c.festive = c.festive || { mode: "auto" };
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
    return Promise.all([api("GET", "/api/admin/content"), api("GET", "/api/admin/bookings"), api("GET", "/api/admin/subscribers"),
      api("GET", "/api/admin/orders"), api("GET", "/api/admin/event-requests"), api("GET", "/api/admin/me").catch(function () { return {}; })])
      .then(function (r) { C = normalise(r[0]); bookings = r[1]; subs = r[2]; orders = r[3]; reqs = r[4]; alertsOn = !!r[5].whatsappAlerts; });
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
        (n.badge ? '<span class="count" data-badge="' + n.badge + '" hidden></span>' : "") + "</a>";
    }).join("");
    $("#sb-foot").innerHTML =
      '<a class="sb-item" href="/" target="_blank" rel="noopener">' + icon("external") + "<span>View website</span></a>" +
      '<button class="sb-item" type="button" data-act="logout">' + icon("signout") + "<span>Sign out</span></button>";
    $("#tabbar").innerHTML = TABS.map(function (n) {
      return '<a href="#' + n.id + '" data-nav="' + n.id + '">' + icon(n.icon) + "<span>" + n.label + "</span>" +
        (n.badge ? '<span class="count" data-badge="' + n.badge + '" hidden></span>' : "") + "</a>";
    }).join("");
  }

  /* ---------- The lights across the top, as on the website ---------- */
  // Warm white all year; red, white and green while the Christmas lights are on.
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  var f1 = function (n) { return n.toFixed(1); };
  var lightsW = 0, lightsXmas = null;
  function hangLights() {
    var el = $("#lights");
    if (!el || !C) return;
    var W = el.clientWidth, xmas = false;
    try { xmas = H.festiveOn(C, nowV()); } catch (e) { xmas = false; }
    if (!W || (Math.abs(W - lightsW) < 2 && xmas === lightsXmas)) return;
    lightsW = W; lightsXmas = xmas;
    var rnd = seeded(31), swags = Math.max(2, Math.round(W / 460)), span = W / swags;
    var sag = Math.min(26, span * 0.1), cols = xmas ? ["r", "w", "g", "w"] : ["w"];
    var wire = "", bulbs = "", k = 0;
    for (var sg = 0; sg < swags; sg++) {
      var x0 = sg * span, x1 = x0 + span, y0 = -2, cx = x0 + span / 2, cy = y0 + 2 * sag;
      wire += "M" + f1(x0) + " " + y0 + "Q" + f1(cx) + " " + f1(cy) + " " + f1(x1) + " " + y0;
      var n = Math.max(4, Math.round(span / 52));
      for (var i = 0; i < n; i++) {
        var t = (i + 0.5) / n, u = 1 - t;
        var x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y0;
        var c = cols[k % cols.length];
        bulbs += '<rect class="sock" x="' + f1(x - 2.2) + '" y="' + f1(y - 1) + '" width="4.4" height="5.5" rx="1"/>' +
          '<g class="b c-' + c + '" style="--dl:' + (k * 55) + "ms;--tw:" + (2.4 + rnd() * 3.2).toFixed(2) + "s;--td:" + (rnd() * 2.5).toFixed(2) + 's">' +
          '<circle class="glow" cx="' + f1(x) + '" cy="' + f1(y + 10) + '" r="17" fill="url(#lt-' + c + ')"/>' +
          '<ellipse class="glass" cx="' + f1(x) + '" cy="' + f1(y + 10) + '" rx="3.6" ry="4.8"/></g>';
        k++;
      }
    }
    var grad = function (c, col) {
      return '<radialGradient id="lt-' + c + '"><stop offset="0" stop-color="' + col + '" stop-opacity=".6"/><stop offset=".35" stop-color="' + col + '" stop-opacity=".22"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>';
    };
    el.innerHTML = '<svg viewBox="0 0 ' + f1(W) + " " + f1(sag + 34) + '" height="' + f1(sag + 34) + '" aria-hidden="true" focusable="false"><defs>' +
      grad("w", "#FFB65C") + grad("r", "#FF3B30") + grad("g", "#30D158") + '</defs><path class="wire" d="' + wire + '"/>' + bulbs + "</svg>";
    el.classList.add("on");
  }
  var lightsQ = false;
  window.addEventListener("resize", function () {
    if (lightsQ) return; lightsQ = true;
    setTimeout(function () { lightsQ = false; hangLights(); }, 150);
  });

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
    hangLights();
  }
  // Waiting on the team: booking requests, new orders and new event requests.
  function counts() {
    var today = nowV().date;
    return {
      bookings: pendingList().length,
      orders: orders.filter(function (o) { return o.status === "new" && o.date >= today; }).length,
      requests: reqs.filter(function (r) { return r.status === "new"; }).length
    };
  }
  function badges() {
    var c = counts(), all = c.bookings + c.orders + c.requests;
    $$("[data-badge]").forEach(function (b) { var n = c[b.getAttribute("data-badge")] || 0; b.textContent = n; b.hidden = !n; });
    document.title = (all ? "(" + all + ") " : "") + "StreetLight Dashboard";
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
  /* ---------- Photos: dishes from public/assets/img/<name>-800.webp, drinks from assets/img/drinks ---------- */
  var IMG = "/assets/img/";
  var PHOTOS = [
    ["grilled-lobster", "Grilled lobster"], ["lobster-platter", "Lobster platter"], ["lobster-three-ways", "Lobster, three ways"],
    ["lobster-box", "Lobster and mash"], ["lobster-grill", "Lobster on the grill"], ["seafood-boil", "Seafood boil"],
    ["seafood-boil-close", "Seafood boil, close"], ["seafood-bowls", "Seafood bowls"], ["escovitch-pair", "Escovitch fish"],
    ["escovitch-fish", "Escovitch fish, single"], ["steam-fish-pot", "Steam fish"], ["steam-fish", "Steam fish and crackers"],
    ["curry-shrimp", "Curry shrimp and roti"], ["shrimp-bowls", "Curry shrimp bowls"], ["tripe-beans", "Tripe and beans"],
    ["fry-chicken", "Fry chicken"]
  ];
  var thumb = function (p) {
    return p ? '<img class="thumb" src="' + IMG + esc(p) + '-800.webp" alt="" loading="lazy" decoding="async">' : '<span class="thumb none"></span>';
  };
  // The same round photo beside each drink as on the website (js/drinks.js matches it by name).
  function drinkThumb(cat, it) {
    var D = window.SLDrinks, f = D ? D.file(cat && cat.id, it.name) : "";
    return f ? '<img class="dk" src="' + IMG + "drinks/" + esc(f) + '.webp" alt="" width="160" height="160" loading="lazy" decoding="async">'
      : '<span class="dk dk-none">' + (D ? D.drawing(it.name) : "") + "</span>";
  }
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
  // An item's place: "menu.0.3" is the fourth dish in the first menu section.
  function refStr(r) { return r.sec + "." + r.ci + "." + r.ii; }
  function parseRef(s) {
    var p = String(s).split(".");
    return { sec: p[0] === "bar" ? "bar" : "menu", ci: +p[1], ii: +p[2] };
  }
  function itemsOf(r) { return C[r.sec][r.ci].items; }
  function itemRow(it, r) {
    var tags = (it.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
    return '<div class="row' + (it.soldOut ? " off" : "") + '">' + (r.sec === "bar" ? drinkThumb(C.bar[r.ci], it) : "") +
      '<div class="grow tap" role="button" tabindex="0" data-act="item-edit" data-ref="' + refStr(r) + '"><div class="t">' + esc(it.name) +
      (it.fav ? '<span class="fav" title="House favourite"></span>' : "") + tags + "</div>" + (it.desc ? '<div class="s">' + esc(it.desc) + "</div>" : "") + "</div>" +
      '<span class="v">' + priceText(it) + "</span>" +
      '<span class="switch"><input type="checkbox" data-act="avail" data-ref="' + refStr(r) + '"' + (it.soldOut ? "" : " checked") + ' aria-label="' + esc(it.name) + ' available today"><span></span></span></div>';
  }
  function soldOut() {
    var out = [];
    ["menu", "bar"].forEach(function (sec) {
      C[sec].forEach(function (c, ci) { c.items.forEach(function (it, ii) { if (it.soldOut) out.push({ it: it, where: c.title, r: { sec: sec, ci: ci, ii: ii } }); }); });
    });
    return out;
  }

  /* ---------- Orders and event requests helpers ---------- */
  var tag = function (s, L) { return '<span class="st st-' + esc(s) + '">' + (L[s] || esc(s)) + "</span>"; };
  var platesN = function (n) { return n + (n === 1 ? " plate" : " plates"); };
  // Dine in comes on a plate, take out comes in a box.
  var out = function (o) { return o.how === "take-out"; };
  var howText = function (o) { return o.how === "take-out" ? "Take out" : o.how === "dine-in" ? "Dine in" : ""; };
  var unitsN = function (o, n) { return n + (out(o) ? (n === 1 ? " box" : " boxes") : (n === 1 ? " plate" : " plates")); };
  var splitN = function (list) {
    var pl = 0, bx = 0;
    list.forEach(function (o) { if (out(o)) bx += o.plates; else pl += o.plates; });
    return [pl ? platesN(pl) : "", bx ? bx + (bx === 1 ? " box" : " boxes") : ""].filter(Boolean).join(", ") || platesN(0);
  };
  var oLabels = function (o) { return o.how === "dine-in" ? Object.assign({}, OLABEL, { collected: "Served" }) : OLABEL; };
  var itemsText = function (o) { return (o.items || []).map(function (i) { return i.plates + " × " + i.dish; }).join(", "); };
  var liveOrder = function (o) { return o.status !== "cancelled"; };
  var orderWhen = function (o) { return H.longDate(o.date) + " at " + clock(o.time); };
  function orderRow(o, withDate) {
    return '<div class="row tap" role="button" tabindex="0" data-act="open-order" data-id="' + esc(o.id) + '">' +
      '<div class="time">' + clock(o.time) + (withDate ? "<small>" + esc(shortDate(o.date)) + "</small>" : "") + "</div>" +
      '<div class="grow"><div class="t">' + esc(o.name) + ' <span class="muted">' + (howText(o) ? howText(o) + ", " : "") + unitsN(o, o.plates) + '</span></div><div class="s">' + esc(itemsText(o)) + "</div></div>" +
      tag(o.status, oLabels(o)) + '<span class="chev"></span></div>';
  }
  function waOrder(o, kind) {
    var first = String(o.name || "").split(/\s+/)[0], name = (C && C.name) || "StreetLight Bar & Grill";
    var text = kind === "confirm" ? "Hi " + first + ", it’s " + name + ". Your order of " + itemsText(o) + (out(o) ? " to take out is confirmed for pick-up on " + orderWhen(o) + "." : " is confirmed for " + orderWhen(o) + ". It’ll be ready when you arrive.")
      : kind === "ready" ? "Hi " + first + ", it’s " + name + ". Your order is ready" + (out(o) ? " to pick up." : ". See you soon.")
        : "Hi " + first + ", it’s " + name + " about your order for " + orderWhen(o) + ".";
    return "https://wa.me/" + waNumber(o.phone) + "?text=" + encodeURIComponent(text);
  }
  var reqWhat = function (r) { return r.type + ", " + r.guests + (r.guests === 1 ? " guest" : " guests"); };
  function reqRow(r) {
    return '<div class="row tap" role="button" tabindex="0" data-act="open-request" data-id="' + esc(r.id) + '">' +
      '<div class="grow"><div class="t">' + esc(r.name) + ' <span class="muted">' + esc(reqWhat(r)) + '</span></div>' +
      '<div class="s">' + (r.date ? "For " + esc(shortDate(r.date)) : "No date yet") + " · Sent " + esc(fmtStamp(r.createdAt)) + (r.message ? " · " + esc(r.message) : "") + "</div></div>" +
      tag(r.status, RLABEL) + '<span class="chev"></span></div>';
  }
  function waRequest(r) {
    var first = String(r.name || "").split(/\s+/)[0], name = (C && C.name) || "StreetLight Bar & Grill";
    return "https://wa.me/" + waNumber(r.phone) + "?text=" + encodeURIComponent("Hi " + first + ", it’s " + name + " about your " + r.type.toLowerCase() + " request.");
  }
  // The plate a guest sees this month: out of season, its stand-in.
  function plateNow(p) { return p.offSeason && !H.inSeason(p, Number(nowV().date.slice(5, 7))) ? p.offSeason : p; }

  /* ---------- Views ---------- */
  var VIEWS = {};

  VIEWS.tonight = function () {
    var n = nowV(), sd = H.serviceDay(C, n), st = H.status(C, n);
    var tonight = bookings.filter(function (b) { return b.date === sd.date && isActive(b); });
    var pending = pendingList();
    var sold = soldOut();
    var soldPlates = (C.plates || []).map(function (p, i) { return p.soldOut ? i : -1; }).filter(function (i) { return i >= 0; });
    var guests = tonight.reduce(function (a, b) { return a + covers(b); }, 0);
    var todays = orders.filter(function (o) { return o.date === sd.date && liveOrder(o); });
    var newOrders = orders.filter(function (o) { return o.status === "new" && o.date >= sd.date; });
    var cook = {}, cookOrder = [];
    todays.forEach(function (o) { (o.items || []).forEach(function (i) { if (!cook[i.dish]) { cook[i.dish] = 0; cookOrder.push(i.dish); } cook[i.dish] += i.plates; }); });
    var platesToday = todays.reduce(function (a, o) { return a + o.plates; }, 0);
    return head("Tonight", esc(H.longDate(sd.date) + ". " + st.text), '<button class="btn btn-primary" type="button" data-act="new-booking">' + icon("add") + "New booking</button>") +
      '<div class="stats">' + stat("Tables tonight", tonight.length) + stat("Guests expected", guests) + stat("Waiting for a reply", pending.length + newOrders.length, pending.length + newOrders.length > 0) + stat("Dishes ordered today", platesToday) + "</div>" +
      (pending.length ? group("Bookings waiting for a reply", pending.map(pendingRow).join(""), { right: "Oldest first" }) : "") +
      (newOrders.length ? group("New orders", newOrders.map(function (o) { return orderRow(o, true); }).join(""), { right: "Confirm each one with the guest" }) : "") +
      group("Tonight’s tables", tonight.length ? tonight.map(function (b) { return bookingRow(b); }).join("") : empty("No tables booked yet.", "New requests from the website appear here as they arrive.")) +
      group("Today’s orders", todays.length ? todays.map(function (o) { return orderRow(o); }).join("") : empty("No orders for today yet.", "Orders from the website appear here as they arrive."), { right: todays.length ? splitN(todays) : "" }) +
      '<div class="cols">' +
      group("Plates to cook today", cookOrder.length ? cookOrder.map(function (d) {
        return '<div class="row"><div class="grow"><div class="t">' + esc(d) + '</div></div><span class="v">' + cook[d] + "</span></div>";
      }).join("") : empty("Nothing ordered yet.", "")) +
      group("Sold out right now", soldPlates.length + sold.length ? soldPlates.map(function (i) {
        var name = plateNow(C.plates[i]).dish;
        return '<div class="row off"><div class="grow"><div class="t">' + esc(name) + '</div><div class="s">Plates</div></div>' +
          '<span class="switch"><input type="checkbox" data-act="plate-avail" data-i="' + i + '" aria-label="' + esc(name) + ' available"><span></span></span></div>';
      }).join("") + sold.map(function (s) {
        return '<div class="row off"><div class="grow"><div class="t">' + esc(s.it.name) + '</div><div class="s">' + esc(s.where) + "</div></div>" +
          '<span class="switch"><input type="checkbox" data-act="avail" data-ref="' + refStr(s.r) + '" aria-label="' + esc(s.it.name) + ' available today"><span></span></span></div>';
      }).join("") : empty("Everything is available.", "Switch a dish off in Plates, Menu or Bar when it runs out.")) +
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

  // The section tabs, the items in the chosen section, and the section's name and note.
  function sectionsView(sec, extra) {
    var L = LISTS[sec], cats = C[sec], link = '<a class="btn" href="/#' + sec + '" target="_blank" rel="noopener">' + icon("external") + "View on website</a>";
    if (!cats.length) {
      return head(L.title, "", saveState() + link) + group("", empty(L.empty, "") + addRow("Add a section", "add-cat")) + (extra || "");
    }
    var ci = ui.cat[sec] = Math.min(ui.cat[sec], cats.length - 1);
    var cat = cats[ci], n = cat.items.length;
    return head(L.title, L.intro, saveState() + link) +
      '<div class="toolbar"><div class="seg" role="group" aria-label="' + L.title + ' section">' + cats.map(function (c, i) {
        return '<button type="button" data-act="cat" data-i="' + i + '" aria-pressed="' + (i === ci) + '">' + esc(c.title) + "</button>";
      }).join("") + '</div><button class="btn btn-sm" type="button" data-act="add-cat">' + icon("add") + "Section</button></div>" +
      group(n + " " + (n === 1 ? L.one : L.many), cat.items.map(function (it, ii) { return itemRow(it, { sec: sec, ci: ci, ii: ii }); }).join("") +
        addRow("Add a " + L.one, "item-add"), { right: "Available today" }) +
      group("Section", frow("Name", '<input class="inp-r" id="{id}" data-bind="cat-title" value="' + esc(cat.title) + '" maxlength="40">') +
        frow("Note", '<input class="inp-r" id="{id}" data-bind="cat-note" value="' + esc(cat.note || "") + '" maxlength="200" placeholder="' + L.note + '">')) +
      (extra || "") +
      group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="del-cat">Delete this section</div>');
  }

  VIEWS.menu = function () { return sectionsView("menu"); };

  VIEWS.bar = function () { return sectionsView("bar"); };

  VIEWS.plates = function () {
    return head("Plates", "The plates people can order on the website, served every day. Tap a plate to change it.", saveState() + '<a class="btn" href="/#order" target="_blank" rel="noopener">' + icon("external") + "View on website</a>") +
      group(platesN(C.plates.length), C.plates.map(function (p, i) {
        var cur = plateNow(p);
        return '<div class="row' + (p.soldOut ? " off" : "") + '">' + thumb(cur.photo) +
          '<div class="grow tap" role="button" tabindex="0" data-act="plate-edit" data-i="' + i + '"><div class="t">' + esc(cur.dish) + "</div>" +
          '<div class="s">' + esc(cur !== p ? "Instead of " + p.dish + " until it’s back in season" : p.desc || "") + "</div></div>" +
          '<span class="v">' + (p.soldOut ? "Sold out" : cur.price ? money(cur.price) : "No price") + "</span>" +
          '<span class="switch"><input type="checkbox" data-act="plate-avail" data-i="' + i + '"' + (p.soldOut ? "" : " checked") + ' aria-label="' + esc(cur.dish) + ' available"><span></span></span></div>';
      }).join("") + addRow("Add a plate", "plate-add"),
      { right: "Available", foot: "Switch a plate off when it runs out, and the website shows it as sold out until you switch it back on." });
  };

  VIEWS.orders = function () {
    var today = nowV().date, f = ui.ordFilter, F = { upcoming: "Upcoming", today: "Today", past: "Past" };
    var upcoming = orders.filter(function (o) { return o.date >= today && liveOrder(o); }).length;
    var list = orders.filter(function (o) { return f === "past" ? o.date < today : f === "today" ? o.date === today : o.date >= today; });
    if (f === "past") list = list.slice().reverse();
    var byDate = {}, order = [];
    list.forEach(function (o) { if (!byDate[o.date]) { byDate[o.date] = []; order.push(o.date); } byDate[o.date].push(o); });
    var wa = C.order.whatsapp ? "+" + C.order.whatsapp.replace(/^(1)(\d{3})(\d{3})(\d{4})$/, "$1 ($2) $3-$4") : "";
    return head("Orders", upcoming + " upcoming " + (upcoming === 1 ? "order" : "orders") + ", to eat in or take out. New orders from the website appear here on their own" +
      (wa && alertsOn ? ", and each one is also sent to " + esc(wa) + " on WhatsApp." : ".")) +
      '<div class="toolbar"><div class="seg" role="group" aria-label="Show">' +
      Object.keys(F).map(function (k) { return '<button type="button" data-act="ord-filter" data-f="' + k + '" aria-pressed="' + (f === k) + '">' + F[k] + "</button>"; }).join("") + "</div></div>" +
      (order.length ? order.map(function (d) {
        var live = byDate[d].filter(liveOrder);
        return group(esc(H.longDate(d)) + (d === today ? " (today)" : ""), byDate[d].map(function (o) { return orderRow(o); }).join(""), { right: splitN(live) });
      }).join("") : group("", empty("No orders here yet.", "Orders from the website appear here as they arrive.")));
  };

  VIEWS.requests = function () {
    var open = reqs.filter(function (r) { return r.status === "new" || r.status === "contacted"; }).length;
    return head("Event requests", open + (open === 1 ? " request" : " requests") + " to follow up") +
      group("", reqs.length ? reqs.map(reqRow).join("") : empty("No event requests yet.", "Requests from the website’s events section appear here."),
        { foot: "Newest first. Mark a request contacted once you’ve spoken, then booked or declined." });
  };

  function christmasGroup() {
    var f = C.festive, on = H.festiveOn(C, nowV());
    var M = { auto: "Auto", on: "On", off: "Off" };
    return group("Christmas lights",
      '<div class="row frow"><span class="lbl">Red, white and green</span><div class="seg end" role="group" aria-label="Christmas lights">' +
      Object.keys(M).map(function (m) { return '<button type="button" data-act="festive-mode" data-m="' + m + '" aria-pressed="' + (f.mode === m) + '">' + M[m] + "</button>"; }).join("") + "</div></div>",
      { right: on ? "Showing now" : "Not showing", foot: "The lights across the top of the website are warm white all year. Auto turns them red, white and green from 1 December to 6 January." });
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
    return head("Hours", "Opening times, closures, and an optional notice across the top of the website.", saveState()) +
      group("Every week", axis + [1, 2, 3, 4, 5, 6, 0].map(dayRow).join(""),
        { right: legend, foot: "A closing time earlier than the opening time means after midnight. Online booking stops an hour before the kitchen closes." }) +
      group("Closed dates", C.closedDates.map(function (c) {
        var p = c.date.split("-");
        return '<div class="row' + (c.date < today ? " off" : "") + '"><span class="cal" aria-hidden="true"><span>' + MONTHS[+p[1] - 1] + "</span><b>" + (+p[2]) + "</b></span>" + '<div class="grow"><div class="t">' + esc(H.longDate(c.date)) + (c.date < today ? " (past)" : "") + '</div><div class="s">' + esc(c.note || "No reason given") + "</div></div>" +
          '<button class="btn btn-sm btn-danger" type="button" data-act="closed-del" data-date="' + esc(c.date) + '">Remove</button></div>';
      }).join("") +
        '<div class="row cd-add">' + P.field("date", "", { min: today, title: "Date to close", attrs: ' id="cd-date"' }) + '<input class="inp inp-soft" id="cd-note" placeholder="Reason, for example a public holiday" maxlength="80" aria-label="Reason"><button class="btn btn-sm btn-primary" type="button" data-act="closed-add">Add</button></div>',
        { foot: "Guests can’t book on these dates, and the website shows you as closed." }) +
      group("Notice banner",
        frow("Message", '<input class="inp-r" id="{id}" data-bind="notice.text" value="' + esc(nt.text) + '" maxlength="200" placeholder="Nothing showing">') +
        frow("Show until", P.field("date", nt.until, { cls: "end", clear: true, ph: "No end date", title: "Show until", attrs: ' id="{id}" data-bind="notice.until"' })),
        { foot: '<span class="ribbon-preview" id="notice-preview" style="display:block">' + esc(nt.text || "No notice is showing on the website.") + "</span>" });
  };

  VIEWS.subscribers = function () {
    var n = subs.length;
    return head("Mailing list", n + (n === 1 ? " person gets" : " people get") + " StreetLight’s emails.",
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
    var LEAD = [[0, "Same day"], [1, "A day ahead"], [2, "2 days ahead"]];
    return head("Settings", "Contact details, orders, booking rules and the Christmas lights.", saveState()) +
      group("Address", f("Street", "street", "Optional") + f("Area", "area", "Optional") + f("Country", "country") +
        f("Map link", "mapsUrl", "https://maps.app.goo.gl/…", "url") + f("Map search", "mapsQuery", "Used only without a map link"),
        { foot: "Paste the share link from Google Maps. Get directions on the website opens it at your exact spot." }) +
      group("Contact", f("Phone to dial", "phone", "+18765550142", "tel") + f("Phone as shown", "phoneDisplay", "(876) 555-0142") + f("WhatsApp number", "whatsapp", "18765550142", "tel") +
        f("Email", "email", "", "email") + f("Events email", "eventsEmail", "", "email") + f("Parking", "parking")) +
      group("Orders", frow("WhatsApp for orders", '<input class="inp-r" id="{id}" type="tel" data-bind="order.whatsapp" value="' + esc(C.order.whatsapp) + '" placeholder="18763850648">'),
        { foot: (alertsOn ? "Customers place orders on the website without leaving it. Each new order comes in here, and the server sends it to this number on WhatsApp."
          : "Customers place orders on the website without leaving it, and each new order comes in here. WhatsApp alerts to this number aren’t switched on yet: they need a key on the server (see the README).") +
          " Country code first, digits only." }) +
      group("Social links", c.social.map(function (s, i) {
        return '<div class="row"><input class="inp" data-bind="social" data-i="' + i + '" data-k="label" value="' + esc(s.label) + '" placeholder="Name" aria-label="Link name" style="max-width:140px">' +
          '<input class="inp" data-bind="social" data-i="' + i + '" data-k="url" value="' + esc(s.url) + '" placeholder="https://" aria-label="Link address">' +
          '<button class="btn btn-sm btn-danger" type="button" data-act="social-del" data-i="' + i + '">Remove</button></div>';
      }).join("") + addRow("Add a link", "social-add"), { foot: "Links must start with https://" }) +
      group("Online booking",
        '<div class="row frow"><span class="lbl">Book at least</span><div class="seg end" role="group" aria-label="How far ahead tables are booked">' + LEAD.map(function (l) {
          return '<button type="button" data-act="lead" data-n="' + l[0] + '" aria-pressed="' + (Number(b.leadDays) === l[0]) + '">' + l[1] + "</button>";
        }).join("") + "</div></div>" +
        '<div class="row frow"><span class="lbl">Times every</span><div class="seg end" role="group" aria-label="Booking interval">' + [15, 30, 60].map(function (m) {
          return '<button type="button" data-act="slot" data-m="' + m + '" aria-pressed="' + (b.slotMinutes === m) + '">' + m + " min</button>";
        }).join("") + "</div></div>" +
        frow("Last booking time", P.field("time", b.lastSlot, { cls: "end", step: 15, title: "Last booking time", attrs: ' id="{id}" data-bind="booking.lastSlot"' })) +
        frow("Largest party online", '<input class="inp-r" id="{id}" type="number" min="1" max="30" data-bind="booking.maxGuests" value="' + esc(b.maxGuests) + '">') +
        frow("Book up to (days)", '<input class="inp-r" id="{id}" type="number" min="7" max="365" data-bind="booking.daysAhead" value="' + esc(b.daysAhead) + '">'),
        { foot: "A day ahead means guests can book from tomorrow on; for today they call you. Bigger parties choose the last option on the website, and you call them back to arrange it." }) +
      christmasGroup() +
      group("Account", '<div class="row"><span class="grow">Password</span><span class="v">Set on the server, in .env</span></div>' +
        '<div class="row tap danger-row" role="button" tabindex="0" data-act="logout">Sign out</div>');
  };

  VIEWS.more = function () {
    var r = function (href, ic, label, ext) {
      return '<a class="row tap" href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ' style="color:inherit;text-decoration:none">' +
        '<span style="color:var(--tint);display:flex">' + icon(ic) + '</span><span class="grow">' + label + '</span><span class="chev"></span></a>';
    };
    var nr = counts().requests;
    return head("More", "") + group("", r("#plates", "star", "Plates") + r("#requests", "party", "Event requests" + (nr ? ' <span class="muted">' + nr + " new</span>" : "")) + r("#bar", "bar", "Bar") + r("#hours", "clock", "Hours and closures") + r("#subscribers", "envelope", "Mailing list") + r("#settings", "gear", "Settings")) +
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
    var shot = r.sec === "bar" && !isNew ? '<div class="sheet-hero">' + drinkThumb(C.bar[r.ci], it).replace('class="dk', 'class="dk dk-lg') + "</div>" : "";
    openSheet({
      title: isNew ? "New " + noun : "Edit " + noun, right: "Done", rightAct: "item-done", focus: isNew,
      body: shot + group("",
        frow("Name", '<input class="inp-r" id="it-name" value="' + esc(it.name) + '" maxlength="80" placeholder="Required">') +
        frow("Price (JMD)", '<input class="inp-r" id="it-price" inputmode="numeric" value="' + esc(it.price || "") + '" placeholder="0">') +
        frow("Description", '<textarea class="inp-r" id="it-desc" maxlength="240" rows="2" placeholder="Optional">' + esc(it.desc) + "</textarea>")) +
        group("Dietary", '<div class="row"><div class="chips">' + TAGS.map(function (t) {
          return '<button type="button" class="chip" data-act="it-tag" data-t="' + t[0] + '" aria-pressed="' + (it.tags.indexOf(t[0]) !== -1) + '">' + t[1] + "</button>";
        }).join("") + "</div></div>") +
        group("", switchRow("House favourite", "it-fav", it.fav, "Marked with an orange dot") + switchRow("Available today", "it-avail", !it.soldOut, "Switch off when it runs out") +
          (r.sec === "bar" ? switchRow("Show as a starting price", "it-from", !!it.from, "Shows “from” before the price") : "")) +
        (isNew ? "" : group("Order", '<div class="row"><span class="grow">Move in the list</span><button class="btn btn-sm" type="button" data-act="it-move" data-d="-1">' + icon("up") + 'Up</button><button class="btn btn-sm" type="button" data-act="it-move" data-d="1">' + icon("down") + "Down</button></div>") +
          group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="it-delete">Delete ' + noun + "</div>"))
    });
  }

  function openPlate(i, isNew) {
    var p = isNew ? { dish: "", desc: "", price: 0, photo: "", soldOut: false } : clone(C.plates[i]);
    sheetCtx = { kind: "plate", i: i, isNew: isNew };
    var off = p.offSeason;
    var outMonths = off ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(function (m) { return (p.season || []).indexOf(m) === -1; })
      .map(function (m) { return new Date(Date.UTC(2026, m - 1, 1)).toLocaleString("en-GB", { month: "long", timeZone: "UTC" }); }) : [];
    openSheet({
      title: isNew ? "New plate" : "Edit plate", right: "Done", rightAct: "plate-done", focus: isNew,
      body: group("",
        frow("Dish", '<input class="inp-r" id="pl-dish" value="' + esc(p.dish) + '" maxlength="80" placeholder="Required">') +
        frow("Price a plate (JMD)", '<input class="inp-r" id="pl-price" inputmode="numeric" value="' + esc(p.price || "") + '" placeholder="0">') +
        frow("Description", '<textarea class="inp-r" id="pl-desc" maxlength="240" rows="3" placeholder="Optional">' + esc(p.desc) + "</textarea>")) +
        group("", switchRow("Available", "pl-avail", !p.soldOut, "Switch off when it runs out")) +
        group("Photo", photoPicker("pl-photo", p.photo), { foot: "Shown at the top of the plate on the website." }) +
        (off ? group("Out of season", frow("Dish", '<input class="inp-r" id="pl-off-dish" value="' + esc(off.dish) + '" maxlength="80">') +
          frow("Price a plate (JMD)", '<input class="inp-r" id="pl-off-price" inputmode="numeric" value="' + esc(off.price || "") + '">') +
          frow("Description", '<textarea class="inp-r" id="pl-off-desc" maxlength="240" rows="3">' + esc(off.desc) + "</textarea>") +
          photoPicker("pl-off-photo", off.photo),
          { foot: "Shown instead in " + outMonths.join(", ") + "." }) : "") +
        (isNew ? "" : group("Order", '<div class="row"><span class="grow">Move in the list</span><button class="btn btn-sm" type="button" data-act="plate-move" data-d="-1">' + icon("up") + 'Up</button><button class="btn btn-sm" type="button" data-act="plate-move" data-d="1">' + icon("down") + "Down</button></div>") +
          group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="plate-delete">Delete plate</div>'))
    });
    // Bring the chosen photo into view in each picker.
    $$(".photo-pick", dlg).forEach(function (row) {
      var on = $("input:checked", row);
      if (on) row.scrollLeft = Math.max(0, on.parentNode.offsetLeft - 16); // .row is the offset parent
    });
  }

  function quick(phone, wa, email) {
    return '<div class="quick"><a href="tel:' + esc(String(phone).replace(/[^\d+]/g, "")) + '">' + icon("phone") + "Call</a>" +
      '<a href="' + esc(wa) + '" target="_blank" rel="noopener">' + icon("message") + "WhatsApp</a>" +
      (email ? '<a href="mailto:' + esc(email) + '">' + icon("envelope") + "Email</a>" : '<button type="button" disabled>' + icon("envelope") + "No email</button>") + "</div>";
  }
  function openOrder(id) {
    var o = orders.find(function (x) { return x.id === id; });
    if (!o) return;
    sheetCtx = { kind: "order", id: id };
    var priced = (o.items || []).every(function (i) { return i.price > 0; });
    var sum = (o.items || []).reduce(function (a, i) { return a + i.price * i.plates; }, 0);
    openSheet({
      title: "Order", left: "Close", right: "Save", rightAct: "ord-save",
      body: '<div class="sheet-hero"><h3>' + esc(o.name) + "</h3><p>" + (out(o) ? "Take out, pick up " : o.how === "dine-in" ? "Dine in, arriving " : "For ") + esc(orderWhen(o)) + ", " + unitsN(o, o.plates) + "</p>" + tag(o.status, oLabels(o)) + "</div>" +
        quick(o.phone, waOrder(o, o.status === "new" ? "confirm" : o.status === "confirmed" ? "ready" : "note"), o.email) +
        group(out(o) ? "Boxes" : "Plates", (o.items || []).map(function (i) {
          return '<div class="row"><div class="grow"><div class="t">' + i.plates + " × " + esc(i.dish) + '</div></div><span class="v">' + (i.price ? money(i.price * i.plates) : "") + "</span></div>";
        }).join("") + '<div class="row"><div class="grow"><div class="t">Total</div></div><span class="v">' + unitsN(o, o.plates) + (priced ? ", " + money(sum) : "") + "</span></div>",
        { foot: priced ? "Prices as they were when the order came in." : "Some plates had no price when the order came in. Tell the guest the price when you confirm." }) +
        (o.notes ? group("Their note", '<div class="row"><div class="grow"><div class="s" style="white-space:pre-wrap">' + esc(o.notes) + "</div></div></div>") : "") +
        group("Status", '<div class="status-grid">' + O_ORDER.map(function (st) {
          return '<button type="button" data-act="ord-status" data-s="' + st + '" aria-pressed="' + (o.status === st) + '">' + oLabels(o)[st] + "</button>";
        }).join("") + "</div>") +
        group("For the team", frow("Staff note", '<textarea class="inp-r" id="ord-staff" maxlength="300" rows="2">' + esc(o.staffNote || "") + "</textarea>")) +
        group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="ord-delete">Delete order</div>') +
        '<p class="group-f">Received ' + esc(fmtStamp(o.createdAt)) + (o.phone ? ". Phone " + esc(o.phone) : "") + (o.email ? ", email " + esc(o.email) : "") + ".</p>"
    });
  }
  function openRequest(id) {
    var r = reqs.find(function (x) { return x.id === id; });
    if (!r) return;
    sheetCtx = { kind: "request", id: id };
    openSheet({
      title: "Event request", left: "Close", right: "Save", rightAct: "rq-save",
      body: '<div class="sheet-hero"><h3>' + esc(r.name) + "</h3><p>" + esc(reqWhat(r)) + (r.date ? ", " + esc(H.longDate(r.date)) : ", no date yet") + "</p>" + tag(r.status, RLABEL) + "</div>" +
        quick(r.phone, waRequest(r), r.email) +
        (r.message ? group("Their message", '<div class="row"><div class="grow"><div class="s" style="white-space:pre-wrap">' + esc(r.message) + "</div></div></div>") : "") +
        group("Status", '<div class="status-grid">' + R_ORDER.map(function (st) {
          return '<button type="button" data-act="rq-status" data-s="' + st + '" aria-pressed="' + (r.status === st) + '">' + RLABEL[st] + "</button>";
        }).join("") + "</div>") +
        group("For the team", frow("Staff note", '<textarea class="inp-r" id="rq-staff" maxlength="300" rows="2">' + esc(r.staffNote || "") + "</textarea>")) +
        group("", '<div class="row tap danger-row" role="button" tabindex="0" data-act="rq-delete">Delete request</div>') +
        '<p class="group-f">Received ' + esc(fmtStamp(r.createdAt)) + ". Phone " + esc(r.phone) + (r.email ? ", email " + esc(r.email) : "") + ".</p>"
    });
  }
  // Saves a change to an order or a request, and keeps the local list in step.
  function patchRecord(kind, id, body) {
    var url = (kind === "order" ? "/api/admin/orders/" : "/api/admin/event-requests/") + encodeURIComponent(id);
    return api("PATCH", url, body).then(function (rec) {
      if (kind === "order") orders = orders.map(function (x) { return x.id === rec.id ? rec : x; });
      else reqs = reqs.map(function (x) { return x.id === rec.id ? rec : x; });
      return rec;
    });
  }
  function deleteRecord(kind, id) {
    var url = (kind === "order" ? "/api/admin/orders/" : "/api/admin/event-requests/") + encodeURIComponent(id);
    return api("DELETE", url).then(function () {
      if (kind === "order") orders = orders.filter(function (x) { return x.id !== id; });
      else reqs = reqs.filter(function (x) { return x.id !== id; });
    });
  }

  function openAddSection() {
    sheetCtx = { kind: "section", sec: view };
    openSheet({ title: "New section", right: "Add", rightAct: "section-done", focus: true,
      body: group("", frow("Name", '<input class="inp-r" id="sec-name" maxlength="40" placeholder="For example ' + LISTS[view].eg + '">')) });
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

    "cat": function (el) { ui.cat[view] = +el.getAttribute("data-i"); render(); },
    "add-cat": openAddSection,
    "section-done": function () {
      var name = $("#sec-name", dlg).value.trim(), sec = sheetCtx.sec;
      if (!name) return toast("Give the section a name.", true);
      C[sec].push({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36), title: name, note: "", items: [] });
      ui.cat[sec] = C[sec].length - 1;
      save(sec); closeSheet(); render();
    },
    "del-cat": function () {
      var L = LISTS[view], cat = C[view][ui.cat[view]], n = cat.items.length;
      if (!window.confirm("Delete “" + cat.title + "” and its " + n + " " + (n === 1 ? L.one : L.many) + "? This can’t be undone.")) return;
      C[view].splice(ui.cat[view], 1); ui.cat[view] = 0;
      save(view); render(); toast("Section deleted.");
    },
    "item-add": function () { openItem({ sec: view, ci: ui.cat[view], ii: -1 }, true); },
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
    "plate-edit": function (el) { openPlate(+el.getAttribute("data-i"), false); },
    "plate-add": function () { openPlate(C.plates.length, true); },
    "plate-done": function () {
      var ctx = sheetCtx, pick = function (n) { var r = $('input[name="' + n + '"]:checked', dlg); return r ? r.value : ""; };
      var dish = $("#pl-dish", dlg).value.trim();
      if (!dish) { toast("Add the dish name first.", true); $("#pl-dish", dlg).focus(); return; }
      var p = ctx.isNew ? {} : C.plates[ctx.i];
      p.dish = dish;
      p.price = num($("#pl-price", dlg).value);
      p.desc = $("#pl-desc", dlg).value.trim();
      p.photo = pick("pl-photo");
      p.soldOut = !$("#pl-avail", dlg).checked;
      if (p.offSeason && $("#pl-off-dish", dlg)) {
        p.offSeason = { dish: $("#pl-off-dish", dlg).value.trim() || p.offSeason.dish, price: num($("#pl-off-price", dlg).value), desc: $("#pl-off-desc", dlg).value.trim(), photo: pick("pl-off-photo") };
      }
      if (ctx.isNew) C.plates.push(p);
      save("plates"); closeSheet(); render(); toast(dish + (ctx.isNew ? " added." : " saved."));
    },
    "plate-move": function (el) {
      var ctx = sheetCtx, i = ctx.i, j = i + Number(el.getAttribute("data-d"));
      if (j < 0 || j >= C.plates.length) return;
      var t = C.plates[i]; C.plates[i] = C.plates[j]; C.plates[j] = t; ctx.i = j;
      save("plates"); render(); toast("Moved " + (j < i ? "up." : "down."));
    },
    "plate-delete": function () {
      var ctx = sheetCtx, p = C.plates[ctx.i];
      if (!window.confirm("Delete " + p.dish + "?")) return;
      C.plates.splice(ctx.i, 1);
      save("plates"); closeSheet(); render(); toast("Deleted " + p.dish + ".");
    },
    "open-order": function (el) { openOrder(el.getAttribute("data-id")); },
    "ord-filter": function (el) { ui.ordFilter = el.getAttribute("data-f"); render(); },
    "ord-status": function (el) {
      var id = sheetCtx.id, st = el.getAttribute("data-s");
      patchRecord("order", id, { status: st }).then(function (o) {
        openOrder(id); render();
        if (st === "confirmed") toast("Confirmed " + o.name + "’s order.", false, { label: "Message on WhatsApp", href: waOrder(o, "confirm"), external: true });
        else if (st === "ready") toast("Marked ready.", false, { label: "Let them know", href: waOrder(o, "ready"), external: true });
        else toast("Marked " + OLABEL[st].toLowerCase() + ".");
      }).catch(function (e) { toast(e.message, true); });
    },
    "ord-save": function () {
      var id = sheetCtx.id;
      patchRecord("order", id, { staffNote: $("#ord-staff", dlg).value.trim() }).then(function () { closeSheet(); render(); toast("Saved."); })
        .catch(function (e) { toast(e.message, true); });
    },
    "ord-delete": function () {
      var id = sheetCtx.id;
      if (!window.confirm("Delete this order?")) return;
      deleteRecord("order", id).then(function () { closeSheet(); render(); toast("Order deleted."); }).catch(function (e) { toast(e.message, true); });
    },
    "open-request": function (el) { openRequest(el.getAttribute("data-id")); },
    "rq-status": function (el) {
      var id = sheetCtx.id, st = el.getAttribute("data-s");
      patchRecord("request", id, { status: st }).then(function () { openRequest(id); render(); toast("Marked " + RLABEL[st].toLowerCase() + "."); })
        .catch(function (e) { toast(e.message, true); });
    },
    "rq-save": function () {
      var id = sheetCtx.id;
      patchRecord("request", id, { staffNote: $("#rq-staff", dlg).value.trim() }).then(function () { closeSheet(); render(); toast("Saved."); })
        .catch(function (e) { toast(e.message, true); });
    },
    "rq-delete": function () {
      var id = sheetCtx.id;
      if (!window.confirm("Delete this request?")) return;
      deleteRecord("request", id).then(function () { closeSheet(); render(); toast("Request deleted."); }).catch(function (e) { toast(e.message, true); });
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
    lead: function (el) { C.booking.leadDays = +el.getAttribute("data-n"); save("booking"); render(); },
    "festive-mode": function (el) { C.festive.mode = el.getAttribute("data-m"); save("festive"); render(); }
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
    if (act === "plate-avail") {
      var p = C.plates[+el.getAttribute("data-i")], name = plateNow(p).dish;
      p.soldOut = !el.checked;
      save("plates");
      toast(p.soldOut ? name + " shows as sold out on the website." : name + " is back on.");
      setTimeout(render, 250);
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
    if (bind === "cat-title") {
      C[view][ui.cat[view]].title = el.value;
      var b = $('[data-act="cat"][aria-pressed="true"]'); if (b) b.textContent = el.value || "Untitled";
      return save(view);
    }
    if (bind === "cat-note") { C[view][ui.cat[view]].note = el.value; return save(view); }
    if (bind === "hours") {
      var hd = +el.getAttribute("data-d"), h = C.hours[hd], hr = el.closest(".hrow");
      if (h && el.value) {
        h[el.getAttribute("data-k")] = el.value; save("hours");
        if (hr) { $(".hsum", hr).innerHTML = daySummary(hd); $(".hbar", hr).outerHTML = dayBar(hd); }
      }
      return;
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
  // A short two-note chime, made in the browser. Browsers only allow sound after a tap or key press on the page,
  // which signing in or any click gives.
  var audio = null;
  function unlockSound() {
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!audio && A) audio = new A();
      if (audio && audio.state === "suspended") audio.resume();
    } catch (e) { /* no sound on this browser */ }
  }
  document.addEventListener("pointerdown", unlockSound, { passive: true });
  document.addEventListener("keydown", unlockSound);
  function chime() {
    if (!audio || audio.state !== "running") return;
    var t = audio.currentTime;
    [[880, 0], [1318.5, 0.16]].forEach(function (n) {
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t + n[1]);
      g.gain.exponentialRampToValueAtTime(0.25, t + n[1] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.5);
      o.connect(g); g.connect(audio.destination);
      o.start(t + n[1]); o.stop(t + n[1] + 0.55);
    });
  }
  // While the dashboard is in a background tab, the tab's title counts what came in.
  var baseTitle = document.title, unseen = 0;
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { unseen = 0; document.title = baseTitle; }
  });

  function startPolling() {
    bookings.forEach(function (b) { if (b.status === "pending") seenPending[b.id] = 1; });
    orders.forEach(function (o) { seenOrders[o.id] = 1; });
    reqs.forEach(function (r) { seenReqs[r.id] = 1; });
    setInterval(function () {
      if ($("#app").hidden) return;   // keeps checking in a background tab too, so new orders still chime
      Promise.all([api("GET", "/api/admin/bookings"), api("GET", "/api/admin/orders"), api("GET", "/api/admin/event-requests")]).then(function (r) {
        var nb = r[0].filter(function (b) { return b.status === "pending" && !seenPending[b.id]; });
        var no = r[1].filter(function (o) { return !seenOrders[o.id]; });
        var nr = r[2].filter(function (x) { return !seenReqs[x.id]; });
        nb.forEach(function (b) { seenPending[b.id] = 1; });
        no.forEach(function (o) { seenOrders[o.id] = 1; });
        nr.forEach(function (x) { seenReqs[x.id] = 1; });
        bookings = r[0]; orders = r[1]; reqs = r[2];
        badges();
        var msg = [];
        if (nb.length) msg.push(nb.length === 1 ? "a booking request from " + nb[0].name : nb.length + " booking requests");
        if (no.length) msg.push(no.length === 1 ? "an order from " + no[0].name : no.length + " orders");
        if (nr.length) msg.push(nr.length === 1 ? "an event request from " + nr[0].name : nr.length + " event requests");
        if (msg.length) {
          var text = "New: " + msg.join(", ") + ".";
          chime();
          if (document.hidden) { unseen += nb.length + no.length + nr.length; document.title = "(" + unseen + ") New at StreetLight"; }
          toast(text, false, { label: "View", href: nb.length ? "#tonight" : no.length ? "#orders" : "#requests" });
          var typing = P.isOpen() || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
          if (["tonight", "bookings", "orders", "requests"].indexOf(view) !== -1 && !dlg.open && !typing) render();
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
