/*
  Opening hours and booking-slot logic, shared by the website, the dashboard
  and the server so all three always agree.
*/
(function (root) {
  "use strict";

  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function toMin(t) {
    if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null;
    var p = t.split(":");
    return Number(p[0]) * 60 + Number(p[1]);
  }

  function minToHHMM(m) { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }

  // Friendly clock: "7:30pm", "noon", "midnight".
  function hm(m) {
    m = ((m % 1440) + 1440) % 1440;
    if (m === 0) return "midnight";
    if (m === 720) return "noon";
    var h = Math.floor(m / 60), mm = m % 60, suf = h < 12 ? "am" : "pm", h12 = h % 12 || 12;
    return h12 + (mm ? ":" + pad(mm) : "") + suf;
  }

  // Open/close/kitchen for a weekday as minutes; closing times past midnight run over 1440.
  function windowFor(hours, wd) {
    var h = hours && hours[wd];
    if (!h || h.closed) return null;
    var o = toMin(h.open), c = toMin(h.close), k = toMin(h.kitchen);
    if (o == null || c == null) return null;
    if (c <= o) c += 1440;
    if (k == null) k = c;
    if (k <= o) k += 1440;
    if (k > c) k = c;
    return { o: o, c: c, k: k };
  }

  // The current date and time at the restaurant, whatever the visitor's time zone.
  function venueNow(tz, date) {
    var d = date || new Date();
    var parts = {};
    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short"
      }).formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
    } catch (e) {
      parts = { year: String(d.getFullYear()), month: pad(d.getMonth() + 1), day: pad(d.getDate()),
        hour: pad(d.getHours()), minute: pad(d.getMinutes()), weekday: SHORT[d.getDay()] };
    }
    var hour = Number(parts.hour) % 24;
    return {
      date: parts.year + "-" + parts.month + "-" + parts.day,
      wd: SHORT.indexOf(parts.weekday),
      min: hour * 60 + Number(parts.minute),
      month: Number(parts.month)
    };
  }

  // Weekday of a YYYY-MM-DD string. Parsed as UTC on purpose so it never shifts a day.
  function dowOf(dateStr) {
    var p = String(dateStr).split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  }

  function addDays(dateStr, n) {
    var p = String(dateStr).split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function longDate(dateStr, opts) {
    var p = String(dateStr).split("-").map(Number);
    return new Intl.DateTimeFormat("en-GB", Object.assign({ weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }, opts || {}))
      .format(new Date(Date.UTC(p[0], p[1] - 1, p[2])));
  }

  // Which night's special is "tonight": just after midnight on Friday it is still Thursday's.
  function serviceDay(site, now) {
    var y = (now.wd + 6) % 7, wy = windowFor(site.hours, y);
    if (wy && wy.c > 1440 && now.min < wy.c - 1440) return { wd: y, date: addDays(now.date, -1) };
    return { wd: now.wd, date: now.date };
  }

  function closedOn(site, dateStr) {
    var list = site.closedDates || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].date === dateStr) return list[i];
    return null;
  }

  // "Open now. Kitchen until 11pm." and friends.
  function status(site, now) {
    var today = closedOn(site, now.date) ? null : windowFor(site.hours, now.wd);
    var yd = addDays(now.date, -1);
    var yest = closedOn(site, yd) ? null : windowFor(site.hours, (now.wd + 6) % 7);
    var w = null, t = now.min;
    if (yest && yest.c > 1440 && t < yest.c - 1440) { w = yest; t += 1440; }
    else if (today && t >= today.o && t < today.c) w = today;

    if (w) {
      // When the kitchen stays open until closing, there is only one time to give.
      if (w.k >= w.c) return { open: true, text: t < w.c - 45 ? "Open now until " + hm(w.c) + "." : "Open now. Last orders at " + hm(w.c) + "." };
      if (t < w.k - 45) return { open: true, text: "Open now. Kitchen until " + hm(w.k) + "." };
      if (t < w.k) return { open: true, text: "Open now. Last food orders at " + hm(w.k) + "." };
      return { open: true, text: "Bar open until " + hm(w.c) + ". The kitchen has closed." };
    }
    if (today && t < today.o) return { open: false, text: "Closed now. Opens today at " + hm(today.o) + "." };
    for (var i = 1; i <= 14; i++) {
      var ds = addDays(now.date, i), d = dowOf(ds);
      if (closedOn(site, ds)) continue;
      var w2 = windowFor(site.hours, d);
      if (w2) return { open: false, text: "Closed now. Opens " + (i === 1 ? "tomorrow" : DAYS[d]) + " at " + hm(w2.o) + "." };
    }
    return { open: false, text: "Closed now." };
  }

  // Bookable times for a date, as "HH:MM" strings. Empty when the day is closed or past.
  function slotsFor(site, dateStr, now) {
    var b = site.booking || {};
    if (closedOn(site, dateStr)) return [];
    var w = windowFor(site.hours, dowOf(dateStr));
    if (!w) return [];
    var step = Number(b.slotMinutes) || 30;
    var last = Math.min(w.k - 60, toMin(b.lastSlot || "22:00") || 1320);
    if (last < w.o) last = w.o;
    var first = Math.ceil(w.o / step) * step;
    var out = [];
    for (var m = first; m <= last; m += step) {
      if (now && dateStr === now.date && m < now.min + 60) continue;
      out.push(minToHHMM(m));
    }
    return out;
  }

  function inSeason(item, month) {
    return !item || !item.season || !item.season.length || item.season.indexOf(month) !== -1;
  }

  // The Christmas lights: forced on or off from the dashboard, or automatic
  // from 1 December to 6 January (Old Christmas) in the venue's time zone.
  function festiveOn(site, now) {
    var f = (site && site.festive) || {};
    if (f.mode === "on") return true;
    if (f.mode === "off") return false;
    var day = Number(String(now.date).slice(8, 10));
    return now.month === 12 || (now.month === 1 && day <= 6);
  }

  var api = {
    DAYS: DAYS, SHORT: SHORT, pad: pad, toMin: toMin, hm: hm, minToHHMM: minToHHMM,
    windowFor: windowFor, venueNow: venueNow, dowOf: dowOf, addDays: addDays, longDate: longDate,
    serviceDay: serviceDay, closedOn: closedOn, status: status, slotsFor: slotsFor, inSeason: inSeason, festiveOn: festiveOn
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SLHours = api;
})(typeof self !== "undefined" ? self : this);
