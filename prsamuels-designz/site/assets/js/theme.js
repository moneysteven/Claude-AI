/* Light for everyone, unless this visitor tapped the moon on this device.
   The device's own dark setting is not followed. Settled before the first
   paint (classic script, kept tiny). */
(function (h) {
  var dark = false;
  try {
    localStorage.removeItem('prs:theme'); // choices saved while the switch was being tested
    dark = localStorage.getItem('prs:look') === '"dark"';
  } catch (e) { /* storage blocked: light */ }
  h.classList.add('js');
  h.classList.toggle('dark', dark);
  if (dark) document.querySelector('meta[name="theme-color"]').content = '#221D19';
})(document.documentElement);
