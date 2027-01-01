/* The soft shapes that hold the place of charts while they load. They use the
   real cards' own classes, so nothing moves when the charts arrive. CSS alone
   decides when they show (assets/css/skeleton.css). */
const bar = (w) => `<i class="sh w${w}"></i>`;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const card = `<div class="card"><div class="card-media"><span class="preview wall wait"></span></div><h3>${bar(4)}</h3><p class="card-place">${bar(3)}</p><div class="card-buy"><data>${bar(2)}</data><i class="sh pill"></i></div></div>`;
const li = (inner, cls = '') => `<li class="sk${cls}" aria-hidden="true">${inner}</li>`;
export const skeletons = {
  cards: times(8, () => li(card)),
  filters: `<div class="sk" aria-hidden="true">${times(2, (g) => `<fieldset><legend>${bar(2)}</legend>${times(7 - g, (i) => `<div class="check"><i class="sh box"></i>${bar(3 + (i % 2))}</div>`)}</fieldset>`)}</div>`,
  grades: times(9, () => li(`<a class="glass"><b>${bar(2)}</b><span>${bar(4)}</span><i class="sh sheet"></i></a>`)),
  rail: times(5, () => li(`<div>${card}</div>`)),
  bundles: times(3, () => li(`<div class="fan"><span class="preview small" data-f="-1"><i class="sh sheet"></i></span><span class="preview small" data-f="0"><i class="sh sheet"></i></span><span class="preview small" data-f="1"><i class="sh sheet"></i></span></div><h3>${bar(3)}</h3><p class="card-place">${bar(5)}</p><div class="card-buy"><data>${bar(2)}</data><i class="sh pill"></i></div>`, ' bundle glass')),
  info: `<div class="sk product-info" aria-hidden="true"><p>${bar(3)}</p><p class="price">${bar(2)}</p><p>${bar(5)}</p><ul class="facts">${times(4, (i) => `<li><i class="sh dot"></i>${bar(4 - (i % 2))}</li>`)}</ul><i class="sh btn-bar"></i><i class="sh btn-bar"></i></div>`,
  shelf: times(12, () => li(`<button type="button" disabled tabindex="-1"><span class="preview small"><i class="sh sheet"></i></span><strong>${bar(4)}</strong><small>${bar(3)}</small></button>`)),
  starts: `<span class="sk starts" aria-hidden="true">${times(7, () => '<i class="sh start"></i>')}</span>`,
};
