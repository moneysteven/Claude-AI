/* =====================================================================
   SHEENA’Z GALORE: SITE SETTINGS
   ---------------------------------------------------------------------
   This is the one file to edit when the shop's details change.

   - Anything still written as "[Owner to fill in: ...]" shows on the
     site as a clearly marked placeholder until you replace it.
   - Change only the text between the quote marks. Keep the quote marks,
     commas and brackets exactly as they are.
   - Save, then upload this file to Hostinger again (same place).
   - The README explains every setting in plain words.
   ===================================================================== */

const config = {

  /* ---- The basics ------------------------------------------------- */

  BUSINESS_NAME: "Sheena’z Galore",

  // Your website address, with https:// and no slash at the end.
  // Needed for Google, link previews on WhatsApp/Facebook and the sitemap.
  // After changing it, run: node tools/sync.mjs (see README).
  SITE_URL: "[Owner to fill in: website address]",

  // WhatsApp number in international format, digits only, no spaces,
  // no + sign. Jamaican numbers start with 1876 or 1658.
  WHATSAPP_NUMBER: "[Owner to fill in: WhatsApp number]",

  PHONE: "[Owner to fill in: phone number]",
  EMAIL: "[Owner to fill in: email address]",
  OPENING_HOURS: "[Owner to fill in: opening hours]",

  ADDRESS: {
    place: "Nepaul’s Plaza",
    unit: "Shop #14",
    landmark: "Across from the library",
    town: "Savanna-la-Mar",
    country: "Jamaica",
  },

  // Plain Google Maps search link (no API key, no embedded map).
  MAPS_URL: "https://www.google.com/maps/search/?api=1&query=Nepaul%27s%20Plaza%2C%20Savanna-la-Mar%2C%20Jamaica",

  INSTAGRAM: {
    handle: "@sheenaz.galore",
    url: "https://www.instagram.com/sheenaz.galore/",
  },

  // Your logo. Leave empty ("") until the high-resolution file is uploaded
  // to assets/logo/. Then write its path, e.g. "assets/logo/sheenaz-galore-logo.png"
  LOGO_SRC: "",

  /* ---- Money ------------------------------------------------------ */

  CURRENCY_SYMBOL: "$",
  // Shown next to prices until you confirm the currency (e.g. change to "JMD").
  CURRENCY_NOTE: "[Owner to confirm: JMD]",
  // Three-letter currency code for Google (e.g. "JMD"). Leave "" until confirmed:
  // product information for Google is only published once this is set.
  CURRENCY_CODE: "",

  /* ---- Switches --------------------------------------------------- */

  // The three pieces with the bunny-head logo (grey leggings set, white tube
  // top set, white tee and shorts set) stay off the home page hero, new
  // arrivals, collections and lookbook teaser while this is false.
  // They always show in the shop and the lookbook. The Instagram grid on the
  // home page also shows them: it mirrors her six latest posts as they are.
  // Change to true once you are happy featuring them on the home page.
  SHOW_LOGO_PIECES_ON_HOME: false,

  /* ---- Ordering, delivery, payment (used in the FAQ) -------------- */

  DELIVERY: "[Owner to fill in: parishes, cost, time, courier]",
  PICKUP_HOURS: "[Owner to fill in: pickup hours]",
  PAYMENT_METHODS: "[Owner to fill in: payment methods]",
  RETURNS: "[Owner to fill in: returns and exchanges]",

  /* ---- Messages that open in WhatsApp ----------------------------- */
  // {name}, {size}, {colour} and {price} are filled in automatically.

  WHATSAPP_MESSAGES: {
    general: "Hi Sheena’z Galore, I’d like to place an order.",
    piece: "Hi Sheena’z Galore, I’d like to order the {name}{colour}{size}{price}.",
    backInStock: "Hi Sheena’z Galore, please tell me when the {name} is back.",
    bagIntro: "Hi Sheena’z Galore, I’d like to order:",
    ask: "Hi Sheena’z Galore, I’d like to ask about the {name}.",
  },

  /* ---- Moving ribbon on the home page ----------------------------- */
  // Only write things that are true.
  MARQUEE: ["New this week", "Limited pieces", "Sizes S M L", "Order on WhatsApp"],

  /* ---- About page ------------------------------------------------- */

  ABOUT: {
    ownerName: "[Owner to fill in: the owner’s name]",
    howStarted: "[Owner to fill in: how she started]",
    whyGalore: "[Owner to fill in: why the name Galore]",
    fitBelief: "[Owner to fill in: what she believes about fit and confidence]",
    shopPhoto: "", // e.g. "assets/photos/shop-front.webp" once uploaded
    shopPhotoAlt: "", // what the photo shows, for screen readers (optional)
  },

  /* ---- Size guide (inches and centimetres) ------------------------- */
  // Leave "" for any number you don't have yet; it shows as a placeholder.

  SIZE_GUIDE: [
    { size: "S", bustIn: "", bustCm: "", waistIn: "", waistCm: "", hipsIn: "", hipsCm: "" },
    { size: "M", bustIn: "", bustCm: "", waistIn: "", waistCm: "", hipsIn: "", hipsCm: "" },
    { size: "L", bustIn: "", bustCm: "", waistIn: "", waistCm: "", hipsIn: "", hipsCm: "" },
  ],

  /* ---- Customer reviews (real ones only) ---------------------------- */
  // rating: a whole number from 1 to 5, or null for no stars.
  // Replace the placeholders with real reviews, with the customer's permission.
  // Shown on the home and About pages. With an empty list [] the section is hidden.

  REVIEWS: [
    { name: "[Owner to fill in: customer name]", rating: null, quote: "[Owner to fill in: customer review]" },
    { name: "[Owner to fill in: customer name]", rating: null, quote: "[Owner to fill in: customer review]" },
    { name: "[Owner to fill in: customer name]", rating: null, quote: "[Owner to fill in: customer review]" },
  ],

  /* ---- Pieces ------------------------------------------------------- */
  // status:  "available", "sold-out" or "unknown"
  // price:   a number without commas (6000), or null if not set yet
  // sizes:   the sizes you have, e.g. ["S", "M", "L"]; [] if not known
  // colours: e.g. ["Brown", "Pink"]; [] if the piece has one colour
  // logoPiece: true for pieces with the bunny-head logo (see the switch above)
  // lookbookLine: the short line shown with the piece in the lookbook teaser
  // Images: "src" and "src540" are WebP; "jpg" is the fallback for very old browsers.
  // Names are working titles: rename them freely.

  PRODUCTS: [
    {
      id: "knit-romper",
      name: "Knit romper",
      status: "available",
      price: 6000,
      sizes: ["S", "M", "L"],
      colours: ["Brown", "Pink"],
      logoPiece: false,
      collection: "pink-and-brown",
      note: "",
      lookbookLine: "Stripes, in brown and pink",
      alt: "Two striped knit rompers with collars and short sleeves on mannequins, one brown and cream, one pink and white",
      image: { src: "assets/photos/web/knit-rompers-brown-and-pink-1080.webp", src540: "assets/photos/web/knit-rompers-brown-and-pink-540.webp", width: 1080, height: 1080, jpg: "assets/photos/knit-rompers-brown-and-pink.jpg" },
      cover: { src: "assets/photos/web/knit-rompers-brown-and-pink-1080.webp", src540: "assets/photos/web/knit-rompers-brown-and-pink-540.webp", width: 1080, height: 1080, jpg: "assets/photos/knit-rompers-brown-and-pink.jpg" },
      video: "",
    },
    {
      id: "leopard-capri-jumpsuit",
      name: "Brown leopard capri jumpsuit",
      status: "available",
      price: 8000,
      sizes: ["M", "L"],
      colours: [],
      logoPiece: false,
      collection: "leopard-and-plum",
      note: "“Sexy Club/Party Capri Jumpsuit”",
      lookbookLine: "Leopard, in mesh",
      alt: "Brown leopard-print mesh capri jumpsuit with a plunging halter neckline and open sides, on a mannequin with gold bangles and chains",
      image: { src: "assets/photos/web/brown-leopard-capri-jumpsuit-still-720.webp", src540: "assets/photos/web/brown-leopard-capri-jumpsuit-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/brown-leopard-capri-jumpsuit-still.jpg" },
      cover: { src: "assets/photos/web/brown-leopard-capri-jumpsuit-cover-1080.webp", src540: "assets/photos/web/brown-leopard-capri-jumpsuit-cover-540.webp", width: 1080, height: 1080, jpg: "assets/photos/brown-leopard-capri-jumpsuit-cover.jpg" },
      video: "assets/videos/brown-leopard-capri-jumpsuit.mp4",
    },
    {
      id: "plum-leopard-halter-mini",
      name: "Plum leopard halter mini",
      status: "sold-out",
      price: null,
      sizes: [],
      colours: [],
      logoPiece: false,
      collection: "leopard-and-plum",
      note: "",
      lookbookLine: "Leopard, on plum",
      alt: "Plum halter mini dress with a leopard-print bodice, cut-out sides and a ruffled zebra-print skirt, on a mannequin with gold bangles",
      image: { src: "assets/photos/web/plum-leopard-halter-mini-still-720.webp", src540: "assets/photos/web/plum-leopard-halter-mini-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/plum-leopard-halter-mini-still.jpg" },
      // This "cover" file is 9:16 (720 x 1280), not square.
      cover: { src: "assets/photos/web/plum-leopard-halter-mini-cover-1080.webp", src540: "assets/photos/web/plum-leopard-halter-mini-cover-540.webp", width: 720, height: 1280, jpg: "assets/photos/plum-leopard-halter-mini-cover.jpg" },
      video: "assets/videos/plum-leopard-halter-mini.mp4",
    },
    {
      id: "grey-leggings-white-tee-set",
      name: "Grey leggings and white tee set",
      status: "sold-out",
      price: null,
      sizes: [],
      colours: [],
      logoPiece: true,
      collection: "neutrals",
      note: "",
      lookbookLine: "Grey, with white",
      alt: "Grey leggings with a white waistband detail and a cropped white tee, on a mannequin with gold bangles and a cross pendant",
      image: { src: "assets/photos/web/grey-leggings-white-tee-still-720.webp", src540: "assets/photos/web/grey-leggings-white-tee-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/grey-leggings-white-tee-still.jpg" },
      // This "cover" file is 9:16 (720 x 1280), not square.
      cover: { src: "assets/photos/web/grey-leggings-white-tee-cover-1080.webp", src540: "assets/photos/web/grey-leggings-white-tee-cover-540.webp", width: 720, height: 1280, jpg: "assets/photos/grey-leggings-white-tee-cover.jpg" },
      video: "assets/videos/grey-leggings-white-tee.mp4",
    },
    {
      id: "white-tube-top-black-pants-set",
      name: "White tube top and black pants set",
      status: "sold-out",
      price: null,
      sizes: [],
      colours: [],
      logoPiece: true,
      collection: "neutrals",
      note: "",
      lookbookLine: "White, with black",
      alt: "White strapless tube top with high-waisted black pants, on a mannequin with gold chains and bangles",
      image: { src: "assets/photos/web/white-tube-top-black-pants-still-720.webp", src540: "assets/photos/web/white-tube-top-black-pants-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/white-tube-top-black-pants-still.jpg" },
      cover: { src: "assets/photos/web/white-tube-top-black-pants-cover-1080.webp", src540: "assets/photos/web/white-tube-top-black-pants-cover-540.webp", width: 1080, height: 1080, jpg: "assets/photos/white-tube-top-black-pants-cover.jpg" },
      video: "assets/videos/white-tube-top-black-pants.mp4",
    },
    {
      id: "white-tee-black-shorts-set",
      name: "White tee and black shorts set",
      status: "unknown",
      price: null,
      sizes: [],
      colours: [],
      logoPiece: true,
      collection: "neutrals",
      note: "",
      lookbookLine: "White tee, black denim",
      alt: "Oversized white tee with black denim shorts, on a mannequin with a gold cross pendant and bangles",
      image: { src: "assets/photos/web/white-tee-black-shorts-still-720.webp", src540: "assets/photos/web/white-tee-black-shorts-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/white-tee-black-shorts-still.jpg" },
      cover: { src: "assets/photos/web/white-tee-black-shorts-cover-1080.webp", src540: "assets/photos/web/white-tee-black-shorts-cover-540.webp", width: 1080, height: 1080, jpg: "assets/photos/white-tee-black-shorts-cover.jpg" },
      video: "assets/videos/white-tee-black-shorts.mp4",
    },
  ],

  // Newest pieces first on the home page (by id from the list above).
  // Sold-out pieces follow automatically.
  NEW_ARRIVALS: ["leopard-capri-jumpsuit", "knit-romper"],

  /* ---- Lookbook: the order of the films (piece ids from PRODUCTS) -------
     Used by lookbook.html and the home page teaser. The home teaser leaves
     out the logo pieces while SHOW_LOGO_PIECES_ON_HOME is false. */

  LOOKBOOK_ORDER: [
    "plum-leopard-halter-mini",
    "leopard-capri-jumpsuit",
    "white-tube-top-black-pants-set",
    "grey-leggings-white-tee-set",
    "white-tee-black-shorts-set",
  ],

  /* ---- Collections (only ones that have pieces) --------------------- */

  COLLECTIONS: [
    {
      id: "leopard-and-plum",
      name: "Leopard and plum",
      image: { src: "assets/photos/web/brown-leopard-capri-jumpsuit-still-720.webp", src540: "assets/photos/web/brown-leopard-capri-jumpsuit-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/brown-leopard-capri-jumpsuit-still.jpg" },
      alt: "Brown leopard-print mesh capri jumpsuit on a mannequin",
    },
    {
      id: "neutrals",
      name: "Neutrals",
      image: { src: "assets/photos/web/grey-leggings-white-tee-still-720.webp", src540: "assets/photos/web/grey-leggings-white-tee-still-540.webp", width: 720, height: 1280, jpg: "assets/photos/stills/grey-leggings-white-tee-still.jpg" },
      alt: "Grey leggings and a cropped white tee on a mannequin",
    },
    {
      id: "pink-and-brown",
      name: "Pink and brown",
      image: { src: "assets/photos/web/knit-rompers-brown-and-pink-1080.webp", src540: "assets/photos/web/knit-rompers-brown-and-pink-540.webp", width: 1080, height: 1080, jpg: "assets/photos/knit-rompers-brown-and-pink.jpg" },
      alt: "Two striped knit rompers, one brown and cream, one pink and white",
    },
  ],

  /* ---- Instagram grid (her six latest posts, linked to the real posts) ---
     url:       the post's address (must start https://www.instagram.com/)
     video:     true shows a small play mark on the tile
     productId: the piece whose photo the tile uses (from PRODUCTS)
     Newest first; up to six are shown. */

  INSTAGRAM_POSTS: [
    { url: "https://www.instagram.com/p/Dgs6zxKhli2/", video: false, productId: "knit-romper", alt: "Instagram post: two striped knit rompers, brown and pink" },
    { url: "https://www.instagram.com/p/Dgs3XuZv5Pp/", video: true, productId: "leopard-capri-jumpsuit", alt: "Instagram video: brown leopard mesh capri jumpsuit" },
    { url: "https://www.instagram.com/p/DgnSNxnhZAe/", video: true, productId: "white-tee-black-shorts-set", alt: "Instagram video: white tee and black denim shorts" },
    { url: "https://www.instagram.com/p/DglUK_iBCxV/", video: true, productId: "grey-leggings-white-tee-set", alt: "Instagram video: grey leggings and white tee" },
    { url: "https://www.instagram.com/p/DggKdZHhbYU/", video: true, productId: "plum-leopard-halter-mini", alt: "Instagram video: plum leopard halter mini dress" },
    { url: "https://www.instagram.com/p/Dgf1ZbDP-HI/", video: true, productId: "white-tube-top-black-pants-set", alt: "Instagram video: white tube top and black pants" },
  ],
};

export default config;
