/* Runs before the page paints: lets the CSS prepare entrance animations.
   If the main script never loads, everything is shown after a moment. */
document.documentElement.classList.add("js");
setTimeout(function () {
  if (!window.SL_READY) document.documentElement.classList.remove("js");
}, 3500);
