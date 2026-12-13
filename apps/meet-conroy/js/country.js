// Meet Conroy · the person's country (CHANGES 2026-12-12 §R3.2, §R3.3, §R3.4). Owned by the brain builder.
//
// [Owner to confirm the official links before launch] Every office name and website below is general information
// checked to the best of our knowledge in December 2026. Offices get renamed and websites move: confirm each link before
// launch, and fill in the ones left as null (url: null means "we were not sure, so we show no link").
//
//   import { COUNTRIES, getCountry, setCountry, countryName, countryInfo, openCountrySheet, guessCountry } from './country.js';
//   COUNTRIES                    → every ISO 3166-1 alpha-2 code ('AD' … 'ZW', 249 of them)
//   guessCountry()               → the device time zone (America/Jamaica → 'JM'), then the language's region, else 'JM'
//   getCountry()                 → the stored choice (localStorage 'mc-country'), else guessCountry()
//   setCountry('TT')             → stores it and fires 'mc:country' { detail: { code } } on window (and on document)
//   countryName('JM', 'es')      → 'Jamaica' in that language (Intl.DisplayNames), English when the browser can't
//   countryInfo('JM')            → { code, name, currency, salesTax, registry: { name, url } | null, tax: { name, url } | null,
//                                    known, steps: [], note, salesTaxNote, noSalesTax }   (name in English; the app shows countryName())
//   await openCountrySheet({ eyebrow })  → the searchable sheet (current country first) → the code picked, or null
//                                    ({ current, save: false }: pick for one business without changing the account's)
//   money(4500, 'TTD')           → 'TT$4,500' (local symbols for the Caribbean dollars, Intl for the rest)
//   isKnown(code) · KNOWN        → whether the app has a checked pack for a country · the codes that have one
//
// Country is account-wide. It sets the default currency of a new business (Welcome), what Conroy says about registering,
// tax and the law (js/advice.js), and which tax website the CRM's cloud computer opens (js/crm.js).
import { store, openSheet, announce, esc } from './ui.js';
import { icon } from './icons.js';
import { getLang, langInfo, t } from './i18n.js';

const KEY = 'country';                     // → localStorage 'mc-country' (ui.store adds the prefix)

/* ------------------------------------------------------------------ every country (ISO 3166-1 alpha-2) with its English name */
const EN_LIST = 'AD:Andorra|AE:United Arab Emirates|AF:Afghanistan|AG:Antigua and Barbuda|AI:Anguilla|AL:Albania|AM:Armenia|AO:Angola|'
  + 'AQ:Antarctica|AR:Argentina|AS:American Samoa|AT:Austria|AU:Australia|AW:Aruba|AX:Åland Islands|AZ:Azerbaijan|BA:Bosnia and Herzegovina|'
  + 'BB:Barbados|BD:Bangladesh|BE:Belgium|BF:Burkina Faso|BG:Bulgaria|BH:Bahrain|BI:Burundi|BJ:Benin|BL:Saint Barthélemy|BM:Bermuda|'
  + 'BN:Brunei|BO:Bolivia|BQ:Caribbean Netherlands|BR:Brazil|BS:Bahamas|BT:Bhutan|BV:Bouvet Island|BW:Botswana|BY:Belarus|BZ:Belize|'
  + 'CA:Canada|CC:Cocos (Keeling) Islands|CD:Congo (DRC)|CF:Central African Republic|CG:Congo|CH:Switzerland|CI:Côte d’Ivoire|'
  + 'CK:Cook Islands|CL:Chile|CM:Cameroon|CN:China|CO:Colombia|CR:Costa Rica|CU:Cuba|CV:Cape Verde|CW:Curaçao|CX:Christmas Island|'
  + 'CY:Cyprus|CZ:Czechia|DE:Germany|DJ:Djibouti|DK:Denmark|DM:Dominica|DO:Dominican Republic|DZ:Algeria|EC:Ecuador|EE:Estonia|'
  + 'EG:Egypt|EH:Western Sahara|ER:Eritrea|ES:Spain|ET:Ethiopia|FI:Finland|FJ:Fiji|FK:Falkland Islands|FM:Micronesia|FO:Faroe Islands|'
  + 'FR:France|GA:Gabon|GB:United Kingdom|GD:Grenada|GE:Georgia|GF:French Guiana|GG:Guernsey|GH:Ghana|GI:Gibraltar|GL:Greenland|'
  + 'GM:Gambia|GN:Guinea|GP:Guadeloupe|GQ:Equatorial Guinea|GR:Greece|GS:South Georgia and the South Sandwich Islands|GT:Guatemala|'
  + 'GU:Guam|GW:Guinea-Bissau|GY:Guyana|HK:Hong Kong|HM:Heard Island and McDonald Islands|HN:Honduras|HR:Croatia|HT:Haiti|HU:Hungary|'
  + 'ID:Indonesia|IE:Ireland|IL:Israel|IM:Isle of Man|IN:India|IO:British Indian Ocean Territory|IQ:Iraq|IR:Iran|IS:Iceland|IT:Italy|'
  + 'JE:Jersey|JM:Jamaica|JO:Jordan|JP:Japan|KE:Kenya|KG:Kyrgyzstan|KH:Cambodia|KI:Kiribati|KM:Comoros|KN:Saint Kitts and Nevis|'
  + 'KP:North Korea|KR:South Korea|KW:Kuwait|KY:Cayman Islands|KZ:Kazakhstan|LA:Laos|LB:Lebanon|LC:Saint Lucia|LI:Liechtenstein|'
  + 'LK:Sri Lanka|LR:Liberia|LS:Lesotho|LT:Lithuania|LU:Luxembourg|LV:Latvia|LY:Libya|MA:Morocco|MC:Monaco|MD:Moldova|ME:Montenegro|'
  + 'MF:Saint Martin|MG:Madagascar|MH:Marshall Islands|MK:North Macedonia|ML:Mali|MM:Myanmar|MN:Mongolia|MO:Macao|'
  + 'MP:Northern Mariana Islands|MQ:Martinique|MR:Mauritania|MS:Montserrat|MT:Malta|MU:Mauritius|MV:Maldives|MW:Malawi|MX:Mexico|'
  + 'MY:Malaysia|MZ:Mozambique|NA:Namibia|NC:New Caledonia|NE:Niger|NF:Norfolk Island|NG:Nigeria|NI:Nicaragua|NL:Netherlands|NO:Norway|'
  + 'NP:Nepal|NR:Nauru|NU:Niue|NZ:New Zealand|OM:Oman|PA:Panama|PE:Peru|PF:French Polynesia|PG:Papua New Guinea|PH:Philippines|'
  + 'PK:Pakistan|PL:Poland|PM:Saint Pierre and Miquelon|PN:Pitcairn Islands|PR:Puerto Rico|PS:Palestine|PT:Portugal|PW:Palau|'
  + 'PY:Paraguay|QA:Qatar|RE:Réunion|RO:Romania|RS:Serbia|RU:Russia|RW:Rwanda|SA:Saudi Arabia|SB:Solomon Islands|SC:Seychelles|'
  + 'SD:Sudan|SE:Sweden|SG:Singapore|SH:Saint Helena|SI:Slovenia|SJ:Svalbard and Jan Mayen|SK:Slovakia|SL:Sierra Leone|SM:San Marino|'
  + 'SN:Senegal|SO:Somalia|SR:Suriname|SS:South Sudan|ST:São Tomé and Príncipe|SV:El Salvador|SX:Sint Maarten|SY:Syria|SZ:Eswatini|'
  + 'TC:Turks and Caicos Islands|TD:Chad|TF:French Southern Territories|TG:Togo|TH:Thailand|TJ:Tajikistan|TK:Tokelau|TL:Timor-Leste|'
  + 'TM:Turkmenistan|TN:Tunisia|TO:Tonga|TR:Türkiye|TT:Trinidad and Tobago|TV:Tuvalu|TW:Taiwan|TZ:Tanzania|UA:Ukraine|UG:Uganda|'
  + 'UM:U.S. Outlying Islands|US:United States|UY:Uruguay|UZ:Uzbekistan|VA:Vatican City|VC:Saint Vincent and the Grenadines|'
  + 'VE:Venezuela|VG:British Virgin Islands|VI:U.S. Virgin Islands|VN:Vietnam|VU:Vanuatu|WF:Wallis and Futuna|WS:Samoa|YE:Yemen|'
  + 'YT:Mayotte|ZA:South Africa|ZM:Zambia|ZW:Zimbabwe';
const EN = new Map(EN_LIST.split('|').map(p => { const i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; }));
/** Every ISO 3166-1 alpha-2 code, A to Z. */
export const COUNTRIES = Object.freeze([...EN.keys()]);
const VALID = new Set(COUNTRIES);
const norm = code => String(code || '').trim().toUpperCase();
export const isCountry = code => VALID.has(norm(code));

/* ------------------------------------------------------------------ currencies (ISO 4217), by country */
const CUR_LIST = 'AD:EUR|AE:AED|AF:AFN|AG:XCD|AI:XCD|AL:ALL|AM:AMD|AO:AOA|AQ:USD|AR:ARS|AS:USD|AT:EUR|AU:AUD|AW:AWG|AX:EUR|AZ:AZN|BA:BAM|'
  + 'BB:BBD|BD:BDT|BE:EUR|BF:XOF|BG:EUR|BH:BHD|BI:BIF|BJ:XOF|BL:EUR|BM:BMD|BN:BND|BO:BOB|BQ:USD|BR:BRL|BS:BSD|BT:BTN|BV:NOK|BW:BWP|BY:BYN|'
  + 'BZ:BZD|CA:CAD|CC:AUD|CD:CDF|CF:XAF|CG:XAF|CH:CHF|CI:XOF|CK:NZD|CL:CLP|CM:XAF|CN:CNY|CO:COP|CR:CRC|CU:CUP|CV:CVE|CW:XCG|CX:AUD|CY:EUR|'
  + 'CZ:CZK|DE:EUR|DJ:DJF|DK:DKK|DM:XCD|DO:DOP|DZ:DZD|EC:USD|EE:EUR|EG:EGP|EH:MAD|ER:ERN|ES:EUR|ET:ETB|FI:EUR|FJ:FJD|FK:FKP|FM:USD|FO:DKK|'
  + 'FR:EUR|GA:XAF|GB:GBP|GD:XCD|GE:GEL|GF:EUR|GG:GBP|GH:GHS|GI:GIP|GL:DKK|GM:GMD|GN:GNF|GP:EUR|GQ:XAF|GR:EUR|GS:GBP|GT:GTQ|GU:USD|GW:XOF|'
  + 'GY:GYD|HK:HKD|HM:AUD|HN:HNL|HR:EUR|HT:HTG|HU:HUF|ID:IDR|IE:EUR|IL:ILS|IM:GBP|IN:INR|IO:USD|IQ:IQD|IR:IRR|IS:ISK|IT:EUR|JE:GBP|JM:JMD|'
  + 'JO:JOD|JP:JPY|KE:KES|KG:KGS|KH:KHR|KI:AUD|KM:KMF|KN:XCD|KP:KPW|KR:KRW|KW:KWD|KY:KYD|KZ:KZT|LA:LAK|LB:LBP|LC:XCD|LI:CHF|LK:LKR|LR:LRD|'
  + 'LS:LSL|LT:EUR|LU:EUR|LV:EUR|LY:LYD|MA:MAD|MC:EUR|MD:MDL|ME:EUR|MF:EUR|MG:MGA|MH:USD|MK:MKD|ML:XOF|MM:MMK|MN:MNT|MO:MOP|MP:USD|MQ:EUR|'
  + 'MR:MRU|MS:XCD|MT:EUR|MU:MUR|MV:MVR|MW:MWK|MX:MXN|MY:MYR|MZ:MZN|NA:NAD|NC:XPF|NE:XOF|NF:AUD|NG:NGN|NI:NIO|NL:EUR|NO:NOK|NP:NPR|NR:AUD|'
  + 'NU:NZD|NZ:NZD|OM:OMR|PA:USD|PE:PEN|PF:XPF|PG:PGK|PH:PHP|PK:PKR|PL:PLN|PM:EUR|PN:NZD|PR:USD|PS:ILS|PT:EUR|PW:USD|PY:PYG|QA:QAR|RE:EUR|'
  + 'RO:RON|RS:RSD|RU:RUB|RW:RWF|SA:SAR|SB:SBD|SC:SCR|SD:SDG|SE:SEK|SG:SGD|SH:SHP|SI:EUR|SJ:NOK|SK:EUR|SL:SLE|SM:EUR|SN:XOF|SO:SOS|SR:SRD|'
  + 'SS:SSP|ST:STN|SV:USD|SX:XCG|SY:SYP|SZ:SZL|TC:USD|TD:XAF|TF:EUR|TG:XOF|TH:THB|TJ:TJS|TK:NZD|TL:USD|TM:TMT|TN:TND|TO:TOP|TR:TRY|TT:TTD|'
  + 'TV:AUD|TW:TWD|TZ:TZS|UA:UAH|UG:UGX|UM:USD|US:USD|UY:UYU|UZ:UZS|VA:EUR|VC:XCD|VE:VES|VG:USD|VI:USD|VN:VND|VU:VUV|WF:XPF|WS:WST|YE:YER|'
  + 'YT:EUR|ZA:ZAR|ZM:ZMW|ZW:ZWG';
const CUR = new Map(CUR_LIST.split('|').map(p => p.split(':')));
/** The ISO 4217 currency of a country ('JMD' when unknown). */
export const currencyOf = (code = getCountry()) => CUR.get(norm(code)) || 'JMD';

/* ------------------------------------------------------------------ curated packs (accurate where we are sure; url null otherwise) */
// registry: where a business name or company is registered · tax: the national tax office · salesTax: the local name of
// the tax on sales · steps: general, country-specific first steps (never fees, form numbers or thresholds) · note: one
// line Conroy adds. [Owner to confirm the official links before launch]
const R = (name, url = null) => ({ name, url });
const PACKS = {
  JM: { salesTax: 'GCT', registry: R('Companies Office of Jamaica', 'https://www.orcjamaica.com'), tax: R('Tax Administration Jamaica', 'https://www.jamaicatax.gov.jm'),
    steps: ['Register your business name (sole trader) or a company with the Companies Office of Jamaica.',
      'Make sure your tax registration (TRN) is in order with Tax Administration Jamaica.',
      'Ask TAJ whether your yearly sales mean you must register for GCT, and when.'] },
  TT: { salesTax: 'VAT', registry: R('Companies Registry (Ministry of the Attorney General and Legal Affairs)'), tax: R('Board of Inland Revenue', 'https://www.ird.gov.tt'),
    steps: ['Register your business name or company with the Companies Registry.', 'Register with the Board of Inland Revenue for a BIR number.',
      'Ask the Board of Inland Revenue whether your sales mean you must register for VAT.'] },
  BB: { salesTax: 'VAT', registry: R('Corporate Affairs and Intellectual Property Office (CAIPO)'), tax: R('Barbados Revenue Authority', 'https://bra.gov.bb'),
    steps: ['Register your business name or company with CAIPO.', 'Register with the Barbados Revenue Authority for tax.',
      'Ask the Barbados Revenue Authority whether your sales mean you must register for VAT.'] },
  BS: { salesTax: 'VAT', registry: R('Registrar General’s Department'), tax: R('Department of Inland Revenue'),
    steps: ['Register your business name or company with the Registrar General’s Department.', 'Get your business licence and tax registration with the Department of Inland Revenue.',
      'Ask the Department of Inland Revenue whether you must register for VAT.'] },
  GY: { salesTax: 'VAT', registry: R('Deeds and Commercial Registries Authority'), tax: R('Guyana Revenue Authority', 'https://www.gra.gov.gy'),
    steps: ['Register your business name or company with the Deeds and Commercial Registries Authority.', 'Get your TIN from the Guyana Revenue Authority.',
      'Ask the Guyana Revenue Authority whether your sales mean you must register for VAT.'] },
  HT: { salesTax: 'TCA', registry: R('Ministère du Commerce et de l’Industrie'), tax: R('Direction Générale des Impôts (DGI)'),
    steps: ['Register your business with the Ministère du Commerce et de l’Industrie.', 'Get your tax number (NIF) from the Direction Générale des Impôts.'] },
  DO: { salesTax: 'ITBIS', registry: R('Cámara de Comercio y Producción (Registro Mercantil)'), tax: R('Dirección General de Impuestos Internos (DGII)', 'https://dgii.gov.do'),
    steps: ['Register your trade name with ONAPI.', 'Register your business in the Registro Mercantil at your Cámara de Comercio.', 'Get your RNC (tax number) from the DGII and ask when ITBIS applies to you.'] },
  KY: { salesTax: 'Import duty', noSalesTax: true, salesTaxNote: 'The Cayman Islands has no VAT or general sales tax. Duty is paid on goods brought in.',
    registry: R('General Registry (Registrar of Companies)'), tax: null,
    steps: ['Register your company or business name with the General Registry.', 'Get a trade and business licence from the Department of Commerce and Investment.'] },
  US: { salesTax: 'Sales tax', salesTaxNote: 'Sales tax is set by each state (and some cities), not nationally.',
    registry: R('your state’s Secretary of State'), tax: R('Internal Revenue Service (IRS)', 'https://www.irs.gov'),
    note: 'Registration happens in your state. Many owners start as a sole proprietor or an LLC.',
    steps: ['Register your business (an LLC, or a "doing business as" name) with your state’s Secretary of State.', 'Get an EIN (Employer Identification Number) from the IRS.',
      'Check with your state’s revenue department whether you must collect sales tax.'] },
  CA: { salesTax: 'GST/HST', salesTaxNote: 'Some provinces add their own sales tax (PST or QST).',
    registry: R('Corporations Canada or your province’s business registry'), tax: R('Canada Revenue Agency (CRA)', 'https://www.canada.ca/en/revenue-agency.html'),
    steps: ['Register your business name or company with your province, or federally with Corporations Canada.', 'Get a business number from the Canada Revenue Agency.',
      'Register for GST/HST once your sales pass the small-supplier limit (ask the CRA).'] },
  GB: { salesTax: 'VAT', registry: R('Companies House', 'https://www.gov.uk/government/organisations/companies-house'),
    tax: R('HM Revenue & Customs (HMRC)', 'https://www.gov.uk/government/organisations/hm-revenue-customs'),
    steps: ['Sole traders register for Self Assessment with HMRC. Limited companies register with Companies House.', 'Keep records of every sale and cost for your tax return.',
      'Register for VAT with HMRC when your taxable turnover passes the VAT threshold.'] },
  IE: { salesTax: 'VAT', registry: R('Companies Registration Office (CRO)', 'https://www.cro.ie'), tax: R('Revenue', 'https://www.revenue.ie'),
    steps: ['Register a company or a business name with the Companies Registration Office.', 'Register for tax with Revenue.', 'Ask Revenue when you must register for VAT.'] },
  NG: { salesTax: 'VAT', registry: R('Corporate Affairs Commission (CAC)', 'https://www.cac.gov.ng'), tax: R('Nigeria Revenue Service (formerly FIRS)'),
    steps: ['Register your business name or company with the Corporate Affairs Commission.', 'Get your Tax Identification Number (TIN).', 'Ask the tax office when VAT applies to your sales.'] },
  GH: { salesTax: 'VAT', registry: R('Office of the Registrar of Companies'), tax: R('Ghana Revenue Authority (GRA)', 'https://gra.gov.gh'),
    steps: ['Register your business name or company with the Office of the Registrar of Companies.', 'Make sure your tax number is set up with the Ghana Revenue Authority.',
      'Ask the GRA when you must register for VAT.'] },
  KE: { salesTax: 'VAT', registry: R('Business Registration Service (eCitizen)'), tax: R('Kenya Revenue Authority (KRA)', 'https://www.kra.go.ke'),
    steps: ['Register your business name or company with the Business Registration Service on eCitizen.', 'Get your KRA PIN on iTax.', 'Ask the KRA when you must register for VAT.'] },
  ZA: { salesTax: 'VAT', registry: R('Companies and Intellectual Property Commission (CIPC)', 'https://www.cipc.co.za'), tax: R('South African Revenue Service (SARS)', 'https://www.sars.gov.za'),
    steps: ['Register your company with the CIPC (sole proprietors trade under their own name).', 'Register for income tax with SARS.', 'Register for VAT with SARS when your turnover passes the VAT threshold.'] },
  IN: { salesTax: 'GST', registry: R('Ministry of Corporate Affairs (MCA)', 'https://www.mca.gov.in'), tax: R('Income Tax Department', 'https://www.incometax.gov.in'),
    note: 'Small businesses can also get Udyam (MSME) registration.',
    steps: ['Get a PAN, then register a company or LLP with the Ministry of Corporate Affairs, or trade as a sole proprietor.', 'Get Udyam (MSME) registration.',
      'Register for GST on the GST portal when your turnover passes the limit, or if you sell across states.'] },
  PH: { salesTax: 'VAT', registry: R('Securities and Exchange Commission (SEC)', 'https://www.sec.gov.ph'), tax: R('Bureau of Internal Revenue (BIR)', 'https://www.bir.gov.ph'),
    note: 'Sole proprietors register their business name with the DTI; corporations and partnerships with the SEC.',
    steps: ['Register your business name with the DTI (sole proprietor) or your company with the SEC.', 'Get your barangay clearance and mayor’s (business) permit.',
      'Register with the Bureau of Internal Revenue and print your receipts or invoices the BIR way.'] },
  BR: { salesTax: 'ICMS / ISS', registry: R('Junta Comercial of your state'), tax: R('Receita Federal', 'https://www.gov.br/receitafederal'),
    note: 'Many solo owners start as MEI (Microempreendedor Individual) on gov.br.',
    steps: ['Small solo businesses can register as MEI (Microempreendedor Individual) on gov.br.', 'Get your CNPJ from the Receita Federal.', 'Check which taxes (ICMS for goods, ISS for services) apply to you.'] },
  MX: { salesTax: 'IVA', registry: R('Secretaría de Economía (Registro Público de Comercio)'), tax: R('Servicio de Administración Tributaria (SAT)', 'https://www.sat.gob.mx'),
    steps: ['Register with the SAT for your RFC and choose your tax regime (small businesses often use RESICO).', 'Companies register in the Registro Público de Comercio.', 'Issue your invoices as CFDI through the SAT.'] },
  ES: { salesTax: 'IVA', registry: R('Registro Mercantil'), tax: R('Agencia Tributaria', 'https://sede.agenciatributaria.gob.es'),
    steps: ['Register as autónomo with the Agencia Tributaria and the Seguridad Social, or set up a company in the Registro Mercantil.', 'Charge IVA on your invoices unless you are exempt.'] },
  FR: { salesTax: 'TVA', registry: R('Guichet unique des formalités d’entreprises', 'https://formalites.entreprises.gouv.fr'), tax: R('impots.gouv.fr (DGFiP)', 'https://www.impots.gouv.fr'),
    steps: ['Register your business (micro-entrepreneur or company) on the Guichet unique.', 'Your tax account opens on impots.gouv.fr.', 'Check whether you must charge TVA or can use the franchise for small businesses.'] },
  DE: { salesTax: 'Umsatzsteuer (VAT)', registry: R('Gewerbeamt and Handelsregister', 'https://www.handelsregister.de'), tax: R('Finanzamt (through ELSTER)', 'https://www.elster.de'),
    steps: ['Register your trade (Gewerbeanmeldung) at your local Gewerbeamt.', 'Fill in the tax questionnaire for your Finanzamt on ELSTER.', 'Companies also register in the Handelsregister.'] },
  IT: { salesTax: 'IVA', registry: R('Registro delle Imprese (Camera di Commercio)', 'https://www.registroimprese.it'), tax: R('Agenzia delle Entrate', 'https://www.agenziaentrate.gov.it'),
    steps: ['Open your Partita IVA with the Agenzia delle Entrate.', 'Register in the Registro delle Imprese at your Camera di Commercio.', 'Ask an accountant (commercialista) which tax regime fits you.'] },
  NL: { salesTax: 'BTW (VAT)', registry: R('Kamer van Koophandel (KVK)', 'https://www.kvk.nl'), tax: R('Belastingdienst', 'https://www.belastingdienst.nl'),
    steps: ['Register your business with the KVK.', 'The KVK passes your details to the Belastingdienst, which sends your BTW (VAT) number.'] },
  TR: { salesTax: 'KDV (VAT)', registry: R('Trade Registry (Ticaret Sicili) at your chamber of commerce'), tax: R('Gelir İdaresi Başkanlığı (Revenue Administration)', 'https://www.gib.gov.tr'),
    steps: ['Register with your local tax office (vergi dairesi).', 'Companies and traders register in the Trade Registry at the chamber of commerce.'] },
  CN: { salesTax: 'VAT', registry: R('Administration for Market Regulation (local office)'), tax: R('State Taxation Administration', 'https://www.chinatax.gov.cn'),
    steps: ['Get a business licence from your local Administration for Market Regulation.', 'Complete your tax registration with the State Taxation Administration.'] },
  JP: { salesTax: 'Consumption tax', registry: R('Legal Affairs Bureau (for companies)'), tax: R('National Tax Agency', 'https://www.nta.go.jp'),
    steps: ['Sole proprietors file a notice of opening a business (kaigyō todoke) with the tax office.', 'Companies register at the Legal Affairs Bureau.', 'Ask the tax office about consumption tax and invoice registration.'] },
  KR: { salesTax: 'VAT', registry: R('Court registry office (for companies)'), tax: R('National Tax Service (Hometax)', 'https://www.hometax.go.kr'),
    steps: ['Apply for business registration (saeopja deungnok) with the National Tax Service on Hometax.', 'Companies also register at the court registry office.'] },
  VN: { salesTax: 'VAT', registry: R('National Business Registration Portal', 'https://dangkykinhdoanh.gov.vn'), tax: R('Tax Department (Ministry of Finance)'),
    steps: ['Enterprises register on the National Business Registration Portal.', 'Household businesses register with the local authority.', 'Ask the tax office which taxes apply to you.'] },
  AE: { salesTax: 'VAT', registry: R('your emirate’s Department of Economy, or a special economic zone authority'), tax: R('Federal Tax Authority', 'https://tax.gov.ae'),
    steps: ['Get a trade licence from your emirate’s Department of Economy or a special economic zone.', 'Register for corporate tax with the Federal Tax Authority.', 'Register for VAT when your sales pass the threshold.'] },
  SA: { salesTax: 'VAT', registry: R('Ministry of Commerce (Commercial Registration)', 'https://mc.gov.sa'), tax: R('Zakat, Tax and Customs Authority (ZATCA)', 'https://zatca.gov.sa'),
    steps: ['Get your commercial registration with the Ministry of Commerce.', 'Register with ZATCA for zakat and VAT.'] },
};
/** The codes the app has a checked pack for. */
export const KNOWN = Object.freeze(Object.keys(PACKS));
export const isKnown = code => !!PACKS[norm(code)];

/* ------------------------------------------------------------------ guessing (time zone, then language, else Jamaica) */
const TZ_LIST = 'America/Jamaica:JM|Jamaica:JM|America/Port_of_Spain:TT|America/Barbados:BB|America/Nassau:BS|America/Guyana:GY|America/Port-au-Prince:HT|'
  + 'America/Santo_Domingo:DO|America/Cayman:KY|America/Antigua:AG|America/Anguilla:AI|America/Aruba:AW|America/Belize:BZ|America/Curacao:CW|America/Dominica:DM|'
  + 'America/Grenada:GD|America/Guadeloupe:GP|America/Martinique:MQ|America/Montserrat:MS|America/Puerto_Rico:PR|America/St_Kitts:KN|America/St_Lucia:LC|'
  + 'America/St_Vincent:VC|America/St_Thomas:VI|America/Tortola:VG|America/Grand_Turk:TC|America/Havana:CU|Cuba:CU|Atlantic/Bermuda:BM|America/Lower_Princes:SX|'
  + 'America/Kralendijk:BQ|America/Marigot:MF|America/St_Barthelemy:BL|America/Paramaribo:SR|America/Cayenne:GF|America/Caracas:VE|America/Bogota:CO|'
  + 'America/Lima:PE|America/Guayaquil:EC|Pacific/Galapagos:EC|America/La_Paz:BO|America/Santiago:CL|America/Punta_Arenas:CL|Pacific/Easter:CL|'
  + 'America/Asuncion:PY|America/Montevideo:UY|America/Buenos_Aires:AR|America/Panama:PA|America/Costa_Rica:CR|America/Managua:NI|America/Tegucigalpa:HN|'
  + 'America/El_Salvador:SV|America/Guatemala:GT|America/Sao_Paulo:BR|America/Bahia:BR|America/Fortaleza:BR|America/Recife:BR|America/Belem:BR|America/Manaus:BR|'
  + 'America/Cuiaba:BR|America/Campo_Grande:BR|America/Porto_Velho:BR|America/Boa_Vista:BR|America/Rio_Branco:BR|America/Maceio:BR|America/Araguaina:BR|'
  + 'America/Santarem:BR|America/Noronha:BR|America/Eirunepe:BR|America/Mexico_City:MX|America/Cancun:MX|America/Merida:MX|America/Monterrey:MX|'
  + 'America/Matamoros:MX|America/Chihuahua:MX|America/Ciudad_Juarez:MX|America/Ojinaga:MX|America/Mazatlan:MX|America/Bahia_Banderas:MX|America/Hermosillo:MX|'
  + 'America/Tijuana:MX|America/New_York:US|America/Chicago:US|America/Denver:US|America/Phoenix:US|America/Los_Angeles:US|America/Anchorage:US|America/Juneau:US|'
  + 'America/Sitka:US|America/Nome:US|America/Yakutat:US|America/Metlakatla:US|America/Adak:US|Pacific/Honolulu:US|America/Detroit:US|America/Boise:US|'
  + 'America/Indianapolis:US|America/Louisville:US|America/Menominee:US|America/Toronto:CA|America/Vancouver:CA|America/Edmonton:CA|America/Winnipeg:CA|'
  + 'America/Halifax:CA|America/St_Johns:CA|America/Regina:CA|America/Montreal:CA|America/Moncton:CA|America/Glace_Bay:CA|America/Goose_Bay:CA|America/Iqaluit:CA|'
  + 'America/Rankin_Inlet:CA|America/Resolute:CA|America/Cambridge_Bay:CA|America/Inuvik:CA|America/Whitehorse:CA|America/Dawson:CA|America/Dawson_Creek:CA|'
  + 'America/Fort_Nelson:CA|America/Creston:CA|America/Swift_Current:CA|America/Atikokan:CA|America/Blanc-Sablon:CA|America/Nipigon:CA|America/Thunder_Bay:CA|'
  + 'America/Rainy_River:CA|America/Yellowknife:CA|America/Pangnirtung:CA|America/Nuuk:GL|America/Godthab:GL|America/Danmarkshavn:GL|America/Scoresbysund:GL|'
  + 'America/Thule:GL|America/Miquelon:PM|Atlantic/Stanley:FK|Europe/London:GB|Europe/Belfast:GB|GB:GB|Europe/Dublin:IE|Eire:IE|Europe/Lisbon:PT|Portugal:PT|'
  + 'Atlantic/Madeira:PT|Atlantic/Azores:PT|Europe/Madrid:ES|Atlantic/Canary:ES|Africa/Ceuta:ES|Europe/Paris:FR|Europe/Brussels:BE|Europe/Amsterdam:NL|'
  + 'Europe/Luxembourg:LU|Europe/Berlin:DE|Europe/Busingen:DE|Europe/Zurich:CH|Europe/Vaduz:LI|Europe/Vienna:AT|Europe/Rome:IT|Europe/San_Marino:SM|'
  + 'Europe/Vatican:VA|Europe/Malta:MT|Europe/Monaco:MC|Europe/Andorra:AD|Europe/Gibraltar:GI|Europe/Copenhagen:DK|Europe/Oslo:NO|Europe/Stockholm:SE|'
  + 'Europe/Helsinki:FI|Europe/Mariehamn:AX|Atlantic/Reykjavik:IS|Iceland:IS|Atlantic/Faroe:FO|Europe/Warsaw:PL|Poland:PL|Europe/Prague:CZ|Europe/Bratislava:SK|'
  + 'Europe/Budapest:HU|Europe/Ljubljana:SI|Europe/Zagreb:HR|Europe/Sarajevo:BA|Europe/Belgrade:RS|Europe/Podgorica:ME|Europe/Skopje:MK|Europe/Tirane:AL|'
  + 'Europe/Athens:GR|Europe/Sofia:BG|Europe/Bucharest:RO|Europe/Chisinau:MD|Europe/Kiev:UA|Europe/Kyiv:UA|Europe/Simferopol:UA|Europe/Uzhgorod:UA|'
  + 'Europe/Zaporozhye:UA|Europe/Minsk:BY|Europe/Vilnius:LT|Europe/Riga:LV|Europe/Tallinn:EE|Europe/Moscow:RU|Europe/Kaliningrad:RU|Europe/Samara:RU|'
  + 'Europe/Volgograd:RU|Europe/Saratov:RU|Europe/Ulyanovsk:RU|Europe/Astrakhan:RU|Europe/Kirov:RU|Europe/Istanbul:TR|Asia/Istanbul:TR|Turkey:TR|Asia/Nicosia:CY|'
  + 'Europe/Nicosia:CY|Asia/Famagusta:CY|Europe/Guernsey:GG|Europe/Jersey:JE|Europe/Isle_of_Man:IM|Africa/Lagos:NG|Africa/Accra:GH|Africa/Nairobi:KE|'
  + 'Africa/Johannesburg:ZA|Africa/Cairo:EG|Egypt:EG|Africa/Casablanca:MA|Africa/El_Aaiun:EH|Africa/Algiers:DZ|Africa/Tunis:TN|Africa/Tripoli:LY|Libya:LY|'
  + 'Africa/Khartoum:SD|Africa/Juba:SS|Africa/Addis_Ababa:ET|Africa/Asmara:ER|Africa/Djibouti:DJ|Africa/Mogadishu:SO|Africa/Kampala:UG|Africa/Dar_es_Salaam:TZ|'
  + 'Africa/Kigali:RW|Africa/Bujumbura:BI|Africa/Kinshasa:CD|Africa/Lubumbashi:CD|Africa/Brazzaville:CG|Africa/Luanda:AO|Africa/Lusaka:ZM|Africa/Harare:ZW|'
  + 'Africa/Maputo:MZ|Africa/Blantyre:MW|Africa/Gaborone:BW|Africa/Windhoek:NA|Africa/Maseru:LS|Africa/Mbabane:SZ|Indian/Antananarivo:MG|Indian/Mauritius:MU|'
  + 'Indian/Reunion:RE|Indian/Mayotte:YT|Indian/Comoro:KM|Indian/Mahe:SC|Africa/Dakar:SN|Africa/Abidjan:CI|Africa/Bamako:ML|Africa/Ouagadougou:BF|'
  + 'Africa/Niamey:NE|Africa/Lome:TG|Africa/Porto-Novo:BJ|Africa/Conakry:GN|Africa/Freetown:SL|Africa/Monrovia:LR|Africa/Banjul:GM|Africa/Bissau:GW|'
  + 'Africa/Nouakchott:MR|Atlantic/Cape_Verde:CV|Africa/Douala:CM|Africa/Libreville:GA|Africa/Malabo:GQ|Africa/Bangui:CF|Africa/Ndjamena:TD|Africa/Sao_Tome:ST|'
  + 'Atlantic/St_Helena:SH|Asia/Kolkata:IN|Asia/Calcutta:IN|Asia/Karachi:PK|Asia/Dhaka:BD|Asia/Kathmandu:NP|Asia/Katmandu:NP|Asia/Thimphu:BT|Asia/Colombo:LK|'
  + 'Indian/Maldives:MV|Asia/Kabul:AF|Asia/Tehran:IR|Iran:IR|Asia/Baghdad:IQ|Asia/Kuwait:KW|Asia/Riyadh:SA|Asia/Bahrain:BH|Asia/Qatar:QA|Asia/Dubai:AE|'
  + 'Asia/Muscat:OM|Asia/Aden:YE|Asia/Amman:JO|Asia/Beirut:LB|Asia/Damascus:SY|Asia/Jerusalem:IL|Asia/Tel_Aviv:IL|Israel:IL|Asia/Gaza:PS|Asia/Hebron:PS|'
  + 'Asia/Baku:AZ|Asia/Tbilisi:GE|Asia/Yerevan:AM|Asia/Tashkent:UZ|Asia/Samarkand:UZ|Asia/Almaty:KZ|Asia/Qostanay:KZ|Asia/Aqtobe:KZ|Asia/Aqtau:KZ|'
  + 'Asia/Atyrau:KZ|Asia/Oral:KZ|Asia/Qyzylorda:KZ|Asia/Bishkek:KG|Asia/Dushanbe:TJ|Asia/Ashgabat:TM|Asia/Shanghai:CN|Asia/Chongqing:CN|Asia/Harbin:CN|'
  + 'Asia/Urumqi:CN|PRC:CN|Asia/Hong_Kong:HK|Hongkong:HK|Asia/Macau:MO|Asia/Taipei:TW|ROC:TW|Asia/Tokyo:JP|Japan:JP|Asia/Seoul:KR|ROK:KR|Asia/Pyongyang:KP|'
  + 'Asia/Ulaanbaatar:MN|Asia/Hovd:MN|Asia/Choibalsan:MN|Asia/Manila:PH|Asia/Ho_Chi_Minh:VN|Asia/Saigon:VN|Asia/Bangkok:TH|Asia/Phnom_Penh:KH|'
  + 'Asia/Vientiane:LA|Asia/Yangon:MM|Asia/Rangoon:MM|Asia/Kuala_Lumpur:MY|Asia/Kuching:MY|Asia/Singapore:SG|Singapore:SG|Asia/Jakarta:ID|Asia/Pontianak:ID|'
  + 'Asia/Makassar:ID|Asia/Jayapura:ID|Asia/Brunei:BN|Asia/Dili:TL|Asia/Yekaterinburg:RU|Asia/Omsk:RU|Asia/Novosibirsk:RU|Asia/Barnaul:RU|Asia/Tomsk:RU|'
  + 'Asia/Novokuznetsk:RU|Asia/Krasnoyarsk:RU|Asia/Irkutsk:RU|Asia/Chita:RU|Asia/Yakutsk:RU|Asia/Khandyga:RU|Asia/Vladivostok:RU|Asia/Ust-Nera:RU|'
  + 'Asia/Magadan:RU|Asia/Sakhalin:RU|Asia/Srednekolymsk:RU|Asia/Kamchatka:RU|Asia/Anadyr:RU|Pacific/Auckland:NZ|NZ:NZ|Pacific/Chatham:NZ|Pacific/Fiji:FJ|'
  + 'Pacific/Port_Moresby:PG|Pacific/Bougainville:PG|Pacific/Guadalcanal:SB|Pacific/Efate:VU|Pacific/Noumea:NC|Pacific/Tongatapu:TO|Pacific/Apia:WS|'
  + 'Pacific/Pago_Pago:AS|Pacific/Tahiti:PF|Pacific/Marquesas:PF|Pacific/Gambier:PF|Pacific/Guam:GU|Pacific/Saipan:MP|Pacific/Palau:PW|Pacific/Majuro:MH|'
  + 'Pacific/Kwajalein:MH|Pacific/Chuuk:FM|Pacific/Pohnpei:FM|Pacific/Kosrae:FM|Pacific/Tarawa:KI|Pacific/Kanton:KI|Pacific/Kiritimati:KI|Pacific/Nauru:NR|'
  + 'Pacific/Funafuti:TV|Pacific/Wallis:WF|Pacific/Rarotonga:CK|Pacific/Niue:NU|Pacific/Fakaofo:TK|Pacific/Norfolk:NF|Pacific/Pitcairn:PN|Indian/Christmas:CX|'
  + 'Indian/Cocos:CC|Indian/Chagos:IO';
const TZ = new Map(TZ_LIST.split('|').map(p => { const i = p.lastIndexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; }));
const TZ_PREFIX = [['America/Indiana/', 'US'], ['America/Kentucky/', 'US'], ['America/North_Dakota/', 'US'], ['US/', 'US'], ['America/Argentina/', 'AR'],
  ['Australia/', 'AU'], ['Canada/', 'CA'], ['Brazil/', 'BR'], ['Mexico/', 'MX'], ['Chile/', 'CL']];
/** The country a time zone belongs to, or null ('UTC', 'Etc/…' and unknown zones). */
export function countryForTimeZone(tz) {
  const z = String(tz || '');
  if (!z || /^(?:UTC|GMT|Etc\/|UCT|Universal|Zulu)/.test(z)) return null;
  if (TZ.has(z)) return TZ.get(z);
  const p = TZ_PREFIX.find(([pre]) => z.startsWith(pre));
  return p ? p[1] : null;
}
// app languages that point to one country (most languages are spoken in many, so they say nothing)
const LANG_COUNTRY = { jam: 'JM', ht: 'HT' };
/** First guess: the device time zone (America/Jamaica → Jamaica), then the language's region, else Jamaica. */
export function guessCountry() {
  try { const c = countryForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone); if (c && VALID.has(c)) return c; } catch (e) {}
  try {
    const tags = [...(navigator.languages || []), navigator.language].filter(Boolean);
    for (const tag of tags) {
      let region = '';
      try { region = new Intl.Locale(tag).region || ''; } catch (e) { region = (String(tag).match(/[-_]([A-Za-z]{2})(?:$|[-_])/) || [])[1] || ''; }
      region = norm(region);
      if (VALID.has(region)) return region;
    }
  } catch (e) {}
  const byLang = LANG_COUNTRY[getLang()];
  return byLang || 'JM';
}

/* ------------------------------------------------------------------ the choice */
/** The person's country: what they picked (localStorage 'mc-country'), else the first guess. */
export function getCountry() {
  const v = norm(store.get(KEY, ''));
  return VALID.has(v) ? v : guessCountry();
}
/** True once the person picked a country (rather than the guess). */
export const hasChosenCountry = () => VALID.has(norm(store.get(KEY, '')));
/** Pick a country: stores it and fires 'mc:country' { code } (window and document). → the code, or null if not a country. */
export function setCountry(code) {
  const c = norm(code);
  if (!VALID.has(c)) return null;
  store.set(KEY, c);                                   // never throws (a full or blocked storage keeps the guess)
  const ev = () => new CustomEvent('mc:country', { detail: { code: c } });
  try { window.dispatchEvent(ev()); } catch (e) {}
  try { document.dispatchEvent(ev()); } catch (e) {}
  return c;
}
/** Listen: onCountry(code => …) → off() */
export function onCountry(fn) {
  const h = e => fn(e.detail?.code);
  window.addEventListener('mc:country', h);
  return () => window.removeEventListener('mc:country', h);
}

/* ------------------------------------------------------------------ names */
const DN = new Map();
function displayNames(tag) {
  if (!DN.has(tag)) { let d = null; try { d = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames([tag, 'en'], { type: 'region', fallback: 'none' }) : null; } catch (e) { d = null; } DN.set(tag, d); }
  return DN.get(tag);
}
/** The country's name in the app's language (Intl.DisplayNames), English when the browser has no name for it. */
export function countryName(code = getCountry(), lang = getLang()) {
  const c = norm(code);
  const tag = langInfo(lang)?.tag || 'en';
  if (lang !== 'en') {
    try { const n = displayNames(tag)?.of(c); if (n && n !== c) return n; } catch (e) {}
  }
  return EN.get(c) || c;
}
/** The English name (search, AI prompts, file names). */
export const countryNameEn = code => EN.get(norm(code)) || norm(code);

/* ------------------------------------------------------------------ what the app knows about a country */
const GENERIC_STEPS = [
  'Register your business name or company with the national business registry.',
  'Get a tax number from the national tax authority.',
  'Ask the tax authority when you must charge sales tax or VAT.',
];
/**
 * countryInfo('JM') → { code, name, currency, salesTax, registry: { name, url } | null, tax: { name, url } | null, known,
 *                        steps: string[], note: string, salesTaxNote: string, noSalesTax: boolean }
 * name is English (the app shows countryName(code) on screen). Unknown countries: registry and tax are null, known false.
 */
export function countryInfo(code = getCountry()) {
  const c = VALID.has(norm(code)) ? norm(code) : getCountry();
  const p = PACKS[c];
  return {
    code: c, name: EN.get(c) || c, currency: currencyOf(c),
    salesTax: p?.salesTax || 'Sales tax or VAT',
    registry: p?.registry ? { ...p.registry } : null,
    tax: p?.tax ? { ...p.tax } : null,
    known: !!p,
    steps: [...(p?.steps || GENERIC_STEPS)],
    note: p?.note || '',
    salesTaxNote: p?.salesTaxNote || '',
    noSalesTax: !!p?.noSalesTax,                   // no VAT or general sales tax (the Cayman Islands): no rate to enter
  };
}

/* ------------------------------------------------------------------ money in a country's currency */
const PREFIX = { JMD: 'J$', USD: 'US$', TTD: 'TT$', BBD: 'Bds$', BSD: 'B$', GYD: 'G$', KYD: 'CI$', XCD: 'EC$', BZD: 'BZ$', BMD: 'BD$', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$', HKD: 'HK$', SGD: 'S$', TWD: 'NT$' };
/** money(4500, 'TTD') → 'TT$4,500' · money(9, 'USD') → 'US$9' · money(4500, 'NGN') → '₦4,500' (digits 0-9 always). */
export function money(n, currency = 'JMD') {
  const v = Number(n) || 0, cur = String(currency || 'JMD').toUpperCase();
  const dp = Math.round(v) === v ? 0 : 2;
  const num = v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  if (PREFIX[cur]) return `${PREFIX[cur]}${num}`;
  try {
    const parts = new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: dp, maximumFractionDigits: dp }).formatToParts(v);
    const sym = parts.find(x => x.type === 'currency')?.value || '';
    if (sym && sym !== '$' && sym !== cur) return `${sym}${num}`;
  } catch (e) {}
  return `${cur} ${num}`;
}

/* ------------------------------------------------------------------ the country sheet */
const fold = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
/**
 * openCountrySheet({ eyebrow }) → Promise<code|null>. A searchable list of every country, names in the app's language
 * (English name underneath, also searchable), the current country first and marked. Arrow keys move through the list;
 * picking one saves it at once (setCountry) and closes.
 * openCountrySheet({ current: 'TT', save: false }) picks a country for one business (Account › Edit details): that
 * country is marked, and the account's own country is left as it is.
 */
export function openCountrySheet({ eyebrow = 'Make it yours', current = null, save = true } = {}) {
  const cur = VALID.has(norm(current)) ? norm(current) : getCountry(), lang = getLang(), tag = langInfo(lang)?.tag || 'en';
  let coll; try { coll = new Intl.Collator(tag); } catch (e) { coll = new Intl.Collator('en'); }
  const rows = COUNTRIES.map(c => ({ c, name: countryName(c, lang), en: EN.get(c) }))
    .sort((a, b) => (a.c === cur ? -1 : b.c === cur ? 1 : coll.compare(a.name, b.name)));
  const body = document.createElement('div');
  body.className = 'langs ctry';
  body.innerHTML = `
    <div class="field"><label class="label sr-only" for="ctry-q">Search countries</label>
      <div class="input-wrap">${icon('search')}<input class="input input--pill" id="ctry-q" type="search" placeholder="Search countries" autocomplete="off" spellcheck="false"></div></div>
    <ul class="langs__list ctry__list" role="list">${rows.map(r => `
      <li><button type="button" class="langs__row ctry__row" data-country="${r.c}" aria-pressed="${r.c === cur}">
        <span class="langs__text"><span class="langs__name" translate="no">${esc(r.name)}</span>${r.name !== r.en ? `<span class="langs__en" translate="no" lang="en">${esc(r.en)}</span>` : ''}</span>
        <span class="langs__check" aria-hidden="true">${icon('check', { stroke: 2.6 })}</span>
      </button></li>`).join('')}</ul>
    <p class="langs__empty ctry__empty muted" hidden>No country matches that. Try its English name.</p>
    <p class="small muted">Conroy uses your country for registering, tax and the law, and for your money’s currency.</p>`;
  let picked = null;
  const s = openSheet({ title: 'Country', eyebrow, body, size: 'md', className: 'langs-sheet ctry-sheet', initialFocus: '.ctry__row[aria-pressed="true"]' });
  const q = body.querySelector('#ctry-q'), btns = [...body.querySelectorAll('.ctry__row')], empty = body.querySelector('.ctry__empty');
  const hay = new Map(btns.map((b, i) => [b, fold(`${rows[i].name} ${rows[i].en} ${rows[i].c}`)]));
  const shown = () => btns.filter(b => !b.parentElement.hidden);
  q.addEventListener('input', () => {
    const v = fold(q.value.trim());
    let n = 0;
    btns.forEach(b => { const on = !v || hay.get(b).includes(v); b.parentElement.hidden = !on; if (on) n++; });
    empty.hidden = n > 0;
    announce(n === 1 ? t('1 country') : t('{n} countries', { n }));
  });
  // keyboard: ↓ from the search box goes to the first match; ↑ / ↓ / Home / End move through the list
  q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); shown()[0]?.focus(); } });
  body.querySelector('.ctry__list').addEventListener('keydown', e => {
    const list = shown(), i = list.indexOf(document.activeElement);
    if (i < 0) return;
    const to = { ArrowDown: Math.min(list.length - 1, i + 1), ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    if (to < 0) q.focus(); else list[to].focus();
  });
  btns.forEach(b => b.addEventListener('click', () => {
    picked = b.dataset.country;
    btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (save) setCountry(picked);
    s.close('picked');
  }));
  return s.closed.then(() => picked);
}
