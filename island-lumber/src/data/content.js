// Site content that the templates loop over. Copy comes from the client brief
// (claude-website-prompt.txt, section 5). FACTS.md was not in the upload, so nothing here
// goes beyond the brief; see PLACEHOLDERS.md for what the owner still has to confirm.

/* ------------------------------------------------------------------ media */
// Alt text describes what is in each photo, plainly. Names only where the brief names the person.
export const media = {
  'photos/ilco-delivery-truck.jpg': {
    alt: 'Island Lumber’s navy flatbed truck parked under pink blossoms, the company name and phone number lettered on the door.',
  },
  'photos/ilco-store-aisle-pine-ceiling.jpg': {
    alt: 'A hardware aisle under a knotty-pine ceiling, racks on both sides, with a red wall of saw blades at the far end.',
  },
  'photos/ilco-store-aisle-diablo.jpg': {
    alt: 'Looking down the aisle toward two red displays of circular saw blades.',
  },
  'photos/ilco-store-diablo-wall.jpg': {
    alt: 'A fully stocked display of red circular saw blades, with shovels hanging to the left.',
  },
  'photos/ilco-oak-barrels.jpg': {
    alt: 'An aged oak barrel topped with an orange pumpkin and autumn leaves, beside pine-paneled walls.',
  },
  'photos/ilco-christmas-trees-shingled-cottage.jpg': {
    alt: 'Cut fir trees with blue tags piled in front of a small grey-shingled building.',
  },
  'photos/ilco-christmas-tree-blue-sky.jpg': {
    alt: 'A single fir tree standing against a clear blue sky.',
  },
  'photos/ilco-christmas-trees-lot.jpg': {
    alt: 'Cut fir trees lying in a row on the grass, with a grey-shingled building and parked cars behind.',
  },
  'photos/ilco-christmas-trees-fence-row.jpg': {
    alt: 'Cut fir trees stacked along a split-rail fence.',
  },
  'photos/ilco-christmas-tree-in-pickup.jpg': {
    alt: 'A small fir tree standing upright in the bed of a pickup truck.',
  },
  'people/ilco-kevin-helping-customer.jpg': {
    alt: 'Kevin Huyser smiles up at the camera as he hands up a long wooden pole.',
  },
  'people/ilco-leroy-coleman-27-years.jpg': {
    alt: 'Leroy Coleman waves from his desk, surrounded by files and paperwork.',
  },
  'people/ilco-forklift-yard-crew.jpg': {
    alt: 'A member of the yard crew waves from the seat of a yellow forklift.',
  },
  'people/ilco-staff-light-blue-hoodie-tree-lot.jpg': {
    alt: 'A staff member in the light-blue Island Lumber hoodie waves in front of cut trees along a split-rail fence.',
  },
  'people/ilco-yard-crew-forklift-site.jpg': {
    alt: 'A member of the yard crew stands between a yellow forklift and a white truck, a grey-shingled building behind.',
  },
  'people/founder-charles-warren-fisher-memorial.png': {
    alt: 'A round memorial portrait of the founder, an older man with grey hair in a patterned shirt.',
  },
  'video/ilco-store-aisle-loop-720-poster.jpg': {
    alt: 'A hardware aisle under a knotty-pine ceiling, leading to the saw-blade wall.',
  },
  'video/ilco-christmas-trees-loop-720-poster.jpg': {
    alt: 'Cut fir trees lined up on the grass under a blue sky.',
  },
};

/* ------------------------------------------------------------- proof strip */
export const proof = [
  { html: 'Est. <span class="num">1965</span>' },
  { html: 'Three generations' },
  { html: 'Free delivery island-wide' },
  { html: 'Not in stock? Ordered within <span class="num">24</span> hours.' },
];

/* ---------------------------------------------------------------- timeline */
export const timeline = [
  { year: '1965', text: 'Charles “Charlie” Fisher founds Island Lumber Company.' },
  { year: '1975', text: 'A handshake on Fisher land off Polpis Road gives the Nantucket Platform Tennis Association its first home.' },
  { year: '2015', text: 'Fifty years in business.' },
  { year: '2026', text: 'Sixty-one years. Three generations.' },
];

/* ---------------------------------------------------------------- products */
// Each category: a short line for the home index, then the full list in groups.
export const products = [
  {
    n: '01', slug: 'wood-lumber', name: 'Wood & Lumber',
    line: 'Dimensional and engineered lumber, decking, hardwoods and plywood.',
    groups: [
      { label: 'Lumber', items: ['Dimensional lumber from all major mills', 'Engineered lumber', 'Fir', 'Pine', 'Pressure-treated', 'KD spruce', 'Cedar', 'Poplar'] },
      { label: 'Decking', items: ['Fir', 'IPE', 'Mahogany'] },
      { label: 'Hardwoods', items: ['Cherry', 'Mahogany', 'Maple', 'Oak', 'Poplar', 'Sapele'] },
      { label: 'Sheet goods', items: ['AdvanTech', 'Interior and exterior plywood', 'Beadboard', 'Pegboard'] },
    ],
  },
  {
    n: '02', slug: 'roofing-siding', name: 'Roofing & Siding',
    line: 'Asphalt shingles, and red and white cedar shingles.',
    groups: [
      { label: 'Shingles', items: ['Asphalt shingles, 3-tab and architectural', 'IKO', 'Red cedar shingles', 'White cedar shingles'] },
    ],
    brands: ['CertainTeed', 'GAF', 'Grace', 'IKO', 'Tapersawn'],
  },
  {
    n: '03', slug: 'building-materials', name: 'Building Materials',
    line: 'Sheetrock, insulation, flashing, gutters, fencing, masonry, plumbing and electrical.',
    groups: [
      { label: 'Walls and insulation', items: ['Sheetrock', 'Blueboard', 'Fiberock', 'Plaster', 'Insulation (Owens Corning)'] },
      { label: 'Flashing and gutters', items: ['Flashing in copper, aluminum and lead', 'Gutters and downspouts in fir, aluminum and copper'] },
      { label: 'Fencing and posts', items: ['Fencing', 'Gates', 'Lattice', 'Arbors', 'Lamp and mail posts'] },
      { label: 'Trades', items: ['Masonry', 'Plumbing supplies', 'Electrical supplies'] },
    ],
  },
  {
    n: '04', slug: 'windows-doors', name: 'Windows & Doors',
    line: 'Storm doors, door hardware, and window and door measurement in-house.',
    groups: [
      { label: 'At the yard', items: ['Storm doors', 'Door hardware', 'Window and door measurement, in-house'] },
    ],
    brands: ['Andersen', 'EMCO', 'Jeld-Wen', 'Harvey', 'Simpson Door Company', 'Lemieux Doors', 'Upstate Door', 'Brosco', 'Boston Sash & Millwork'],
    todo: 'Owner to confirm current window/door lines',
  },
  {
    n: '05', slug: 'hardware', name: 'Hardware',
    line: 'Fasteners, nails, screws, bolts, hinges and drill bits.',
    groups: [
      { label: 'In the aisles', items: ['Fasteners', 'Nails', 'Screws', 'Bolts', 'Hinges', 'Staples', 'Washers', 'Drill bits', 'Sandpaper'] },
    ],
    brands: ['Simpson Strong-Tie', 'TimberLOK', 'Kreg', 'Hillman', 'Schlage', 'Baldwin', 'Emtek', 'Ives', 'Deltana', 'Acorn', 'Irwin', 'Marshalltown'],
  },
  {
    n: '06', slug: 'tools', name: 'Power & Hand Tools',
    line: 'Drills, saws, sanders and routers; hammers, chisels, planes and levels.',
    groups: [
      { label: 'Tools', items: ['Drills', 'Saws', 'Sanders', 'Routers', 'Hammers', 'Chisels', 'Planes', 'Levels', 'Lasers'] },
      { label: 'Blades and bits', items: ['Diablo', 'Bosch', 'Lenox'] },
    ],
  },
  {
    n: '07', slug: 'paint', name: 'Paint & Supplies',
    line: 'Paint tinted and mixed in-store, with primer, stain, varnish and brushes.',
    groups: [
      { label: 'Paint counter', items: ['Paint, tinted and mixed in-store', 'Primer', 'Stain', 'Varnish', 'Caulk', 'Brushes', 'Trays'] },
    ],
    brands: ['Cabot', 'Minwax', 'Rust-Oleum', 'Valspar', 'Zinsser', 'Krylon'],
  },
  {
    n: '08', slug: 'lawn-garden', name: 'Lawn & Garden',
    line: 'Soils, compost (lobster compost too), mulch, seed and organic fertilizers.',
    groups: [
      { label: 'Soil and seed', items: ['Soils', 'Compost, including lobster compost', 'Mulch, bagged and bulk', 'Seed', 'Organic fertilizers'] },
      { label: 'Garden brands', items: ['Espoma', 'Coast of Maine', 'Black Gold'] },
      { label: 'Garden tools', items: ['Felco', 'Fiskars', 'Corona', 'Ames'] },
    ],
    phone: true,
  },
  {
    n: '09', slug: 'seasonal', name: 'Seasonal & Everything Else',
    line: 'Grills, beach chairs, lobster pots, weathervanes, firewood and more.',
    groups: [
      { label: 'Around the house and the beach', items: ['Grills', 'Beach and boat chairs', 'Coolers', 'Patio furniture', 'Lobster pots', 'Weathervanes', 'Air conditioners and fans', 'Portable heaters', 'Firewood', 'Shop-Vacs', 'Bicycles', 'Christmas trees in season'] },
    ],
  },
];

/* ---------------------------------------------------------------- services */
export const services = [
  { name: 'Free delivery anywhere on Nantucket', line: 'To your house, your office or your job site, at no charge.' },
  { name: 'Custom and special orders', line: 'If it isn’t in the yard, we’ll have it ordered within 24 hours.' },
  { name: 'Screen repairs', line: 'Bring the torn screen to the counter.' },
  { name: 'Glass cutting', line: 'Glass cut to the size you need.' },
  { name: 'Key making', line: 'Copies made at the counter.' },
  { name: 'Paint tinting and mixing', line: 'Your color, tinted and mixed in-store.' },
  { name: 'Window and door measurement', line: 'Measuring handled in-house.' },
  { name: 'Free coffee for customers', line: 'A cup on the house while you shop.' },
];

/* ----------------------------------------------------------------- reviews */
// Quoted exactly, original spelling and capitalization kept. No star graphics, no names invented.
export const reviews = [
  {
    quote: 'Kevin and Leroy and the yard crew and ladies at the desk are awesome. No project too small or too big. They stock quality lumber and are reasonably priced for the island. Love these guys.',
    source: 'Public review', date: 'September 2022', datetime: '2022-09',
  },
  {
    quote: 'The staff at island lumber is very knowledgeable and helpful. I am always able to find what I need at island lumber. They’ve been around forever for good reason!',
    source: 'Kate R., Yelp', date: 'October 2019', datetime: '2019-10',
  },
  {
    quote: 'Service was great. Everyone was very helpful. Prices are good for nantucket.',
    source: 'Public review', date: 'August 2023', datetime: '2023-08',
  },
  {
    quote: 'Took my daughter with me, they all entertained her while shopping and made our visit a fun one for tools and hardware, awesome people!',
    source: 'Public review', date: 'July 2022', datetime: '2022-07',
  },
];

/* ------------------------------------------------------------------ people */
export const staffCards = [
  { image: 'people/ilco-leroy-coleman-27-years.jpg', name: 'Leroy W. Coleman', role: 'Hardware Manager', line: '27 years at Island Lumber.', pos: '50% 40%' },
  { image: 'people/ilco-kevin-helping-customer.jpg', name: 'Kevin P. Huyser', role: 'Lumber Manager', line: 'Runs the lumber desk. Send him your list.', email: 'kevin@islandlumber.net', pos: '62% 30%' },
];

export const staffList = [
  { role: 'President and Owner', name: 'Charles W. Fisher II' },
  { role: 'Office Manager', name: 'Linda M. Davis' },
  { role: 'Accounts Manager', name: 'Simone Whyte' },
  { role: 'Lawn and Garden Manager', name: 'Hanival' },
];

/* ----------------------------------------------------------------- gallery */
// Captions are short index labels, so they add a name rather than repeat the alt text.
export const gallery = [
  { image: 'photos/ilco-delivery-truck.jpg', caption: 'Delivery truck' },
  { image: 'photos/ilco-store-aisle-pine-ceiling.jpg', caption: 'Hardware aisle' },
  { image: 'photos/ilco-christmas-trees-shingled-cottage.jpg', caption: 'Christmas trees' },
  { image: 'photos/ilco-oak-barrels.jpg', caption: 'Oak barrel' },
  { image: 'photos/ilco-christmas-tree-blue-sky.jpg', caption: 'Fir' },
  { image: 'photos/ilco-store-diablo-wall.jpg', caption: 'Blade wall' },
  { image: 'photos/ilco-christmas-trees-lot.jpg', caption: 'Tree lot' },
  { image: 'photos/ilco-store-aisle-diablo.jpg', caption: 'Toward the blades' },
  { image: 'photos/ilco-christmas-trees-fence-row.jpg', caption: 'Split-rail fence' },
  { image: 'photos/ilco-christmas-tree-in-pickup.jpg', caption: 'Pickup' },
];

/* -------------------------------------------------------------------- merch */
// The mockup images (merch/mockups/*.png) were not in the upload; the cards are typographic
// until they are added. Colours are as named in the brief.
export const merch = [
  { name: 'Heritage Seal', piece: 'Hoodie', line: 'The seal, front and back.', colour: 'Light blue', swatch: 'sky' },
  { name: 'End-Grain Stamp', piece: 'Tee and cap', line: 'A stamp for the tee and the cap.', colour: null, swatch: 'paper' },
  { name: 'Yard Tag', piece: 'Hoodie', line: 'A yard tag on a forest hoodie.', colour: 'Forest', swatch: 'forest' },
  { name: 'Island Chart', piece: 'Tee', line: 'The island chart on a navy tee.', colour: 'Navy', swatch: 'ink' },
];

/* ------------------------------------------------------------------ careers */
export const benefits = [
  'Health insurance',
  'Dental insurance',
  'Life insurance',
  'A 401(k)',
  'An employee discount',
  'Paid vacation and holidays',
];
