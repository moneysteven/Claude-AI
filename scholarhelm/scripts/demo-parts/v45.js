  /* V45, the alignment pass (owner, Thursday 31 December 2026). Every initials avatar in the preview gets the
     same true centre as the real app's shared Avatar (app/src/design/Avatar.tsx): the letters go in their
     own span (.v45-cap) so the text box can be trimmed to the capitals, the circle is marked .v45-av, and
     --v45-av carries the circle's size so the letters are 40% of it (v45.css). The map's parish tag, the chips, the
     "Now" tag and the small counts get their words in a span the same way. Screens set these words with textContent, so the marks are put back
     whenever the page changes. Nothing else is touched. */
  (() => {
    const AVATARS = ".v27-av, .v29-av, .avatar, .v12-av, .set-av, .role-btn.me-btn:not(.gear)";
    const TAGS = ".v28-tag, button.chip, .v13-now, .v13-count";
    const wrap = (el) => {
      for (const n of [...el.childNodes]) {
        if (n.nodeType === 3 && n.textContent.trim()) {
          const s = document.createElement("span");
          s.className = "v45-cap";
          n.replaceWith(s);
          s.appendChild(n);
        }
      }
    };
    let queued = false;
    const sync = () => {
      queued = false;
      const avs = [];
      for (const el of document.querySelectorAll(AVATARS)) {
        if (el.querySelector(":scope > svg, :scope > img")) { el.classList.remove("v45-av"); continue; }
        wrap(el);
        const inner = el.querySelector(":scope > span:not(.v45-cap):not(.sr-only)");
        if (inner && !inner.classList.contains("v45-cap") && inner.children.length === 0) inner.classList.add("v45-cap");
        if (!el.classList.contains("v45-av")) el.classList.add("v45-av");
        avs.push(el);
      }
      for (const el of document.querySelectorAll(TAGS)) wrap(el);
      // V47 (decision 363): every size is read in one go, then written in one go, in the same frame.
      const sizes = avs.map((el) => el.offsetWidth);
      avs.forEach((el, i) => { const w = sizes[i]; if (w && el.style.getPropertyValue("--v45-av") !== w + "px") el.style.setProperty("--v45-av", w + "px"); });
    };
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
    addEventListener("resize", later);
    sync();
  })();
