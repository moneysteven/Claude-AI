/* ============================================================
   Catalogue: grades, subjects, products and bundles.
   Every entry marked  sample: true  is demo content, NOT a real
   PRSamuels Designz product. They can all be removed at once.

   These are the starting charts. Later changes are stored in the database: it adds, edits and
   removes charts without touching this file.

   price: null            uses the standard price
   grades                 one or more grade ids
   status                 available, made (made to order), soldout or hidden
   personalizable: true   shows the personalization request field
   wide: true             landscape artwork (subject labels)
   previews               low-resolution, watermarked images only:
                          front, small (thumbnail) and wall (angled mockup).
                          Never put original artwork in this folder.
   ============================================================ */

/* Raise this number each time a new catalogue file is uploaded. */
export const version = 2;

export const grades = [
  { id: 'k', name: 'Kindergarten', note: 'K1-K3', hidden: false },
  { id: 'g1', name: 'Grade 1', hidden: false },
  { id: 'g2', name: 'Grade 2', hidden: false },
  { id: 'g3', name: 'Grade 3', hidden: false },
  { id: 'g4', name: 'Grade 4', hidden: false },
  { id: 'g5', name: 'Grade 5', hidden: false },
  { id: 'g6', name: 'Grade 6', hidden: false },
];

/* Extra categories from the flyer. These are product types, not grades. */
export const types = [
  { id: 'chart', name: 'Charts', one: 'Chart' },
  { id: 'poster', name: 'Posters', one: 'Poster' },
  { id: 'label', name: 'Subject Labels', one: 'Subject Label' },
];

const primary = ['Mathematics', 'Language Arts', 'Science', 'Social Studies'];
const kinder = ['Early Literacy', 'Numbers', 'Shapes', 'Colours'];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const subjects = grades.flatMap((g) =>
  (g.id === 'k' ? kinder : primary).map((name) => ({
    id: `${g.id}-${slug(name)}`, grade: g.id, slug: slug(name), name, hidden: false, sample: true,
  })));

const FEATURED = new Set(['k-shapes', 'k-numbers-10', 'g2-plant', 'g3-fractions', 'g3-compass', 'g4-water', 'g5-solar']);
const make = (id, title, grade, subject, description, extra = {}) => ({
  id, title, grades: grade ? [grade] : [], subject, type: 'chart',
  size: null, finish: null, price: null, wide: false, description,
  previews: { front: `assets/previews/${id}.webp`, small: `assets/previews/${id}-s.webp`, wall: `assets/previews/${id}-wall.webp` },
  personalizable: true, status: 'available', featured: FEATURED.has(id), sample: true, added: '2026-12-29', ...extra,
});
const M = 'mathematics', L = 'language-arts', S = 'science', SS = 'social-studies';

export const products = [
  // Kindergarten
  make('k-alphabet', 'The Alphabet: Aa to Zz', 'k', 'early-literacy', 'Capital and common letters side by side, in order.'),
  make('k-vowels', 'The Five Vowels', 'k', 'early-literacy', 'Aa, Ee, Ii, Oo and Uu, each with a picture word.'),
  make('k-numbers-10', 'Numbers 1 to 10', 'k', 'numbers', 'Each numeral with its word and a set to count.'),
  make('k-count-20', 'Let\'s Count to 20', 'k', 'numbers', 'Numerals 1 to 20 on balloons, in order.'),
  make('k-shapes', 'Basic Shapes', 'k', 'shapes', 'Circle, square, triangle, rectangle, oval and star.'),
  make('k-colours', 'Colours Around Us', 'k', 'colours', 'Colour names matched with everyday things.'),
  // Grade 1
  make('g1-tens-ones', 'Tens and Ones', 'g1', M, 'Two-digit numbers built from bundles of ten and single ones.'),
  make('g1-time-hour', 'Telling Time: O\'clock', 'g1', M, 'Reading the hour on a clock face.'),
  make('g1-nouns', 'Naming Words (Nouns)', 'g1', L, 'Words that name a person, a place, an animal or a thing.'),
  make('g1-senses', 'My Five Senses', 'g1', S, 'Sight, hearing, smell, taste and touch.'),
  make('g1-living', 'Living and Non-Living Things', 'g1', S, 'Sorting things that grow and need food from things that do not.'),
  make('g1-helpers', 'People Who Help Us', 'g1', SS, 'Community helpers and the work they do.'),
  // Grade 2
  make('g2-time', 'Half Past and Quarter Past', 'g2', M, 'Reading half past and quarter past on a clock face.'),
  make('g2-sides', 'Shapes: Sides and Corners', 'g2', M, 'Counting the sides and corners of flat shapes.'),
  make('g2-verbs', 'Action Words (Verbs)', 'g2', L, 'Words that tell what someone or something does.'),
  make('g2-punctuation', 'Punctuation Marks', 'g2', L, 'Full stop, comma, question mark and exclamation mark.'),
  make('g2-plant', 'Parts of a Plant', 'g2', S, 'Roots, stem, leaves and flower, with the job of each.'),
  make('g2-symbols', 'National Symbols of Jamaica', 'g2', SS, 'The national bird, flower, tree and fruit.', { personalizable: false }),
  // Grade 3
  make('g3-times', 'Times Tables: 2 to 5', 'g3', M, 'The 2, 3, 4 and 5 times tables.'),
  make('g3-fractions', 'Fractions: Halves, Thirds, Quarters', 'g3', M, 'Equal parts of a whole, with the fraction for each.'),
  make('g3-length', 'Measuring Length', 'g3', M, 'Millimetres, centimetres, metres and kilometres.'),
  make('g3-adjectives', 'Describing Words (Adjectives)', 'g3', L, 'Words that tell us more about a noun.'),
  make('g3-synonyms', 'Synonyms and Antonyms', 'g3', L, 'Word pairs with the same meaning and with opposite meanings.'),
  make('g3-matter', 'States of Matter', 'g3', S, 'Solids, liquids and gases, with examples.'),
  make('g3-compass', 'Compass Directions', 'g3', SS, 'North, south, east, west and the points between.', { personalizable: false }),
  // Grade 4
  make('g4-equivalent', 'Equivalent Fractions', 'g4', M, 'Different fractions that show the same amount.'),
  make('g4-angles', 'Types of Angles', 'g4', M, 'Acute, right, obtuse, straight and reflex angles.'),
  make('g4-speech', 'Parts of Speech', 'g4', L, 'Eight kinds of words and what each one does.'),
  make('g4-water', 'The Water Cycle', 'g4', S, 'Evaporation, condensation, precipitation and collection.'),
  make('g4-food', 'The Six Food Groups', 'g4', S, 'The Caribbean food groups, with foods from each.'),
  make('g4-parishes', 'Parishes of Jamaica', 'g4', SS, 'The 14 parishes, grouped by county.', { personalizable: false }),
  // Grade 5
  make('g5-fdp', 'Fractions, Decimals and Percentages', 'g5', M, 'The same value written three ways.'),
  make('g5-area', 'Area and Perimeter', 'g5', M, 'Formulas for rectangles and squares, with worked examples.'),
  make('g5-figures', 'Figures of Speech', 'g5', L, 'Simile, metaphor, personification and more, with examples.'),
  make('g5-digestive', 'The Digestive System', 'g5', S, 'The path food takes through the body.'),
  make('g5-solar', 'The Solar System', 'g5', S, 'The eight planets in order from the Sun.'),
  make('g5-heroes', 'National Heroes of Jamaica', 'g5', SS, 'The seven National Heroes.', { personalizable: false }),
  // Grade 6
  make('g6-operations', 'Order of Operations', 'g6', M, 'Which step to work out first, with a worked example.'),
  make('g6-circle', 'Parts of a Circle', 'g6', M, 'Centre, radius, diameter, chord, arc and circumference.'),
  make('g6-voice', 'Active and Passive Voice', 'g6', L, 'The same sentence written both ways.'),
  make('g6-circuits', 'Simple Electric Circuits', 'g6', S, 'Cell, wires, switch and bulb, open and closed.'),
  make('g6-foodchain', 'Food Chains', 'g6', S, 'How energy passes from producers to consumers.'),
  make('g6-caricom', 'CARICOM Member States', 'g6', SS, 'The 15 full member states of the Caribbean Community.', { personalizable: false }),
  // Posters
  make('p-rules', 'Our Classroom Rules', null, null, 'Five simple rules for the classroom.', { type: 'poster' }),
  make('p-days', 'Days of the Week', null, null, 'Sunday to Saturday, in order.', { type: 'poster' }),
  make('p-months', 'Months of the Year', null, null, 'January to December, in order.', { type: 'poster' }),
  make('p-kind', 'Kind Words We Use', null, null, 'Please, thank you, excuse me and more.', { type: 'poster' }),
  // Subject labels
  make('l-math', 'Mathematics Label', null, null, 'A header for the Mathematics section of the wall.', { type: 'label', wide: true }),
  make('l-lang', 'Language Arts Label', null, null, 'A header for the Language Arts section of the wall.', { type: 'label', wide: true }),
  make('l-science', 'Science Label', null, null, 'A header for the Science section of the wall.', { type: 'label', wide: true }),
  make('l-social', 'Social Studies Label', null, null, 'A header for the Social Studies section of the wall.', { type: 'label', wide: true }),
];

/* price: null means the sum of the charts inside. No discount is implied. */
export const bundles = [
  { id: 'b-k', name: 'Kindergarten starter wall', products: ['k-alphabet', 'k-numbers-10', 'k-shapes', 'k-colours'], price: null, published: true, sample: true },
  { id: 'b-fractions', name: 'Fractions set', products: ['g3-fractions', 'g4-equivalent', 'g5-fdp'], price: null, published: true, sample: true },
  { id: 'b-jamaica', name: 'Jamaica on the wall', products: ['g2-symbols', 'g4-parishes', 'g5-heroes'], price: null, published: true, sample: true },
];
