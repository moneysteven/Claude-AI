/* Video manager.
   - Plays a video only when at least 60% of it is in view, pauses it when it
     leaves or when the tab is hidden.
   - Always muted and inline; the file is attached only when it gets close to
     the screen (lazy), and the hero waits for the page to finish loading so
     the poster paints first.
   - Never more than two videos playing at once.
   - With reduced motion or data saver, nothing is loaded: posters only.
   - Videos that play on their own get a pause button (addToggle), and a
     video the visitor paused stays paused. */

import { prefersReducedMotion, saveData } from "./utils.js";

const MAX_PLAYING = 2;
const playing = new Set();
const autoplayers = new Set();
const ratios = new WeakMap();
let viewIO = null;
let nearIO = null;
const userPaused = new WeakSet();

export const videosAllowed = () => !prefersReducedMotion() && !saveData();

const pageLoaded = new Promise((resolve) => {
  if (document.readyState === "complete") resolve();
  else window.addEventListener("load", () => resolve(), { once: true });
});

function holderOf(video) {
  return video.closest(".frame, [data-video-holder]") || video.parentElement;
}

function prepare(video) {
  if (video.dataset.prepared) return;
  video.dataset.prepared = "1";
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  // Use the image already on screen as the poster (no second download)
  const img = holderOf(video)?.querySelector("img");
  if (img && !video.poster) {
    const setPoster = () => { if (img.currentSrc) video.poster = img.currentSrc; };
    img.complete ? setPoster() : img.addEventListener("load", setPoster, { once: true });
  }
  video.addEventListener("playing", () => {
    holderOf(video)?.classList.add("is-playing");
    video.closest("[data-video-controls]")?.classList.add("has-video");
  });
  video.addEventListener("pause", () => playing.delete(video));
  video.addEventListener("ended", () => playing.delete(video));
}

async function attach(video) {
  if (video.getAttribute("src") || !video.dataset.src) return;
  if (video.dataset.defer === "load") await pageLoaded;
  if (!video.getAttribute("src")) {
    video.preload = "metadata";
    video.src = video.dataset.src;
  }
}

const wanted = new WeakMap();

export async function play(video) {
  if (!videosAllowed() || document.hidden || userPaused.has(video)) return;
  wanted.set(video, true);
  prepare(video);
  await attach(video);
  // It may have scrolled away (or the pointer left) while the file attached
  if (!wanted.get(video) || document.hidden || playing.has(video)) return;
  if (playing.size >= MAX_PLAYING) {
    // Pause the least visible one to stay within two
    const quietest = [...playing].sort((a, b) => (ratios.get(a) || 0) - (ratios.get(b) || 0))[0];
    quietest.pause();
    playing.delete(quietest);
  }
  playing.add(video);
  try {
    await video.play();
  } catch {
    playing.delete(video);
  }
}

export function stop(video, { rewind = false } = {}) {
  wanted.set(video, false);
  video.pause();
  playing.delete(video);
  if (rewind) {
    try { video.currentTime = 0; } catch { /* not loaded yet */ }
    holderOf(video)?.classList.remove("is-playing");
  }
}

/* Load a video's file ahead of time (the next film in the lookbook) */
export function preload(video) {
  if (!video || !videosAllowed()) return;
  prepare(video);
  attach(video);
}

/* Autoplay while in view */
export function autoplay(video) {
  if (!video || !videosAllowed()) return;
  prepare(video);
  autoplayers.add(video);
  viewIO ||= new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      ratios.set(e.target, e.intersectionRatio);
      if (e.intersectionRatio >= 0.6) play(e.target);
      else stop(e.target);
    });
  }, { threshold: [0, 0.3, 0.6, 0.8, 1] });
  nearIO ||= new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      attach(e.target);
      nearIO.unobserve(e.target);
    });
  }, { rootMargin: "100% 0px 100% 0px" });
  viewIO.observe(video);
  nearIO.observe(video);
}

/* Pause/play button for a video that plays on its own. It goes in the
   nearest [data-video-controls] element and shows once the video has played.
   The name stays the same; aria-pressed="true" means paused. */
export function addToggle(video, name = "") {
  if (!video || !videosAllowed()) return;
  const host = video.closest("[data-video-controls]");
  if (!host || host.querySelector(".video-toggle")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "video-toggle";
  btn.setAttribute("aria-pressed", "false");
  btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="img/icons.svg#pause"></use></svg>' +
    '<span class="visually-hidden"></span>';
  btn.lastElementChild.textContent = name ? `Pause video: ${name}` : "Pause video";
  const icon = btn.querySelector("use");
  btn.addEventListener("click", () => {
    const pause = !userPaused.has(video);
    btn.setAttribute("aria-pressed", String(pause));
    icon.setAttribute("href", `img/icons.svg#${pause ? "play" : "pause"}`);
    if (pause) {
      userPaused.add(video);
      stop(video);
    } else {
      userPaused.delete(video);
      play(video);
    }
  });
  host.append(btn);
}

/* Play on hover (shop cards on devices with a mouse) */
export function hoverPreview(target, video) {
  if (!video || !videosAllowed()) return;
  prepare(video);
  target.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") play(video); });
  target.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") stop(video, { rewind: true }); });
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    [...playing].forEach((v) => v.pause());
    playing.clear();
  } else {
    autoplayers.forEach((v) => { if ((ratios.get(v) || 0) >= 0.6) play(v); });
  }
});
