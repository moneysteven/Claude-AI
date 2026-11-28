/**
 * Which seasonal banner the home page shows, decided in America/New_York.
 *
 *   Nov 15 – Dec 24  -> 'christmas'  ("Christmas trees are in.")
 *   Sep 1  – Nov 14  -> 'fall'       ("Fall on the porch.")
 *   Apr 1  – Aug 31  -> 'summer'     ("Summer on the island.")
 *   any other day    -> null         (banner hidden)
 *
 * Boundaries are inclusive and use the store's local calendar date, not the visitor's.
 *
 * Keep this function self-contained (no imports, no outer variables, ES5 syntax): the build
 * inlines its source into each page's <head> so the banner is chosen before first paint.
 */
export function getSeason(date) {
  var parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  var month = 0;
  var day = 0;
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].type === 'month') month = Number(parts[i].value);
    if (parts[i].type === 'day') day = Number(parts[i].value);
  }
  var md = month * 100 + day;
  if (md >= 1115 && md <= 1224) return 'christmas';
  if (md >= 901 && md <= 1114) return 'fall';
  if (md >= 401 && md <= 831) return 'summer';
  return null;
}
