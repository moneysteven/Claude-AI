// Password-protected dashboard: leads, bookings, campaigns, do-not-call list.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('./config');
const store = require('./store');
const phone = require('./phone');
const campaign = require('./campaign');
const { getClient, isConfigured } = require('./twilio-client');
const events = require('./events');
const simulator = require('./simulator');
const { missingRecordings } = require('./voice');
const { isEmailConfigured } = require('./email');

const router = express.Router();
const draftFile = path.join(config.dataDir, 'contacts-draft.txt');

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

router.use((req, res, next) => {
  const [scheme, encoded] = (req.get('Authorization') || '').split(' ');
  if (scheme === 'Basic' && encoded) {
    const [user, ...rest] = Buffer.from(encoded, 'base64').toString().split(':');
    if (safeEqual(user, config.admin.user) && safeEqual(rest.join(':'), config.admin.password)) return next();
  }
  res.set('WWW-Authenticate', 'Basic realm="Selfie TV Boss Admin"').status(401).send('Login required');
});

// Block form posts coming from other websites.
router.use((req, res, next) => {
  if (req.method !== 'POST') return next();
  const origin = req.get('Origin') || req.get('Referer') || '';
  if (origin && !origin.startsWith(`${req.protocol}://${req.get('host')}`) && !origin.startsWith(config.publicUrl)) {
    return res.status(403).send('Forbidden');
  }
  next();
});
router.use(express.urlencoded({ extended: false, limit: '8mb' })); // room for an event flyer photo

// Small line icons (inline SVG) used across the dashboard.
const ICON = {
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5.2A8.5 8.5 0 1 1 21 12z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>',
};

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const when = (iso) =>
  iso ? new Date(iso).toLocaleString('en-US', { timeZone: config.calling.timezone, dateStyle: 'medium', timeStyle: 'short' }) : '';

function flashRedirect(res, msg, hash = '') {
  res.redirect(`/admin?msg=${encodeURIComponent(msg)}${hash}`);
}

// Twilio recordings need the account login to play, so the dashboard fetches
// them on the owner's behalf: /admin/recording/RE... plays in any browser.
function recordingSrc(a) {
  const sid = a.recordingSid || ((a.recordingUrl || '').match(/RE[0-9a-f]{32}/) || [])[0];
  return sid && isConfigured() ? `/admin/recording/${sid}` : a.recordingUrl;
}

function answersHtml(c) {
  const answers = (c.answers || []).filter(Boolean);
  if (c.recordingUrl) answers.unshift({ question: 'Message', recordingUrl: c.recordingUrl }); // older calls
  if (!answers.length) return '';
  return answers.map((a) => `<div class="answer">
      <span class="answer-q">${esc(a.question)}</span>
      ${a.transcript ? `<p class="answer-text">“${esc(a.transcript)}”</p>` : (a.recordingUrl ? '<p class="answer-text pending">Being typed out… press play to hear it.</p>' : '')}
      ${a.recordingUrl ? `<div class="player" data-src="${esc(recordingSrc(a))}"><button type="button" class="player-btn" aria-label="Play recording">${ICON.play}</button><span class="player-bar"><i></i></span><span class="player-time">${a.seconds ? `0:${String(a.seconds).padStart(2, '0')}` : '▶'}</span></div>` : ''}
    </div>`).join('');
}

// Everything that came in, from the website and the phone, newest first.
function inboxItems(calls, bookings) {
  const web = bookings.map((b) => ({ kind: 'web', id: b.id, time: b.createdAt, done: b.status === 'done', b }));
  const phoneCalls = calls
    .filter((c) => c.service || c.saidAtMenu || c.recordingUrl || (c.answers || []).some(Boolean))
    .map((c) => ({ kind: 'call', id: c.callSid, time: c.createdAt || c.updatedAt, done: Boolean(c.handled), c }));
  return [...web, ...phoneCalls].sort((x, y) => String(y.time).localeCompare(String(x.time)));
}

// +18765550177 -> (876) 555-0177 (other countries keep the + form).
function prettyPhone(num) {
  const n = phone.normalize(num) || String(num || '');
  const m = n.match(/^\+1(\d{3})(\d{3})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}

// "Today, 5:26 PM" / "Yesterday, 9:10 AM" / "Dec 3, 4:00 PM" in Jamaica time.
function friendlyWhen(iso) {
  if (!iso) return '';
  const tz = config.calling.timezone;
  const day = (d) => d.toLocaleDateString('en-CA', { timeZone: tz });
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
  if (day(d) === day(now)) return `Today, ${time}`;
  if (day(d) === day(new Date(now - 864e5))) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString('en-US', { timeZone: tz, month: 'short', day: 'numeric' })}, ${time}`;
}

const waLink = (num) => {
  const digits = phone.normalize(num).replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '';
};

function inboxCard(it, dialed) {
  const doneBtn = `<form method="post" action="/admin/inbox/${it.kind}/${esc(it.id)}/done"><button class="btn btn-text">${it.done ? `${ICON.undo} Mark as new` : `${ICON.check} Mark done`}</button></form>`;
  const head = (src, label) => `<div class="item-head"><span class="src src-${src}">${src === 'web' ? ICON.globe : ICON.phone}${label}</span><time>${esc(friendlyWhen(it.time))}</time>${it.done ? '' : '<span class="dot" title="New"></span>'}</div>`;
  if (it.kind === 'web') {
    const b = it.b;
    const wa = waLink(b.phone);
    return `<article class="item${it.done ? ' is-done' : ''}">
      ${head('web', 'Website booking')}
      <h3>${esc(b.name)}</h3>
      <div class="chips">${b.services.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>
      <dl class="facts">
        ${b.eventName ? `<div><dt>Event</dt><dd>${esc(b.eventName)}</dd></div>` : ''}
        ${b.eventDate ? `<div><dt>Date</dt><dd>${esc(b.eventDate)}</dd></div>` : ''}
        ${b.venue ? `<div><dt>Venue</dt><dd>${esc(b.venue)}</dd></div>` : ''}
      </dl>
      ${b.message ? `<blockquote class="note">${esc(b.message)}</blockquote>` : ''}
      <div class="item-actions">
        ${b.phone ? `<a class="btn btn-gold" href="tel:${esc(b.phone)}">${ICON.phone} Call ${esc(prettyPhone(b.phone))}</a>` : ''}
        ${wa ? `<a class="btn btn-line" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.chat} WhatsApp</a>` : ''}
        ${b.email ? `<a class="btn btn-line" href="mailto:${esc(b.email)}">${ICON.mail} Email</a>` : ''}
        ${doneBtn}
      </div>
    </article>`;
  }
  const c = it.c;
  const d = dialed[c.callSid] || {};
  const wa = waLink(c.phone);
  return `<article class="item${it.done ? ' is-done' : ''}">
      ${head('call', c.direction === 'inbound' ? 'Phone call in' : 'Phone call out')}
      <h3>${esc(d.name || prettyPhone(c.phone))}${d.company || d.name ? `<small>${esc([d.company, d.name ? prettyPhone(c.phone) : ''].filter(Boolean).join(' · '))}</small>` : ''}</h3>
      <div class="chips">${c.service ? `<span class="chip">${esc(c.service)}</span>` : ''}<span class="chip chip-quiet">${esc(c.status || 'call')}</span>${c.linkTexted ? '<span class="chip chip-quiet">Website link texted</span>' : ''}</div>
      ${c.saidAtMenu ? `<p class="said">${ICON.mic}<span>At the menu: “${esc(c.saidAtMenu)}”</span></p>` : ''}
      <div class="answers">${answersHtml(c)}</div>
      <div class="item-actions">
        <a class="btn btn-gold" href="tel:${esc(c.phone)}">${ICON.phone} Call back</a>
        ${wa ? `<a class="btn btn-line" href="${esc(wa)}" target="_blank" rel="noopener">${ICON.chat} WhatsApp</a>` : ''}
        ${doneBtn}
      </div>
    </article>`;
}

const eventDate = (e) =>
  new Date(`${e.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const eventTime = (e) => {
  if (!e.time) return '';
  const [h, m] = e.time.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

function eventsCard(editId) {
  const all = events.sortByDate(store.readAll('events'));
  const upcoming = all.filter((e) => !events.isOver(e));
  const past = all.filter((e) => events.isOver(e)).reverse();
  const ev = all.find((e) => e.id === editId) || {};
  const row = (e) => `<li class="event-row">
      ${e.flyer ? `<img src="/flyers/${esc(e.flyer)}" alt="">` : `<div class="no-flyer">${ICON.mic}</div>`}
      <div class="event-info">
        <strong>${esc(e.title)}</strong>
        <small>${esc(eventDate(e))}${e.time ? ` · ${esc(eventTime(e))}` : ''}${e.venue ? ` · ${esc(e.venue)}` : ''}${e.city ? `, ${esc(e.city)}` : ''}</small>
        ${e.role ? `<span class="tag">${esc(e.role)}</span>` : ''}
      </div>
      <div class="event-actions">
        <a class="btn btn-line btn-sm" href="/admin?edit=${esc(e.id)}#events">Edit</a>
        <form method="post" action="/admin/events/${esc(e.id)}/delete" onsubmit="return confirm('Delete this event?')"><button class="btn btn-text btn-sm danger">Delete</button></form>
      </div>
    </li>`;

  return `<section class="panel" id="events">
  <div class="panel-head"><span class="eyebrow">On the website</span><h2>Upcoming events</h2><p>Shown on your Events page. Each one hides by itself as soon as it ends.</p></div>
  <form method="post" action="/admin/events" id="event-form" class="event-form">
    <input type="hidden" name="id" value="${esc(ev.id)}">
    <input type="hidden" name="flyerData" id="flyer-data">
    <div class="grid">
      <label>Event name *<input name="title" required maxlength="120" value="${esc(ev.title)}"></label>
      <label>Date *<input type="date" name="date" required value="${esc(ev.date)}"></label>
      <label>Start time<input type="time" name="time" value="${esc(ev.time)}"></label>
      <label>Selfie TV Boss is…<select name="role"><option value="">(not shown)</option>${events.ROLES.map((r) => `<option${ev.role === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>
      <label>Venue<input name="venue" maxlength="150" value="${esc(ev.venue)}"></label>
      <label>Town / city<input name="city" maxlength="80" value="${esc(ev.city)}"></label>
      <label class="full">Tickets / info link<input type="url" name="ticketUrl" placeholder="https://" value="${esc(ev.ticketUrl)}"></label>
      <label class="full">Description<textarea name="description" rows="3" maxlength="1000">${esc(ev.description)}</textarea></label>
      <label class="full">Flyer photo <small>(optional)</small><input type="file" accept="image/*" id="flyer-file"></label>
      ${ev.flyer ? `<div class="full current-flyer"><img src="/flyers/${esc(ev.flyer)}" alt=""><label class="check"><input type="checkbox" name="removeFlyer"> Remove this flyer</label></div>` : ''}
    </div>
    <div class="row">
      <button class="btn btn-gold" id="event-submit">${ev.id ? 'Save changes' : 'Add event'}</button>
      ${ev.id ? '<a class="btn btn-text" href="/admin#events">Cancel</a>' : ''}
      <span class="hint" id="flyer-status"></span>
    </div>
  </form>
  ${upcoming.length ? `<ul class="events">${upcoming.map(row).join('')}</ul>` : '<p class="empty">No upcoming events. Add one above and it appears on the website straight away.</p>'}
  ${past.length ? `<details class="past"><summary>Past events (${past.length})</summary><ul class="events past">${past.map(row).join('')}</ul></details>` : ''}
</section>
<script>
// Shrink the flyer photo on the phone before uploading, so it's fast.
(function () {
  var file = document.getElementById('flyer-file');
  var out = document.getElementById('flyer-data');
  var btn = document.getElementById('event-submit');
  var status = document.getElementById('flyer-status');
  file.addEventListener('change', function () {
    out.value = '';
    var f = file.files[0];
    if (!f) { status.textContent = ''; return; }
    btn.disabled = true;
    status.textContent = 'Preparing flyer…';
    var img = new Image();
    img.onload = function () {
      var scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      out.value = c.toDataURL('image/jpeg', 0.85);
      URL.revokeObjectURL(img.src);
      btn.disabled = false;
      status.textContent = 'Flyer ready ✓';
    };
    img.onerror = function () { btn.disabled = false; status.textContent = 'Could not read that image, try another.'; };
    img.src = URL.createObjectURL(f);
  });
})();
</script>`;
}

router.get('/', (req, res) => {
  const calls = store.readAll('calls').slice().reverse();
  const dialed = Object.fromEntries(store.readAll('dialed').map((d) => [d.callSid, d]));
  const bookings = store.readAll('bookings').slice().reverse();
  const dnc = store.readAll('do-not-call').slice().reverse();
  const leads = calls.filter((c) => c.service);
  const inbox = inboxItems(calls, bookings);
  const showAll = req.query.show === 'all';
  const fresh = inbox.filter((it) => !it.done);
  const shown = showAll ? inbox : fresh;
  const s = campaign.state;
  let draft = '';
  try { draft = fs.readFileSync(draftFile, 'utf8'); } catch { /* none saved yet */ }

  const warnings = [];
  if (config.admin.password === 'change-me-now') warnings.push('Change ADMIN_PASSWORD in your .env before going live.');
  if (!isEmailConfigured()) warnings.push('Email alerts are off: set OWNER_EMAIL and SMTP_* so every website booking and phone call is also emailed to you. (Everything is still saved here.)');
  if (!isConfigured()) warnings.push('Twilio is not set up yet — calls are disabled. You can still do test runs.');
  const missing = missingRecordings();
  if (missing.length) warnings.push(`${missing.length} call line${missing.length > 1 ? 's have' : ' has'} no recording in Selfie TV Boss's voice, so ${missing.length > 1 ? 'they are' : 'it is'} skipped on calls: ${missing.map((l) => `"${l.text}" (${l.audio || 'no file set'})`).join('; ')}. Record ${missing.length > 1 ? 'them' : 'it'} and save to public/audio/.`);
  if (/localhost|example\.com/.test(config.publicUrl)) warnings.push(`PUBLIC_URL is "${config.publicUrl}" — Twilio can't reach that. Use your ngrok or live URL.`);

  const callRows = calls.slice(0, 100).map((c) => `<tr>
      <td class="nowrap">${esc(friendlyWhen(c.createdAt))}</td>
      <td>${esc((dialed[c.callSid] || {}).name || '')}</td>
      <td class="nowrap">${esc(prettyPhone(c.phone))}</td>
      <td>${esc(c.direction === 'inbound' ? 'In' : 'Out')}</td>
      <td>${esc(c.status)}</td>
      <td class="num">${esc(c.durationSeconds ? `${c.durationSeconds}s` : '')}</td>
    </tr>`).join('');

  const hour = Number(new Date().toLocaleString('en-US', { timeZone: config.calling.timezone, hour: 'numeric', hour12: false }));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-US', { timeZone: config.calling.timezone, weekday: 'long', month: 'long', day: 'numeric' });
  const answeredCount = leads.filter((c) => (c.answers || []).some(Boolean) || c.recordingUrl).length;

  res.send(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#140b2a">
${s.running ? '<meta http-equiv="refresh" content="10">' : ''}
<title>Dashboard · Selfie TV Boss</title>
<link rel="icon" href="/icon.svg">
<link rel="apple-touch-icon" href="/icons/call-app-180.png">
<link rel="preload" href="/fonts/BodoniModa-normal-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/Manrope-normal-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/admin.css">
</head><body>
<header class="topbar">
  <a href="/admin" class="brand"><span class="mono">S</span><span class="brand-text"><b>Selfie TV Boss</b><i>Dashboard</i></span></a>
  <nav class="nav" aria-label="Sections">
    <a href="#inbox">Inbox${fresh.length ? `<span class="count">${fresh.length}</span>` : ''}</a><a href="#campaign">Campaign</a><a href="#events">Events</a><a href="#calls">Calls</a><a href="#dnc">Do-not-call</a>
  </nav>
  <div class="top-actions">
    <a class="btn btn-line btn-sm" href="/admin/simulator">${ICON.phone}<span>Try the call</span></a>
    <a class="btn btn-text btn-sm" href="/" target="_blank" rel="noopener">${ICON.ext}<span>Website</span></a>
  </div>
</header>

<main>
${req.query.msg ? `<p class="toast">${esc(req.query.msg)}</p>` : ''}

<section class="welcome">
  <p class="eyebrow">${esc(today)}</p>
  <h1>${greeting}, <em>Boss.</em></h1>
  <p class="lede">${fresh.length ? `You have <b>${fresh.length}</b> new ${fresh.length === 1 ? 'request' : 'requests'} waiting in your inbox.` : 'You’re all caught up. New website bookings and phone calls will show up here.'}</p>
</section>

<section class="kpis" aria-label="At a glance">
  <a href="#inbox" class="kpi kpi-hero"><b>${fresh.length}</b><span>New in your inbox</span></a>
  <div class="kpi"><b>${leads.length}</b><span>Phone leads</span></div>
  <div class="kpi"><b>${answeredCount}</b><span>Answered questions</span></div>
  <div class="kpi"><b>${bookings.length}</b><span>Website bookings</span></div>
</section>

${warnings.length ? `<details class="setup"${warnings.length ? '' : ''}>
  <summary><span class="setup-dot"></span>Setup checklist <small>${warnings.length} ${warnings.length === 1 ? 'thing' : 'things'} to finish</small></summary>
  <ul>${warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
</details>` : ''}

<section class="panel" id="inbox">
  <div class="panel-head panel-head-row">
    <div><span class="eyebrow">Website + phone</span><h2>Inbox</h2></div>
    <nav class="seg" aria-label="Filter"><a href="/admin#inbox" class="${showAll ? '' : 'on'}">New <span>${fresh.length}</span></a><a href="/admin?show=all#inbox" class="${showAll ? 'on' : ''}">All <span>${inbox.length}</span></a></nav>
  </div>
  ${shown.length ? `<div class="items">${shown.map((it) => inboxCard(it, dialed)).join('')}</div>`
    : `<div class="empty-state"><span>${ICON.check}</span><p>${inbox.length ? 'All caught up. Everything is marked done.' : 'Nothing yet. Website bookings and phone calls appear here the moment they come in.'}</p>${inbox.length && !showAll ? '<a class="btn btn-text" href="/admin?show=all#inbox">See everything</a>' : ''}</div>`}
</section>

<section class="panel" id="campaign">
  <div class="panel-head panel-head-row">
    <div><span class="eyebrow">Automated calls</span><h2>Call campaign</h2></div>
    <span class="status${s.running ? ' live' : ''}"><i></i>${s.running ? `Running${s.dryRun ? ' · test run' : ''}` : 'Not running'}</span>
  </div>
  <p class="muted">${s.processed}/${s.total} processed · ${s.dialed} ${s.dryRun ? 'would be called' : 'called'} · ${s.skipped} skipped</p>
  ${s.running ? '<form method="post" action="/admin/campaign/stop"><button class="btn btn-danger">Stop campaign</button></form>' : `
  <form method="post" action="/admin/campaign/start" class="stack">
    <label for="contacts">Who to call <small>One per line: <code>name, phone, company, notes</code>, or just phone numbers.</small></label>
    <textarea id="contacts" name="contacts" rows="7" placeholder="Jane Brown, 876-555-0101, Vibez Promotions, Summer fest promoter&#10;876-555-0102">${esc(draft)}</textarea>
    <label class="check"><input type="checkbox" name="dryRun" checked><span>Test run only <small>(checks the list, makes no calls)</small></span></label>
    <p class="hint">Calls only go out ${esc(config.calling.startHour)}:00–${esc(config.calling.endHour)}:00 Jamaica time, one every ${esc(config.calling.delaySeconds)} seconds. Your do-not-call list and anyone called in the last ${esc(config.calling.recallAfterDays)} days are skipped.</p>
    <div class="row"><button class="btn btn-gold">Start campaign</button></div>
  </form>`}
  <form method="post" action="/admin/test-call" class="row"><button class="btn btn-line" ${config.ownerPhone ? '' : 'disabled'}>${ICON.phone} Call my phone to test${config.ownerPhone ? ` <small>${esc(config.ownerPhone)}</small>` : ' (set OWNER_PHONE)'}</button></form>
  ${s.log.length ? `<pre class="log">${s.log.map(esc).join('\n')}</pre>` : ''}
</section>

${eventsCard(req.query.edit)}

<section class="panel" id="calls">
  <div class="panel-head"><span class="eyebrow">Every call</span><h2>Call log</h2><p>The latest 100 calls, in and out.</p></div>
  ${calls.length ? `<div class="table"><table><thead><tr><th>When</th><th>Name</th><th>Phone</th><th>Direction</th><th>Result</th><th class="num">Length</th></tr></thead><tbody>${callRows}</tbody></table></div>` : '<div class="empty-state"><p>No calls yet.</p></div>'}
</section>

<section class="panel" id="dnc">
  <div class="panel-head"><span class="eyebrow">Respect</span><h2>Do-not-call list</h2><p>Anyone here is never called again.</p></div>
  <form method="post" action="/admin/dnc" class="row">
    <input name="phone" placeholder="876-555-0101" inputmode="tel" required aria-label="Phone number">
    <button class="btn btn-line">Add number</button>
  </form>
  ${dnc.length ? `<ul class="dnc">${dnc.map((d) => `<li><b>${esc(prettyPhone(d.phone))}</b><small>${esc(d.source)} · ${esc(when(d.createdAt))}</small></li>`).join('')}</ul>` : '<p class="muted">No numbers yet. Add anyone who asks not to be called again.</p>'}
</section>
</main>
<footer class="foot">Selfie TV Boss Entertainment · Dashboard</footer>
<script>
// Gold mini player for callers' recorded answers (one plays at a time).
(function () {
  var current = null;
  var PLAY = ${JSON.stringify(ICON.play)};
  var PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.5" height="14" rx="1"/><rect x="13.5" y="5" width="3.5" height="14" rx="1"/></svg>';
  var fmt = function (t) { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  document.querySelectorAll('.player').forEach(function (p) {
    var btn = p.querySelector('.player-btn'), bar = p.querySelector('.player-bar i'), time = p.querySelector('.player-time');
    var audio = null;
    var stop = function () { if (audio) audio.pause(); };
    btn.addEventListener('click', function () {
      if (!audio) {
        audio = new Audio(p.dataset.src);
        audio.addEventListener('timeupdate', function () { if (audio.duration) bar.style.width = (audio.currentTime / audio.duration * 100) + '%'; time.textContent = fmt(audio.currentTime); });
        audio.addEventListener('play', function () { btn.innerHTML = PAUSE; p.classList.add('on'); });
        audio.addEventListener('pause', function () { btn.innerHTML = PLAY; p.classList.remove('on'); });
        audio.addEventListener('ended', function () { bar.style.width = '0'; time.textContent = fmt(audio.duration); });
        audio.addEventListener('error', function () { time.textContent = 'Unavailable'; p.classList.add('err'); });
      }
      if (audio.paused) { if (current && current !== stop) current(); current = stop; audio.play().catch(function () {}); } else audio.pause();
    });
    p.querySelector('.player-bar').addEventListener('click', function (e) {
      if (!audio || !audio.duration) return;
      var r = this.getBoundingClientRect(); audio.currentTime = (e.clientX - r.left) / r.width * audio.duration;
    });
  });
})();
</script>
</body></html>`);
});

// Play a caller's recorded answer. Twilio recordings need the account login,
// so the dashboard fetches it and passes it through to the browser.
router.get('/recording/:sid', async (req, res) => {
  const sid = req.params.sid;
  if (!/^RE[0-9a-f]{32}$/.test(sid) || !isConfigured()) return res.sendStatus(404);
  try {
    const { accountSid, authToken } = config.twilio;
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Recordings/${sid}.mp3`, {
      headers: { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}` },
    });
    if (!r.ok) return res.sendStatus(r.status === 404 ? 404 : 502);
    res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' });
    res.send(Buffer.from(await r.arrayBuffer()));
  } catch (err) {
    console.error('Could not fetch recording:', err.message);
    res.sendStatus(502);
  }
});

// Tick an inbox item done (or back to new).
router.post('/inbox/:kind/:id/done', (req, res) => {
  const { kind, id } = req.params;
  if (kind === 'web') {
    const b = store.readAll('bookings').find((x) => x.id === id);
    if (b) store.upsert('bookings', 'id', id, { status: b.status === 'done' ? 'new' : 'done' });
  } else if (kind === 'call') {
    const c = store.readAll('calls').find((x) => x.callSid === id);
    if (c) store.upsert('calls', 'callSid', id, { handled: !c.handled });
  }
  const back = (req.get('Referer') || '').includes('show=all') ? '/admin?show=all#inbox' : '/admin#inbox';
  res.redirect(back);
});

// Try the phone call in the browser, answering questions out loud.
router.get('/simulator', (req, res) => {
  res.set('Permissions-Policy', 'microphone=(self)')
    .send(simulator.render({ app: { manifest: '/admin/call-app.webmanifest', icon: '/icons/call-app-180.png' } }));
});

// Home-screen app for the simulator (Add to Home Screen on the owner's phone).
router.get('/call-app.webmanifest', (req, res) => {
  res.type('application/manifest+json')
    .send(JSON.stringify(simulator.appManifest({ startUrl: '/admin/simulator', scope: '/admin/', iconBase: '/icons/' })));
});

router.post('/campaign/start', (req, res) => {
  const text = req.body.contacts || '';
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.writeFileSync(draftFile, text);
  try {
    campaign.start(text, { dryRun: req.body.dryRun === 'on' });
    flashRedirect(res, req.body.dryRun === 'on' ? 'Test run started — no calls will be made.' : 'Campaign started!');
  } catch (err) {
    flashRedirect(res, err.message);
  }
});

router.post('/campaign/stop', (req, res) => {
  campaign.stop();
  flashRedirect(res, 'Stopping after the current call…');
});

router.post('/test-call', async (req, res) => {
  try {
    if (!config.ownerPhone) throw new Error('Set OWNER_PHONE in .env first.');
    await getClient().calls.create({
      to: config.ownerPhone,
      from: config.twilio.phoneNumber,
      url: `${config.publicUrl}/voice/answer`,
      statusCallback: `${config.publicUrl}/voice/status`,
      statusCallbackEvent: ['completed'],
    });
    flashRedirect(res, `Calling ${config.ownerPhone} now — pick up to hear the menu.`);
  } catch (err) {
    flashRedirect(res, `Test call failed: ${err.message}`);
  }
});

router.post('/events', (req, res) => {
  try {
    const e = events.saveEvent(req.body);
    flashRedirect(res, req.body.id ? `Saved "${e.title}".` : `"${e.title}" added to the website.`, '#events');
  } catch (err) {
    flashRedirect(res, err.message, '#events');
  }
});

router.post('/events/:id/delete', (req, res) => {
  events.deleteEvent(req.params.id);
  flashRedirect(res, 'Event deleted.', '#events');
});

router.post('/dnc', (req, res) => {
  const n = phone.normalize(req.body.phone);
  if (!n) return flashRedirect(res, 'That phone number doesn\'t look right.');
  phone.optOut(n, 'added by admin');
  flashRedirect(res, `${n} added to the do-not-call list.`);
});

module.exports = router;
