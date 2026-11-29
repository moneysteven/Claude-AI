// Sixty-one years (3.5): an odometer. Each digit is a reel (0-9 twice), clipped to one digit.
// Scrubbing rolls them between stops 1965 -> 1975 -> 2015 -> 2024 -> 2026: each digit with its own
// delay (units first, thousands last), power3.inOut per segment. Captions mask in line by line; a
// cedar rule fills with progress; the founder roundel at 1965; the quote lights up word by word.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { MODE, $, $$ } from './util.js';

const digits = (year) => String(year).split('').map(Number);

export function initYears() {
  const section = $('[data-years]');
  if (!section || MODE.reduced) return;
  const stage = $('[data-years-stage]', section);
  const reels = $$('.reel', stage);
  const cols = reels.map((r) => r.firstElementChild);
  const rule = $('[data-years-rule]', stage);
  const stops = $$('.years__stop', stage);
  const founder = $('[data-founder]', stage);
  const quote = $('[data-years-quote]', stage);
  const odo = $('[data-odo]', stage);
  const touch = MODE.coarse || innerWidth < 900;
  const years = stops.map((s) => Number(s.dataset.stop));
  const pos = digits(years[0]).map((d) => ({ v: d }));
  const paint = () => {
    // A reel holds 0-9 twice, so any position fits: show (v mod 10); cells are 1.2em tall.
    for (let i = 0; i < 4; i++) cols[i].style.transform = `translateY(${(-1.2 * (((pos[i].v % 10) + 10) % 10)).toFixed(4)}em)`;
  };
  paint();

  // (Fonts are ready: main.js creates the pinned sections after document.fonts.ready, in order.)
  {
    const captions = stops.map((s) => SplitText.create($('.years__caption', s), { type: 'lines', mask: 'lines', aria: 'none' }));
    captions.forEach((c) => gsap.set(c.lines, { yPercent: 115, autoAlpha: 0 }));
    const words = SplitText.create($('[data-quote-words]', quote), { type: 'words', wordsClass: 'word', aria: 'none' });
    gsap.set(quote, { visibility: 'visible', autoAlpha: 0 });

    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    const HOLD = 1;
    let t = 0.2;
    const showCaption = (i, at) => tl.to(captions[i].lines, { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out', stagger: 0.08 }, at);
    const hideCaption = (i, at) => tl.to(captions[i].lines, { yPercent: -115, autoAlpha: 0, duration: 0.35, ease: 'power2.in', stagger: 0.04 }, at);
    showCaption(0, t);
    if (founder) tl.fromTo(founder, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, t);
    t += HOLD;
    let from = digits(years[0]);
    let value = from.slice();
    for (let s = 1; s < years.length; s++) {
      const to = digits(years[s]);
      hideCaption(s - 1, t);
      if (s === 1 && founder) tl.to(founder, { autoAlpha: 0, y: -16, duration: 0.4 }, t);
      // Units first, thousands last; a digit turns a full revolution if a higher digit changes.
      for (let d = 3; d >= 0; d--) {
        let delta = (to[d] - from[d] + 10) % 10;
        const higherChanges = to.slice(0, d).some((x, k) => x !== from[k]);
        if (delta === 0 && higherChanges) delta = 10;
        if (!delta) continue;
        const start = value[d];
        value[d] = start + delta;
        tl.fromTo(pos[d], { v: start }, { v: start + delta, duration: 0.9, ease: 'power3.inOut', immediateRender: false }, t + (3 - d) * 0.09);
      }
      from = to;
      t += 1.25;
      showCaption(s, t - 0.15);
      t += HOLD + (stops[s].textContent.length > 80 ? 0.3 : 0);
    }
    // The quote: the year steps back, the words light up one by one, then the attribution.
    hideCaption(years.length - 1, t);
    tl.to(odo, { autoAlpha: 0, y: -30, duration: 0.5, ease: 'power2.in' }, t);
    tl.to(quote, { autoAlpha: 1, duration: 0.3 }, t + 0.3);
    tl.fromTo(words.words, { opacity: 0.18 }, { opacity: 1, duration: 0.25, stagger: 0.12 }, t + 0.4);
    t += 0.4 + words.words.length * 0.12 + 0.2;
    tl.to($('figcaption', quote), { opacity: 1, duration: 0.4 }, t);
    tl.to({}, { duration: 0.5 }, t + 0.4); // a moment to read before the pin lets go
    tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: tl.duration(), ease: 'none' }, 0);

    tl.eventCallback('onUpdate', paint);
    ScrollTrigger.create({
      trigger: stage, start: 'top top', end: `+=${touch ? 300 : 400}%`,
      pin: true, scrub: touch ? 0.4 : true, anticipatePin: 1, animation: tl,
      onRefresh: paint,
    });
    paint();
  }
}
