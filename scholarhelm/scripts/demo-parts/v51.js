  // ======== V51: Helm AI (owner's all-in-one prompt, Stage 3, Friday 1 January 2027) ========
  // The same as the real app (app/src/helm/ and supabase/functions/helm/): "@Helm" is now "Helm AI"
  // everywhere (button, sheet title, settings), and people can still type "@Helm" in a box to call it.
  // The sheet's header reads "Helm AI · [School name]" with "Assistant" under it, or "Agent" while a
  // tool runs. Everything here is built from this preview's own demo data: no AI service, no key.
  const V51 = { agent: false };
  function v51Header() {
    const el = document.getElementById("v37-sheet"); if (!el) return;
    const h = el.querySelector(".v37-title"); if (!h) return;
    const school = (typeof v13School === "function" && v13School()) || "";
    const title = school ? `Helm AI \u00b7 ${school}` : "Helm AI";
    el.setAttribute("aria-label", title);
    h.innerHTML = `<span class="v51-name">${v37Esc(title)}</span><span class="v51-label" data-helm-label="${V51.agent ? "agent" : "assistant"}">${V51.agent ? "Agent" : "Assistant"}</span>`;
  }
  const v51Open0 = v37Open;
  v37Open = function () { const r = v51Open0.apply(this, arguments); v51Header(); return r; };
  const v51Draw0 = v37Draw;
  v37Draw = function () { const r = v51Draw0.apply(this, arguments); v51Header(); return r; };
