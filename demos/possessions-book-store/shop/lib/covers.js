// Product covers, the same rule as the website: a photo only when the cover was checked
// against the exact title and ISBN ("exact"); otherwise the illustrated cover colour.
const SUBJECT = {
  Mathematics: '#1f4d38', English: '#5d1b20', 'English Literature': '#5a1a1f', Science: '#1d4a4c', 'Social Studies': '#24344a',
  Business: '#6a2817', 'Mixed subjects': '#4e1c10', Languages: '#24344a', History: '#40170d', Geography: '#1a4431', Reading: '#6a2817',
};
const CATEGORY = { 'School Textbooks': '#4e1c10', Workbooks: '#2b5a43', 'Literature & Set Texts': '#5a1a1f', 'Dictionaries & Atlases': '#24344a' };
const OBJECTS = new Set(['Stationery', 'Art & Craft Supplies', 'Gifts', 'Office Supplies', 'School Bags & Accessories', 'Toys & Games', 'Electronics', 'Uniforms']);

const coverSrc = (item) => (item && item.image && item.image_match === 'exact' ? '/' + String(item.image).replace(/^\/+/, '') : null);
function thumb(item) {
  if (OBJECTS.has(item.category)) return { cls: 'is-tag', color: '#f1e6cc' };
  return { cls: 'is-book', color: SUBJECT[item.subject] || CATEGORY[item.category] || '#4e1c10' };
}
module.exports = { coverSrc, thumb };
