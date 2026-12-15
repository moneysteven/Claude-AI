/*
 * Opening video: a short film of the grounds (made from FiWi Place's own
 * photos) plays over the whole screen when someone arrives, the logo and
 * "Welcome to FiWi Place" come up near the end, then it fades away to the site.
 *
 * - Plays at most once every 12 hours in each browser; a tap, click, swipe,
 *   scroll or key press skips it.
 * - Phones and other tall screens get the tall cut, wider screens the wide cut;
 *   each comes as MP4 and WebM so every browser has one it can play.
 * - Skipped for visitors who ask their device to reduce motion or save data,
 *   on slow connections, and whenever the video can't start or keep playing
 *   smoothly, so nobody is kept waiting.
 * - A page opened in a background tab waits until it is looked at.
 * To take it down, delete the intro block and the js/intro.js script line at
 * the top of index.html.
 */
(function () {
  var intro = document.getElementById('intro');
  if (!intro) return;
  var root = document.documentElement;
  var video = intro.querySelector('video');
  var done = false;
  var SEEN = 'fiwi-intro-seen';
  var AGAIN_AFTER = 12 * 60 * 60 * 1000; // show it again after 12 hours
  var TEXT_AT = 7.3;     // seconds into the video when the welcome comes up (on the lawn shot)
  var FADE_OUT = 0.8;    // seconds of fade at the end
  var START_WAIT = 2500; // ms to wait for the video to start before skipping it
  var STALL_WAIT = 1500; // ms to wait when it stops to load more before skipping it

  function finish() {
    if (done) return;
    done = true;
    if (video) {
      // stop the download too, so the rest of the film doesn't use the visitor's data
      try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
    }
    if (intro.parentNode) intro.parentNode.removeChild(intro);
    root.classList.remove('intro-lock');
    document.dispatchEvent(new Event('fiwi:intro-done'));
  }

  function seen() {
    try {
      var at = Number(window.localStorage.getItem(SEEN));
      if (at && Date.now() - at < AGAIN_AFTER) return true;
    } catch (e) {}
    try { return window.sessionStorage.getItem(SEEN) === '1'; } catch (e) { return false; }
  }
  function markSeen() {
    try { window.localStorage.setItem(SEEN, String(Date.now())); } catch (e) {}
    try { window.sessionStorage.setItem(SEEN, '1'); } catch (e) {}
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cut = window.innerWidth / window.innerHeight >= 1 ? 'wide' : 'tall';
  // the wide film needs about 3 Mbps to play smoothly, the tall one about 1.6
  var conn = navigator.connection || {};
  var slow = conn.saveData || /(^|-)2g$|^3g$/.test(conn.effectiveType || '') ||
    (conn.downlink > 0 && conn.downlink < (cut === 'wide' ? 4 : 2.5));
  if (!video || reduce || slow || seen()) { finish(); return; }

  var base = video.getAttribute('data-src-' + cut);
  var type = video.canPlayType('video/mp4; codecs="avc1.640028"') ? 'mp4'
    : video.canPlayType('video/webm; codecs="vp9"') ? 'webm' : '';
  if (!base || !type) { finish(); return; }

  root.classList.add('intro-lock');
  intro.classList.add('is-on');
  video.muted = true;
  video.setAttribute('muted', '');
  video.poster = base + '.jpg';

  var fading = false;
  function fadeAway(seconds) {
    if (fading || done) return;
    fading = true;
    intro.style.transition = 'opacity ' + seconds + 's ease';
    intro.classList.add('is-leaving');
    setTimeout(finish, seconds * 1000 + 60);
  }
  function skip() { fadeAway(0.35); }

  var started = false;
  function begin() {
    if (started || done) return;
    started = true;
    markSeen();
    intro.classList.add('is-running');
    video.src = base + '.' + type;

    var startTimer = setTimeout(skip, START_WAIT);
    var stallTimer = 0;
    video.addEventListener('playing', function () {
      clearTimeout(startTimer);
      clearTimeout(stallTimer);
      intro.classList.add('is-playing');
    });
    video.addEventListener('waiting', function () {
      if (!intro.classList.contains('is-playing')) return; // the start wait covers this
      clearTimeout(stallTimer);
      stallTimer = setTimeout(skip, STALL_WAIT);
    });
    video.addEventListener('timeupdate', function () {
      var t = video.currentTime;
      if (t >= TEXT_AT) intro.classList.add('has-text');
      if (video.duration && t >= video.duration - FADE_OUT) fadeAway(FADE_OUT);
    });
    video.addEventListener('ended', function () { fadeAway(0.4); });
    video.addEventListener('error', skip);
    var playing = video.play();
    if (playing && playing.catch) playing.catch(skip);
    setTimeout(skip, 16000);
  }

  intro.addEventListener('click', skip);
  intro.addEventListener('touchmove', skip, { passive: true });
  window.addEventListener('wheel', skip, { passive: true });
  window.addEventListener('keydown', skip);
  document.addEventListener('fiwi:intro-done', function () {
    window.removeEventListener('wheel', skip);
    window.removeEventListener('keydown', skip);
  });

  // a page opened in a background tab keeps its welcome until someone looks at it
  if (document.hidden) {
    document.addEventListener('visibilitychange', function onShow() {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', onShow);
      begin();
    });
  } else {
    begin();
  }
})();
