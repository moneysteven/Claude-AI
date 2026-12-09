/* Intro loader: first page of a visit only (decided in <head> before paint).
   The animation itself is pure CSS and ends by 1.2s even without this file;
   this adds tap/key to skip and announces when the curtain has lifted. */

import { $ } from "./utils.js";

let resolveIntro;
export const introDone = new Promise((r) => { resolveIntro = r; });

export function initLoader() {
  const html = document.documentElement;
  const loader = $(".loader");
  if (!html.classList.contains("intro") || !loader) {
    resolveIntro();
    return;
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    html.classList.remove("intro", "intro-skip");
    resolveIntro();
  };
  const skip = () => {
    if (finished) return;
    html.classList.add("intro-skip");
    setTimeout(finish, 320);
  };

  loader.addEventListener("pointerdown", skip, { once: true });
  window.addEventListener("keydown", skip, { once: true });

  const running = loader.getAnimations ? loader.getAnimations() : [];
  if (running.length) {
    Promise.all(running.map((a) => a.finished)).then(finish, finish);
  }
  // Safety net
  setTimeout(finish, 1400);
}
