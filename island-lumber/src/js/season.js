/**
 * Which seasonal block the home page shows (brief 4.9), decided by the date in America/New_York.
 *
 *   Nov 15 – Dec 24  -> 'trees'   "The trees are in."
 *   Sep 1  – Nov 14  -> 'fall'    "Fall at the door."
 *   Apr 1  – Aug 31  -> 'summer'  "Summer on the island."
 *   other dates      -> null      (hidden)
 *
 * `search` is the page's query string: ?season=trees|fall|summer previews one.
 * Boundaries are inclusive and use the store's calendar date, not the visitor's.
 * Self-contained (no imports, ES5): the build inlines this source into <head>, so the block is
 * chosen before first paint.
 */
export function getSeason(date, search) {
  var forced = /[?&]season=(trees|fall|summer)(?:&|$)/.exec(search || '');
  if (forced) return forced[1];
  var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).formatToParts(date);
  var month = 0;
  var day = 0;
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].type === 'month') month = Number(parts[i].value);
    if (parts[i].type === 'day') day = Number(parts[i].value);
  }
  var md = month * 100 + day;
  if (md >= 1115 && md <= 1224) return 'trees';
  if (md >= 901 && md <= 1114) return 'fall';
  if (md >= 401 && md <= 831) return 'summer';
  return null;
}
