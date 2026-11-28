// Build-time settings for the templates. Values in [square brackets] are placeholders
// listed in PLACEHOLDERS.md; the templates render them as visible owner notes.
import { FORM_ENDPOINT, QUOTE_EMAIL, INSTAGRAM_URL, isLive } from './src/js/config.js';

/**
 * SHOW_PEOPLE: one switch for every photo of a person (staff, crew, founder memorial).
 * Default true for the pitch. Build without them:  SHOW_PEOPLE=false npm run build
 * Written consent is still needed for each person before launch (see PLACEHOLDERS.md).
 */
export const SHOW_PEOPLE = process.env.SHOW_PEOPLE ? process.env.SHOW_PEOPLE !== 'false' : true;

export const site = {
  showPeople: SHOW_PEOPLE,
  name: 'Island Lumber Company, Inc.',
  shortName: 'Island Lumber Co.',
  // [Owner to confirm domain]. Used for canonical URLs, sitemap, Open Graph and JSON-LD.
  origin: 'https://www.islandlumber.net',
  domainNote: '[Owner to confirm domain]',
  year: 2026,

  formEndpoint: FORM_ENDPOINT,
  formEndpointLive: isLive(FORM_ENDPOINT),
  quoteEmail: QUOTE_EMAIL,
  googleReviewsUrl: '[Owner to fill in: Google Business Profile URL]',
  applicationPdfUrl: '[Owner to fill in: application PDF URL]',

  phone: { display: '508 228 2600', dashed: '508-228-2600', tel: '+15082282600' },
  phoneGarden: { display: '508 228 2670', dashed: '508-228-2670', tel: '+15082282670' },
  fax: { dashed: '508-228-3477' },
  email: 'ilcack@islandlumber.net',
  emailNote: 'Please allow up to 2 business days for a reply.',
  careersEmail: 'alexander@islandlumber.net',

  address: { street: '1 Polpis Road', city: 'Nantucket', state: 'MA', zip: '02554' },
  mailing: 'P.O. Box 716, Nantucket, MA 02554-0716',
  coordinates: { dms: '41°16\'15"N 70°04\'58"W', lat: 41.270935, lon: -70.082773 },

  instagram: { url: INSTAGRAM_URL, handle: '@islandlumbercompany' },
  facebook: { url: 'https://www.facebook.com/pages/Island-Lumber/223909781141137' },

  maps: {
    directions: 'https://www.google.com/maps/dir/?api=1&destination=Island%20Lumber%20Company%2C%201%20Polpis%20Rd%2C%20Nantucket%2C%20MA%2002554',
    google: 'https://www.google.com/maps/search/?api=1&query=Island%20Lumber%20Company%2C%201%20Polpis%20Rd%2C%20Nantucket%2C%20MA%2002554',
    apple: 'https://maps.apple.com/?q=Island%20Lumber%20Company&address=1%20Polpis%20Rd%2C%20Nantucket%2C%20MA%2002554&ll=41.270935%2C-70.082773',
    // Loaded only after a click on "Show interactive map".
    embed: 'https://www.openstreetmap.org/export/embed.html?bbox=-70.0928%2C41.2659%2C-70.0728%2C41.2759&layer=mapnik&marker=41.270935%2C-70.082773',
  },
};

export const isPlaceholder = (value) => typeof value === 'string' && value.startsWith('[');
