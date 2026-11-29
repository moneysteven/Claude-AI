// All visible copy, verbatim from the brief (section 4). Straight quotes and apostrophes are set
// as typographic ones; no word is changed. Alt text describes what each photo shows, using the
// brief's own file descriptions (STEP 0). Owner unknowns are `owner` notes: they become HTML
// comments plus data-owner attributes (?review=1 shows them), never visible text.

export const meta = {
  home: {
    title: 'Island Lumber Company · Nantucket’s lumber yard since 1965',
    description: 'Lumber, hardware, paint, windows, doors and garden supplies at 1 Polpis Road, Nantucket. Family-run since 1965. Free delivery anywhere on the island.',
  },
  products: {
    title: 'Every list, on one page · Island Lumber Company',
    description: 'You name it, we’ve got it. If not, we’ll get it. Guaranteed. Lumber, hardware, paint, windows, doors and garden supplies at 1 Polpis Road, Nantucket.',
  },
  pro: {
    title: 'Pro Desk · Island Lumber Company',
    description: 'Builders and landscapers send the lumber desk a materials list. If it isn’t in the yard, we’ll have it ordered within 24 hours, and delivery to the job site is free.',
  },
  careers: {
    title: 'Join the ILCO team · Island Lumber Company',
    description: 'Full-time positions come with health, dental and life insurance, a 401(k), an employee discount, and paid vacation and holidays.',
  },
  404: {
    title: 'This board isn’t in the yard · Island Lumber Company',
    description: 'This board isn’t in the yard.',
  },
};

export const ui = {
  skip: 'Skip to content',
  brand: 'Island Lumber Co.',
  call: 'Call 508-228-2600',
  menu: 'Menu',
  close: 'Close',
  handoffOptions: ['Delivery', 'Pickup'],
  previous: 'Previous',
  next: 'Next',
  soundOff: 'Sound off',
  soundOn: 'Sound on',
  clockLabel: 'The yard’s day',
  preloaderLabel: 'Nantucket, since 1965.',
  touchHint: 'Touch the grain.',
  cursor: { view: 'View', drag: 'Drag', call: 'Call', play: 'Play', open: 'Open' },
};

export const status = {
  openWeekday: 'Open now · until 4:30',
  openSaturday: 'Open now · until noon',
  opensToday: 'Opens today at 7:30',
  opensTomorrow: 'Opens tomorrow at 7:30',
  opensMonday: 'Opens Monday at 7:30',
};

export const nav = [
  { label: 'The Walk In', href: '#walk-in', photo: 'ilco-store-aisle-pine-ceiling' },
  { label: 'Our Years', href: '#years', photo: 'ilco-oak-barrels' },
  { label: 'The Yard', href: '#yard', photo: 'ilco-store-aisle-diablo' },
  { label: 'Pro Desk', href: '#pro', photo: 'ilco-forklift-yard-crew', photoNoPeople: 'ilco-christmas-trees-lot' },
  { label: 'Delivery', href: '#delivery', photo: 'ilco-delivery-truck' },
  { label: 'Visit', href: '#visit', photo: 'ilco-christmas-trees-shingled-cottage' },
];

export const hero = {
  coordinates: '41°16′15″N 70°04′58″W',
  h1: ['From cellar', 'to roof.'],
  sub: 'Nantucket’s lumber yard, family-run since 1965. Lumber, hardware, paint, windows, doors and garden supplies at 1 Polpis Road, delivered free anywhere on the island.',
  rings: 'Sixty-one rings. One for every year.',
  scroll: 'Scroll',
};

export const walk = {
  big: 'Come in.',
  captions: [
    { at: 0.12, text: 'Under the knotty pine.' },
    { at: 0.45, text: 'Down the aisle.' },
    { at: 0.8, text: 'To the blade wall.' },
  ],
  paragraphs: [
    'Lumber and hardware under one roof. Paint tinted and mixed at the counter. Keys cut, glass cut, screens repaired, windows and doors measured in-house. And the coffee is on us.',
    'If it isn’t on the shelf, ask. We’ll have it ordered within 24 hours.',
  ],
  alt: 'Walking in under the knotty-pine ceiling, down the aisle, to the blade wall.',
};

export const years = {
  label: 'Our years',
  stops: [
    { year: 1965, text: 'Charles “Charlie” Fisher opens Island Lumber Company.' },
    { year: 1975, text: 'On a handshake, Charlie lets the Nantucket Platform Tennis Association build on his land off Polpis Road.' },
    { year: 2015, text: 'Fifty years in business.' },
    { year: 2024, text: 'Listed among the contributors to the Nantucket Conservation Foundation, and in 2025, the Community Foundation for Nantucket.' },
    { year: 2026, text: 'Sixty-one years. Three generations. Led by President and Owner Charles W. Fisher II.', owner: 'Owner to confirm the “three generations” wording and how Charles W. Fisher II wants to be named' },
  ],
  founderCaption: 'In loving memory of Charles “Charlie” Warren Fisher.',
  quote: '“61 years later, we’re still here, still family, and still proud to call Nantucket home.”',
  attribution: 'Island Lumber Company, on Instagram, November 2026',
  owner: 'the year the yard moved to 1 Polpis Road, other milestones, early photos',
};

export const yard = {
  headline: ['You name it,', 'we’ve got it.'],
  line: 'If not, we’ll get it. Guaranteed.',
  categories: [
    {
      id: 'wood-lumber', num: '01', name: 'Wood & Lumber', lead: 'From all major mills, down to the sapele.',
      list: 'Dimensional lumber from all major mills, engineered lumber, fir, pine, pressure-treated, KD spruce, cedar, poplar. Decking in fir, IPE and mahogany. Hardwoods: cherry, mahogany, maple, oak, poplar, sapele. AdvanTech and interior and exterior plywood, beadboard, pegboard.',
    },
    {
      id: 'roofing-siding', num: '02', name: 'Roofing & Siding', lead: 'Cedar shingles, red and white.',
      list: 'Asphalt shingles, 3-tab and architectural. IKO. Red cedar and white cedar shingles. CertainTeed, GAF, Grace, IKO, Tapersawn.',
    },
    {
      id: 'building-materials', num: '03', name: 'Building Materials', lead: 'What goes behind the walls.',
      list: 'Sheetrock, blueboard, Fiberock, plaster, Owens Corning insulation. Flashing in copper, aluminum and lead. Gutters and downspouts in fir, aluminum and copper. Fencing, gates, lattice, arbors, lamp and mail posts. Masonry, plumbing and electrical supplies.',
    },
    {
      id: 'windows-doors', num: '04', name: 'Windows & Doors', lead: 'Measured in-house.',
      list: 'Storm doors and door hardware, with window and door measurement done in-house. Andersen, EMCO, Jeld-Wen, Harvey, Simpson Door Company, Lemieux Doors, Upstate Door, Brosco, Boston Sash & Millwork.',
      owner: 'Owner to confirm current window and door lines',
    },
    {
      id: 'hardware', num: '05', name: 'Hardware', lead: 'The small things that hold a house together.',
      list: 'Fasteners, nails, screws, bolts, hinges, staples, washers, drill bits, sandpaper. Simpson Strong-Tie, TimberLOK, Kreg, Hillman, Schlage, Baldwin, Emtek, Ives, Deltana, Acorn, Irwin, Marshalltown.',
    },
    {
      id: 'tools', num: '06', name: 'Power & Hand Tools', lead: 'Drills to chisels.',
      list: 'Drills, saws, sanders, routers, hammers, chisels, planes, levels, lasers. Blades and bits from Diablo, Bosch and Lenox.',
    },
    {
      id: 'paint', num: '07', name: 'Paint & Supplies', lead: 'Tinted and mixed in-store.',
      list: 'Paint, primer, stain, varnish, caulk, brushes, trays. Cabot, Minwax, Rust-Oleum, Valspar, Zinsser, Krylon.',
    },
    {
      id: 'lawn-garden', num: '08', name: 'Lawn & Garden', lead: 'Soil, seed and lobster compost.',
      owner: 'Owner to confirm whether Lawn & Garden is a separate building, and its hours',
      list: 'Soils, compost including lobster compost, mulch bagged and bulk, seed, organic fertilizers. Espoma, Coast of Maine, Black Gold. Tools from Felco, Fiskars, Corona and Ames. The Lawn & Garden line: 508-228-2670.',
    },
    {
      id: 'seasonal', num: '09', name: 'Seasonal', lead: 'Lobster pots to weathervanes.',
      list: 'Grills, beach and boat chairs, coolers, patio furniture, lobster pots, weathervanes, air conditioners and fans, portable heaters, firewood, Shop-Vacs, bicycles. Christmas trees in season.',
    },
  ],
  // Photo panels sit after categories 01, 05 and 09.
  photos: [
    { after: '01', key: 'ilco-store-aisle-pine-ceiling', caption: 'The aisle, under the knotty-pine ceiling.' },
    { after: '05', key: 'ilco-store-diablo-wall', caption: 'The blade wall, fully stocked.' },
    { after: '09', key: 'ilco-oak-barrels', caption: 'An aged oak barrel at the door.' },
  ],
  link: 'Every list, on one page',
};

export const pro = {
  label: 'Pro Desk',
  headline: ['Send us', 'the list.'],
  body: 'Builders and landscapers send the lumber desk a materials list. If it isn’t in the yard, we’ll have it ordered within 24 hours, and delivery to the job site is free.',
  contact: { name: 'Kevin P. Huyser, Lumber Manager', email: 'kevin@islandlumber.net', phone: '508-228-2600' },
  fields: {
    name: 'Name',
    company: 'Company',
    phone: 'Phone',
    email: 'Email',
    site: 'Job site on Nantucket',
    needed: 'Needed by',
    handoff: 'Delivery or pickup',
    list: 'The list',
    attachment: 'Attach plans or a list (PDF or JPG, up to 10 MB)',
  },
  button: 'Send the list',
  success: 'Sent to the lumber desk.',
  error: 'That didn’t send. Call the yard at 508-228-2600.',
  ownerEndpoint: 'form endpoint',
  owner: 'charge accounts and terms, delivery cut-off, minimums, unloading equipment, quote turnaround',
};

export const delivery = {
  label: 'Delivery',
  headline: ['We’ll bring it', 'to you.'],
  big: 'Free.',
  body: 'House, office or job site. Anywhere on Nantucket. No charge.',
  caption: 'Island Lumber Co., on the door.',
  owner: 'delivery days and times, order cut-off, how to schedule',
};

export const people = {
  label: 'Behind the counter',
  headline: ['The people who know', 'what the job needs.'],
  portraits: [
    { key: 'ilco-leroy-coleman-27-years', caption: 'Leroy W. Coleman · Hardware Manager · Twenty-seven years at Island Lumber.' },
    { key: 'ilco-kevin-helping-customer', caption: 'Kevin P. Huyser · Lumber Manager' },
  ],
  roster: 'Linda M. Davis, Office Manager · Simone Whyte, Accounts Manager · Hanival, Lawn & Garden Manager',
  wide: { key: 'ilco-yard-crew-forklift-site', caption: 'The yard, 1 Polpis Road.' },
  owner: 'updated staff list and written consent for every person shown',
};

export const seasons = {
  trees: {
    heading: 'The trees are in.',
    captions: [{ at: 0.18, text: 'On the lot.' }, { at: 0.62, text: 'Look up.' }],
    body: 'Christmas trees, cut and on the lot. Come early.',
    photos: ['ilco-christmas-trees-shingled-cottage', 'ilco-christmas-tree-in-pickup'],
    alt: 'Cut trees on the lot, then the camera tilts up a single fir to blue sky.',
  },
  fall: { heading: 'Fall at the door.', photo: 'ilco-oak-barrels', body: 'Aged oak barrels, while they last.' },
  summer: { heading: 'Summer on the island.', body: 'Grills, beach and boat chairs, coolers and patio furniture.' },
};

export const merch = {
  label: 'Wear the yard',
  headline: ['Four ideas', 'for the crew.'],
  cards: [
    { id: 'yard', name: 'The Yard', line: 'A three-colour poster of the yard: shingled shed, lumber stack, sun.', garment: 'Natural tee, back print', swatch: 'natural', hero: '01-the-yard-tee-back-hero', detail: '01-the-yard-tee-front-chest' },
    { id: 'varsity', name: 'Varsity', line: 'Collegiate lettering in raised cream, outlined in rust.', garment: 'Forest crewneck', swatch: 'forest', hero: '02-varsity-crew-forest-hero', detail: '02-varsity-crew-forest-detail' },
    { id: 'quiet', name: 'Quiet Mark', line: 'The island, embroidered small. Nothing else.', garment: 'Navy cap · grey hoodie with EST. 1965 on the sleeve', swatch: 'navy', hero: '03-quiet-mark-cap-navy-hero', detail: '03-quiet-mark-hoodie-grey-detail' },
    { id: 'crew', name: 'Yard Crew', line: 'A leather patch with a true-scale tape-measure border.', garment: 'Brown chore coat', swatch: 'brown', hero: '04-yard-crew-chore-coat-hero', detail: '04-yard-crew-pocket-detail' },
  ],
  small: 'Concept renderings. Ask at the counter.',
  hoodie: { key: 'ilco-staff-light-blue-hoodie-tree-lot', caption: 'The current ILCO hoodie, on the tree lot.' },
  owner: 'which concepts go ahead, prices, sizes, where to buy, launch date',
};

export const reviews = {
  label: 'In their words',
  items: [
    { quote: 'Kevin and Leroy and the yard crew and ladies at the desk are awesome. No project too small or too big. They stock quality lumber and are reasonably priced for the island. Love these guys.', source: 'Public review, September 2022' },
    { quote: 'The staff at island lumber is very knowledgeable and helpful. I am always able to find what I need at island lumber. They’ve been around forever for good reason!', source: 'Kate R., Yelp, October 2019' },
    { quote: 'Service was great. Everyone was very helpful. Prices are good for nantucket.', source: 'Public review, August 2023' },
    { quote: 'Took my daughter with me, they all entertained her while shopping and made our visit a fun one for tools and hardware, awesome people!', source: 'Public review, July 2022' },
  ],
  owner: 'Google Business Profile URL, permission to quote',
};

export const visit = {
  label: 'Visit',
  headline: '1 Polpis Road.',
  town: 'Nantucket, Massachusetts 02554',
  hours: 'Monday to Friday, 7:30 to 4:30. Saturday, 7:30 to noon.',
  phones: [
    { label: 'Lumber & Hardware', display: '508-228-2600', tel: '+15082282600' },
    { label: 'Lawn & Garden', display: '508-228-2670', tel: '+15082282670' },
    { label: 'Fax', display: '508-228-3477' },
  ],
  email: 'ilcack@islandlumber.net',
  emailNote: 'Please allow up to 2 business days for a reply.',
  mail: 'P.O. Box 716, Nantucket, MA 02554-0716',
  google: 'Directions in Google Maps',
  apple: 'Directions in Apple Maps',
  coordinates: '41°16′15″N 70°04′58″W',
  owner: 'Owner to confirm Sunday and holiday hours',
};

export const careers = {
  headline: 'Join the ILCO team.',
  body: 'Full-time positions come with health, dental and life insurance, a 401(k), an employee discount, and paid vacation and holidays. Write to Alexander at alexander@islandlumber.net.',
  email: 'alexander@islandlumber.net',
  small: 'Island Lumber Co., Inc. is an Equal Opportunity Employer.',
  owner: 'application PDF link and current openings',
};

export const lastLine = 'See you at the yard.';

export const footer = {
  line: 'Island Lumber Company, Inc. · 1 Polpis Road, Nantucket, MA 02554 · 508-228-2600',
  instagram: 'Instagram @islandlumbercompany',
  facebook: 'Facebook',
  copyright: '© 2026 Island Lumber Company, Inc. · Map data © OpenStreetMap contributors',
  credit: 'Site by Steven Scale Solutions',
};

export const products = { headline: 'Every list, on one page.' };

export const notFound = { headline: 'This board isn’t in the yard.', link: 'Back to the yard' };

/* ------------------------------------------------------------------ media */
// Alt text, focal points (object-position, so heads are never cut) and people flags.
export const media = {
  'ilco-delivery-truck': { alt: 'The navy Island Lumber flatbed with Island Lumber Co. on the door, under blossom and a blue sky.' },
  'ilco-store-aisle-pine-ceiling': { alt: 'An aisle under the knotty-pine ceiling, with the blade wall at the end.' },
  'ilco-store-aisle-diablo': { alt: 'A closer view down the aisle.' },
  'ilco-store-diablo-wall': { alt: 'The blade and abrasives wall, fully stocked.' },
  'ilco-oak-barrels': { alt: 'An aged oak barrel with a pumpkin at the pine-clad entrance.' },
  'ilco-christmas-trees-shingled-cottage': { alt: 'Cut Christmas trees against a grey-shingled building.' },
  'ilco-christmas-tree-blue-sky': { alt: 'One fir against a blue sky.' },
  'ilco-christmas-trees-lot': { alt: 'A row of Christmas trees on the lot.' },
  'ilco-christmas-trees-fence-row': { alt: 'Christmas trees along the split-rail fence.' },
  'ilco-christmas-tree-in-pickup': { alt: 'A Christmas tree loaded in a pickup bed.' },
  'ilco-kevin-helping-customer': { alt: 'Kevin P. Huyser passing stock.', person: true, focal: '67% 26%' },
  'ilco-leroy-coleman-27-years': { alt: 'Leroy W. Coleman at his desk.', person: true, focal: '56% 26%' },
  'ilco-forklift-yard-crew': { alt: 'A crew member on the yellow forklift.', person: true, focal: '52% 32%' },
  'ilco-staff-light-blue-hoodie-tree-lot': { alt: 'A staff member in the light-blue ILCO hoodie on the tree lot.', person: true, focal: '28% 38%' },
  'ilco-yard-crew-forklift-site': { alt: 'A crew member by the forklift and a truck in the yard.', person: true, focal: '57% 34%' },
  'founder-charles-warren-fisher-memorial': { alt: 'Memorial roundel: in loving memory of Charles “Charlie” Warren Fisher.', person: true },
  // Merch concept renderings (brief part 3, not yet supplied): used once they are in media-source/merch/mockups/.
  '01-the-yard-tee-back-hero': { alt: 'Concept rendering: The Yard, a natural tee with a three-colour print of the yard on the back.' },
  '01-the-yard-tee-front-chest': { alt: 'Concept rendering: the front of The Yard tee.' },
  '02-varsity-crew-forest-hero': { alt: 'Concept rendering: Varsity, a forest crewneck with raised cream lettering outlined in rust.' },
  '02-varsity-crew-forest-detail': { alt: 'Concept rendering: a close view of the Varsity lettering.' },
  '03-quiet-mark-cap-navy-hero': { alt: 'Concept rendering: Quiet Mark, a navy cap with the island embroidered small.' },
  '03-quiet-mark-hoodie-grey-detail': { alt: 'Concept rendering: the Quiet Mark grey hoodie, EST. 1965 on the sleeve.' },
  '04-yard-crew-chore-coat-hero': { alt: 'Concept rendering: Yard Crew, a brown chore coat with a leather patch.' },
  '04-yard-crew-pocket-detail': { alt: 'Concept rendering: the Yard Crew leather patch with its true-scale tape-measure border.' },
};
