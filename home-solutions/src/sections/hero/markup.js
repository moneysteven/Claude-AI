// Section 01 hero, "Light Through the Door" (BRIEF §0, §4.01, §6.1).
// The door intro is pure CSS so it starts before the JS bundle arrives; a tiny
// inline script decides synchronously (before paint) whether to play it:
//   - only with JS (html.js), once per session (sessionStorage "hs-door"),
//   - never with prefers-reduced-motion (panels start open = not rendered).
// Background: a still photo with a slow 12s zoom and a one-time light sweep (CSS only).

export default function hero({ B, btn, fmt }) {
  const n = B.branches.length;
  // "Windows · Doors · Glass · Commercial, Domestic, Industrial" -> eyebrow + sectors
  const parts = B.strapline.split("·").map((s) => s.trim());
  const sectors = parts[parts.length - 1].split(",").map((s) => s.trim()).filter(Boolean);
  const eyebrow = parts.slice(0, -1).join(" · ");
  // "We Build for Your Comfort" -> two lines
  const words = B.tagline.replace(/\.$/, "").split(" ");
  const cut = Math.ceil(words.length / 2);
  const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ") + "."];
  const chips = [`Since ${B.founded}`, `${n} Branches`, ...sectors];

  return `<section class="hero" id="top" aria-labelledby="hero-title">
  <div class="hero__media" aria-hidden="true">
    <!-- Client request: hero = living room with sliding glass doors + pool (no roof/aerial shots).
         Desktop 1920w landscape (object-position 70% keeps the doors and pool on the right).
         Below 1024px .hero__media is display:none (the reel fills the top), so a 1x1 placeholder
         source stops phones/tablets downloading a photo they never show. -->
    <picture class="hero__photo">
      <source media="(max-width: 1023.98px)" srcset="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" width="1" height="1">
      <img src="/img/hero-living-doors-1920.webp" alt="" width="1920" height="1282" fetchpriority="high" decoding="async">
    </picture>
    <span class="hero__sweep"></span>
    <script>(function(){var d=document.documentElement,r=false;try{r=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){}
try{if(r||sessionStorage.getItem("hs-door"))d.classList.add("door-skip");else sessionStorage.setItem("hs-door","1")}catch(e){d.classList.add("door-skip")}})()</script>
    <div class="hero__wash"></div>
  </div>

  <!-- Client request: the business's own project videos loop at the top while the
       logo, headline and CTAs sit over them. Desktop: tall aluminium-framed panel on
       the right (the intro clip flies into it); phones/tablets: full-width band at the top. -->
  <div class="hero__reel" aria-hidden="true">
    <!-- The first frame as a real, preloaded <img> (not a video poster) so it paints with the page's
         first frame: it is the LCP on phones. The video sits on top and covers it once it plays;
         reduced motion / Save-Data keep just this still. -->
    <img class="hero__reel-still" src="/video/reel-poster.webp" alt="" width="720" height="1462" fetchpriority="high" decoding="sync">
    <video class="hero__reel-video" autoplay muted loop playsinline preload="auto" disablepictureinpicture tabindex="-1">
      <source src="/video/reel.webm" type="video/webm">
      <source src="/video/reel.mp4" type="video/mp4">
    </video>
    <script>(function(v){var r=false,s=false;try{r=matchMedia("(prefers-reduced-motion: reduce)").matches;s=!!(navigator.connection&&navigator.connection.saveData)}catch(e){}
if(r||s){v.removeAttribute("autoplay");v.preload="none";var x=v.querySelectorAll("source");for(var i=0;i<x.length;i++)x[i].remove();v.load()}
/* While the site intro plays, don't decode a second video (phones' in-app browsers have tight memory); the intro starts it when it hands over. */
else if(document.documentElement.classList.contains("intro-on")){v.removeAttribute("autoplay");v.preload="none";v.dataset.deferred="1"}})(document.currentScript.previousElementSibling)</script>
  </div>

  <div class="hero__door" aria-hidden="true">
    <div class="hero__pane hero__pane--l"><span class="hero__handle"></span></div>
    <div class="hero__pane hero__pane--r"><span class="hero__handle"></span></div>
    <div class="hero__beam"></div>
  </div>

  <div class="hero__inner container">
    <div class="hero__panel">
      <p class="eyebrow hero__rise" style="--i:0">${fmt.esc(eyebrow)}</p>
      <h1 class="hero__title" id="hero-title">${lines.map((l, i) => `<span class="hero__line"><span class="hero__line-in" style="--i:${i}">${fmt.esc(l)}</span></span>`).join(" ")}</h1>
      <p class="hero__sub hero__rise" style="--i:2">Aluminium &amp; uPVC windows, doors, frameless glass showers and railings, made for Jamaica's sun, salt air and storms. ${n} branches across western &amp; central Jamaica.</p>
      <div class="hero__ctas hero__rise" style="--i:3">
        ${btn("Get a quote", { href: "#quote" })}
        ${btn("Find your nearest branch", { href: "#branches", variant: "glass" })}
      </div>
    </div>
    <ul class="hero__chips hero__rise" style="--i:4" aria-label="At a glance">
      ${chips.map((c) => `<li class="hero__chip">${fmt.esc(c)}</li>`).join("")}
    </ul>
  </div>

  <a class="hero__cue" href="#products" aria-label="Scroll to products"><span class="hero__cue-line" aria-hidden="true"><span class="hero__cue-dot"></span></span><span class="hero__cue-label" aria-hidden="true">Scroll</span></a>
</section>`;
}
