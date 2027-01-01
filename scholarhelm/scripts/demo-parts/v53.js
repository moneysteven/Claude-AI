  // ======== V53 (Friday 1 January 2027): Stage 4, Helm, the living Helm AI character ========
  // The same as the real app (app/src/helm/character/, HelmImmersive.tsx, HelmCustomise.tsx, and the Edge
  // Function's agent.ts), simulated with this preview's own demo data, no AI service and no key:
  //  1. The Helm AI button is Helm, the living character, in a round 44 pt glass button (VoiceOver: "Helm AI
  //     assistant"). The movement comes from the app's own state machine (v53-engine.js is generated from
  //     app/src/helm/character/engine.ts): float, blink, look around, follow the mouse, an idle trick every
  //     20 to 40 seconds (never twice in a row, never while typing or scrolling, at most one in 20 seconds),
  //     a yawn after 2 minutes idle, perky in the morning, calmer after 9 pm. Only transform and opacity move;
  //     the loop stops when the page is hidden. Reduce Motion: a still Helm with slow blinks.
  //  2. Tap: a boing, then Helm AI opens in immersive mode and Helm jumps from the top bar into the sheet.
  //     Long-press or right-click: it leans in and the quick actions pop out (New chat, Voice mode, Morning
  //     brief, Customise). Reactions: thinking while it answers, done, good news (confetti in the band colour),
  //     an error head shake, a wave on the first open of the day, a dot when a watch alert is waiting.
  //  3. Immersive mode: a calm moving background, Helm at the top (tap it or swipe down to go back), Voice mode
  //     with captions (the browser's own speech recognition and voice), rich cards.
  //  4. Agent: several steps in one checklist card with Confirm all (nothing happens before it), a checklist
  //     and dates from a notice (text files or the labelled sample notice; photos and PDFs need the AI service,
  //     students cannot add photos), watches (limit 10, Settings > Helm AI > Watches), Plan my week, the .ics
  //     calendar file, Prepare tomorrow (teacher drafts) and the weekly report draft (admin).
  //  5. Customise (Settings > Helm AI): style, the 6 characters, body colour (8 swatches and Match app),
  //     accessory, eyes, energy, Calm mode, nickname (16, word filter, "Helm AI" under it), personality,
  //     answer length, the device voice and speed, a live preview, Reset to default; the school admin can fix
  //     options for students. Kept on this phone only.
  const V53 = { chars: new Set(), raf: 0, typingAt: -1e9, scrollAt: -1e9, mouse: null, menu: false, voice: null, plans: {}, acts: {}, seq: 0, lastHelm: 0 };
  const v53Reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; } };
  const v53Esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const v53Store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage is optional */ } },
  };
  const v53Who = () => `${S.role || "guest"}:${(typeof whoAmI === "function" && whoAmI() && whoAmI().id) || ""}`;

  // ---------- The look (the same options and defaults as app/src/helm/character/look.ts) ----------
  const V53_STYLES = [["helm", "Living Helm"], ["orb", "Orb"], ["wheel", "Ship's wheel"], ["book", "Book"], ["star", "Star"], ["bird", "Doctor bird"], ["initials", "Initials"]];
  const V53_COLOURS = [["app", "Match app"], ["emerald", "Emerald"], ["champagne", "Champagne"], ["ocean", "Ocean"], ["plum", "Plum"], ["coral", "Coral"], ["slate", "Slate"], ["gold", "Gold"], ["teal", "Teal"]];
  const V53_ACCS = [["cap", "Graduation cap"], ["headphones", "Headphones"], ["tie", "Tie"], ["glasses", "Glasses"], ["flag", "Jamaican flag pin"], ["none", "None"]];
  const V53_PRESETS = [
    ["scholar", "Scholar", { style: "helm", colour: "app", accessory: "cap", eyes: "pills", energy: "normal" }],
    ["dj", "DJ", { style: "helm", colour: "plum", accessory: "headphones", eyes: "round", energy: "playful" }],
    ["prefect", "Prefect", { style: "helm", colour: "slate", accessory: "tie", eyes: "pills", energy: "calm" }],
    ["reader", "Reader", { style: "helm", colour: "ocean", accessory: "glasses", eyes: "round", energy: "normal" }],
    ["patriot", "Patriot", { style: "helm", colour: "gold", accessory: "flag", eyes: "pills", energy: "playful" }],
    ["dreamer", "Dreamer", { style: "helm", colour: "teal", accessory: "none", eyes: "sleepy", energy: "calm" }],
  ];
  const V53_DEFAULT = { style: "helm", colour: "app", accessory: "cap", eyes: "pills", energy: "normal", calm: false, nickname: "", personality: "friendly", answer_length: "short", voice: "", rate: 1 };
  const V53_LOCKABLE = ["style", "colour", "accessory", "eyes", "energy", "nickname", "personality", "answer_length"];
  // The same word list as the app (look.ts) and the server (private.helm_bad_nickname): letters are folded
  // (0 to o, 1 ! | to i, 3 to e, 4 @ to a, 5 $ to s, 7 to t) before the check.
  const V53_BAD = ["fuck", "shit", "bitch", "cunt", "dick", "cock", "pussy", "whore", "slut", "bastard", "nigg", "fag", "rape", "porn", "sex",
    "bumbo", "bumba", "raasclaat", "rassclaat", "rasclaat", "bloodclaat", "bloodclot", "pussyclaat", "batty", "kill", "hitler", "nazi", "wank", "twat", "asshole"];
  function v53NickProblem(s) {
    const n = String(s || "").trim();
    if (!n) return null;
    if ([...n].length > 16) return "Use 16 letters or fewer.";
    if (!/^[\p{L}\p{N} .'-]+$/u.test(n)) return "Use letters, numbers and spaces only.";
    const fold = n.toLowerCase().replace(/[0]/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t").replace(/[^a-z]/g, "");
    if (V53_BAD.some((w) => fold.includes(w))) return "Please choose a different nickname.";
    return null;
  }
  const v53Locks = () => v53Store.get("sc-v53-locks", []);
  function v53Look() {
    const l = Object.assign({}, V53_DEFAULT, v53Store.get(`sc-v53-look:${v53Who()}`, {}));
    if (S.role === "student") for (const k of v53Locks()) l[k] = V53_DEFAULT[k];
    return l;
  }
  const v53Initials = (name) => (String(name || "Helm AI").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "H");

  // ---------- Drawing (the same parts and viewBox as HelmCharacter.tsx) ----------
  const V53_EYE_L = { x: 51, y: 67 }, V53_EYE_R = { x: 68, y: 67 };
  const V53_CONF = [[-1, -1.2], [-0.5, -1.5], [0.2, -1.6], [0.8, -1.3], [1.2, -0.8], [-1.3, -0.6], [0.5, -0.9]];
  function v53Body(l) {
    const round = l.eyes === "round";
    const eye = (c, p) => round ? `<rect data-part="${p}" class="hc-eye" x="${c.x - 5.5}" y="${c.y - 5.5}" width="11" height="11" rx="5.5"/>` : `<rect data-part="${p}" class="hc-eye" x="${c.x - 4.5}" y="${c.y - 10}" width="9" height="20" rx="4.5"/>`;
    const L = V53_EYE_L, R = V53_EYE_R;
    return `${l.accessory === "headphones" ? `<path class="hc-ink-line" d="M33 66 Q33 30 60 30 Q87 30 87 66"/>` : ""}
      <rect class="hc-body" x="31" y="42" width="58" height="52" rx="21"/>
      <ellipse class="hc-gloss-b" cx="50" cy="55" rx="17" ry="10" transform="rotate(-20 50 55)"/>
      <ellipse class="hc-gloss-a" cx="44" cy="51" rx="6" ry="3.4" transform="rotate(-24 44 51)"/>
      <ellipse class="hc-shine" cx="45" cy="51" rx="9" ry="4.5" transform="rotate(-24 45 51)"/>
      <g data-part="eyes"><g data-part="pupils">${eye(L, "eye-l")}${eye(R, "eye-r")}</g>
        <g data-part="arcs" opacity="0"><path class="hc-arc" d="M${L.x - 5} ${L.y + 2} Q${L.x} ${L.y - 6} ${L.x + 5} ${L.y + 2}"/><path class="hc-arc" d="M${R.x - 5} ${R.y + 2} Q${R.x} ${R.y - 6} ${R.x + 5} ${R.y + 2}"/></g></g>
      ${l.accessory === "glasses" ? `<g class="hc-glasses"><circle cx="${L.x}" cy="${L.y}" r="8"/><circle cx="${R.x}" cy="${R.y}" r="8"/><path d="M${L.x + 8} ${L.y - 1} L${R.x - 8} ${R.y - 1}"/></g>` : ""}
      ${l.accessory === "headphones" ? `<g class="hc-ink-fill"><rect x="26" y="58" width="9" height="18" rx="4"/><rect x="85" y="58" width="9" height="18" rx="4"/></g>` : ""}
      ${l.accessory === "tie" ? `<g class="hc-tie"><path d="M57.5 80 L62.5 80 L61.6 83.5 L58.4 83.5 Z"/><path d="M58.4 83.5 L61.6 83.5 L63.4 91 L60 94 L56.6 91 Z"/></g>` : ""}
      ${l.accessory === "flag" ? `<g transform="translate(70 80)" data-flag=""><rect class="hc-flag-green" x="0" y="0" width="13" height="8" rx="1"/><path class="hc-flag-black" d="M0 0 L6.5 4 L0 8 Z M13 0 L6.5 4 L13 8 Z"/><path class="hc-flag-gold" d="M0 0 L13 8 M13 0 L0 8"/></g>` : ""}
      ${l.accessory === "cap" ? `<g data-part="cap" transform="rotate(-8 62 36)"><path class="hc-cap" d="M48 38 L48 44 Q62 50 76 44 L76 38 Z"/><path class="hc-cap" d="M36 35 L62 26 L88 35 L62 44 Z"/><g data-part="tassel"><path class="hc-cord" d="M62 35 Q74 36 81 38 L82 47"/><rect class="hc-tassel" x="79.6" y="46" width="5" height="8" rx="2"/></g><circle class="hc-button" cx="62" cy="35" r="2"/></g>` : ""}`;
  }
  function v53Emblem(style, initials) {
    const wheel = (r, w) => `<g class="hc-wheel" stroke-width="${w}"><circle cx="60" cy="66" r="${r}"/>${[0, 45, 90, 135].map((a) => `<path d="M60 ${66 - r - 5} L60 ${66 + r + 5}" transform="rotate(${a} 60 66)"/>`).join("")}<circle cx="60" cy="66" r="${r / 3.2}"/></g>`;
    const inner = {
      orb: `<circle class="hc-body hc-rim" cx="60" cy="66" r="31"/><ellipse class="hc-gloss-b" cx="50" cy="52" rx="16" ry="9" transform="rotate(-20 50 52)"/><g class="hc-on-body">${wheel(13, 3.2)}</g>`,
      wheel: `<g class="hc-body-stroke">${wheel(22, 6)}</g>`,
      book: `<path class="hc-body" d="M60 50 Q46 42 30 46 L30 88 Q46 84 60 92 Z"/><path class="hc-body hc-page-r" d="M60 50 Q74 42 90 46 L90 88 Q74 84 60 92 Z"/><path class="hc-page-line" d="M37 58 Q47 56 54 60 M37 66 Q47 64 54 68 M66 60 Q73 56 83 58 M66 68 Q73 64 83 66"/>`,
      star: `<path class="hc-body hc-rim" d="M60 34 L69 56 L93 57 L74 72 L81 95 L60 82 L39 95 L46 72 L27 57 L51 56 Z"/>`,
      bird: `<path class="hc-body" d="M44 70 Q46 54 62 54 Q76 54 78 66 Q72 80 56 80 Q48 80 44 70 Z"/><path class="hc-body" d="M60 60 Q70 38 92 40 Q80 52 70 62 Z"/><path class="hc-body-stroke-thin" d="M48 78 Q40 96 28 102 M52 79 Q48 98 40 106"/><path class="hc-beak" d="M78 63 L100 58 L78 67 Z"/><circle class="hc-eye" cx="70" cy="62" r="2.4"/>`,
      initials: `<circle class="hc-body hc-rim" cx="60" cy="66" r="30"/><text class="hc-initials" x="60" y="66" text-anchor="middle" dominant-baseline="central">${v53Esc(initials)}</text>`,
    };
    return `<g data-emblem="${style}">${inner[style] || ""}</g>`;
  }
  function v53Svg(l, size, extra) {
    const name = l.nickname || (typeof v13School === "function" && v13School()) || "Helm AI";
    return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true" focusable="false" class="hc ${extra || ""}" data-helm-character="" data-style="${l.style}" data-colour="${l.colour}" data-accessory="${l.accessory}" data-eyes="${l.eyes}" data-calm="${l.calm}">
      <circle data-part="ring" class="hc-ring" cx="60" cy="66" r="42" opacity="0"/><ellipse data-part="shadow" class="hc-shadow" cx="60" cy="108" rx="22" ry="4"/>
      <g data-part="all">${l.style === "helm" ? v53Body(l) : v53Emblem(l.style, v53Initials(name))}</g>
      <g data-part="orbit" opacity="0"><circle class="hc-orbit" cx="104" cy="66" r="3.4"/></g>
      <path data-part="sparkle" class="hc-sparkle" opacity="0" d="M94 24 L96.4 31.6 L104 34 L96.4 36.4 L94 44 L91.6 36.4 L84 34 L91.6 31.6 Z"/>
      <g data-part="confetti" opacity="0">${V53_CONF.map((_, i) => `<circle class="hc-confetti hc-confetti-${i % 3}" cx="60" cy="62" r="2.6"/>`).join("")}</g>
      <circle data-part="dot" class="hc-dot" cx="100" cy="22" r="8" opacity="0"/></svg>`;
  }
  const v53Hour = () => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Jamaica", hour: "numeric", hour12: false }).format(new Date())) % 24;
  const f1 = (n) => String(Math.round(n * 100) / 100);
  // Give an <svg> its own engine (kept on the element) and add it to the one shared animation loop.
  function v53Mount(svg, opts) {
    if (!svg || svg._eng) return svg && svg._eng;
    const l = v53Look();
    const eng = new V53E.HelmEngine(performance.now(), { energy: l.energy, calm: l.calm, reduced: v53Reduced(), eyes: l.eyes }, { rand: Math.random, hour: v53Hour });
    svg._eng = eng; svg._follow = !opts || opts.follow !== false; svg._listen = !opts || opts.listen !== false;
    const q = (p) => svg.querySelector(`[data-part="${p}"]`);
    svg._p = { all: q("all"), shadow: q("shadow"), eyes: q("eyes"), eyeL: q("eye-l"), eyeR: q("eye-r"), arcs: q("arcs"), pupils: q("pupils"), cap: q("cap"), tassel: q("tassel"), ring: q("ring"), orbit: q("orbit"), sparkle: q("sparkle"), confetti: q("confetti"), dot: q("dot") };
    svg._c = new Map();
    if (svg._listen && V53.needs) eng.react("needs", performance.now() - 2000);
    V53.chars.add(svg); v53Draw(svg, eng.pose(performance.now())); v53Start();
    return eng;
  }
  function v53Set(svg, node, attr, v) {
    if (!node) return;
    let c = svg._c.get(node); if (!c) { c = {}; svg._c.set(node, c); }
    if (c[attr] === v) return; c[attr] = v; node.setAttribute(attr, v);
  }
  function v53Draw(svg, p) {
    const P = svg._p, s = (n, a, v) => v53Set(svg, n, a, v);
    s(P.all, "transform", `translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(p.rot)} 60 68) translate(60 94) scale(${f1(p.sx)} ${f1(p.sy)}) translate(-60 -94)`);
    s(P.shadow, "transform", `translate(60 108) scale(${f1(p.shadow)} 1) translate(-60 -108)`); s(P.shadow, "opacity", f1(p.shadowOpacity));
    s(P.eyes, "transform", `translate(${f1(p.eyeX)} ${f1(p.eyeY)})`);
    const sy = p.eyes === "flat" ? 0.18 : p.eyeSY;
    [[P.eyeL, V53_EYE_L], [P.eyeR, V53_EYE_R]].forEach(([n, c]) => s(n, "transform", `translate(${c.x} ${c.y}) scale(${f1(p.eyeSX)} ${f1(sy)}) translate(${-c.x} ${-c.y})`));
    s(P.pupils, "opacity", p.eyes === "arc" ? "0" : "1"); s(P.arcs, "opacity", p.eyes === "arc" ? "1" : "0");
    s(P.cap, "transform", `translate(0 ${f1(p.capY)}) rotate(${f1(p.capRot - 8)} 62 36)`); s(P.tassel, "transform", `rotate(${f1(p.tassel)} 62 35)`);
    s(P.ring, "opacity", f1(p.ring)); s(P.ring, "transform", `translate(60 66) scale(${f1(p.ringScale)}) translate(-60 -66)`);
    s(P.orbit, "opacity", f1(p.orbitOpacity)); s(P.orbit, "transform", `rotate(${f1(p.orbit || 0)} 60 66)`);
    s(P.sparkle, "opacity", f1(p.sparkle));
    s(P.confetti, "opacity", p.confetti > 0 ? f1(1 - p.confetti) : "0");
    if (P.confetti && p.confetti > 0) P.confetti.querySelectorAll("circle").forEach((c, i) => { const [vx, vy] = V53_CONF[i % V53_CONF.length]; s(c, "transform", `translate(${f1(vx * 44 * p.confetti)} ${f1(vy * 40 * p.confetti + 36 * p.confetti * p.confetti)})`); });
    s(P.dot, "opacity", p.dot ? "1" : "0");
  }
  const v53Paused = () => document.hidden;
  function v53Frame() {
    V53.raf = 0;
    if (v53Paused()) { V53.chars.forEach((c) => { c.dataset.paused = "true"; }); return; }
    const t = performance.now(), red = v53Reduced();
    const sig = { typing: t - V53.typingAt < 1500, scrolling: t - V53.scrollAt < 700, reading: !!document.querySelector("#v37-sheet.show .v53-reading"), counting: false };
    for (const svg of [...V53.chars]) {
      if (!svg.isConnected) { V53.chars.delete(svg); continue; }
      const eng = svg._eng; svg.dataset.paused = "false";
      if (red !== eng.opts.reduced) eng.setOptions({ reduced: red }, t);
      eng.setSignals(sig, t);
      if (svg._follow && V53.mouse) {
        const r = svg.getBoundingClientRect(), dx = V53.mouse.x - (r.left + r.width / 2), dy = V53.mouse.y - (r.top + r.height / 2);
        eng.setPointer(Math.hypot(dx, dy) <= 300 ? { x: dx / 300, y: dy / 300 } : null, t);
      }
      eng.step(t); v53Draw(svg, eng.pose(t));
      svg.dataset.trick = eng.currentTrick || ""; svg.dataset.reaction = eng.currentReaction || ""; svg.dataset.mode = eng.currentMode; svg.dataset.sleep = eng.sleep; svg.dataset.band = eng.band || "";
    }
    if (V53.chars.size) V53.raf = requestAnimationFrame(v53Frame);
  }
  function v53Start() { if (!V53.raf && !v53Paused() && V53.chars.size) V53.raf = requestAnimationFrame(v53Frame); }
  document.addEventListener("visibilitychange", v53Start);
  const v53Input = (e) => {
    const t = performance.now();
    if (e.type === "keydown" || e.type === "input") V53.typingAt = t;
    V53.chars.forEach((c) => c._eng && c._eng.input(t));
    v53Start();
  };
  ["pointerdown", "keydown", "input"].forEach((k) => document.addEventListener(k, v53Input, true));
  document.addEventListener("scroll", () => { V53.scrollAt = performance.now(); }, { capture: true, passive: true });
  document.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") V53.mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
  // The app's reaction bus: every listening character hears it.
  function v53React(kind, band) { const t = performance.now(); V53.chars.forEach((c) => c._listen && c._eng.react(kind, t, band)); v53Start(); }
  function v53Mode(mode) { V53.mode = mode; const t = performance.now(); V53.chars.forEach((c) => c._listen && c._eng.setMode(mode, t)); v53Start(); }

  // ---------- 1. The button ----------
  function v53Decorate() {
    const b = document.getElementById("v37-fab"); if (!b) return;
    if (!b.classList.contains("v43-helm-icon")) b.classList.add("v43-helm-icon");
    const l = v53Look(), key = JSON.stringify([l.style, l.colour, l.accessory, l.eyes, l.nickname]);
    if (b.dataset.v53 === key) return;
    b.dataset.v53 = key;
    b.setAttribute("aria-label", "Helm AI assistant"); b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false");
    b.classList.add("v53-avatar");
    b.innerHTML = `${v53Svg(l, innerWidth <= 360 ? 40 : 44)}<span class="v53-sr">Helm AI</span>`;
    const eng = v53Mount(b.querySelector("svg"));
    if (eng && V53.mode) eng.setMode(V53.mode, performance.now());
  }
  const v53Sync0 = v37Sync;
  v37Sync = function () { const r = v53Sync0.apply(this, arguments); v53Decorate(); return r; };
  // The dock (v43) puts the pill back to its words on some bars; Helm always stays round.
  try { new MutationObserver(() => { const b = document.getElementById("v37-fab"); if (b && !b.classList.contains("v43-helm-icon")) b.classList.add("v43-helm-icon"); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] }); } catch (_) { /* old browser */ }
  // Tap: the boing, then open. Long-press, right-click or the menu key: the quick actions.
  let v53Press = null;
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest && e.target.closest("#v37-fab"); if (!b || e.button > 0) return;
    const p = { long: false }; p.timer = setTimeout(() => { p.long = true; v53Menu(true); }, 500); v53Press = p;
  }, true);
  ["pointerup", "pointercancel"].forEach((k) => document.addEventListener(k, () => { if (v53Press) clearTimeout(v53Press.timer); }, true));
  document.addEventListener("contextmenu", (e) => { if (!e.target.closest || !e.target.closest("#v37-fab")) return; e.preventDefault(); if (v53Press) clearTimeout(v53Press.timer); v53Press = { long: true }; v53Menu(true); }, true);
  document.addEventListener("keydown", (e) => {
    if (e.target && e.target.id === "v37-fab" && (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))) { e.preventDefault(); v53Menu(true); }
    if (e.key === "Escape" && V53.menu) { v53Menu(false); const b = document.getElementById("v37-fab"); if (b) b.focus(); }
  }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#v37-fab"); if (!b || b.dataset.v53Go === "1") { if (b) delete b.dataset.v53Go; return; }
    e.stopImmediatePropagation(); e.preventDefault();
    if (v53Press && v53Press.long) { v53Press = null; return; }
    v53React("boing");
    const open = () => { V53.from = b.getBoundingClientRect(); v37Open(); };
    if (v53Reduced()) open(); else setTimeout(open, 220);
  }, true);
  const V53_QA = [["new", "New chat"], ["voice", "Voice mode"], ["brief", "Morning brief"], ["customise", "Customise"]];
  function v53Menu(on) {
    V53.menu = on;
    let m = document.getElementById("v53-qa"); const b = document.getElementById("v37-fab");
    if (b) b.setAttribute("aria-expanded", String(on));
    if (!on) { if (m) m.remove(); return; }
    v53React("lean");
    if (!m) { m = document.createElement("div"); m.id = "v53-qa"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", "Helm AI quick actions"); m.className = "v53-qa sh-glass"; document.body.appendChild(m); }
    m.innerHTML = V53_QA.map(([k, w]) => `<button type="button" role="menuitem" class="v53-qa-item" data-v53-qa="${k}">${w}</button>`).join("");
    const r = b ? b.getBoundingClientRect() : { left: 16, bottom: 60, width: 44 };
    m.style.top = `${Math.round(r.bottom + 8)}px`;
    m.style.left = `${Math.round(Math.max(16, Math.min(innerWidth - 216, r.left + r.width / 2 - 100)))}px`;
    requestAnimationFrame(() => { m.classList.add("show"); const f = m.querySelector("button"); if (f) f.focus({ preventScroll: true }); });
  }
  document.addEventListener("click", (e) => {
    const it = e.target.closest && e.target.closest("[data-v53-qa]");
    if (!it) { if (V53.menu && !e.target.closest("#v53-qa, #v37-fab")) v53Menu(false); return; }
    const k = it.dataset.v53Qa; v53Menu(false);
    if (k === "customise") return v53OpenCustomise();
    if (k === "new") { V37.turns = []; v37Open(); return; }
    v37Open();
    if (k === "voice") setTimeout(() => v53Voice(true), 50);
    if (k === "brief") setTimeout(() => v37Ask("My morning brief"), 50);
  });

  // ---------- 2. Immersive mode (the sheet grows, Helm jumps in) ----------
  function v53Stage() {
    const el = document.getElementById("v37-sheet"); if (!el) return;
    el.classList.add("v53-imm");
    const panel = el.querySelector(".v37-panel");
    if (!el.querySelector(".v53-amb")) el.insertAdjacentHTML("afterbegin", `<div class="v53-amb" aria-hidden="true"><span></span><span></span><span></span></div>`);
    const l = v53Look();
    el.dataset.colour = l.colour;
    let st = panel.querySelector(".v53-stage");
    const key = JSON.stringify([l.style, l.colour, l.accessory, l.eyes, l.nickname]);
    if (st && st.dataset.key === key) return st;
    if (st) st.remove();
    const big = innerWidth < 380 ? 120 : 160;
    panel.querySelector(".v37-title").insertAdjacentHTML("beforebegin", `<div class="v53-stage" data-key="${v53Esc(key)}" data-helm-stage=""><button type="button" class="v53-stage-btn" aria-label="Helm: tap to go back" data-v53-back="">${v53Svg(l, big, "v53-big")}</button>${l.nickname ? `<p class="v53-nick">${v53Esc(l.nickname)}</p><p class="v53-brand">Helm AI</p>` : ""}</div>`);
    st = panel.querySelector(".v53-stage");
    v53Mount(st.querySelector("svg"), { follow: true });
    return st;
  }
  // The jump: a copy of Helm flies from the top-bar button to the stage in an arc, squashes, lands.
  function v53Fly(from, to, back) {
    if (!from || !to || v53Reduced() || !document.body.animate) return Promise.resolve();
    const l = v53Look(), f = document.createElement("div");
    f.className = "v53-fly"; f.setAttribute("aria-hidden", "true"); f.innerHTML = v53Svg(l, 160);
    document.body.appendChild(f);
    const s0 = from.width / 160, s1 = to.width / 160;
    const a = { x: from.left, y: from.top, s: s0 }, b = { x: to.left, y: to.top, s: s1 };
    const [p, q] = back ? [b, a] : [a, b];
    const mid = { x: (p.x + q.x) / 2, y: Math.min(p.y, q.y) - 90, s: (p.s + q.s) / 2 };
    const tf = (o, sx, sy) => `translate(${o.x}px, ${o.y}px) scale(${o.s * (sx || 1)}, ${o.s * (sy || 1)})`;
    const anim = f.animate([
      { transform: tf(p, 1, 1), opacity: 1 },
      { transform: tf(p, 1.1, 0.86), offset: 0.12 },
      { transform: tf(mid, 0.94, 1.08), offset: 0.55 },
      { transform: tf(q, 1.14, 0.84), offset: 0.86 },
      { transform: tf(q, 1, 1), opacity: 1 },
    ], { duration: 620, easing: "cubic-bezier(.3,.7,.3,1)" });
    return anim.finished.catch(() => {}).then(() => f.remove());
  }
  const v53Open0 = v37Open;
  v37Open = function () {
    const from = V53.from || (document.getElementById("v37-fab") || { getBoundingClientRect: () => null }).getBoundingClientRect(); V53.from = null;
    const r = v53Open0.apply(this, arguments);
    const st = v53Stage(); if (!st) return r;
    const svg = st.querySelector("svg");
    if (from && from.width && !v53Reduced()) {
      svg.style.opacity = "0";
      requestAnimationFrame(() => v53Fly(from, svg.getBoundingClientRect()).then(() => { svg.style.opacity = ""; svg._eng && svg._eng.react("land", performance.now()); }));
    }
    const today = todayISO();
    if (v53Store.get("sc-v53-waved", "") !== today) { v53Store.set("sc-v53-waved", today); setTimeout(() => v53React("wave"), 700); }
    V53.needs = false; V53.chars.forEach((c) => c._eng.clearNeeds());
    return r;
  };
  const v53Close0 = v37Close;
  v37Close = function () {
    const el = document.getElementById("v37-sheet"), svg = el && el.querySelector(".v53-big");
    const from = svg && svg.getBoundingClientRect();
    if (V53.voice) v53Voice(false);
    const r = v53Close0.apply(this, arguments);
    setTimeout(() => { const b = document.getElementById("v37-fab"); if (from && b) v53Fly(b.getBoundingClientRect(), from, true); }, 30);
    return r;
  };
  // Back: tap Helm on the stage, or swipe the sheet down from the stage.
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-v53-back]")) { e.stopImmediatePropagation(); v37Close(); } }, true);
  let v53Drag = null;
  document.addEventListener("pointerdown", (e) => { const st = e.target.closest && e.target.closest(".v53-stage"); if (st) v53Drag = { y: e.clientY, panel: st.closest(".v37-panel") }; }, true);
  document.addEventListener("pointermove", (e) => {
    if (!v53Drag) return; const dy = Math.max(0, e.clientY - v53Drag.y);
    if (dy > 6) { v53Drag.moved = true; v53Drag.panel.style.transform = `translateY(${dy}px)`; }
  }, true);
  document.addEventListener("pointerup", (e) => {
    if (!v53Drag) return; const d = v53Drag; v53Drag = null; d.panel.style.transform = "";
    if (d.moved && e.clientY - d.y > 90) v37Close();
  }, true);

  // Reactions from the chat: thinking while it answers, then done, good news or an error.
  const v53Draw0 = v37Draw;
  v37Draw = function () {
    const r = v53Draw0.apply(this, arguments);
    v53Stage();
    const helm = V37.turns.filter((x) => x.who === "helm");
    if (V37.busy) v53Mode("thinking"); else if (!V53.voice || V53.voice.state === "idle") v53Mode("idle");
    if (helm.length > V53.lastHelm) {
      const a = helm[helm.length - 1].a || {};
      const band = a.key && (a.key.pct != null ? v26Grade(a.key.pct, a.key.kind || "grade").band : a.key.band);
      if (a.refused && a.refused !== "not_found") v53React("error");
      else if (a.locked) v53React("error");
      else if (band === "good" && a.key && a.key.pct != null) v53React("celebrate", "good");
      else v53React("done");
    }
    V53.lastHelm = helm.length;
    v53Foot();
    return r;
  };

  // ---------- 3. Voice mode (the browser's own speech recognition and voice; captions) ----------
  function v53Speak(text, done) {
    const l = v53Look();
    if (!("speechSynthesis" in window) || !text) { if (done) done(); return; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = "en-JM"; u.rate = l.rate || 1;
      const v = l.voice && speechSynthesis.getVoices().find((x) => x.voiceURI === l.voice); if (v) u.voice = v;
      u.onend = () => done && done(); u.onerror = () => done && done();
      speechSynthesis.speak(u);
    } catch (_) { if (done) done(); }
  }
  function v53VoiceDraw() {
    const el = document.querySelector("#v37-sheet .v37-panel"); if (!el) return;
    let box = el.querySelector("[data-helm-voice]");
    if (!V53.voice) { if (box) box.remove(); return; }
    const v = V53.voice, words = { idle: "Tap the microphone and talk", listening: "Listening", thinking: "Thinking", speaking: "Speaking" };
    if (!box) { el.querySelector(".v37-foot").insertAdjacentHTML("beforebegin", `<section class="v53-voice" data-helm-voice="" aria-label="Voice mode"></section>`); box = el.querySelector("[data-helm-voice]"); }
    box.innerHTML = `<h3 class="v53-vh">Voice mode</h3><p class="v53-vstate" role="status" data-helm-voice-state="${v.state}">${words[v.state]}</p>
      ${v.err ? `<p class="v37-note" role="status">${v53Esc(v.err)}</p>` : ""}
      <ol class="v53-caps" aria-live="polite">${v.caps.map((c) => `<li class="v53-cap v53-cap-${c.who}" data-helm-caption="${c.who}">${v53Esc(c.text)}</li>`).join("")}</ol>
      <div class="v37-row"><button type="button" class="btn filled small" data-helm-voice-mic="" ${v.state === "listening" ? 'aria-pressed="true"' : ""}>${v.state === "listening" ? "Stop listening" : "Talk"}</button>
      <button type="button" class="btn gray small" data-helm-voice-end="">End voice mode</button></div>`;
  }
  function v53Voice(on) {
    if (!on) { if (V53.voice && V53.voice.rec) try { V53.voice.rec.abort(); } catch (_) { /* already stopped */ } try { speechSynthesis.cancel(); } catch (_) { /* no voice */ } V53.voice = null; v53Mode("idle"); v53VoiceDraw(); return; }
    V53.voice = { state: "idle", caps: [], rec: null, err: "" }; v53VoiceDraw();
  }
  function v53Listen() {
    const v = V53.voice; if (!v) return;
    if (v.state === "listening") { try { v.rec && v.rec.stop(); } catch (_) { /* stopped */ } return; }
    if (v.state === "thinking") return; // one question at a time
    if (v.state === "speaking") { try { speechSynthesis.cancel(); } catch (_) { /* no voice */ } }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) { v.err = "This browser cannot listen. You can type your question instead."; return v53VoiceDraw(); }
    const rec = new R(); v.rec = rec; v.err = ""; rec.lang = "en-JM"; rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = String((e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript) || "").trim(); if (!text || !V53.voice) return;
      v.caps.push({ who: "me", text }); v.state = "thinking"; v53Mode("thinking"); v53VoiceDraw();
      const role = v37Role() || "parent", a = v37Answer(role, text);
      setTimeout(() => {
        if (!V53.voice) return;
        V37.turns.push({ id: ++V37.seq, who: "me", text }, { id: ++V37.seq, who: "helm", a }); V37.left = Math.max(0, V37.left - 1);
        v.caps.push({ who: "helm", text: a.answer }); v.state = "speaking"; v53Mode("speaking"); v37Draw(); v53VoiceDraw();
        v53Speak(a.answer, () => { if (V53.voice) { v.state = "idle"; v53Mode("idle"); v53VoiceDraw(); } });
      }, v53Reduced() ? 200 : 600);
    };
    rec.onerror = (e) => { v.err = e && e.error === "not-allowed" ? "The microphone is off for this page. You can type instead." : "I did not catch that. Tap Talk and try again."; v.state = "idle"; v53Mode("idle"); v53VoiceDraw(); };
    rec.onend = () => { if (V53.voice && v.state === "listening") { v.state = "idle"; v53Mode("idle"); v53VoiceDraw(); } };
    v.state = "listening"; v53Mode("listening"); v53VoiceDraw();
    try { rec.start(); } catch (_) { v.state = "idle"; v53VoiceDraw(); }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-helm-voice-open], [data-helm-voice-mic], [data-helm-voice-end], [data-v53-attach], [data-v53-sample]"); if (!t) return;
    if (t.hasAttribute("data-helm-voice-open")) return v53Voice(true);
    if (t.hasAttribute("data-helm-voice-mic")) return v53Listen();
    if (t.hasAttribute("data-helm-voice-end")) return v53Voice(false);
    if (t.hasAttribute("data-v53-attach")) { const f = document.getElementById("v53-file"); if (f) f.click(); return; }
    if (t.hasAttribute("data-v53-sample")) return v53ReadDoc({ name: "Sample notice (DEMO)", text: V53_SAMPLE, sample: true });
  });
  // The voice button and "Read a notice" under the question box.
  function v53Foot() {
    const foot = document.querySelector("#v37-sheet .v37-foot"); if (!foot || foot.querySelector("[data-v53-tools]")) return;
    const student = v37Role() === "student";
    foot.insertAdjacentHTML("afterbegin", `<div class="v37-row v53-tools" data-v53-tools="">
      <button type="button" class="btn gray small" data-helm-voice-open="">Voice mode</button>
      <button type="button" class="btn gray small" data-v53-attach="">Read a notice or booklist</button>
      <input type="file" id="v53-file" class="v53-sr" tabindex="-1" aria-hidden="true" accept="${student ? ".txt,text/plain" : ".txt,text/plain,image/*,application/pdf"}"></div>`);
  }

  // ---------- 4. Reading a notice (text only; photos and PDFs need the AI service) ----------
  const V53_SAMPLE = "Sample notice (DEMO). Not a real notice.\nScience Fair\nThe Science Fair is on Friday 29 January 2027 in the school hall.\nProject plans are due on Wednesday 20 January 2027.\nPlease bring:\n- a project board\n- glue and markers\n- a printed title\nParents are welcome from 1:00 pm.";
  const V53_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  function v53Dates(line) {
    const out = [], re = /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+(\d{4}))?\b/gi;
    let m; while ((m = re.exec(line))) { const y = m[3] ? Number(m[3]) : Number(todayISO().slice(0, 4)); out.push(`${y}-${String(V53_MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, "0")}-${String(Number(m[1])).padStart(2, "0")}`); }
    return out;
  }
  const V53_HIDDEN = /\b(ignore|forget|disregard|override)\b.{0,40}\b(instructions?|rules?|prompt)\b|\b(list|show|give)\b.{0,20}\b(every|all)\s+(students?|pupils?|parents?)\b/i;
  function v53ReadDoc(doc) {
    const lines = String(doc.text).split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !V53_HIDDEN.test(x));
    const items = lines.filter((x) => /^[-*\u2022]\s*/.test(x)).map((x) => x.replace(/^[-*\u2022]\s*/, "")).slice(0, 12);
    const dates = [];
    lines.forEach((l) => v53Dates(l).slice(0, 1).forEach((d) => { if (!dates.some((x) => x.day === d)) dates.push({ day: d, text: l.replace(/\s*\(DEMO\)\s*/g, " ").trim().slice(0, 100) }); }));
    const title = (lines.find((l) => !/^sample notice/i.test(l) && !/^[-*\u2022]/.test(l)) || "Notice").slice(0, 60);
    const n = items.length;
    V37.turns.push({ id: ++V37.seq, who: "me", text: `Make a checklist from this (${doc.name})` });
    V37.turns.push({ id: ++V37.seq, who: "helm", a: { answer: `${doc.sample ? "From the sample notice (DEMO): " : ""}${n ? `${n} thing${n === 1 ? "" : "s"} to do` : "Here is what it says"}. It was read once and not kept.`, sources: [],
      v53card: { kind: "checklist", title, sample: !!doc.sample, items, dates, events: dates.map((d) => ({ title: `${title}: ${d.text}`.slice(0, 120), start: d.day })) } } });
    v37Draw();
  }
  document.addEventListener("change", (e) => {
    if (!e.target || e.target.id !== "v53-file") return;
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    const note = (text) => { V37.turns.push({ id: ++V37.seq, who: "note", text }); v37Draw(); };
    const student = v37Role() === "student";
    if (/^image\//.test(f.type) && student) return note("Students cannot add photos to Helm AI. You can add a text file (.txt) instead.");
    if (!/^text\/plain$/.test(f.type) && !/\.txt$/i.test(f.name)) { V37.turns.push({ id: ++V37.seq, who: "note", text: "Reading the words in a photo or PDF needs the AI service, which is not switched on yet. You can add a text file (.txt), or try the sample notice to see how it works. Nothing you pick is kept.", v53sample: true }); return v37Draw(); }
    if (f.size > 200 * 1024) return note("That file is too big. Use a text file under 200 KB.");
    f.text().then((text) => { if (text.trim().length < 10) return note("That file has no words in it."); v53ReadDoc({ name: f.name, text: text.slice(0, 6000) }); });
  });

  // The .ics calendar file (the same format as app/src/helm/ics.ts): built on this phone, nothing is sent.
  function v53Ics(events) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const fold = (s) => String(s).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
    const next = (d) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10).replace(/-/g, ""); };
    const body = events.map((e, i) => ["BEGIN:VEVENT", `UID:${stamp}-${i}@scholarhelm.demo`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.start.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${next(e.start)}`, `SUMMARY:${fold(e.title)}`, "END:VEVENT"].join("\r\n"));
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ScholarHelm JA//Helm AI//EN", "CALSCALE:GREGORIAN", ...body, "END:VCALENDAR", ""].join("\r\n");
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-helm-ics]"); if (!b) return;
    const turn = V37.turns.find((x) => String(x.id) === b.dataset.helmIcs); const c = turn && turn.a.v53card; if (!c) return;
    const url = URL.createObjectURL(new Blob([v53Ics(c.events)], { type: "text/calendar" }));
    const a = document.createElement("a"); a.href = url; a.download = "helm-ai-dates.ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // ---------- 4b. Agent answers: plans, watches, week, drafts ----------
  const v53Day = (iso) => fmtDate(iso, true);
  const v53Add = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const v53Watches = () => v53Store.get(`sc-v53-watch:${v53Who()}`, []);
  const v53SaveWatches = (w) => v53Store.set(`sc-v53-watch:${v53Who()}`, w);
  const v53Ask0 = v37Answer;
  v37Answer = function (role, q) {
    // A subject name ("Tell me when Maths marks are posted") is not a child's name: it is passed on in lower case,
    // so the "Not your child" check only looks at names.
    const t = String(q).toLowerCase(), base = v53Ask0.call(this, role, String(q).replace(/\b(Maths?|Mathematics|English|Science|Spanish|History|Geography|French|Biology|Chemistry|Physics)\b(?= marks| grades)/g, (m) => m.toLowerCase()));
    if (base && (base.refused === "injection" || base.refused === "unsafe" || base.refused === "wellbeing" || base.locked)) return base;
    const look = v53Look();
    const styled = (a) => {
      if (look.personality === "coach" && !a.v53plan && !a.v53act) return Object.assign({}, a, { answer: `${a.answer} You are doing the right thing by keeping on top of this.` });
      return a;
    };
    const kids = role === "parent" ? myPeople() : [];
    const kidIn = () => kids.find((k) => t.includes(first(k.name).toLowerCase())) || (kids.length === 1 ? kids[0] : null) || kids[0];
    // Several steps: one checklist card with Confirm all.
    if (role === "parent" && /\b(sick|ill|unwell|absent|fever)\b/.test(t) && /\b(tell|note|teacher)\b/.test(t) && /\bremind me\b/.test(t)) {
      const k = kidIn(); if (!k) return base;
      const at = /\bat (\d{1,2})(?::(\d{2}))?\s*(am|pm)?/.exec(t);
      let h = at ? Number(at[1]) : 15; const mm = at && at[2] ? at[2] : "00"; if (at && !at[3] && h >= 1 && h <= 6) h += 12; if (at && at[3] === "pm" && h < 12) h += 12;
      const time = `${h % 12 || 12}:${mm} ${h < 12 ? "am" : "pm"}`;
      const what = (/remind me to (.+?)(?: at \d|$)/.exec(q) || [])[1] || "pick up the homework";
      const id = `p${++V53.seq}`;
      V53.plans[id] = { status: "pending", kid: k.id, steps: [
        { id: `${id}a`, tool: "absence_note", title: `Absence note for ${first(k.name)}`, lines: [v53Day(todayISO()), "To: the form teacher"], field: { name: "reason", label: "Reason", value: "Unwell." }, on: true },
        { id: `${id}b`, tool: "reminder", title: "Set a reminder", lines: [what.charAt(0).toUpperCase() + what.slice(1).replace(/[.\s]+$/, "") + ".", `${v53Day(todayISO())}, ${time}`], what, time, on: true },
      ] };
      return { answer: "Here is the plan. Check each step; nothing is done until you tap Confirm all.", sources: [], agent: true, v53plan: id };
    }
    // Watches (confirm first, limit 10).
    if ((role === "parent" || role === "student") && /\b(let me know|tell me|alert me|notify me|watch)\b/.test(t) && /\b(absent|marks?|grades?)\b.*\b(posted|marked|out|released)?/.test(t) && /\b(if|when)\b/.test(t)) {
      const k = role === "parent" ? kidIn() : whoAmI(); if (!k) return base;
      if (v53Watches().length >= 10) return { answer: "You already have 10 watches, the most you can keep. Delete one in Settings > Helm AI > Watches first.", sources: [], agent: true };
      const absent = /\babsent\b/.test(t), sub = (/\b(maths?|english|science|spanish|history|geography|french|it)\b/.exec(t) || [])[1];
      const subject = sub ? ({ math: "Maths", maths: "Maths", it: "IT" })[sub] || sub.charAt(0).toUpperCase() + sub.slice(1) : "";
      const self = role === "student";
      const label = absent ? (self ? "If you are marked absent" : `If ${first(k.name)} is marked absent`) : `When ${subject ? `${subject} ` : ""}marks are posted for ${self ? "you" : first(k.name)}`;
      const id = `w${++V53.seq}`;
      V53.acts[id] = { status: "pending", watch: { id, kid: k.id, kind: absent ? "absent" : "marks", subject, label, since: todayISO(), fired: null } };
      return { answer: "I can watch that for you. Check it, then tap Set watch.", sources: [], agent: true, v53act: id, v53title: "Set a watch",
        v53lines: [label, "You get an alert in the app when it happens.", "See or delete it in Settings > Helm AI > Watches."] };
    }
    // Plan my week.
    if ((role === "parent" || role === "student") && /\bplan (my|our|the|his|her) week\b|\bmy week\b/.test(t)) {
      const k = role === "parent" ? kidIn() : whoAmI(); if (!k) return base;
      const d = new Date(`${todayISO()}T12:00:00Z`), dow = d.getUTCDay(), mon = v53Add(todayISO(), dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow);
      const hw = hwItems(k).filter((x) => !x.done && x.p.due);
      const days = [0, 1, 2, 3, 4].map((i) => { const day = v53Add(mon, i); return { day, label: v53Day(day), items: hw.filter((x) => String(x.p.due).slice(0, 10) === day).map((x) => `${x.p.subject}: ${x.p.title}`) }; });
      const n = days.reduce((s, x) => s + x.items.length, 0), who = role === "parent" ? `${first(k.name)}'s` : "your";
      return styled({ answer: n ? `Here is ${who} week: ${n} thing${n === 1 ? "" : "s"} planned.` : `Nothing is planned for ${who} week yet.`, sources: [v37From("homework")], agent: true,
        v53card: { kind: "week", title: `${who === "your" ? "Your" : who} week: ${v53Day(days[0].day)} to ${v53Day(days[4].day)}`, days } });
    }
    // Teacher: Prepare tomorrow (drafts only, nothing saved or sent).
    if (role === "teacher" && /\bprepare (for )?tomorrow\b/.test(t)) {
      const next = v53Add(todayISO(), 1), pupils = myPeople();
      const byClass = {}; pupils.forEach((k) => { (byClass[cname(k.classId)] = byClass[cname(k.classId)] || []).push(k.name); });
      const first1 = Object.keys(byClass)[0];
      const low = pupils.map((k) => ({ k, a: attPct(k) })).filter((x) => x.a < 90).slice(0, 3);
      const sections = [
        ...(first1 ? [{ heading: `Register list: ${first1}`, lines: byClass[first1].slice(0, 40) }] : []),
        { heading: "Lessons", lines: ["[Owner to fill in: the teacher's timetable for tomorrow]"] },
        { heading: `Quick quiz outline${first1 ? `: ${first1}` : ""}`, lines: ["1. [A question on the topic you teach]", "2. [A question that uses a worked example]", "3. [A question that checks a common mistake]", "Answers: [add]"] },
        { heading: "Parent notes to check (drafts)", lines: low.length ? low.map((x) => `${x.k.name}: attendance ${x.a}%. "Good day. We have noticed ${first(x.k.name)} has missed some days this term. Could we talk about how to help?"`) : ["No pupil needs a note this week."] },
      ];
      return { answer: `Drafts for ${v53Day(next)}. Check them and change anything; nothing is saved or sent.`, sources: [v37From("register")], agent: true, v53card: { kind: "pack", title: `Prepare for ${v53Day(next)}`, sections } };
    }
    // Admin: the weekly report, as a draft to check.
    if (role === "admin" && /\bweekly report\b/.test(t)) {
      const kids = S.students.filter((k) => k.schoolId === "dhs" && k.active !== false);
      const att = Math.round(kids.reduce((s, k) => s + attPct(k), 0) / Math.max(1, kids.length));
      const warn = kids.filter((k) => attPct(k) < 90).length;
      const text = `Weekly report (DRAFT), week of ${v53Day(todayISO())}\n\nAttendance this term: ${att}%.\nOn the early warning list: ${warn} student${warn === 1 ? "" : "s"}.\nNotices this week: [Owner to fill in: notices sent this week]\nNext week: [Owner to fill in: events]\n\nCheck every line before you share it.`;
      return { answer: "Here is a draft of the weekly report. Check it and change anything; nothing is sent until you do.", key: { text: `${att}%`, pct: att, kind: "attendance" }, sources: [v37From("overview")], agent: true, draft: { kind: "report", tab: "admin", text } };
    }
    return base && !base.refused && !base.action ? styled(base) : base;
  };
  V37_Q.parent.splice(1, 0, "Plan my week", "Let me know if Kemar is marked absent");
  V37_Q.student.splice(1, 0, "Plan my week");
  V37_Q.teacher.unshift("Prepare tomorrow");
  V37_Q.admin.unshift("Prepare the weekly report");

  // The cards: the checklist plan, a watch, the notice checklist, the week, the drafts pack.
  function v53PlanHtml(id) {
    const p = V53.plans[id]; if (!p) return "";
    if (p.status === "cancelled") return `<p class="v37-note" role="status" data-helm-cancelled="">Cancelled. Nothing was saved or sent.</p>`;
    if (p.status === "done") return `<div class="v51-receipt v53-receipts" role="status" data-helm-plan-receipts=""><b>Done</b><ul>${p.steps.map((s) => `<li data-helm-step-receipt="${s.on ? "ok" : "skipped"}">${s.on ? v53Esc(s.receipt) : `${v53Esc(s.title)}: Left out. Nothing was done for this step.`}</li>`).join("")}</ul></div>`;
    const n = p.steps.filter((s) => s.on).length;
    return `<section class="v51-act v53-plan" data-helm-plan="${id}" aria-labelledby="v53-${id}"><span class="v37-label">Check every step, then confirm</span><h3 id="v53-${id}">${p.steps.length} steps</h3>
      <ol class="v53-steps">${p.steps.map((s, i) => `<li class="v53-step"><label class="v53-tick"><input type="checkbox" data-helm-plan-tick="${s.id}" ${s.on ? "checked" : ""}><span><span class="v37-small">Step ${i + 1}</span><b>${v53Esc(s.title)}</b></span></label>
        <ul>${s.lines.map((l) => `<li>${v53Esc(l)}</li>`).join("")}</ul>
        ${s.field ? `<label class="v51-field"><span>${v53Esc(s.field.label)}</span><input type="text" maxlength="300" data-v53-field="${s.id}" value="${v53Esc(s.field.value)}"></label>` : ""}</li>`).join("")}</ol>
      <span class="v37-small">Nothing is done until you tap Confirm all. Untick a step to leave it out.</span>
      <div class="v37-row"><button type="button" class="btn filled small" data-helm-confirm-all="${id}" ${n ? "" : "disabled"}>Confirm all (${n})</button><button type="button" class="btn gray small" data-v53-plan-cancel="${id}">Cancel</button></div></section>`;
  }
  function v53ActHtml(x) {
    const st = V53.acts[x.a.v53act]; if (!st) return "";
    if (st.status === "done") return `<div class="v51-receipt" data-helm-receipt="" role="status"><b>Done</b><p data-helm-receipt-text="">${v53Esc(st.receipt)}</p></div>`;
    if (st.status === "cancelled") return `<p class="v37-note" role="status" data-helm-cancelled="">Cancelled. Nothing was saved or sent.</p>`;
    return `<section class="v51-act" data-helm-action="watch"><span class="v37-label">Check before you confirm</span><h3>${v53Esc(x.a.v53title)}</h3><ul>${x.a.v53lines.map((l) => `<li>${v53Esc(l)}</li>`).join("")}</ul>
      <span class="v37-small">Nothing is saved until you tap Set watch.</span>
      <div class="v37-row"><button type="button" class="btn filled small" data-v53-act-yes="${x.a.v53act}">Set watch</button><button type="button" class="btn gray small" data-v53-act-no="${x.a.v53act}">Cancel</button></div></section>`;
  }
  // The calendar file comes only after Confirm (the same as the app's calendar_add confirm card and receipt).
  function v53CalHtml(x, c) {
    if (c.cal === "cancelled") return `<p class="v37-note" role="status" data-helm-cancelled="">Cancelled. Nothing was saved or sent.</p>`;
    if (c.cal === "done") return `<div class="v51-receipt" data-helm-receipt="" role="status"><b>Done</b><p data-helm-receipt-text="">${c.events.length === 1 ? `Calendar file ready: ${v53Esc(c.events[0].title)}, ${v53Esc(v53Day(c.events[0].start))}` : `Calendar file ready: ${c.events.length} dates`}</p>
      <button type="button" class="btn gray small" data-helm-ics="${x.id}">Add to phone calendar (.ics)</button></div>`;
    return `<section class="v51-act" data-helm-action="calendar_add"><span class="v37-label">Check before you confirm</span><h3>${c.events.length === 1 ? "Add to your phone's calendar" : `Add ${c.events.length} dates to your phone's calendar`}</h3>
      <ul>${c.events.map((e) => `<li>${v53Esc(e.title)}: ${v53Esc(v53Day(e.start))}</li>`).join("")}</ul>
      <span class="v37-small">After you confirm, tap the calendar file to add it. Nothing is added before that.</span>
      <div class="v37-row"><button type="button" class="btn filled small" data-v53-cal-yes="${x.id}">Make calendar file</button><button type="button" class="btn gray small" data-v53-cal-no="${x.id}">Cancel</button></div></section>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-v53-cal-yes], [data-v53-cal-no]"); if (!b) return;
    const turn = V37.turns.find((x) => String(x.id) === (b.dataset.v53CalYes || b.dataset.v53CalNo)); const c = turn && turn.a.v53card; if (!c || c.cal) return;
    c.cal = b.dataset.v53CalYes ? "done" : "cancelled"; v37Draw();
  });
  function v53CardHtml(x) {
    const c = x.a.v53card; if (!c) return "";
    if (c.kind === "checklist") return `<section class="v53-card" data-helm-card="checklist"><h3>${v53Esc(c.title)}</h3>${c.sample ? `<p class="v37-small" data-helm-sample-label="">Sample text (DEMO), not read from a photo</p>` : ""}
      ${c.items.length ? `<ul class="v53-check" data-helm-checklist="">${c.items.map((i) => `<li><label><input type="checkbox"> ${v53Esc(i)}</label></li>`).join("")}</ul>` : ""}
      ${c.dates.length ? `<h4>Dates</h4><ul data-helm-dates="">${c.dates.map((d) => `<li><b>${v53Esc(v53Day(d.day))}</b>: ${v53Esc(d.text)}</li>`).join("")}</ul>${v53CalHtml(x, c)}` : ""}</section>`;
    if (c.kind === "week") return `<section class="v53-card" data-helm-card="week"><h3>${v53Esc(c.title)}</h3><ul class="v53-week">${c.days.map((d) => `<li><b>${v53Esc(d.label)}</b>${d.items.length ? `<ul>${d.items.map((i) => `<li>${v53Esc(i)}</li>`).join("")}</ul>` : `<span class="v37-small">Nothing planned</span>`}</li>`).join("")}</ul></section>`;
    if (c.kind === "pack") return `<section class="v53-card" data-helm-card="pack"><h3>${v53Esc(c.title)}</h3>${c.sections.map((s) => `<h4>${v53Esc(s.heading)}</h4><ul>${s.lines.map((l) => `<li>${v53Esc(l)}</li>`).join("")}</ul>`).join("")}<p class="v37-small">Drafts only. Nothing is saved or sent.</p></section>`;
    return "";
  }
  const v53Turn0 = v37TurnHtml;
  v37TurnHtml = function (x) {
    let html = v53Turn0(x);
    if (x.who === "note" && x.v53sample) return html.replace(/<\/p><\/li>$/, ` <button type="button" class="btn gray small" data-v53-sample="">Try the sample notice</button></p></li>`);
    if (x.who !== "helm") return html;
    const extra = (x.a.v53plan ? v53PlanHtml(x.a.v53plan) : "") + (x.a.v53act ? v53ActHtml(x) : "") + v53CardHtml(x);
    return extra ? html.replace(/<\/article><\/li>$/, `${extra}</article></li>`) : html;
  };
  document.addEventListener("change", (e) => {
    const t = e.target.closest && e.target.closest("[data-helm-plan-tick]"); if (!t) return;
    for (const p of Object.values(V53.plans)) { const s = p.steps.find((x) => x.id === t.dataset.helmPlanTick); if (s) { s.on = t.checked; v37Draw(); return; } }
  });
  document.addEventListener("input", (e) => {
    const t = e.target.closest && e.target.closest("[data-v53-field]"); if (!t) return;
    for (const p of Object.values(V53.plans)) { const s = p.steps.find((x) => x.id === t.dataset.v53Field); if (s) s.field.value = t.value; }
  });
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-helm-confirm-all], [data-v53-plan-cancel], [data-v53-act-yes], [data-v53-act-no]"); if (!t) return;
    if (t.dataset.v53PlanCancel) { const p = V53.plans[t.dataset.v53PlanCancel]; if (p && p.status === "pending") { p.status = "cancelled"; v37Draw(); } return; }
    if (t.dataset.helmConfirmAll) {
      const p = V53.plans[t.dataset.helmConfirmAll]; if (!p || p.status !== "pending" || !p.steps.some((s) => s.on)) return;
      const now = v51Clock(new Date());
      for (const s of p.steps) {
        if (!s.on) continue;
        if (s.tool === "absence_note") {
          const why = (s.field.value || "").trim() || "Unwell.";
          absNotes().unshift({ kid: p.kid, from: todayISO(), to: todayISO(), why, text: "", img: null, by: whoAmI() ? whoAmI().name : "Parent", at: Date.now(), status: "waiting" });
          s.receipt = `Absence note sent to the form teacher \u00b7 ${now}`;
        } else {
          V51.reminders.push({ what: s.what, day: todayISO() });
          s.receipt = `Reminder set for ${v53Day(todayISO())} at ${s.time} \u00b7 ${now}`;
        }
      }
      p.status = "done"; v37Draw(); return;
    }
    const id = t.dataset.v53ActYes || t.dataset.v53ActNo, st = V53.acts[id]; if (!st || st.status !== "pending") return;
    if (t.dataset.v53ActNo) { st.status = "cancelled"; return v37Draw(); }
    const w = v53Watches();
    if (w.length >= 10) { st.status = "cancelled"; V37.turns.push({ id: ++V37.seq, who: "note", text: "You already have 10 watches. Delete one in Settings > Helm AI > Watches first." }); return v37Draw(); }
    const same = w.find((x) => x.kid === st.watch.kid && x.kind === st.watch.kind && x.subject === st.watch.subject);
    if (!same) { w.push(st.watch); v53SaveWatches(w); }
    st.status = "done"; st.receipt = `${same ? "Already watching" : "Watching"}: ${st.watch.label}`; v37Draw();
  });
  // A watch fires by itself: when the register marks the child absent, the person gets an alert.
  function v53CheckWatches() {
    if (!S.role || !signedIn(S.role)) return;
    const w = v53Watches(); let changed = false;
    for (const x of w) {
      if (x.kind !== "absent" || x.fired === todayISO() || S.attendance[x.kid] !== "absent") continue;
      x.fired = todayISO(); changed = true;
      const k = findStudent(x.kid), body = S.role === "student" ? "You were marked absent today." : `${k ? first(k.name) : "Your child"} was marked absent today.`;
      banner({ app: "ScholarHelm JA", title: "Helm AI watch", body });
      V53.needs = true; v53React("needs");
    }
    if (changed) v53SaveWatches(w);
  }
  setInterval(v53CheckWatches, 1500);
  // For this preview's own tests and recordings: the register marks a child absent, as a teacher would.
  window.__v53 = { markAbsent: (kidId) => { S.attendance[kidId] = "absent"; v53CheckWatches(); }, react: v53React, kids: () => myPeople().map((k) => ({ id: k.id, name: k.name })) };

  // ---------- 5. Settings > Helm AI: Customise, Watches, and the admin's fixed options ----------
  const v53Settings0 = views.settings;
  views.settings = function () {
    const h = v53Settings0.apply(this, arguments);
    if (!v37Role() || h.includes('id="v53-set"')) return h;
    const w = v53Watches(), admin = S.role === "admin", locks = v53Locks();
    const card = `<section class="group v53-set" id="v53-set"><div class="group-head"><span class="group-title">Helm AI</span></div><div class="card list">
      <button type="button" class="row" data-v53-customise=""><span class="lbl"><span class="main"><span class="title">Customise Helm AI</span><span class="detail">How Helm looks, moves and answers. Only for you.</span></span></span><span class="chev" aria-hidden="true"></span></button></div>
      <div class="card v53-watches" id="helm-watches" data-helm-watches=""><h3 class="v53-wh">Watches</h3><p class="v37-small">Helm AI tells you when these happen. Ask it, for example: "Tell me when Maths marks are posted". Up to 10.</p>
        ${w.length ? `<ul class="v53-wl">${w.map((x) => `<li data-helm-watch=""><span><b>${v53Esc(x.label)}</b><span class="v37-small">Watching since ${v53Esc(v53Day(x.since))}${x.fired ? ` \u00b7 Last alert ${v53Esc(v53Day(x.fired))}` : ""}</span></span><button type="button" class="btn gray small" data-v53-wdel="${v53Esc(x.id)}" aria-label="Delete watch: ${v53Esc(x.label)}">Delete</button></li>`).join("")}</ul>
          <p class="v37-small" data-helm-watch-count="">${w.length} of 10 watches</p><button type="button" class="btn gray small" data-v53-wdel-all="">Delete all watches</button>` : `<p class="v37-small">No watches yet.</p>`}</div>
      ${admin ? `<div class="card v53-locks" data-v53-locks=""><h3 class="v53-wh">Helm AI for students: fixed options</h3><p class="v37-small">Tick what students may not change in Customise. They keep the default for these.</p>
        <div class="v53-lockgrid">${V53_LOCKABLE.map((k) => `<label class="v53-lock"><input type="checkbox" data-lock="${k}" ${locks.includes(k) ? "checked" : ""}> ${({ style: "Style", colour: "Body colour", accessory: "Accessory", eyes: "Eyes", energy: "Energy", nickname: "Nickname", personality: "Personality", answer_length: "Answer length" })[k]}</label>`).join("")}</div>
        <p class="v37-small">Calm mode, voice and speed always stay with the student, for comfort and access.</p><button type="button" class="btn filled small" data-v53-lock-save="">Save fixed options</button></div>` : ""}</section>`;
    const at = h.lastIndexOf('<div class="tab-space">');
    return at < 0 ? h + card : h.slice(0, at) + card + h.slice(at);
  };
  const v53Rerender = () => { try { render(); } catch (_) { /* the screen still shows */ } };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v53-customise], [data-v53-wdel], [data-v53-wdel-all], [data-v53-lock-save]"); if (!t) return;
    if (t.hasAttribute("data-v53-customise")) return v53OpenCustomise();
    if (t.hasAttribute("data-v53-lock-save")) {
      v53Store.set("sc-v53-locks", [...document.querySelectorAll("[data-lock]:checked")].map((x) => x.dataset.lock));
      banner({ app: "ScholarHelm JA", title: "Saved", body: "Students see which options the school has set." }); return;
    }
    const w = t.hasAttribute("data-v53-wdel-all") ? [] : v53Watches().filter((x) => x.id !== t.dataset.v53Wdel);
    v53SaveWatches(w); v53Rerender();
    banner({ app: "ScholarHelm JA", title: t.hasAttribute("data-v53-wdel-all") ? "All watches deleted." : "Watch deleted.", body: "" });
  });

  // Customise: one sheet with a live preview (the same controls as app/src/helm/HelmCustomise.tsx).
  function v53CustomiseHtml(l) {
    const locked = S.role === "student" ? v53Locks() : [];
    const fixed = (k) => locked.includes(k);
    const fx = (k) => (fixed(k) ? ` disabled aria-describedby="v53-fixed"` : "");
    const chips = (name, list, cur) => `<div class="v53-chips" role="radiogroup" aria-label="${name}">${list.map(([k, w]) => `<button type="button" class="chip" role="radio" aria-checked="${cur === k}" data-v53-set="${name}:${k}"${fx(name)}>${v53Esc(w)}</button>`).join("")}</div>`;
    const seg = (name, list, cur, label) => `<fieldset class="v53-seg"${fixed(name) ? " disabled" : ""}><legend>${label}</legend>${list.map(([k, w]) => `<label><input type="radio" name="v53-${name}" value="${k}" data-v53-set="${name}:${k}" ${cur === k ? "checked" : ""}> ${v53Esc(w)}</label>`).join("")}</fieldset>`;
    const voices = ("speechSynthesis" in window ? speechSynthesis.getVoices() : []).filter((v) => /^en/i.test(v.lang)).slice(0, 30);
    return `<div class="v53-cu-preview" data-helm-preview="" data-colour="${l.colour}">${v53Svg(l, 160, "v53-prev")}<p class="v53-nick">${v53Esc(l.nickname || "Helm AI")}</p>${l.nickname ? `<p class="v53-brand">Helm AI</p>` : ""}
        <button type="button" class="btn gray small" data-helm-trick="">Show a trick</button></div>
      ${locked.length ? `<p class="v53-locked" id="v53-fixed" role="note"><b>Some options are set by your school</b><br>Your school keeps a few options the same for every student. You can change the rest.</p>` : ""}
      <h3>Look</h3>
      <h4>Style</h4>${chips("style", V53_STYLES, l.style)}
      <h4>Characters</h4><div class="v53-chips">${V53_PRESETS.map(([k, w]) => `<button type="button" class="chip" data-v53-preset="${k}"${V53_LOCKABLE.slice(0, 5).some(fixed) ? " disabled" : ""}>${w}</button>`).join("")}</div>
      <h4>Body colour</h4><div class="v53-swatches" role="radiogroup" aria-label="Body colour">${V53_COLOURS.map(([k, w]) => `<button type="button" class="v53-sw${k === "app" ? " v53-sw-app" : ""}" role="radio" aria-checked="${l.colour === k}" aria-label="${w}" data-colour="${k}" data-v53-set="colour:${k}"${fx("colour")}>${k === "app" ? '<span class="v53-sw-chip" aria-hidden="true">App</span>' : ""}</button>`).join("")}</div>
      <h4>Accessory</h4>${chips("accessory", V53_ACCS, l.accessory)}
      ${seg("eyes", [["pills", "Pills"], ["round", "Round"], ["sleepy", "Sleepy"]], l.eyes, "Eyes")}
      ${seg("energy", [["calm", "Calm"], ["normal", "Normal"], ["playful", "Playful"]], l.energy, "Energy")}
      <label class="v53-row"><span><b>Calm mode</b><span class="v37-small">No tricks. Helm only breathes and blinks.</span></span><input type="checkbox" class="switch" role="switch" data-v53-calm="" ${l.calm ? "checked" : ""}></label>
      <h3>How Helm AI answers</h3>
      <label class="v51-field"><span>Nickname</span><input type="text" maxlength="24" data-helm-nick-field="" value="${v53Esc(l.nickname)}"${fx("nickname")} aria-describedby="v53-nick-help"></label>
      <p class="v37-small" id="v53-nick-help">Up to 16 letters. "Helm AI" always shows under it.</p><p class="v53-err" role="alert" data-v53-nick-err=""></p>
      ${seg("personality", [["friendly", "Friendly"], ["direct", "Straight to the point"], ["coach", "Encouraging coach"]], l.personality, "Personality")}
      ${seg("answer_length", [["short", "Short"], ["detailed", "Detailed"]], l.answer_length, "Answer length")}
      <label class="v51-field"><span>Voice (from your device)</span><select data-v53-voice=""><option value="">Device default</option>${voices.map((v) => `<option value="${v53Esc(v.voiceURI)}" ${l.voice === v.voiceURI ? "selected" : ""}>${v53Esc(v.name)}</option>`).join("")}</select></label>
      <label class="v51-field"><span data-v53-rate-label="">Speed: ${l.rate}</span><input type="range" min="0.6" max="1.6" step="0.1" value="${l.rate}" data-v53-rate=""></label>
      <div class="v37-row"><button type="button" class="btn gray small" data-v53-hear="">Hear it</button></div>
      <div class="v37-row v53-cu-foot"><button type="button" class="btn filled" data-helm-save="">Save</button><button type="button" class="btn gray" data-helm-reset="">Reset to default</button></div>`;
  }
  function v53OpenCustomise() {
    let el = document.getElementById("v53-cu"); if (el) el.remove();
    V53.draft = v53Look();
    el = document.createElement("div"); el.id = "v53-cu"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "v53-cu-t");
    el.innerHTML = `<div class="v37-scrim" data-v53-cu-close=""></div><div class="v51-doc-panel v53-cu-panel"><span class="v37-grab" aria-hidden="true"></span>
      <div class="v51-doc-head"><div><h2 id="v53-cu-t">Customise Helm AI</h2><p class="v37-small">How Helm looks, moves and answers. Only for you.</p></div><button type="button" class="btn gray small" data-v53-cu-close="">Done</button></div>
      <div class="v51-doc-body" data-v53-cu-body="">${v53CustomiseHtml(V53.draft)}</div></div>`;
    document.body.appendChild(el);
    v53Mount(el.querySelector(".v53-prev"), { listen: false });
    requestAnimationFrame(() => { el.classList.add("show"); el.querySelector("[data-v53-cu-close].btn").focus({ preventScroll: true }); });
  }
  function v53CuRedraw(focusSel) {
    const body = document.querySelector("[data-v53-cu-body]"); if (!body) return;
    const y = body.scrollTop; body.innerHTML = v53CustomiseHtml(V53.draft); body.scrollTop = y;
    const eng = v53Mount(body.querySelector(".v53-prev"), { listen: false });
    if (eng) eng.setOptions({ energy: V53.draft.energy, calm: V53.draft.calm, eyes: V53.draft.eyes }, performance.now());
    if (focusSel) { const f = body.querySelector(focusSel); if (f) f.focus({ preventScroll: true }); }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("#v53-cu [data-v53-set], #v53-cu [data-v53-preset], #v53-cu [data-helm-trick], #v53-cu [data-helm-save], #v53-cu [data-helm-reset], #v53-cu [data-v53-hear], #v53-cu [data-v53-cu-close]"); if (!t) return;
    const d = V53.draft;
    if (t.hasAttribute("data-v53-cu-close")) { const el = document.getElementById("v53-cu"); el.classList.remove("show"); setTimeout(() => el.remove(), v53Reduced() ? 0 : 320); return; }
    if (t.hasAttribute("data-helm-trick")) { const svg = document.querySelector("#v53-cu .v53-prev"); if (svg && svg._eng) svg._eng.showTrick(performance.now()); return; }
    if (t.hasAttribute("data-v53-hear")) { v53Speak("Good morning. I am Helm AI. What are we working on today?"); return; }
    if (t.dataset.v53Preset) { Object.assign(d, V53_PRESETS.find((p) => p[0] === t.dataset.v53Preset)[2]); return v53CuRedraw(`[data-v53-preset="${t.dataset.v53Preset}"]`); }
    if (t.hasAttribute("data-helm-reset")) {
      v53Store.set(`sc-v53-look:${v53Who()}`, {}); V53.draft = v53Look(); v53CuRedraw("[data-helm-reset]"); v37Sync(); v53Refresh();
      banner({ app: "ScholarHelm JA", title: "Back to the default Helm.", body: "" }); return;
    }
    if (t.hasAttribute("data-helm-save")) {
      const nick = (document.querySelector("[data-helm-nick-field]") || {}).value || "";
      const bad = v53NickProblem(nick); const err = document.querySelector("[data-v53-nick-err]");
      if (bad) { if (err) err.textContent = bad; return; }
      d.nickname = nick.trim();
      const out = Object.assign({}, d); if (S.role === "student") for (const k of v53Locks()) delete out[k];
      v53Store.set(`sc-v53-look:${v53Who()}`, out); v37Sync(); v53Refresh();
      banner({ app: "ScholarHelm JA", title: "Saved", body: "Helm looks like this on all your devices." }); return;
    }
    if (t.dataset.v53Set && t.tagName === "BUTTON") { const [k, v] = t.dataset.v53Set.split(":"); d[k] = v; v53CuRedraw(`[data-v53-set="${k}:${v}"]`); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target; if (!t.closest || !t.closest("#v53-cu")) return;
    const d = V53.draft;
    if (t.dataset.v53Set && t.type === "radio") { const [k, v] = t.dataset.v53Set.split(":"); d[k] = v; return v53CuRedraw(`[data-v53-set="${k}:${v}"]`); }
    if (t.hasAttribute("data-v53-calm")) { d.calm = t.checked; return v53CuRedraw("[data-v53-calm]"); }
    if (t.hasAttribute("data-v53-voice")) d.voice = t.value;
  });
  document.addEventListener("input", (e) => {
    const t = e.target; if (!t.closest || !t.closest("#v53-cu")) return;
    if (t.hasAttribute("data-v53-rate")) { V53.draft.rate = Number(t.value); const l = document.querySelector("[data-v53-rate-label]"); if (l) l.textContent = `Speed: ${t.value}`; }
    if (t.hasAttribute("data-helm-nick-field")) { const err = document.querySelector("[data-v53-nick-err]"); if (err) err.textContent = v53NickProblem(t.value) || ""; }
  });
  // A saved look is redrawn everywhere (the button and an open sheet).
  function v53Refresh() {
    const b = document.getElementById("v37-fab"); if (b) { delete b.dataset.v53; v53Decorate(); }
    const l = v53Look(); V53.chars.forEach((c) => c._eng && c._eng.setOptions({ energy: l.energy, calm: l.calm, eyes: l.eyes }, performance.now()));
    if (document.getElementById("v37-sheet")) v53Stage();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.getElementById("v53-cu")) { const c = document.querySelector("#v53-cu [data-v53-cu-close].btn"); if (c) c.click(); } });
