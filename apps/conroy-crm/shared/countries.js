// Countries for sign-up and business settings: every ISO 3166-1 country → the currency it uses and a default time
// zone (its current IANA name; shared/timezones.js), and the browser's own time zone is preferred when it belongs to
// the country. Names come from Intl.DisplayNames in the person's language, so nothing here needs translating. Shared
// by the browser and the server.
import { COUNTRY_ZONES, currentZone, zoneCountry } from './timezones.js';

export const COUNTRIES = Object.freeze({
  // Caribbean
  JM: ['JMD', 'America/Jamaica'], TT: ['TTD', 'America/Port_of_Spain'], BB: ['BBD', 'America/Barbados'],
  BS: ['BSD', 'America/Nassau'], BZ: ['BZD', 'America/Belize'], GY: ['GYD', 'America/Guyana'],
  SR: ['SRD', 'America/Paramaribo'], HT: ['HTG', 'America/Port-au-Prince'], DO: ['DOP', 'America/Santo_Domingo'],
  CU: ['CUP', 'America/Havana'], PR: ['USD', 'America/Puerto_Rico'], KY: ['KYD', 'America/Cayman'],
  BM: ['BMD', 'Atlantic/Bermuda'], AG: ['XCD', 'America/Antigua'], DM: ['XCD', 'America/Dominica'],
  GD: ['XCD', 'America/Grenada'], KN: ['XCD', 'America/St_Kitts'], LC: ['XCD', 'America/St_Lucia'],
  VC: ['XCD', 'America/St_Vincent'], AI: ['XCD', 'America/Anguilla'], MS: ['XCD', 'America/Montserrat'],
  VG: ['USD', 'America/Tortola'], VI: ['USD', 'America/St_Thomas'], TC: ['USD', 'America/Grand_Turk'],
  AW: ['AWG', 'America/Aruba'], CW: ['XCG', 'America/Curacao'], SX: ['XCG', 'America/Lower_Princes'],
  BQ: ['USD', 'America/Kralendijk'], BL: ['EUR', 'America/St_Barthelemy'], MF: ['EUR', 'America/Marigot'],
  GP: ['EUR', 'America/Guadeloupe'], MQ: ['EUR', 'America/Martinique'],
  // North, Central and South America
  US: ['USD', 'America/New_York'], CA: ['CAD', 'America/Toronto'], MX: ['MXN', 'America/Mexico_City'],
  GT: ['GTQ', 'America/Guatemala'], HN: ['HNL', 'America/Tegucigalpa'], SV: ['USD', 'America/El_Salvador'],
  NI: ['NIO', 'America/Managua'], CR: ['CRC', 'America/Costa_Rica'], PA: ['PAB', 'America/Panama'],
  CO: ['COP', 'America/Bogota'], VE: ['VES', 'America/Caracas'], EC: ['USD', 'America/Guayaquil'],
  PE: ['PEN', 'America/Lima'], BO: ['BOB', 'America/La_Paz'], CL: ['CLP', 'America/Santiago'],
  AR: ['ARS', 'America/Argentina/Buenos_Aires'], UY: ['UYU', 'America/Montevideo'], PY: ['PYG', 'America/Asuncion'],
  BR: ['BRL', 'America/Sao_Paulo'], GF: ['EUR', 'America/Cayenne'], FK: ['FKP', 'Atlantic/Stanley'],
  GL: ['DKK', 'America/Nuuk'], PM: ['EUR', 'America/Miquelon'], GS: ['GBP', 'Atlantic/South_Georgia'],
  // Europe
  GB: ['GBP', 'Europe/London'], IE: ['EUR', 'Europe/Dublin'], FR: ['EUR', 'Europe/Paris'], DE: ['EUR', 'Europe/Berlin'],
  ES: ['EUR', 'Europe/Madrid'], PT: ['EUR', 'Europe/Lisbon'], IT: ['EUR', 'Europe/Rome'], NL: ['EUR', 'Europe/Amsterdam'],
  BE: ['EUR', 'Europe/Brussels'], LU: ['EUR', 'Europe/Luxembourg'], AT: ['EUR', 'Europe/Vienna'],
  CH: ['CHF', 'Europe/Zurich'], DK: ['DKK', 'Europe/Copenhagen'], SE: ['SEK', 'Europe/Stockholm'],
  NO: ['NOK', 'Europe/Oslo'], FI: ['EUR', 'Europe/Helsinki'], IS: ['ISK', 'Atlantic/Reykjavik'],
  PL: ['PLN', 'Europe/Warsaw'], CZ: ['CZK', 'Europe/Prague'], SK: ['EUR', 'Europe/Bratislava'],
  HU: ['HUF', 'Europe/Budapest'], RO: ['RON', 'Europe/Bucharest'], BG: ['EUR', 'Europe/Sofia'],
  GR: ['EUR', 'Europe/Athens'], HR: ['EUR', 'Europe/Zagreb'], SI: ['EUR', 'Europe/Ljubljana'],
  RS: ['RSD', 'Europe/Belgrade'], EE: ['EUR', 'Europe/Tallinn'], LV: ['EUR', 'Europe/Riga'],
  LT: ['EUR', 'Europe/Vilnius'], MT: ['EUR', 'Europe/Malta'], CY: ['EUR', 'Asia/Nicosia'],
  UA: ['UAH', 'Europe/Kyiv'], TR: ['TRY', 'Europe/Istanbul'], AD: ['EUR', 'Europe/Andorra'],
  AL: ['ALL', 'Europe/Tirane'], AX: ['EUR', 'Europe/Mariehamn'], BA: ['BAM', 'Europe/Sarajevo'],
  BY: ['BYN', 'Europe/Minsk'], FO: ['DKK', 'Atlantic/Faroe'], GG: ['GBP', 'Europe/Guernsey'],
  GI: ['GIP', 'Europe/Gibraltar'], IM: ['GBP', 'Europe/Isle_of_Man'], JE: ['GBP', 'Europe/Jersey'],
  LI: ['CHF', 'Europe/Vaduz'], MC: ['EUR', 'Europe/Monaco'], MD: ['MDL', 'Europe/Chisinau'],
  ME: ['EUR', 'Europe/Podgorica'], MK: ['MKD', 'Europe/Skopje'], RU: ['RUB', 'Europe/Moscow'],
  SJ: ['NOK', 'Arctic/Longyearbyen'], SM: ['EUR', 'Europe/San_Marino'], VA: ['EUR', 'Europe/Vatican'],
  BV: ['NOK', 'Europe/Oslo'],
  // Africa
  NG: ['NGN', 'Africa/Lagos'], GH: ['GHS', 'Africa/Accra'], KE: ['KES', 'Africa/Nairobi'], ZA: ['ZAR', 'Africa/Johannesburg'],
  EG: ['EGP', 'Africa/Cairo'], MA: ['MAD', 'Africa/Casablanca'], TZ: ['TZS', 'Africa/Dar_es_Salaam'],
  UG: ['UGX', 'Africa/Kampala'], RW: ['RWF', 'Africa/Kigali'], ET: ['ETB', 'Africa/Addis_Ababa'],
  SN: ['XOF', 'Africa/Dakar'], CI: ['XOF', 'Africa/Abidjan'], CM: ['XAF', 'Africa/Douala'],
  ZM: ['ZMW', 'Africa/Lusaka'], ZW: ['USD', 'Africa/Harare'], BW: ['BWP', 'Africa/Gaborone'],
  NA: ['NAD', 'Africa/Windhoek'], MU: ['MUR', 'Indian/Mauritius'], AO: ['AOA', 'Africa/Luanda'],
  BF: ['XOF', 'Africa/Ouagadougou'], BI: ['BIF', 'Africa/Bujumbura'], BJ: ['XOF', 'Africa/Porto-Novo'],
  CD: ['CDF', 'Africa/Kinshasa'], CF: ['XAF', 'Africa/Bangui'], CG: ['XAF', 'Africa/Brazzaville'],
  CV: ['CVE', 'Atlantic/Cape_Verde'], DJ: ['DJF', 'Africa/Djibouti'], DZ: ['DZD', 'Africa/Algiers'],
  EH: ['MAD', 'Africa/El_Aaiun'], ER: ['ERN', 'Africa/Asmara'], GA: ['XAF', 'Africa/Libreville'],
  GM: ['GMD', 'Africa/Banjul'], GN: ['GNF', 'Africa/Conakry'], GQ: ['XAF', 'Africa/Malabo'],
  GW: ['XOF', 'Africa/Bissau'], KM: ['KMF', 'Indian/Comoro'], LR: ['LRD', 'Africa/Monrovia'],
  LS: ['LSL', 'Africa/Maseru'], LY: ['LYD', 'Africa/Tripoli'], MG: ['MGA', 'Indian/Antananarivo'],
  ML: ['XOF', 'Africa/Bamako'], MR: ['MRU', 'Africa/Nouakchott'], MW: ['MWK', 'Africa/Blantyre'],
  MZ: ['MZN', 'Africa/Maputo'], NE: ['XOF', 'Africa/Niamey'], RE: ['EUR', 'Indian/Reunion'],
  SC: ['SCR', 'Indian/Mahe'], SD: ['SDG', 'Africa/Khartoum'], SH: ['SHP', 'Atlantic/St_Helena'],
  SL: ['SLE', 'Africa/Freetown'], SO: ['SOS', 'Africa/Mogadishu'], SS: ['SSP', 'Africa/Juba'],
  ST: ['STN', 'Africa/Sao_Tome'], SZ: ['SZL', 'Africa/Mbabane'], TD: ['XAF', 'Africa/Ndjamena'],
  TG: ['XOF', 'Africa/Lome'], TN: ['TND', 'Africa/Tunis'], YT: ['EUR', 'Indian/Mayotte'],
  // The Middle East and Central Asia
  AE: ['AED', 'Asia/Dubai'], SA: ['SAR', 'Asia/Riyadh'], QA: ['QAR', 'Asia/Qatar'], KW: ['KWD', 'Asia/Kuwait'],
  BH: ['BHD', 'Asia/Bahrain'], OM: ['OMR', 'Asia/Muscat'], JO: ['JOD', 'Asia/Amman'], IL: ['ILS', 'Asia/Jerusalem'],
  LB: ['LBP', 'Asia/Beirut'], IQ: ['IQD', 'Asia/Baghdad'], IR: ['IRR', 'Asia/Tehran'], SY: ['SYP', 'Asia/Damascus'],
  YE: ['YER', 'Asia/Aden'], PS: ['ILS', 'Asia/Hebron'], AF: ['AFN', 'Asia/Kabul'], AM: ['AMD', 'Asia/Yerevan'],
  AZ: ['AZN', 'Asia/Baku'], GE: ['GEL', 'Asia/Tbilisi'], KZ: ['KZT', 'Asia/Almaty'], KG: ['KGS', 'Asia/Bishkek'],
  TJ: ['TJS', 'Asia/Dushanbe'], TM: ['TMT', 'Asia/Ashgabat'], UZ: ['UZS', 'Asia/Tashkent'],
  // Asia and the Indian Ocean
  IN: ['INR', 'Asia/Kolkata'], PK: ['PKR', 'Asia/Karachi'], BD: ['BDT', 'Asia/Dhaka'], LK: ['LKR', 'Asia/Colombo'],
  NP: ['NPR', 'Asia/Kathmandu'], CN: ['CNY', 'Asia/Shanghai'], HK: ['HKD', 'Asia/Hong_Kong'], TW: ['TWD', 'Asia/Taipei'],
  JP: ['JPY', 'Asia/Tokyo'], KR: ['KRW', 'Asia/Seoul'], SG: ['SGD', 'Asia/Singapore'], MY: ['MYR', 'Asia/Kuala_Lumpur'],
  TH: ['THB', 'Asia/Bangkok'], VN: ['VND', 'Asia/Ho_Chi_Minh'], PH: ['PHP', 'Asia/Manila'], ID: ['IDR', 'Asia/Jakarta'],
  BN: ['BND', 'Asia/Brunei'], BT: ['BTN', 'Asia/Thimphu'], KH: ['KHR', 'Asia/Phnom_Penh'], KP: ['KPW', 'Asia/Pyongyang'],
  LA: ['LAK', 'Asia/Vientiane'], MM: ['MMK', 'Asia/Yangon'], MN: ['MNT', 'Asia/Ulaanbaatar'], MO: ['MOP', 'Asia/Macau'],
  MV: ['MVR', 'Indian/Maldives'], TL: ['USD', 'Asia/Dili'], IO: ['USD', 'Indian/Chagos'], CC: ['AUD', 'Indian/Cocos'],
  CX: ['AUD', 'Indian/Christmas'], TF: ['EUR', 'Indian/Kerguelen'], HM: ['AUD', 'Indian/Kerguelen'],
  // Oceania and Antarctica
  AU: ['AUD', 'Australia/Sydney'], NZ: ['NZD', 'Pacific/Auckland'], FJ: ['FJD', 'Pacific/Fiji'],
  PG: ['PGK', 'Pacific/Port_Moresby'], AS: ['USD', 'Pacific/Pago_Pago'], CK: ['NZD', 'Pacific/Rarotonga'],
  FM: ['USD', 'Pacific/Pohnpei'], GU: ['USD', 'Pacific/Guam'], KI: ['AUD', 'Pacific/Tarawa'],
  MH: ['USD', 'Pacific/Majuro'], MP: ['USD', 'Pacific/Saipan'], NC: ['XPF', 'Pacific/Noumea'],
  NF: ['AUD', 'Pacific/Norfolk'], NR: ['AUD', 'Pacific/Nauru'], NU: ['NZD', 'Pacific/Niue'],
  PF: ['XPF', 'Pacific/Tahiti'], PN: ['NZD', 'Pacific/Pitcairn'], PW: ['USD', 'Pacific/Palau'],
  SB: ['SBD', 'Pacific/Guadalcanal'], TK: ['NZD', 'Pacific/Fakaofo'], TO: ['TOP', 'Pacific/Tongatapu'],
  TV: ['AUD', 'Pacific/Funafuti'], UM: ['USD', 'Pacific/Midway'], VU: ['VUV', 'Pacific/Efate'],
  WF: ['XPF', 'Pacific/Wallis'], WS: ['WST', 'Pacific/Apia'], AQ: ['USD', 'Antarctica/McMurdo'],
});

export const COUNTRY_CODES = Object.freeze(Object.keys(COUNTRIES).sort());

export function isCountry(code) {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(COUNTRIES, code);
}

export function countryInfo(code) {
  if (!isCountry(code)) return null;
  const [currency, timeZone] = COUNTRIES[code];
  return { code, currency, timeZone };
}

let currencySet = null;
export function isCurrency(code) {
  if (typeof code !== 'string' || !/^[A-Z]{3}$/.test(code)) return false;
  if (!currencySet) {
    const list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency') : [];
    currencySet = new Set([...list, ...Object.values(COUNTRIES).map(([c]) => c)]);
  }
  return currencySet.has(code);
}

// The country's name in the given language ("Jamaica"), falling back to the code.
export function countryName(code, locale = 'en') {
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(code) || code; } catch { return code; }
}

// The currency's name ("Jamaican Dollar").
export function currencyName(code, locale = 'en') {
  try { return new Intl.DisplayNames([locale], { type: 'currency' }).of(code) || code; } catch { return code; }
}

// The time zone to suggest (its current name): the device's own when it belongs to the country (a country with
// several zones keeps the one the device is in), else the country's default.
export function suggestTimeZone(code, deviceZone) {
  const info = countryInfo(code);
  const device = deviceZone ? currentZone(deviceZone) : null;
  if (!info) return device || 'UTC';
  if (device && zoneCountry(device) === code) return device;
  return info.timeZone;
}

// The zones of a country, its default first (for the time-zone list).
export function countryZones(code) {
  const info = countryInfo(code);
  if (!info) return [];
  return [info.timeZone, ...(COUNTRY_ZONES[code] || []).filter((z) => z !== info.timeZone)];
}

// Countries sorted by their name in the given language, for the searchable list.
export function countryList(locale = 'en') {
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale), ...countryInfo(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}
