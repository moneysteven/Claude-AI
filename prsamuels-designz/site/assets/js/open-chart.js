/* Product page: paint the tapped chart before anything else loads (classic script). */
(function (box) {
  var id = new URLSearchParams(location.search).get('id'), open = null;
  try { open = JSON.parse(sessionStorage.getItem('prs:open')); } catch (e) { /* first visit */ }
  if (open && open.id === id && /^(assets\/|https:\/\/)/.test(open.src)) { box.querySelector('img').src = open.src; box.querySelector('h1').textContent = open.title; }
})(document.currentScript.parentNode);
