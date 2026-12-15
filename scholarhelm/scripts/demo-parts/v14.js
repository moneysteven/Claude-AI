/* V14: iOS touches. The top bar frosts once the page scrolls under it; content rises in when a tab changes. */
(function () {
  const nav = document.getElementById("navbar"), view = document.getElementById("view"), bar = document.getElementById("tabbar");
  if (!nav || !view) return;
  const onScroll = () => nav.classList.toggle("v14-scrolled", window.scrollY > 4);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  let t = 0;
  const rise = () => { view.classList.remove("v14-enter"); void view.offsetWidth; view.classList.add("v14-enter"); clearTimeout(t); t = setTimeout(() => view.classList.remove("v14-enter"), 900); };
  if (bar) bar.addEventListener("click", (e) => { if (e.target.closest(".tab")) requestAnimationFrame(rise); });
})();
