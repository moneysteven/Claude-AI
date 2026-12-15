/*
 * Opening video: a short film of the grounds (made from FiWi Place's own
 * photos) plays over the whole screen when someone arrives, the logo and
 * "Welcome to FiWi Place" come up near the end, then it fades away to the site.
 *
 * - Plays once per visit (browser session); a tap, click or key press skips it.
 * - Phones and other tall screens get the tall cut, wider screens the wide cut;
 *   each comes as MP4 and WebM so every browser has one it can play.
 * - Skipped for visitors who ask their device to reduce motion or save data,
 *   and if the video can't start quickly, so nobody is kept waiting.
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
  var TEXT_AT = 7.3;     // seconds into the video when the welcome comes up (on the lawn shot)
  var FADE_OUT = 0.8;    // seconds of fade at the end
  var START_WAIT = 3500; // ms to wait for the video to start before skipping it

  function finish() {
    if (done) return;
    done = true;
    if (video) { try { video.pause(); } catch (e) {} }
    if (intro.parentNode) intro.parentNode.removeChild(intro);
    root.classList.remove('intro-lock');
    document.dispatchEvent(new Event('fiwi:intro-done'));
  }

  function seen() {
    try { return window.sessionStorage.getItem(SEEN) === '1'; } catch (e) { return false; }
  }
  function markSeen() {
    try { window.sessionStorage.setItem(SEEN, '1'); } catch (e) {}
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var conn = navigator.connection || {};
  var slow = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  if (!video || reduce || slow || seen()) { finish(); return; }

  // pick the cut for the screen shape and a format this browser can play
  var cut = window.innerWidth / window.innerHeight >= 1 ? 'wide' : 'tall';
  var base = video.getAttribute('data-src-' + cut);
  var type = video.canPlayType('video/mp4; codecs="avc1.640028"') ? 'mp4'
    : video.canPlayType('video/webm; codecs="vp9"') ? 'webm' : '';
  if (!base || !type) { finish(); return; }

  markSeen();
  root.classList.add('intro-lock');
  intro.classList.add('is-on');
  video.muted = true;
  video.setAttribute('muted', '');
  video.poster = base + '.jpg';
  video.src = base + '.' + type;

  var fading = false;
  function fadeAway(seconds) {
    if (fading || done) return;
    fading = true;
    intro.style.transition = 'opacity ' + seconds + 's ease';
    intro.classList.add('is-leaving');
    setTimeout(finish, seconds * 1000 + 60);
  }

  // if the video hasn't started in time (slow connection, blocked autoplay), skip it
  var startTimer = setTimeout(function () { fadeAway(0.35); }, START_WAIT);
  video.addEventListener('playing', function () {
    clearTimeout(startTimer);
    intro.classList.add('is-playing');
  });

  video.addEventListener('timeupdate', function () {
    var t = video.currentTime;
    if (t >= TEXT_AT) intro.classList.add('has-text');
    if (video.duration && t >= video.duration - FADE_OUT) fadeAway(FADE_OUT);
  });
  video.addEventListener('ended', function () { fadeAway(0.4); });
  video.addEventListener('error', function () { fadeAway(0.35); });

  var playing = video.play();
  if (playing && playing.catch) playing.catch(function () { fadeAway(0.35); });

  function skip() { fadeAway(0.35); }
  intro.addEventListener('click', skip);
  window.addEventListener('keydown', function onKey() { skip(); window.removeEventListener('keydown', onKey); });
  // never leave the site covered, even if the video stalls part-way
  setTimeout(function () { fadeAway(0.35); }, 16000);
})();
