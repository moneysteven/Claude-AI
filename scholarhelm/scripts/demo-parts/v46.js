  /* V46, the sign-in look (owner, Thursday 31 December 2026: "Redesign ONLY the look and animation of the
     ScholarHelm JA sign-in screen (and the matching Forgot password and Set up your account screens)").
     The same look as the real app (app/src/design/glass.tsx, "The sign-in look" in app/src/styles.css).
     Nothing about signing in changes: the V21 forms, checks, waits, the lock after 5 wrong passwords, the
     authenticator step and every message are untouched; this layer only dresses the screens they draw:
       - a slow living light (emerald and champagne blobs, transform only) that leans toward the pointer or
         the phone's tilt where the browser gives it without asking (never on an iPhone);
       - the app icon with a 3 s breathing glow, "Welcome back" and "Sign in to follow your school day";
       - one 28 pt Liquid Glass card that springs up (450 ms), Face ID / Passkey first when this phone has
         it, then Apple and Google and a thin "or use email" divider;
       - fields with their labels inside, an envelope, lock or key icon, an emerald focus ring, the eye that
         morphs to an eye with a slash, a "Caps Lock is on." pill, autofill in the same colours;
       - "Shared computer - don't stay signed in" as an iOS switch with a small "i";
       - the message under the field it belongs to (Support red, a gentle 3-shake) that clears as soon as you
         type, and the lock as a calm banner with a countdown ring ("Try again in 14:32");
       - the emerald pill (disabled until both boxes have words, a sheen once, a spinner, then a tick, and
         the card zooms gently into the app: 600 ms in all; a plain fade with Reduce Motion);
       - "Forgot your password?" and "Set up your account" as two balanced links. */
  (() => {
    const FORMS = ["au-signin", "au-forgot", "au-setup", "au-choose", "au-reset"];
    const svg = (body, cls) => `<svg class="${cls}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    const ICON = {
      mail: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>', "v46-ficon"),
      lock: svg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', "v46-ficon"),
      key: svg('<path d="M2.6 18.4A2 2 0 0 0 2 19.8V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.2a2 2 0 0 0 1.4-.6l.8-.8a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>', "v46-ficon"),
      alert: svg('<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', "v46-erricon"),
      info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', "v46-infoicon"),
      eye: svg('<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/><path class="v46-eye-gap" d="m3 3 18 18"/><path class="v46-eye-slash" d="m3 3 18 18"/>', "v46-eye"),
    };
    const reduce = () => document.documentElement.dataset.motion === "reduce" || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    const lite = () => document.documentElement.classList.contains("lowdata");
    let uid = 0;
    const id = (p) => `v46-${p}-${++uid}`;

    // ---- The living light, behind every sign-in screen (shown while body.v46-si is set).
    const amb = document.createElement("div");
    amb.id = "v46-ambient";
    amb.setAttribute("aria-hidden", "true");
    amb.innerHTML = '<div class="v46-lean"><i class="v46-blob v46-blob-a"></i><i class="v46-blob v46-blob-b"></i><i class="v46-blob v46-blob-c"></i></div>';
    document.body.appendChild(amb);
    const lean = amb.firstElementChild;
    let lx = 0, ly = 0, leanQ = 0;
    const leanNow = () => { leanQ = 0; lean.style.transform = reduce() || lite() ? "" : `translate3d(${(lx * 24).toFixed(1)}px, ${(ly * 24).toFixed(1)}px, 0)`; };
    const leanLater = () => { if (!leanQ && document.body.classList.contains("v46-si")) leanQ = requestAnimationFrame(leanNow); };
    addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; lx = e.clientX / innerWidth - 0.5; ly = e.clientY / innerHeight - 0.5; leanLater(); }, { passive: true });
    // An iPhone asks before it gives the tilt: never ask here, just leave the tilt out.
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function" && window.matchMedia && matchMedia("(pointer: coarse)").matches) {
      addEventListener("deviceorientation", (e) => {
        if (e.gamma == null || e.beta == null) return;
        lx = Math.max(-1, Math.min(1, e.gamma / 45)) * 0.5; ly = Math.max(-1, Math.min(1, (e.beta - 45) / 45)) * 0.5; leanLater();
      }, { passive: true });
    }

    // ---- Which field a message belongs to. Anything we cannot place goes under the password (sign-in).
    const LOCKED = /^Account locked for 15 minutes/;
    function fieldFor(form, msg) {
      const by = (n) => form.querySelector(`input[name="${n}"]`);
      if (form.id === "au-signin") return /email address/i.test(msg) ? by("email") : by("pw");
      if (form.id === "au-forgot") return by("email");
      if (form.id === "au-setup") return /email doesn't match/i.test(msg) ? by("email") : by("code");
      if (form.id === "au-reset" && /code isn't right/i.test(msg)) return by("code") || by("pw");
      return /don't match/i.test(msg) ? by("pw2") || by("pw") : by("pw");
    }
    const fieldBox = (input) => input && input.closest(".v46-float");
    function clearErrors(form) {
      form.querySelectorAll(".v46-err").forEach((p) => p.remove());
      form.querySelectorAll(".v46-float.is-error").forEach((f) => f.classList.remove("is-error"));
      form.querySelectorAll("input[aria-invalid]").forEach((i) => { i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); });
    }
    function shake(el) {
      if (!el || reduce()) return;
      el.classList.remove("v46-shake"); void el.offsetWidth; el.classList.add("v46-shake");
    }
    // The lock: a calm banner with a ring that empties as the 15 minutes run out.
    function lockUntil(form) {
      try {
        const email = String((form.querySelector('input[name="email"]') || {}).value || "").trim().toLowerCase();
        const f = (JSON.parse(localStorage.getItem("sc-v21-fails")) || {})["pw:" + email];
        return f && f.until > Date.now() ? f.until : 0;
      } catch (_) { return 0; }
    }
    let lockTimer = 0;
    function showLock(form, msg) {
      let b = form.querySelector(".v46-lock");
      if (!b) {
        b = document.createElement("div");
        b.className = "v46-lock";
        b.innerHTML = '<div class="v46-lock-count" hidden><svg aria-hidden="true" viewBox="0 0 36 36" class="v46-lock-ring"><circle cx="18" cy="18" r="15" class="v46-lock-track"/><circle cx="18" cy="18" r="15" class="v46-lock-fill"/></svg><span role="timer" class="v46-lock-time"></span></div><div class="v46-lock-words" role="status"><b>Account locked for 15 minutes</b><span></span></div>';
        const pill = form.querySelector(".v46-pill");
        form.insertBefore(b, pill || null);
      }
      b.querySelector(".v46-lock-words span").textContent = msg.replace(LOCKED, "").replace(/^,\s*/, "Locked ").trim();
      const until = lockUntil(form), C = 2 * Math.PI * 15;
      const tick = () => {
        const left = until - Date.now(), box = b.querySelector(".v46-lock-count");
        if (!b.isConnected || left <= 0) { clearInterval(lockTimer); if (box) box.hidden = true; return; }
        const s = Math.ceil(left / 1000);
        box.hidden = false;
        b.querySelector(".v46-lock-time").textContent = `Try again in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
        const fill = b.querySelector(".v46-lock-fill");
        fill.style.strokeDasharray = String(C); fill.style.strokeDashoffset = String(C * (1 - Math.min(1, left / 900e3)));
      };
      clearInterval(lockTimer);
      if (until) { tick(); lockTimer = setInterval(tick, 1000); }
    }
    // A message from V21 (#au-error) is shown under its field instead.
    function placeError(form) {
      const box = form.querySelector("#au-error");
      const msg = box ? box.textContent.trim() : "";
      form.classList.remove("shake");
      clearErrors(form);
      const lock = form.querySelector(".v46-lock");
      if (!msg) return;
      if (LOCKED.test(msg)) { showLock(form, msg); return; }
      if (lock) lock.remove();
      const input = fieldFor(form, msg), f = fieldBox(input);
      if (!f) return;
      const p = document.createElement("p");
      p.className = "v46-err"; p.id = id("err"); p.setAttribute("role", "alert");
      p.innerHTML = ICON.alert + "<span></span>";
      p.lastChild.textContent = msg;
      (f.closest(".v46-pwrow") || f).after(p);
      f.classList.add("is-error");
      input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", p.id);
      shake(f);
    }

    // ---- Dressing one form.
    function dressField(label) {
      if (label.classList.contains("v46-float")) return;
      const input = label.querySelector("input"), span = label.querySelector(".field-label");
      if (!input || !span) return;
      label.classList.add("v46-float");
      span.id = span.id || id("label");
      input.setAttribute("aria-labelledby", span.id);
      if (!input.getAttribute("placeholder")) input.setAttribute("placeholder", " ");
      const kind = input.type === "email" || input.name === "email" ? "mail" : input.name === "code" ? "key" : /^pw|^old/.test(input.name) ? "lock" : "";
      if (kind) { label.insertAdjacentHTML("afterbegin", ICON[kind]); label.classList.add("has-icon"); }
      const wrap = label.querySelector(".au-pw-wrap");
      (wrap || label).insertBefore(span, input.nextSibling);
      if (wrap) label.classList.add("has-eye");
    }
    function dressEye(b) {
      const on = b.getAttribute("aria-pressed") === "true";
      if (b.querySelector(".v46-eye") && b.dataset.v46On === String(on)) return;
      b.dataset.v46On = String(on);
      b.classList.add("v46-eyebtn");
      b.setAttribute("aria-label", on ? "Hide password" : "Show password");
      b.innerHTML = ICON.eye + `<span class="v46-sr">${on ? "Hide" : "Show"}</span>`;
    }
    function dressShared(form) {
      const lab = form.querySelector("label.au-check");
      const box = lab && lab.querySelector('input[name="shared"]');
      if (!box || lab.dataset.v46) return;
      lab.dataset.v46 = "1";
      const row = document.createElement("div"), info = id("shared");
      row.className = "v46-shared";
      lab.after(row);
      lab.className = "v46-shared-label";
      box.id = box.id || id("sw");
      lab.htmlFor = box.id;
      lab.textContent = "";
      lab.innerHTML = '<span>Shared computer \u2013 don\u2019t stay signed in</span><span class="v46-sr">. Shared computer, don\u2019t save</span>';
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "v46-info"; btn.setAttribute("aria-label", "About shared computers");
      btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", info); btn.innerHTML = ICON.info;
      box.className = "v46-switch"; box.setAttribute("role", "switch"); box.setAttribute("aria-describedby", info);
      const line = document.createElement("div");
      line.className = "v46-shared-line";
      line.append(lab, btn, box);
      const p = document.createElement("p");
      p.id = info; p.className = "v46-shared-info"; p.hidden = true;
      p.textContent = "Nothing is saved on this computer, and you are signed out when you close the browser.";
      row.append(line, p);
      btn.addEventListener("click", () => { const open = p.hidden; p.hidden = !open; btn.setAttribute("aria-expanded", String(open)); });
    }
    function dressPill(form) {
      const b = form.querySelector('button[type="submit"]');
      if (!b || b.classList.contains("v46-pill")) return;
      b.classList.add("v46-pill"); b.dataset.state = "idle";
      const words = b.textContent.trim();
      b.innerHTML = '<span class="v46-pill-label"></span><span class="v46-pill-spin" aria-hidden="true"></span>' +
        '<svg class="v46-pill-tick" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17.5 19 7"/></svg>';
      b.firstChild.textContent = words === "Sign In" ? "Sign in" : words;
    }
    // Disabled until both boxes have words (or the browser filled them in).
    function gate(form) {
      if (form.id !== "au-signin") return;
      const b = form.querySelector(".v46-pill"); if (!b || b.dataset.state !== "idle") return;
      const has = (n) => { const i = form.querySelector(`input[name="${n}"]`); return !!i && (i.value !== "" || i.matches(":-webkit-autofill")); };
      b.disabled = !(has("email") && has("pw"));
    }
    function dressAuth(auth) {
      const form = FORMS.map((f) => auth.querySelector("#" + f)).find(Boolean);
      if (!form) return false;
      const hero = auth.querySelector(".auth-hero");
      if (hero && !hero.dataset.v46) {
        hero.dataset.v46 = "1";
        hero.classList.add("v46-hero");
        const icon = hero.querySelector(".app-icon.brand");
        if (icon) icon.insertAdjacentHTML("beforebegin", '<span class="v46-halo" aria-hidden="true"></span>');
        const h1 = hero.querySelector("h1"), p = hero.querySelector("p");
        if (form.id === "au-signin" && h1 && /^Sign In$/i.test(h1.textContent.trim())) {
          h1.textContent = "Welcome back";
          if (p) p.textContent = "Sign in to follow your school day";
        }
      }
      // One Liquid Glass card: Face ID / Passkey first, then Apple and Google, "or use email", the form.
      if (!auth.querySelector(":scope > .v46-card")) {
        const card = document.createElement("div");
        card.className = "v46-card";
        const bio = auth.querySelector(":scope > .bio-quick, :scope > .bio-btn");
        const bioOr = bio && bio.nextElementSibling && bio.nextElementSibling.classList.contains("or") ? bio.nextElementSibling : null;
        const sso = auth.querySelector(":scope > .v30-sso"), or = auth.querySelector(":scope > .v30-or");
        form.before(card);
        for (const el of [bio, sso, or, form]) if (el) card.appendChild(el);
        if (bioOr) bioOr.remove();
        if (bio) {
          bio.classList.add("v46-passkey-row");
          (bio.matches(".bio-btn") ? [bio] : [...bio.querySelectorAll(".bio-btn")]).forEach((b) => {
            b.classList.add("v46-passkey");
            const who = (b.textContent.match(/·\s*(.+)$/) || [])[1];
            const words = [...b.childNodes].filter((n) => n.nodeType === 3);
            words.forEach((n) => n.remove());
            b.insertAdjacentText("beforeend", `Sign in with ${/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? "Face ID" : "fingerprint"} / Passkey${who ? ` \u00b7 ${who.trim()}` : ""}`);
          });
          if (!or && sso) sso.after(Object.assign(document.createElement("div"), { className: "or v30-or", innerHTML: "<span>or use email</span>" }));
          else if (!sso) bio.after(Object.assign(document.createElement("div"), { className: "or v30-or", innerHTML: "<span>or use email</span>" }));
        }
        const orSpan = card.querySelector(".v30-or span");
        if (orSpan) orSpan.textContent = "or use email";
      }
      form.classList.add("v46-form");
      form.querySelectorAll("label.field").forEach(dressField);
      form.querySelectorAll(".au-show").forEach(dressEye);
      form.querySelectorAll(".au-pw").forEach((l) => l.classList.add("v46-pwrow"));
      const caps = auth.querySelector("#au-caps"); if (caps) caps.classList.add("v46-caps");
      dressShared(form);
      dressPill(form);
      const links = auth.querySelector(".au-links"); if (links) links.classList.add("v46-links");
      const err = form.querySelector("#au-error");
      if (err && !err.dataset.v46) {
        err.dataset.v46 = "1";
        err.classList.add("v46-src-error");
        err.removeAttribute("role"); // the message is announced once, under its field
        new MutationObserver(() => placeError(form)).observe(err, { childList: true, characterData: true, subtree: true });
        if (err.textContent.trim()) placeError(form);
      }
      gate(form);
      return true;
    }
    let queued = false;
    const sync = () => {
      queued = false;
      let on = false;
      for (const a of document.querySelectorAll("#view .auth")) if (dressAuth(a)) on = true;
      document.body.classList.toggle("v46-si", on);
      // The eye's words are put back by V21 on each tap: dress it again at once.
      document.querySelectorAll(".v46-form .au-show").forEach(dressEye);
    };
    new MutationObserver((list) => {
      // Before the next paint: the eye and the new screen are dressed with no flash.
      if (!queued) { queued = true; queueMicrotask(sync); }
      void list;
    }).observe(document.getElementById("view") || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });

    // Typing clears the message under that field (the lock banner stays until the next try).
    document.addEventListener("input", (e) => {
      const form = e.target.closest && e.target.closest(".v46-form"); if (!form) return;
      const err = form.querySelector("#au-error");
      if (err && err.textContent && !LOCKED.test(err.textContent.trim())) err.textContent = "";
      else clearErrors(form);
      gate(form);
    }, true);
    document.addEventListener("animationstart", (e) => { if (e.animationName === "v46-autofill") { const f = e.target.closest(".v46-form"); if (f) gate(f); } }, true);

    // The pill: a short spinner while V21 checks, then (when the details are right) the tick and the card
    // zooming gently into the app. The real check is V21's own submit handler, run after the animation.
    // On the window, in the capture phase: it runs before V21's own submit handler on the document.
    let passing = false;
    window.addEventListener("submit", (e) => {
      const form = e.target;
      if (passing || !form || !form.classList || !form.classList.contains("v46-form")) return;
      const pill = form.querySelector(".v46-pill");
      if (!pill || pill.dataset.state !== "idle") { e.preventDefault(); e.stopImmediatePropagation(); return; }
      e.preventDefault(); e.stopImmediatePropagation();
      let good = false;
      if (form.id === "au-signin") {
        try {
          const v = Object.fromEntries(new FormData(form).entries()), hit = auFind(form.dataset.role, v.email);
          good = !!hit && /^\S+@\S+\.\S+$/.test(v.email || "") && !!v.pw && auPwOk(hit, v.pw) && !auLock("pw:" + auNorm(v.email));
        } catch (_) { good = false; }
      }
      const run = () => {
        pill.dataset.state = "idle"; pill.disabled = false;
        passing = true;
        try { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); } finally { passing = false; }
        if (form.isConnected) gate(form);
      };
      pill.dataset.state = "busy"; pill.disabled = true; pill.setAttribute("aria-busy", "true");
      const fast = reduce();
      setTimeout(() => {
        pill.removeAttribute("aria-busy");
        if (!good) return run();
        pill.dataset.state = "done";
        const card = form.closest(".v46-card");
        if (card) card.closest(".auth").classList.add("v46-leaving");
        setTimeout(run, fast ? 250 : 600);
      }, fast ? 300 : 700);
    }, true);

    sync();
  })();
