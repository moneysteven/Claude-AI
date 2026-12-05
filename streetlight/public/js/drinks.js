/*
  StreetLight: the photo beside each drink, shared by the website and the dashboard.
  Photos live in assets/img/drinks/<file>.webp, 160 x 160. A drink is matched by its bar
  section and name, then by its name in any section. A drink without a photo gets a
  drawing instead: a juice box for box drinks, a glass for the rest.
*/
(function (root) {
  "use strict";
  var PHOTOS = {
    "soft-drinks": { "tropical rhythms": "tropical-rhythms", "cranberry juice": "cranberry-juice", "lucozade": "lucozade", "ting": "ting", "pepsi": "pepsi", "ginger beer": "ginger-beer", "ginger ale": "ginger-ale" },
    beers: { "light beer": "light-beer", "lemon beer": "lemon-beer", "sorrel beer": "sorrel-beer", "heineken": "heineken", "red stripe": "red-stripe", "dragon": "dragon", "guinness": "guinness", "rum stripe": "rum-stripe" },
    rum: { "signature": "signature", "absolut vodka": "absolut", "skyy vodka": "skyy", "johnnie walker": "johnnie-walker", "white rum": "white-rum", "jb rum": "jb-rum", "kingston": "kingston", "gin": "gin" },
    shakes: { "vanilla": "vanilla-shake", "chocolate": "chocolate-shake", "strawberry": "strawberry-shake", "oreo": "oreo-shake", "peanut butter": "peanut-butter-shake" },
    smoothies: { "fruit punch": "fruit-punch", "strawberry": "strawberry-smoothie", "piña colada": "pina-colada", "pina colada": "pina-colada", "dirty banana": "dirty-banana", "dirty papaya": "dirty-papaya", "bob marley": "bob-marley", "mudslide": "mudslide" },
    natural: { "cucumber": "cucumber", "beetroot": "beetroot", "june plum": "june-plum", "passion pineapple": "passion-pineapple", "carrot": "carrot" }
  };
  var GLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l-1.6 15.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8L6 4z"/><path d="M6.6 9.5h10.8"/></svg>';
  var CARTON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8h10v12a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8z"/><path d="M7 8l2-3h6l2 3"/><path d="M14 5l1.5-3.5"/><path d="M10 13h4"/></svg>';
  var key = function (name) { return String(name || "").trim().toLowerCase(); };

  // The photo's file name for a drink, or "" when there isn't one.
  function file(sectionId, name) {
    var k = key(name), f = (PHOTOS[sectionId] || {})[k];
    if (!f) Object.keys(PHOTOS).some(function (s) { return (f = PHOTOS[s][k]); });
    return f || "";
  }
  // The drawing for a drink without a photo.
  function drawing(name) { return /\bbox\b/.test(key(name)) ? CARTON : GLASS; }

  root.SLDrinks = { PHOTOS: PHOTOS, file: file, drawing: drawing };
})(typeof window !== "undefined" ? window : this);
