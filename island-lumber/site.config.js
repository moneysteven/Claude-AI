// Site-wide settings and verified facts (brief sections 4 and 6). Nothing here is invented:
// anything still unknown is marked [Owner to ...] and listed in PLACEHOLDERS.md.

/** Photos of people (and the founder roundel) need each person's consent before launch. */
export const SHOW_PEOPLE = process.env.SHOW_PEOPLE ? process.env.SHOW_PEOPLE !== 'false' : true;

export const site = {
  showPeople: SHOW_PEOPLE,
  origin: 'https://www.islandlumber.net', // [Owner to confirm domain]
  name: 'Island Lumber Company, Inc.',
  alternateName: 'Island Lumber Co.',
  shortName: 'Island Lumber Co.',
  foundingDate: '1965',
  founder: 'Charles W. Fisher',
  phone: { display: '508-228-2600', tel: '+15082282600', schema: '+1-508-228-2600' },
  lawnGarden: { display: '508-228-2670', tel: '+15082282670' },
  fax: { display: '508-228-3477', schema: '+1-508-228-3477' },
  email: 'ilcack@islandlumber.net',
  lumberEmail: 'kevin@islandlumber.net',
  careersEmail: 'alexander@islandlumber.net',
  address: { street: '1 Polpis Road', city: 'Nantucket', region: 'MA', postal: '02554', country: 'US' },
  mail: 'P.O. Box 716, Nantucket, MA 02554-0716',
  geo: { lat: 41.270935, lng: -70.082773 },
  coordinates: '41°16′15″N 70°04′58″W',
  maps: {
    google: 'https://www.google.com/maps/dir/?api=1&destination=Island+Lumber+Company,+1+Polpis+Rd,+Nantucket,+MA+02554',
    apple: 'https://maps.apple.com/?daddr=1+Polpis+Rd,+Nantucket,+MA+02554',
  },
  instagram: 'https://www.instagram.com/islandlumbercompany/',
  facebook: 'https://www.facebook.com/pages/Island-Lumber/223909781141137',
  // Form endpoint (Formspree / Netlify Forms). Empty: the form opens an email to the lumber desk.
  formEndpoint: '', // [Owner to fill in: form endpoint]
};
