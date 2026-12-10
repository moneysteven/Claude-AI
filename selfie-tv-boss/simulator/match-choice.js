// Turns what a caller SAID at the menu into a keypad choice ("1".."7", "0", "*"),
// or null if nothing matched. Shared by the phone system (src/voice.js) and the
// call simulator, so both understand callers the same way.
// Each option's "say" list in call-script.json holds the words that pick it.
function matchChoice(said, script) {
  var text = ' ' + String(said || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  if (!text.trim()) return null;
  var has = function (kw) {
    kw = kw.toLowerCase();
    // Short words must match whole ("dj", "mc", "act"); longer ones may be a word start ("promot" -> promotions).
    var re = new RegExp('(^|[^a-z0-9])' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (kw.length <= 3 ? '(?![a-z0-9])' : ''));
    return re.test(text);
  };
  // The best match is the longest phrase heard, so "music video" beats "music".
  var best = null, bestLen = 0;
  var consider = function (digit, words) {
    (words || []).forEach(function (kw) { if (kw.length > bestLen && has(kw)) { best = digit; bestLen = kw.length; } });
  };
  (script.options || []).forEach(function (o) { consider(o.digit, o.say); });
  if (script.website) consider(script.website.digit, script.website.say);
  if (best) return best;
  // Asking for the Boss himself, or to hear the options again, only counts when no service was named
  // ("book Selfie TV Boss as host" is a Hosting request, not a transfer).
  var extra = script.menuSay || {};
  consider('0', extra.owner);
  consider('*', extra.repeat);
  if (best) return best;
  // A short reply that is just a number: "two", "number three", "press 7".
  var words = text.trim().split(' ');
  if (words.length <= 3) {
    var NUM = { zero: '0', oh: '0', one: '1', won: '1', two: '2', too: '2', to: '2', three: '3', tree: '3', four: '4', for: '4', five: '5', six: '6', seven: '7' };
    for (var i = 0; i < words.length; i++) {
      var d = /^[0-9]$/.test(words[i]) ? words[i] : NUM[words[i]];
      if (d) return d;
    }
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = matchChoice;
