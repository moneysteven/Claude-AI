// Builds docs/design/mockups/step2a.html: the step 2a design directions.
// Run: node docs/design/mockups/build-step2a.mjs
// The output is one static HTML file with no scripts, fonts or images from outside.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/* ------------------------------------------------------------------ icons */
// One line set, 24 px grid, 1.75 stroke, round caps and joins (drawn to match lucide).
const ICONS = {
  home: '<path d="M3.5 10 12 3.5l8.5 6.5v9.5a1 1 0 0 1-1 1H15v-6.5H9V20.5H4.5a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  book: '<path d="M2.5 5h6a3.5 3.5 0 0 1 3.5 3.5V20a2.5 2.5 0 0 0-2.5-2.5h-7z"/><path d="M21.5 5h-6A3.5 3.5 0 0 0 12 8.5V20a2.5 2.5 0 0 1 2.5-2.5h7z"/>',
  message: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.6a8.5 8.5 0 1 1 15.6-4.4z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9z"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
  chevR: '<path d="m9.5 6 6 6-6 6"/>',
  chevD: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  check: '<path d="M19.5 6.5 9.5 17 4.5 12"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.75"/><path d="m8.5 12.2 2.4 2.4 4.8-4.8"/>',
  clock: '<circle cx="12" cy="12" r="8.75"/><path d="M12 7.5V12l3 2"/>',
  shield: '<path d="M12 3.2 19 6v5.6c0 4.4-3 8-7 9.2-4-1.2-7-4.8-7-9.2V6z"/><path d="m9.2 12 2 2 3.8-3.8"/>',
  pen: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3.5V9h5.5M8.5 13.5h7M8.5 17h4.5"/>',
  flask: '<path d="M9.5 3.5h5M10.3 3.5v6L5 18.2a1.5 1.5 0 0 0 1.3 2.3h11.4a1.5 1.5 0 0 0 1.3-2.3l-5.3-8.7v-6M7.6 15h8.8"/>',
  clipboard: '<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3.5h6v1"/><path d="m9 13 2 2 4-4"/>',
  wallet: '<rect x="3.5" y="6" width="17" height="13.5" rx="2.5"/><path d="M3.5 10h17M15.5 15h2"/>',
  send: '<path d="M20.5 3.5 11 13M20.5 3.5 14.5 20.5l-3.5-7.5-7.5-3.5z"/>',
  file: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3.5V9h5.5M8.5 13h7M8.5 16.5h7"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7"/><path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01M9 15h.01M12 15h.01M15 15h.01M9 18h.01M12 18h.01M15 18h.01" stroke-width="2.4"/>',
  globe: '<circle cx="12" cy="12" r="8.75"/><path d="M3.25 12h17.5M12 3.25c2.4 2.4 3.6 5.3 3.6 8.75S14.4 18.4 12 20.75C9.6 18.4 8.4 15.5 8.4 12S9.6 5.6 12 3.25z"/>',
  lang: '<path d="M3.5 5.5h9M8 3.5v2M10.5 5.5c-.8 3.6-3 6.4-6.5 8M5.8 9c1 1.8 2.6 3.2 4.7 4.3M12.5 20.5l4-9 4 9M13.8 17.5h5.4"/>',
  monitor: '<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  run: '<path d="M3 12h4l2.5-7 5 14 2.5-7h4"/>',
  palette: '<path d="M12 20.75a8.75 8.75 0 1 1 8.75-8.75c0 2.1-1.7 3.4-3.8 3.4h-1.6a1.6 1.6 0 0 0-1.2 2.7 1.6 1.6 0 0 1-1.2 2.65z"/><path d="M7.6 11.2h.01M9.8 7.6h.01M14.2 7.6h.01M16.6 11.2h.01" stroke-width="2.6"/>',
  englishBook: '<path d="M5 5a1.5 1.5 0 0 1 1.5-1.5h12v14H6.5A1.5 1.5 0 0 0 5 19z"/><path d="M5 19a1.5 1.5 0 0 0 1.5 1.5h12v-3M9 8h6"/>',
  cup: '<path d="M4.5 8.5h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.5 10h1.3a2.5 2.5 0 0 1 0 5h-1.3M8.5 3.5v2M12.5 3.5v2"/>',
  fork: '<path d="M6 3.5v6.5a2 2 0 0 0 4 0V3.5M8 12v8.5M17.5 20.5v-17c-2 1.3-3 4-3 7.3h3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>',
  search: '<circle cx="11" cy="11" r="6.75"/><path d="m20.5 20.5-4.7-4.7"/>',
  home2: '<path d="M3 21h18M5 21V10l7-5.5 7 5.5v11M10 21v-5h4v5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ic = (name, size = 24, extra = '') =>
  `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

/* ------------------------------------------------------------------ demo data */
// Tuesday 15 December 2026, 10:05 am. Fake people only.
const LESSONS = [
  { t: '7:45 am', end: '8:00 am', s: 'Devotion', r: 'Main hall', who: 'Whole school', icon: 'sun', done: true, kind: 'devotion' },
  { t: '8:00 am', end: '8:40 am', s: 'English Language', r: 'Room 12', who: 'Mrs K. Brown', icon: 'englishBook', done: true },
  { t: '8:40 am', end: '9:20 am', s: 'Integrated Science', r: 'Lab 2', who: 'Mr O. Grant', icon: 'flask', done: true },
  { brk: 'Break', t: '9:20 am', end: '9:35 am', mins: '15 minutes', icon: 'cup' },
  { t: '9:35 am', end: '10:15 am', s: 'Mathematics', r: 'Room 12', who: 'Mr D. Campbell', icon: 'calc', now: true },
  { t: '10:15 am', end: '10:55 am', s: 'Spanish', r: 'Room 8', who: 'Ms A. Reid', icon: 'lang' },
  { t: '10:55 am', end: '11:35 am', s: 'Social Studies', r: 'Room 14', who: 'Mr T. Morgan', icon: 'globe' },
  { t: '11:35 am', end: '12:15 pm', s: 'Information Technology', r: 'Computer lab', who: 'Miss S. Henry', icon: 'monitor' },
  { brk: 'Lunch', t: '12:15 pm', end: '1:00 pm', mins: '45 minutes', icon: 'fork' },
  { t: '1:00 pm', end: '1:40 pm', s: 'Physical Education', r: 'Field', who: 'Mr R. Bailey', icon: 'run' },
  { t: '1:40 pm', end: '2:20 pm', s: 'Visual Arts', r: 'Art room', who: 'Mrs J. Thompson', icon: 'palette' },
];
const WEEK = [
  ['Mon', '14'], ['Tue', '15'], ['Wed', '16'], ['Thu', '17'], ['Fri', '18'],
];

/* ------------------------------------------------------------------ shared chrome */
const statusBar = () => `
  <div class="status">
    <span class="st-time">10:05</span>
    <span class="island"></span>
    <span class="st-icons">
      <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.6 8.6 0 0 1 6-2.4zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.3-1.3A6.6 6.6 0 0 0 8 4a6.6 6.6 0 0 0-4.7 1.8l1.3 1.3c.9-.8 2.1-1.3 3.4-1.3zM8 9.4l2-2a2.9 2.9 0 0 0-4 0z"/></svg>
      <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="16" height="9" rx="2"/><path d="M25 4.5v4a2 2 0 0 0 0-4z" opacity=".45"/></svg>
    </span>
  </div>`;

const demoPill = () => `<span class="demo-pill">Demo data &ndash; not real</span>`;

const crest = (cls = '') => `
  <svg class="crest ${cls}" width="28" height="32" viewBox="0 0 28 32" aria-hidden="true">
    <path class="crest-shield" d="M14 1.5 25.5 5v10.2c0 7.3-4.9 12.6-11.5 15.3C7.4 27.8 2.5 22.5 2.5 15.2V5z"/>
    <path class="crest-mark" d="M8.5 10.5h4.2c3.6 0 5.8 2.2 5.8 5.5s-2.2 5.5-5.8 5.5H8.5z"/>
    <path class="crest-line" d="M8.5 25.2c3.5-1.4 7.5-1.4 11 0"/>
  </svg>`;

const TABS = [
  ['home', 'Home'], ['calendar', 'Timetable'], ['book', 'Homework'], ['message', 'Messages'], ['grid', 'More'],
];
const tabBar = (active) => `
  <nav class="tabbar">
    ${TABS.map(([i, l]) => `<span class="tab${l === active ? ' on' : ''}">${ic(i, 26)}<span>${l}</span></span>`).join('')}
  </nav>
  <span class="home-ind"></span>`;

const phone = ({ dir, theme, body, tab, extra = '' }) => `
  <div class="phone ${dir} ${theme} ${extra}">
    <div class="screen">
      ${statusBar()}
      <div class="scroll">${body}</div>
      ${tabBar(tab)}
    </div>
  </div>`;

/* ------------------------------------------------------------------ A. Calm cards */
const homeA = (opt = false) => `
  ${opt ? `<div class="tint">
    <svg class="hills" viewBox="0 0 390 64" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 40c40-12 70-28 112-25s62 18 98 15 58-26 96-29 58 10 84 18"/>
      <path d="M0 58c52-9 88-15 134-12s80 12 122 9 82-13 134-10"/>
    </svg>` : ''}
  <div class="topbar">
    <span class="school">${crest()}<span>Demo High School</span></span>
    <span class="topbar-r"><span class="iconbtn">${ic('bell', 22)}<i class="badge-dot"></i></span><span class="avatar">MW</span></span>
  </div>
  <div class="center-head">
    ${demoPill()}
    <p class="t15 sub">Tuesday 15 December 2026</p>
    <h1 class="t28">Good morning, Marcia</h1>
  </div>
  ${opt ? '</div>' : ''}
  <div class="pad">
    <div class="row2">
      <div class="card tile">
        <p class="tile-h">${ic('user', 18)}Jaheim</p>
        <p class="big red">53.3<small>%</small></p>
        <p class="t13 sub">Attendance this term</p>
        <div class="bar"><i style="width:53.3%"></i><b style="left:90%"></b></div>
        <p class="t13 red">Below the 90% target</p>
      </div>
      <div class="card tile">
        <p class="tile-h">${ic('user', 18)}Kemar</p>
        <p class="big red">80<small>%</small></p>
        <p class="t13 sub">Attendance this term</p>
        <div class="bar"><i style="width:80%"></i><b style="left:90%"></b></div>
        <p class="t13 red">Below the 90% target</p>
      </div>
    </div>

    <div class="card now-card">
      <div class="card-h"><span class="tile-h">${ic('clock', 18)}Jaheim, right now</span><span class="t13 sub">Until 10:15 am ${ic('chevR', 16)}</span></div>
      <p class="t22">Mathematics</p>
      <p class="t15 sub">Room 12 &middot; Mr D. Campbell</p>
      <div class="hair"></div>
      <div class="kv"><span class="t15">Register</span><span class="t15 sub">Not taken yet</span></div>
    </div>

    <div class="sec-h"><h2 class="t22">Needs you</h2><span class="t15 link">See all</span></div>
    <div class="group">
      <div class="lrow">
        <span class="lic">${ic('shield', 20)}</span>
        <span class="ltext"><span class="t17">Consent for Jaheim</span><span class="t13 sub">Waiting since 10 December</span></span>
        <span class="btn-sm">Review</span>
      </div>
      <div class="lrow">
        <span class="lic">${ic('pen', 20)}</span>
        <span class="ltext"><span class="t17">Mathematics homework</span><span class="t13 sub">Jaheim &middot; Fractions worksheet</span></span>
        <span class="t15 orange">Tomorrow</span>
      </div>
      <div class="lrow">
        <span class="lic">${ic('flask', 20)}</span>
        <span class="ltext"><span class="t17">Biology SBA, stage 3</span><span class="t13 sub">Kemar &middot; Analysis</span></span>
        <span class="t15 sub">Fri 18 Dec</span>
      </div>
      <div class="lrow">
        <span class="lic">${ic('wallet', 20)}</span>
        <span class="ltext"><span class="t17">Term 2 fees</span><span class="t13 sub">Due Friday 8 January 2027</span></span>
        <span class="t15 sub num">J$18,500</span>
      </div>
    </div>
  </div>`;

const weekStrip = (style) => `
  <div class="week ${style}">
    ${WEEK.map(([d, n]) => `<span class="wd${n === '15' ? ' on' : ''}"><span class="dname">${d}</span><span class="dnum">${n}</span></span>`).join('')}
  </div>`;

const ttA = () => `
  <div class="topbar">
    <span class="school">${crest()}<span>Demo High School</span></span>
    <span class="topbar-r"><span class="iconbtn">${ic('search', 22)}</span><span class="avatar">MW</span></span>
  </div>
  <div class="center-row">${demoPill()}</div>
  <div class="pad">
    <div class="title-row">
      <h1 class="t34 left">Timetable</h1>
      <span class="switch">Jaheim ${ic('chevD', 16)}</span>
    </div>
    <div class="seg"><span class="on">Day</span><span>Week</span></div>
    ${weekStrip('a')}
    <p class="t13 sub cap">Tuesday 15 December 2026</p>
    <div class="group agenda">
      ${LESSONS.map((l) => l.brk
        ? `<div class="brk"><span class="t13 sub">${l.brk} &middot; ${l.t} to ${l.end}</span></div>`
        : `<div class="arow${l.now ? ' now' : ''}${l.done ? ' done' : ''}">
            <span class="atime num"><span class="t15">${l.t}</span><span class="t13 sub">${l.end}</span></span>
            <span class="atext"><span class="t17">${l.s}</span><span class="t13 sub">${l.r} &middot; ${l.who}</span></span>
            ${l.now ? `<span class="now-pill">Now</span>` : l.done ? `<span class="done-ic">${ic('check', 18)}</span>` : ''}
          </div>`).join('')}
    </div>
  </div>`;

/* ------------------------------------------------------------------ B. Bold summary */
const homeB = () => `
  <div class="topbar b">
    <span class="avatar">MW</span>
    <span class="switch">Jaheim ${ic('chevD', 16)}</span>
    <span class="iconbtn">${ic('bell', 22)}<i class="badge-dot"></i></span>
  </div>
  <div class="pad">
    <div class="center-row">${demoPill()}</div>
    <div class="hero">
      <div class="hero-h"><span class="t15">Attendance this term</span><span class="hero-school">${crest('sm')}Grade 7</span></div>
      <p class="hero-num">53.3<small>%</small></p>
      <p class="t15 hero-red">Below the 90% target &middot; 8 of 15 days</p>
      <div class="hero-bar"><i style="width:53.3%"></i><b style="left:90%"></b></div>
      <span class="btn-main">${ic('send', 20)}Send an absence note</span>
    </div>
    <div class="quick">
      <span class="q"><span class="qc">${ic('message', 22)}</span><span class="t13">Message</span></span>
      <span class="q"><span class="qc">${ic('calendar', 22)}</span><span class="t13">Timetable</span></span>
      <span class="q"><span class="qc">${ic('wallet', 22)}</span><span class="t13">Fees</span></span>
      <span class="q"><span class="qc">${ic('file', 22)}</span><span class="t13">Report</span></span>
    </div>
    <div class="sec-h b"><h2 class="t17 strong">Needs you</h2><span class="t15 link">See all</span></div>
    <div class="plain">
      <div class="prow">
        <span class="pic">${ic('shield', 20)}</span>
        <span class="ptext"><span class="t17">Consent for Jaheim</span><span class="t13 sub">Since Thursday 10 December</span></span>
        <span class="t15 orange">Waiting</span>
      </div>
      <div class="prow">
        <span class="pic">${ic('pen', 20)}</span>
        <span class="ptext"><span class="t17">Mathematics homework</span><span class="t13 sub">Fractions worksheet</span></span>
        <span class="t15 orange">Tomorrow</span>
      </div>
      <div class="prow">
        <span class="pic">${ic('flask', 20)}</span>
        <span class="ptext"><span class="t17">Biology SBA, stage 3</span><span class="t13 sub">Kemar &middot; Analysis</span></span>
        <span class="t15 sub">Fri 18 Dec</span>
      </div>
    </div>
    <div class="sec-h b"><h2 class="t17 strong">Today</h2></div>
    <div class="plain">
      <div class="prow">
        <span class="pic">${ic('clipboard', 20)}</span>
        <span class="ptext"><span class="t17">Register</span><span class="t13 sub">Usually taken by 8:15 am</span></span>
        <span class="t15 sub">Not taken yet</span>
      </div>
    </div>
  </div>`;

const ttB = () => `
  <div class="topbar b">
    <span class="avatar">MW</span>
    <span class="switch">Jaheim ${ic('chevD', 16)}</span>
    <span class="iconbtn">${ic('search', 22)}</span>
  </div>
  <div class="pad">
    <div class="center-row">${demoPill()}</div>
    <h1 class="t28 left tt-title">Timetable</h1>
    <div class="hero tt">
      <div class="hero-h"><span class="now-pill inv">Now</span><span class="t15">9:35 to 10:15 am</span></div>
      <p class="t28 hero-title">Mathematics</p>
      <p class="t15 hero-sub">Room 12 &middot; Mr D. Campbell</p>
      <div class="hero-bar"><i style="width:75%"></i></div>
      <div class="hero-next"><span class="t13 hero-sub">Next at 10:15 am</span><span class="t15">Spanish &middot; Room 8</span></div>
    </div>
    ${weekStrip('b')}
    <div class="plain tt">
      <div class="prow done">
        <span class="pic">${ic('check', 20)}</span>
        <span class="ptext"><span class="t17">Earlier today</span><span class="t13 sub">Devotion, English, Science</span></span>
        <span class="pright">${ic('chevD', 18)}</span>
      </div>
      ${LESSONS.filter((l) => !l.done && l.t !== '9:20 am').map((l) => l.brk
        ? `<div class="pgroup"><span class="t13 sub">${l.brk} &middot; ${l.mins}</span><span class="t13 sub num">${l.t}</span></div>`
        : `<div class="prow${l.now ? ' now' : ''}${l.done ? ' done' : ''}">
            <span class="pic">${ic(l.icon, 20)}</span>
            <span class="ptext"><span class="t17">${l.s}</span><span class="t13 sub">${l.r} &middot; ${l.who}</span></span>
            <span class="pright num"><span class="t15">${l.t}</span>${l.now ? '<span class="t13 green-t">Now</span>' : ''}</span>
          </div>`).join('')}
    </div>
  </div>`;

/* ------------------------------------------------------------------ C. Friendly learning */
const ring = (pct, size = 76) => {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
  </svg>`;
};

// Hand-drawn empty-state illustration: an opened letter with a tick, a sprig, a little sun.
const illo = () => `
  <svg class="illo" width="200" height="132" viewBox="0 0 200 132" aria-hidden="true">
    <path class="il-soft" d="M30 118c18-3 40-2 66-3.4s54 1.6 74-1.1" />
    <path class="il-fill" d="M55.5 63.2 99.6 33.8c.8-.5 1.8-.5 2.6 0l43.9 29.6v49.4c0 1.6-1.2 2.7-2.8 2.7H58.2c-1.5 0-2.8-1.2-2.8-2.8z"/>
    <path class="il-card" d="M66.4 76.5 66 44.6c0-2.3 1.7-3.9 4-3.9l61.2.4c2.2 0 3.9 1.8 3.9 4l-.2 31.8"/>
    <path class="il-line" d="M78.5 53.3c9.4-.6 18.5-.4 26.7.2M78.4 62.6c13.8-.5 28.7-.3 43.7.4"/>
    <circle class="il-ok" cx="122.4" cy="53.6" r="9.2"/>
    <path class="il-ok-line" d="m118.2 53.9 3 3 5.3-6"/>
    <path class="il-card" d="M55.6 64.1 98.4 92.6c1.5 1 3.4 1 4.9 0l42.8-28.8v49c0 1.6-1.3 2.9-2.9 2.9H58.3c-1.5 0-2.7-1.2-2.7-2.7z"/>
    <path class="il-line" d="M56.6 114 88.2 85.4M145.2 114.3l-32-28.7"/>
    <path class="il-line" d="M164.5 117.4c-1.6-12.4.3-24.6 6.8-35.4"/>
    <path class="il-leaf" d="M166.2 100.5c-7.9-.8-12.6-6.2-13.4-12.9 7.3.2 12.6 5.4 13.4 12.9z"/>
    <path class="il-leaf" d="M168.6 90.4c1.6-7.4 7.4-11.6 14.2-11.4-1.3 7.2-7 11.4-14.2 11.4z"/>
    <path class="il-leaf" d="M171 82.4c-4-6-3.2-12.6 1.4-17.3 3.6 5.6 2.9 12.3-1.4 17.3z"/>
    <circle class="il-line" cx="36.5" cy="40.5" r="7.6"/>
    <path class="il-line" d="M36.6 25.4v3.6M36.4 52.2v3.5M21.6 40.4h3.6M48 40.6h3.6M26 30l2.5 2.4M44.6 48.7l2.5 2.5M26.1 51l2.5-2.5M44.8 32.4l2.4-2.5"/>
    <path class="il-line" d="M150.4 28.6v8.4M146.2 32.8h8.4M171.8 46.4v5.2M169.2 49h5.2"/>
  </svg>`;

const homeC = () => `
  <div class="topbar">
    <span class="school">${crest()}<span>Demo High School</span></span>
    <span class="topbar-r"><span class="iconbtn">${ic('bell', 22)}<i class="badge-dot"></i></span><span class="avatar">MW</span></span>
  </div>
  <div class="center-head c">
    ${demoPill()}
    <h1 class="t34 rounded">Good morning,<br>Marcia</h1>
    <p class="t17 sub">Tuesday 15 December 2026</p>
  </div>
  <div class="pad">
    <div class="kids">
      <div class="kid">
        <span class="ring-wrap">${ring(53.3)}<span class="kid-av">J</span></span>
        <span class="t17 strong rounded">Jaheim</span>
        <span class="t13 sub">Grade 7</span>
        <span class="chip red">53.3% attendance</span>
      </div>
      <div class="kid">
        <span class="ring-wrap">${ring(80)}<span class="kid-av">K</span></span>
        <span class="t17 strong rounded">Kemar</span>
        <span class="t13 sub">Grade 10</span>
        <span class="chip red">80% attendance</span>
      </div>
    </div>
    <p class="t13 sub center">This term so far. The school&rsquo;s target is 90%.</p>

    <h2 class="t22 rounded sec-c">Things to do <span class="count">3</span></h2>
    <div class="ctasks">
      <div class="ctask">
        <span class="cic">${ic('shield', 22)}</span>
        <span class="ctext"><span class="t17 strong">Consent form</span><span class="t13 sub">Jaheim &middot; since 10 December</span></span>
        <span class="chip orange">Waiting</span>
      </div>
      <div class="ctask">
        <span class="cic">${ic('pen', 22)}</span>
        <span class="ctext"><span class="t17 strong">Homework</span><span class="t13 sub">Jaheim &middot; Mathematics</span></span>
        <span class="chip orange">Tomorrow</span>
      </div>
      <div class="ctask">
        <span class="cic">${ic('flask', 22)}</span>
        <span class="ctext"><span class="t17 strong">Biology SBA</span><span class="t13 sub">Kemar &middot; stage 3, analysis</span></span>
        <span class="chip">Fri 18 Dec</span>
      </div>
    </div>
    <span class="btn-c">Review Jaheim&rsquo;s consent</span>

    <h2 class="t22 rounded sec-c">From the school</h2>
    <div class="empty">
      ${illo()}
      <p class="t22 rounded">All caught up</p>
      <p class="t15 sub">No new notices from Demo High School. We will let you know when there is one.</p>
    </div>
  </div>`;

const ttC = () => `
  <div class="topbar">
    <span class="school">${crest()}<span>Demo High School</span></span>
    <span class="topbar-r"><span class="iconbtn">${ic('search', 22)}</span><span class="avatar">MW</span></span>
  </div>
  <div class="center-head c tt">
    ${demoPill()}
    <h1 class="t34 rounded">Jaheim&rsquo;s day</h1>
    <p class="t17 sub">Grade 7 &middot; 8 lessons &middot; home at 2:20 pm</p>
  </div>
  <div class="pad">
    ${weekStrip('c')}
    <div class="ctl">
      ${LESSONS.map((l) => l.brk
        ? `<div class="cbrk">${ic(l.icon, 18)}<span class="t15">${l.brk} &middot; ${l.mins}</span></div>`
        : `<div class="clesson${l.now ? ' now' : ''}${l.done ? ' done' : ''}">
            <span class="cic">${ic(l.icon, 22)}</span>
            <span class="ctext">
              ${l.now ? '<span class="now-pill">Now &middot; 10 minutes left</span>' : ''}
              <span class="${l.now ? 't22' : 't17'} strong rounded">${l.s}</span>
              <span class="t13 sub">${l.t} &middot; ${l.r} &middot; ${l.who}</span>
              ${l.now ? '<span class="cbar"><i style="width:75%"></i></span>' : ''}
            </span>
            ${l.done ? `<span class="done-c">${ic('check', 16)}</span>` : ''}
          </div>`).join('')}
    </div>
  </div>`;

/* ------------------------------------------------------------------ page */
const css = String.raw`
:root{color-scheme:light;
  --sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Inter",Roboto,"Segoe UI",system-ui,sans-serif;
  --round:ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Inter",Roboto,system-ui,sans-serif;}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#e8e8ed;color:#0f1419;font-family:var(--sans);-webkit-font-smoothing:antialiased;padding:48px 0 80px}
.ic{fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex:none;display:block}

/* showcase page */
.intro{max-width:1880px;margin:0 auto 40px;padding:0 48px}
.intro h1{font-size:34px;line-height:41px;font-weight:600;letter-spacing:-.02em}
.intro p{font-size:17px;line-height:26px;color:#3c4650;max-width:820px;margin-top:12px}
.intro .demo-pill{margin-top:16px}
.dir{max-width:1880px;margin:0 auto 48px;padding:40px 48px 48px;background:#fff;border-radius:32px}
.dir.opt{background:#fff;outline:2px dashed #a84a00;outline-offset:-2px}
.dir-h{display:flex;align-items:flex-start;gap:20px;margin-bottom:32px}
.letter{width:48px;height:48px;border-radius:14px;background:#0f1419;color:#fff;font-size:22px;font-weight:600;display:grid;place-items:center;flex:none}
.dir-h h2{font-size:28px;line-height:34px;font-weight:600;letter-spacing:-.015em;display:flex;gap:12px;align-items:center}
.tag{font-size:13px;line-height:18px;font-weight:600;padding:4px 10px;border-radius:99px;background:#eef6f2;color:#0b6b4f;letter-spacing:0}
.tag.warn{background:#fff3e0;color:#8a3d00}
.dir-h p{font-size:15px;line-height:22px;color:#3c4650;margin-top:6px;max-width:1180px}
.dir-h p b{color:#0f1419;font-weight:600}
.phones{display:flex;gap:40px;justify-content:center}
.ph-wrap{display:flex;flex-direction:column;align-items:center;gap:16px}
.ph-label{font-size:15px;line-height:20px;font-weight:600;color:#0f1419}
.ph-label span{color:#536471;font-weight:400}
.phones.row2nd{margin-top:40px}
.scrolled .scroll>:first-child{margin-top:-536px}
.opt.scrolled .scroll>:first-child{margin-top:-420px}
.opt.scrolled .status{background:var(--page)}

/* device */
.phone{width:410px;height:864px;border-radius:64px;padding:10px;background:#1c1c1e;box-shadow:0 0 0 1px #3a3a3c inset,0 30px 60px -30px rgba(0,0,0,.35)}
.screen{position:relative;width:390px;height:844px;border-radius:54px;overflow:hidden;background:var(--page);color:var(--ink)}
.scroll{position:absolute;inset:54px 0 0 0;overflow:hidden;padding-bottom:110px}
.status{position:absolute;top:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 30px 0 44px;z-index:3;background:var(--page)}
.st-time{font-size:17px;font-weight:600;letter-spacing:-.01em;width:54px}
.st-icons{display:flex;gap:6px;align-items:center;fill:currentColor}
.island{position:absolute;left:50%;top:11px;transform:translateX(-50%);width:124px;height:36px;border-radius:20px;background:#000}
.night .island{background:#000;box-shadow:0 0 0 1px #1c1c1e}
.tabbar{position:absolute;left:0;right:0;bottom:0;height:84px;padding:7px 8px 0;display:grid;grid-template-columns:repeat(5,1fr);background:var(--bar);border-top:.5px solid var(--line);z-index:3}
.tab{display:flex;flex-direction:column;align-items:center;gap:3px;color:var(--tabi);font-size:12px;line-height:16px;letter-spacing:.01em}
.tab.on{color:var(--tabon);font-weight:600}
.home-ind{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:139px;height:5px;border-radius:3px;background:var(--ink);z-index:4}

/* themes: Day and Night tokens */
.day{--page:#f2f2f7;--card:#fff;--bar:#f9f9fb;--ink:#0f1419;--sub:#536471;--line:#dcdee2;--fill:#eceef1;--accent:#0b6b4f;--onaccent:#fff;
  --red:#c0281e;--redbar:#e5372c;--orange:#a84a00;--orange-bg:#fff1e0;--red-bg:#fdecea;--green:#1f7a3a;--tabi:#5d6873;--tabon:#0f1419;
  --demo-bg:#fff4c2;--demo-ink:#6b4f00;--track:#e6e8eb}
.night{--page:#000;--card:#16181c;--bar:#0b0c0d;--ink:#e7e9ea;--sub:#8b98a5;--line:#2f3336;--fill:#202327;--accent:#3ccf8e;--onaccent:#0f1419;
  --red:#ff6b6b;--redbar:#ff5a52;--orange:#ffad1f;--orange-bg:#2a1f0a;--red-bg:#2a1214;--green:#00ba7c;--tabi:#8b98a5;--tabon:#e7e9ea;
  --demo-bg:#2b2405;--demo-ink:#f5c400;--track:#2a2d31}

/* type scale: 34 / 28 / 22 / 17 / 15 / 13, regular and semibold only */
.t34{font-size:34px;line-height:41px;font-weight:600;letter-spacing:-.022em}
.t28{font-size:28px;line-height:34px;font-weight:600;letter-spacing:-.018em}
.t22{font-size:22px;line-height:28px;font-weight:600;letter-spacing:-.012em}
.t17{font-size:17px;line-height:22px;letter-spacing:-.01em}
.t15{font-size:15px;line-height:20px;letter-spacing:-.005em}
.t13{font-size:13px;line-height:18px}
.strong{font-weight:600}
.sub{color:var(--sub)}
.red{color:var(--red)} .orange{color:var(--orange)} .green-t{color:var(--green);font-weight:600}
.link{color:var(--ink);font-weight:600;display:inline-flex;align-items:center;gap:2px}
.num{font-variant-numeric:tabular-nums}
.center{text-align:center}
.rounded{font-family:var(--round)}
.left{text-align:left}

.demo-pill{display:inline-block;font-size:13px;line-height:18px;font-weight:600;padding:3px 10px;border-radius:99px;background:var(--demo-bg);color:var(--demo-ink);white-space:nowrap}
.intro .demo-pill{background:#fff4c2;color:#6b4f00}

.pad{padding:0 20px}
.topbar{height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 20px}
.school{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;letter-spacing:-.005em}
.topbar-r{display:flex;align-items:center;gap:12px}
.iconbtn{position:relative;width:36px;height:36px;display:grid;place-items:center;color:var(--ink)}
.badge-dot{position:absolute;top:6px;right:7px;width:8px;height:8px;border-radius:50%;background:var(--redbar);box-shadow:0 0 0 2px var(--page)}
.avatar{width:36px;height:36px;border-radius:50%;background:var(--fill);color:var(--ink);font-size:13px;font-weight:600;display:grid;place-items:center;letter-spacing:.02em}
.crest .crest-shield{fill:var(--fill);stroke:var(--sub);stroke-width:1.25}
.crest .crest-mark{fill:none;stroke:var(--ink);stroke-width:2.2;stroke-linejoin:round}
.crest .crest-line{fill:none;stroke:var(--ink);stroke-width:1.6;stroke-linecap:round}
.crest.sm{width:20px;height:23px}

/* ---------- A. Calm cards */
.center-head{text-align:center;padding:16px 20px 32px;display:flex;flex-direction:column;align-items:center;gap:4px}
.center-head .demo-pill{margin-bottom:12px}
.tt-title{margin:0 0 16px}
.dir-a .card{background:var(--card);border-radius:20px;padding:16px}
.dir-a .row2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
.dir-a .tile{display:flex;flex-direction:column;gap:2px}
.tile-h{display:flex;align-items:center;gap:6px;font-size:15px;line-height:20px;font-weight:600;color:var(--ink)}
.tile-h .ic{color:var(--sub)}
.dir-a .tile .tile-h{margin-bottom:12px}
.big{font-size:34px;line-height:41px;font-weight:600;letter-spacing:-.022em;font-variant-numeric:tabular-nums}
.big small{font-size:22px;font-weight:600;margin-left:1px}
.bar{position:relative;height:6px;border-radius:3px;background:var(--track);margin:12px 0 8px}
.bar i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--redbar)}
.bar b{position:absolute;top:-3px;width:2px;height:12px;border-radius:1px;background:var(--ink)}
.card-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.card-h .t13{display:flex;align-items:center;gap:2px}
.dir-a .now-card .t22{margin-bottom:2px}
.hair{height:.5px;background:var(--line);margin:16px 0 14px}
.kv{display:flex;justify-content:space-between}
.sec-h{display:flex;justify-content:space-between;align-items:baseline;margin:32px 4px 12px}
.dir-a .group{background:var(--card);border-radius:20px;overflow:hidden}
.lrow{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 16px;position:relative}
.lrow+.lrow::before{content:"";position:absolute;top:0;left:60px;right:0;height:.5px;background:var(--line)}
.lic{width:32px;height:32px;border-radius:10px;background:var(--fill);display:grid;place-items:center;color:var(--ink);flex:none}
.ltext{display:flex;flex-direction:column;flex:1;min-width:0}
.btn-sm{background:var(--accent);color:var(--onaccent);font-size:15px;font-weight:600;line-height:20px;padding:6px 14px;border-radius:99px}

/* A timetable */
.title-row{display:flex;align-items:center;justify-content:space-between;margin:8px 0 16px}
.seg{display:grid;grid-template-columns:1fr 1fr;background:var(--fill);border-radius:10px;padding:2px;margin-bottom:16px}
.seg span{text-align:center;font-size:15px;line-height:20px;padding:6px 0;border-radius:8px;color:var(--ink)}
.seg .on{background:var(--card);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.night .seg .on{background:#3a3d41;box-shadow:none}
.who-row{display:flex;justify-content:space-between;align-items:center;margin:0 4px 12px}
.week{display:grid;grid-template-columns:repeat(5,1fr);margin-bottom:24px}
.week .wd{display:flex;flex-direction:column;align-items:center;gap:6px;background:none}
.dname{font-size:13px;line-height:18px;color:var(--sub)}
.dnum{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:17px;font-weight:400;font-variant-numeric:tabular-nums;color:var(--ink)}
.week .on .dname{color:var(--ink);font-weight:600}
.week .on .dnum{background:var(--ink);color:var(--page);font-weight:600}
.cap{margin:0 4px 8px}
.dir-a .agenda{background:var(--card);border-radius:20px;overflow:hidden}
.arow{display:flex;align-items:center;gap:16px;min-height:64px;padding:10px 16px;position:relative}
.arow+.arow::before{content:"";position:absolute;top:0;left:104px;right:0;height:.5px;background:var(--line)}
.atime{display:flex;flex-direction:column;width:72px;flex:none}
.atext{display:flex;flex-direction:column;flex:1;min-width:0}
.arow.done .t17{color:var(--sub)}
.done-ic{color:var(--sub)}
.arow.now::after{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 2px 2px 0;background:var(--accent)}
.arow.now .atime .t15{font-weight:600}
.arow.now .t17{font-weight:600}
.now-pill{display:inline-block;align-self:flex-start;background:var(--accent);color:var(--onaccent);font-size:13px;line-height:18px;font-weight:600;padding:2px 10px;border-radius:99px}
.brk{display:flex;align-items:center;gap:12px;padding:8px 16px 8px 104px;background:var(--page);}
.night.dir-a .brk{background:#0b0c0d}

/* ---------- B. Bold summary */
.dir-b.day{--page:#fff;--bar:#fff;--fill:#f0f2f4}
.dir-b.night{--card:#000}
.topbar.b{padding:0 20px}
.switch{display:flex;align-items:center;gap:4px;font-size:17px;font-weight:600;padding:7px 14px;border-radius:99px;background:var(--fill)}
.center-row{display:flex;justify-content:center;margin:4px 0 16px}
.hero{border-radius:24px;padding:20px;background:var(--hero);color:var(--hero-ink)}
.day .hero{--hero:#0f1419;--hero-ink:#fff;--hero-sub:#aab4bd;--hero-track:#2f3640;--hero-red:#ff8a80;--hero-bar:#ff6b61;--hero-btn:#3ccf8e;--hero-on:#0f1419}
.night .hero{--hero:#fff;--hero-ink:#0f1419;--hero-sub:#536471;--hero-track:#e6e8eb;--hero-red:#c0281e;--hero-bar:#e5372c;--hero-btn:#0b6b4f;--hero-on:#fff}
.hero-h{display:flex;justify-content:space-between;align-items:center}
.hero-h .t15{color:var(--hero-sub)}
.hero-school{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--hero-sub)}
.hero .crest-shield{fill:transparent;stroke:var(--hero-sub)}
.hero .crest-mark,.hero .crest-line{stroke:var(--hero-ink)}
.hero-num{font-size:34px;line-height:41px;font-weight:600;letter-spacing:-.03em;margin-top:16px;font-variant-numeric:tabular-nums;transform-origin:left center}
.dir-b .hero-num{font-size:48px;line-height:56px;margin:16px 0 0;letter-spacing:-.035em}
.hero-num small{font-size:22px;margin-left:2px}
.hero-red{color:var(--hero-red);margin-top:4px}
.hero-bar{position:relative;height:6px;border-radius:3px;background:var(--hero-track);margin:16px 0 20px}
.hero-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--hero-bar)}
.hero.tt .hero-bar i{background:var(--hero-btn)}
.hero-bar b{position:absolute;top:-3px;width:2px;height:12px;background:var(--hero-ink);border-radius:1px}
.btn-main{display:flex;align-items:center;justify-content:center;gap:8px;height:50px;border-radius:14px;background:var(--hero-btn);color:var(--hero-on);font-size:17px;font-weight:600}
.quick{display:grid;grid-template-columns:repeat(4,1fr);margin:24px 0 8px}
.q{display:flex;flex-direction:column;align-items:center;gap:8px}
.qc{width:52px;height:52px;border-radius:50%;background:var(--fill);display:grid;place-items:center;color:var(--ink)}
.sec-h.b{margin:24px 0 4px}
.plain .prow{display:flex;align-items:center;gap:14px;min-height:68px;padding:8px 0;position:relative}
.plain .prow+.prow::before{content:"";position:absolute;top:0;left:58px;right:0;height:.5px;background:var(--line)}
.pic{width:44px;height:44px;border-radius:50%;background:var(--fill);display:grid;place-items:center;color:var(--ink);flex:none}
.ptext{display:flex;flex-direction:column;flex:1;min-width:0}
.pright{display:flex;flex-direction:column;align-items:flex-end}
.prow.done .t17{color:var(--sub)}
.prow.done .pic{color:var(--sub)}
.prow.now .t17{font-weight:600}
.prow.now .pic{background:var(--accent);color:var(--onaccent)}
.pgroup{display:flex;justify-content:space-between;padding:12px 0 8px;border-top:.5px solid var(--line);border-bottom:.5px solid var(--line);margin:4px 0}
.hero.tt .hero-h{justify-content:flex-start;gap:12px}
.hero-title{margin-top:16px}
.hero-sub{color:var(--hero-sub)}
.now-pill.inv{background:var(--hero-btn);color:var(--hero-on)}
.hero.tt .hero-bar{margin:16px 0}
.hero-next{display:flex;justify-content:space-between;align-items:baseline;padding-top:14px;border-top:.5px solid var(--hero-track)}
.week.b{margin:24px 0 8px}
.week.b .wd{padding:8px 0;border-radius:14px}
.week.b .on{background:var(--fill)}
.week.b .on .dnum{background:none;color:var(--ink)}
.week.b .dnum{height:24px}

/* ---------- C. Friendly learning */
.dir-c.day{--page:#fff;--bar:#fff;--fill:#f1f3f5;--cline:#e3e6e9}
.dir-c.night{--cline:#2f3336;--card:#000}
.center-head.c{padding:8px 20px 24px}
.center-head.c .t34{font-weight:600;letter-spacing:-.01em}
.kids{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.kid{display:flex;flex-direction:column;align-items:center;gap:2px;padding:20px 12px 16px;border:2px solid var(--cline);border-bottom-width:4px;border-radius:24px;background:var(--card)}
.ring-wrap{position:relative;width:76px;height:76px;margin-bottom:10px}
.ring{position:absolute;inset:0}
.ring-bg{fill:none;stroke:var(--track);stroke-width:7}
.ring-fg{fill:none;stroke:var(--redbar);stroke-width:7;stroke-linecap:round}
.kid-av{position:absolute;inset:13px;border-radius:50%;background:var(--fill);display:grid;place-items:center;font-family:var(--round);font-size:22px;font-weight:600}
.chip{display:inline-block;font-size:13px;line-height:18px;font-weight:600;padding:4px 10px;border-radius:99px;background:var(--fill);color:var(--sub);white-space:nowrap}
.chip.red{background:var(--red-bg);color:var(--red);margin-top:10px}
.chip.orange{background:var(--orange-bg);color:var(--orange)}
.kids+.t13{margin-top:12px}
.sec-c{margin:32px 4px 12px;display:flex;align-items:center;gap:8px}
.count{font-family:var(--sans);font-size:13px;line-height:18px;font-weight:600;min-width:24px;height:24px;border-radius:12px;background:var(--ink);color:var(--page);display:grid;place-items:center;padding:0 7px}
.ctasks{display:flex;flex-direction:column;gap:12px}
.ctask,.clesson{display:flex;align-items:center;gap:14px;padding:14px 16px;border:2px solid var(--cline);border-bottom-width:4px;border-radius:22px;background:var(--card)}
.cic{width:44px;height:44px;border-radius:14px;background:var(--fill);display:grid;place-items:center;color:var(--ink);flex:none}
.ctext{display:flex;flex-direction:column;flex:1;min-width:0;gap:1px}
.btn-c{display:flex;justify-content:center;align-items:center;height:54px;margin-top:16px;border-radius:18px;background:var(--accent);color:var(--onaccent);font-family:var(--round);font-size:17px;font-weight:600;box-shadow:0 4px 0 var(--accent-edge)}
.day.dir-c{--accent-edge:#064a36}
.night.dir-c{--accent-edge:#1f8a5b}
.empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:24px 24px 28px;border:2px dashed var(--cline);border-radius:24px}
.empty .t15{max-width:270px}
.illo{margin-bottom:8px}
.illo path,.illo circle{stroke-linecap:round;stroke-linejoin:round}
.il-soft{fill:none;stroke:var(--cline);stroke-width:3}
.il-fill{fill:var(--fill);stroke:var(--ink);stroke-width:2.2}
.il-card{fill:var(--card);stroke:var(--ink);stroke-width:2.2}
.il-line{fill:none;stroke:var(--ink);stroke-width:2.2}
.il-leaf{fill:var(--fill);stroke:var(--ink);stroke-width:2}
.il-ok{fill:var(--accent);stroke:none}
.il-ok-line{fill:none;stroke:var(--onaccent);stroke-width:2.4}
.center-head.c.tt{padding-bottom:24px}
.week.c{gap:8px;margin-bottom:24px}
.week.c .wd{border:2px solid var(--cline);border-bottom-width:4px;border-radius:18px;padding:10px 0 8px;gap:0}
.week.c .dnum{height:28px;font-family:var(--round);font-size:22px;font-weight:600}
.week.c .on{background:var(--ink);border-color:var(--ink)}
.week.c .on .dname,.week.c .on .dnum{color:var(--page);background:none}
.ctl{display:flex;flex-direction:column;gap:12px}
.clesson.done{border-color:transparent;background:var(--fill);border-bottom-width:2px}
.clesson.done .cic{background:var(--card);color:var(--sub)}
.clesson.done .t17{color:var(--sub)}
.done-c{width:28px;height:28px;border-radius:50%;background:var(--card);display:grid;place-items:center;color:var(--sub)}
.clesson.now{border-color:var(--accent);padding:18px 16px;align-items:flex-start}
.clesson.now .cic{background:var(--accent);color:var(--onaccent);width:52px;height:52px;border-radius:16px}
.clesson.now .now-pill{margin-bottom:6px}
.cbar{display:block;height:8px;border-radius:4px;background:var(--track);margin-top:12px;position:relative;overflow:hidden}
.cbar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--accent)}
.cbrk{display:flex;align-items:center;justify-content:center;gap:8px;color:var(--sub);padding:4px 0}

/* ---------- Optional: school colour and time-of-day tint (Q29, Q30) */
.opt.day{--accent:#7a1f2b;--onaccent:#fff;--tabon:#7a1f2b;--tint:#fbf1e1;--tint-line:#e7cfa8}
.opt.night{--accent:#f2a7b0;--onaccent:#2a0a0f;--tabon:#f2a7b0;--tint:#1d150a;--tint-line:#4a3a22}
.opt .tint{background:var(--tint);position:relative;margin-top:-54px;padding-top:54px}
.opt .status{background:var(--tint)}
.opt .hills{position:absolute;left:0;right:0;bottom:0;width:100%;height:64px}
.opt .hills path,.opt .hills circle{fill:none;stroke:var(--tint-line);stroke-width:1.5}
.opt .topbar,.opt .center-head{position:relative}
.opt .center-head{padding-bottom:72px}
.opt .pad{padding-top:24px}
.opt .crest .crest-shield{fill:var(--accent);stroke:none}
.opt .crest .crest-mark,.opt .crest .crest-line{stroke:var(--onaccent)}
.opt .school{background:var(--card);padding:4px 12px 4px 6px;border-radius:99px}
`;

const section = ({ id, letter, name, tag, tagCls = '', caption, phones, phones2 = null, cls = '' }) => `
<section class="dir ${cls}" id="${id}">
  <div class="dir-h">
    <span class="letter">${letter}</span>
    <div>
      <h2>${name}${tag ? ` <span class="tag ${tagCls}">${tag}</span>` : ''}</h2>
      <p>${caption}</p>
    </div>
  </div>
  <div class="phones">
    ${phones.map(([label, html]) => `<div class="ph-wrap"><p class="ph-label">${label}</p>${html}</div>`).join('')}
  </div>
  ${phones2 ? `<div class="phones row2nd">
    ${phones2.map(([label, html]) => `<div class="ph-wrap"><p class="ph-label">${label}</p>${html}</div>`).join('')}
  </div>` : ''}
</section>`;

const four = (dir, home, tt) => [
  ['Home <span>&middot; Day</span>', phone({ dir, theme: 'day', body: home(), tab: 'Home' })],
  ['Home <span>&middot; Night</span>', phone({ dir, theme: 'night', body: home(), tab: 'Home' })],
  ['Timetable <span>&middot; Day</span>', phone({ dir, theme: 'day', body: tt(), tab: 'Timetable' })],
  ['Timetable <span>&middot; Night</span>', phone({ dir, theme: 'night', body: tt(), tab: 'Timetable' })],
];

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Step 2a directions</title>
<style>${css}</style>
</head>
<body>
<header class="intro">
  <h1>ScholarHelm JA: three looks for Home and Timetable</h1>
  <p>Step 2a. Pick one direction (question Q28; if you say nothing, A is used). All three keep your colour decisions 51 and 52: white or true black, greys and thin lines, colour only for status, no gradients, and one green for the main action. They differ in layout, type, shape and density. Each phone is 390 px wide, shown in Day and Night. Parent: Mrs Marcia Williams. Today is Tuesday 15 December 2026, 10:05 am.</p>
  ${demoPill()}
</header>

${section({
  id: 'a', letter: 'A', name: 'Calm cards', tag: 'Default',
  caption: '<b>Like Apple Health and Apple Fitness summaries.</b> Each card holds one big number with lots of space around it, then quiet grouped lists with thin lines. What changes from today\'s app: attendance becomes two side-by-side cards, "right now" gets its own card, and the to-do list is one calm group with a single green button. The timetable is a day strip and an agenda with times on the left and a thin green "Now" marker.',
  phones: four('dir-a', () => homeA(), ttA),
})}

${section({
  id: 'b', letter: 'B', name: 'Bold summary',
  caption: '<b>Like Revolut and Monzo.</b> One strong hero card at the top (ink on white in Day, white on black in Night) with the one green button, then round quick actions and plain lists with no boxes. What changes: Home leads with Jaheim\'s attendance as a large number, a child switcher sits in the top bar like an account switcher, and every list row has a round icon. The timetable puts the current lesson in the hero card with time left, then plain rows.',
  phones: four('dir-b', homeB, ttB),
})}

${section({
  id: 'c', letter: 'C', name: 'Friendly learning',
  caption: '<b>Like Duolingo and Headspace.</b> Rounder shapes, bigger and softer headings (SF Pro Rounded on iPhone), chunky outlined cards with a thicker bottom edge, progress rings around each child, and a hand-drawn line illustration when a list is empty. What changes: Home feels warmer and more playful, still with no extra colour. The timetable is a column of rounded lesson cards, finished lessons fade to grey, and the current one is larger with a progress bar.',
  phones: four('dir-c', homeC, ttC),
  phones2: [
    ['Home, scrolled down <span>&middot; Day</span>', phone({ dir: 'dir-c', theme: 'day', body: homeC(), tab: 'Home', extra: 'scrolled' })],
    ['Home, scrolled down <span>&middot; Night</span>', phone({ dir: 'dir-c', theme: 'night', body: homeC(), tab: 'Home', extra: 'scrolled' })],
  ],
})}

${section({
  id: 'opt', cls: 'opt', letter: 'A+', name: 'Calm cards with extras', tag: 'Optional, changes your colour decisions', tagCls: 'warn',
  caption: '<b>Only here so you can answer Q29 and Q30 by looking. Both are off unless you say yes.</b> Q29 school colour: the colour of the demo crest (a deep maroon) replaces green on the crest chip, the one main button and the active tab, and nowhere else. Q30 time-of-day tint: a single flat morning tint with thin hill lines behind the greeting (no gradient); it changes to a different flat tint in the afternoon and evening.',
  phones: [
    ['Home <span>&middot; Day</span>', phone({ dir: 'dir-a', theme: 'day', body: homeA(true), tab: 'Home', extra: 'opt' })],
    ['Home <span>&middot; Night</span>', phone({ dir: 'dir-a', theme: 'night', body: homeA(true), tab: 'Home', extra: 'opt' })],
    ['Home, scrolled down <span>&middot; Day</span>', phone({ dir: 'dir-a', theme: 'day', body: homeA(true), tab: 'Home', extra: 'opt scrolled' })],
  ],
})}
</body>
</html>
`;

writeFileSync(join(here, 'step2a.html'), html);
console.log('wrote', join(here, 'step2a.html'), html.length, 'bytes');
