/* V17 (owner, 16 December 2026: "and the app is still white and blank"):
   on sign-in screens, the soft wash behind the logo stays flat down to just
   below the title block and fades out after it (v17.css), so no text sits
   on the fade. This measures where the title block ends. */
(function () {
  const set = () => {
    const hero = document.querySelector(".auth .auth-hero");
    if (!hero) return;
    const end = Math.ceil(hero.getBoundingClientRect().bottom + window.scrollY + 12);
    document.body.style.setProperty("--v17-wash-end", end + "px");
  };
  const start = () => {
    set();
    const view = document.getElementById("view");
    if (view) new MutationObserver(set).observe(view, { childList: true });
    window.addEventListener("resize", set);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
