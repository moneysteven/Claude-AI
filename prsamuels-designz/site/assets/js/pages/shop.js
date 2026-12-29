/* Stage 1: a plain working list, so search and the grade menu lead
   somewhere real. Stage 2 replaces it with the full shop. */
import { getGrades, getSubjects, getTypes, placeOf, priceOf } from '../core/catalog.js';
import { searchProducts } from '../core/search.js';
import { esc, money, plural } from '../core/format.js';

export default function shop() {
  const q = new URLSearchParams(location.search);
  const query = (q.get('q') || '').trim();
  const grade = getGrades().find((g) => g.id === q.get('grade'));
  const type = getTypes().find((t) => t.id === q.get('type'));
  const slug = q.get('subject');
  const subject = getSubjects(grade?.id).find((s) => s.slug === slug);

  const list = searchProducts(query).filter((p) =>
    (!grade || p.grade === grade.id) && (!type || p.type === type.id) && (!subject || p.subject?.endsWith(`-${subject.slug}`)));

  const place = [grade?.name, subject?.name, type?.name].filter(Boolean).join(': ');
  const title = query ? `Results for "${query}"` : place || 'All charts';
  document.querySelector('h1').textContent = title;
  document.title = `${title} | PRSamuels Designz`;
  document.querySelector('[data-total]').textContent = list.length
    ? plural(list.length, 'item') : 'Nothing matches yet. Try a shorter word, or ask for the chart you need.';
  document.querySelector('[data-ask]').hidden = list.length > 0;
  document.querySelector('.results').innerHTML = list.map((p) => `
    <li data-reveal><a href="product.html?id=${esc(p.id)}">
      <strong>${esc(p.title)} ${p.sample ? '<span class="sample">Sample</span>' : ''}</strong>
      <small>${esc(placeOf(p))}</small>
      <data value="${priceOf(p)}">${money(priceOf(p))}</data>
    </a></li>`).join('');
}
