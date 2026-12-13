// Countries, currencies and time zones for every business, wherever it is (SPEC A §1; PHASE-1-BRIEF.md §1.1;
// findings WEB-02, M1, S1, S2 and N1 of the phase-1 attack review).
//   places.every_country_listed          every ISO 3166-1 country is offered, with a currency and a default zone
//   places.current_zone_names            today's IANA names are accepted on Node 22 and 24, whatever ICU calls them;
//                                        the old names are mapped to them and never stored
//   places.format_words_per_box          a refused box gets words about that box, never the email wording
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, countryInfo, countryList, countryZones, isCountry, isCurrency, suggestTimeZone } from '../../shared/countries.js';
import { OLD_NAMES, allZones, currentZone, isTimeZone, zoneCountry } from '../../shared/timezones.js';
import { validate } from '../../shared/validate.js';
import { toHttpError } from '../../server/http/errors.js';
import { WORDS, formatProblem } from '../../shared/plain-words.js';

// ISO 3166-1 alpha-2, all 249 officially assigned codes.
const ISO = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC '
  + 'CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD '
  + 'GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH '
  + 'KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW '
  + 'MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC '
  + 'SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY '
  + 'UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ');

test('places.every_country_listed', () => {
  assert.equal(ISO.length, 249);
  const listed = new Set(countryList('en').map((c) => c.code));
  for (const code of ISO) {
    assert.ok(isCountry(code), `${code} is a country`);
    assert.ok(listed.has(code), `${code} is in the list`);
    const info = countryInfo(code);
    assert.ok(isCurrency(info.currency), `${code} has a currency (${info.currency})`);
    assert.ok(isTimeZone(info.timeZone), `${code}'s default zone ${info.timeZone} is accepted`);
    assert.equal(validate({ type: 'string', format: 'time-zone' }, info.timeZone).ok, true, `${code}: ${info.timeZone}`);
    assert.equal(validate({ type: 'string', format: 'country' }, code).ok, true, code);
    assert.equal(validate({ type: 'string', format: 'currency' }, info.currency).ok, true, `${code}: ${info.currency}`);
    // The suggested zone for the country's own device zone is that zone, and the country's own zones come first.
    assert.equal(countryZones(code)[0], info.timeZone, code);
    for (const z of countryZones(code)) assert.ok(isTimeZone(z), `${code}: ${z}`);
  }
  assert.equal(Object.keys(COUNTRIES).length, 249, 'nothing beyond ISO 3166-1');
  // The ones the review found missing.
  for (const [code, currency, zone] of [['IQ', 'IQD', 'Asia/Baghdad'], ['DZ', 'DZD', 'Africa/Algiers'], ['RU', 'RUB', 'Europe/Moscow'],
    ['TN', 'TND', 'Africa/Tunis'], ['LY', 'LYD', 'Africa/Tripoli'], ['SY', 'SYP', 'Asia/Damascus'], ['YE', 'YER', 'Asia/Aden'],
    ['SD', 'SDG', 'Africa/Khartoum']]) {
    assert.deepEqual(countryInfo(code), { code, currency, timeZone: zone });
  }
  assert.ok(countryList('en').some((c) => c.code === 'IQ' && c.name === 'Iraq'));
});

test('places.current_zone_names', () => {
  // The defaults the review saw refused on Node 22.23.5 and 24.24.0 (ICU calls them by their old names).
  const defaults = { IN: 'Asia/Kolkata', UA: 'Europe/Kyiv', AR: 'America/Argentina/Buenos_Aires', NP: 'Asia/Kathmandu', VN: 'Asia/Ho_Chi_Minh', MM: 'Asia/Yangon', GL: 'America/Nuuk' };
  for (const [code, zone] of Object.entries(defaults)) {
    assert.equal(countryInfo(code).timeZone, zone);
    assert.ok(isTimeZone(zone), zone);
    assert.equal(validate({ type: 'string', format: 'time-zone' }, zone).ok, true, zone);
  }
  assert.ok(isTimeZone('Pacific/Kanton') && isTimeZone('UTC') && isTimeZone('America/Jamaica'));
  // Old names are mapped to today's for a device, but never accepted as a stored value: the database (whose zone
  // files have only today's names) would refuse them.
  for (const [old, now] of Object.entries(OLD_NAMES)) {
    assert.equal(currentZone(old), now);
    assert.equal(isTimeZone(old), false, `${old} is not stored`);
    assert.ok(isTimeZone(now), now);
  }
  assert.equal(suggestTimeZone('IN', 'Asia/Calcutta'), 'Asia/Kolkata');
  assert.equal(suggestTimeZone('UA', 'Europe/Kiev'), 'Europe/Kyiv');
  assert.equal(suggestTimeZone('US', 'America/Jamaica'), 'America/New_York', 'a zone in another country is not kept');
  assert.equal(suggestTimeZone('US', 'America/Indianapolis'), 'America/Indiana/Indianapolis');
  assert.equal(zoneCountry('Asia/Calcutta'), 'IN');
  // Aliases and made-up names are refused.
  for (const bad of ['US/Eastern', 'Mars/Base', 'asia/kolkata', 'Asia/Kolkata ', '', 'Etc/GMT+5x', 'A'.repeat(65)]) assert.equal(isTimeZone(bad), false, bad);
  // The dropdown's list: today's names only, each one a zone Intl understands, no duplicates for India.
  const zones = allZones();
  assert.equal(new Set(zones).size, zones.length);
  for (const z of zones) {
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en-US', { timeZone: z }), z);
    assert.equal(OLD_NAMES[z], undefined, `${z} is an old name`);
  }
  assert.ok(zones.includes('Asia/Kolkata') && !zones.includes('Asia/Calcutta'));
  // A database refusal of a zone (schema PART 3) names the box.
  const e = toHttpError(Object.assign(new Error('unknown time zone Asia/Calcutta'), { code: '23514' }));
  assert.equal(e.code, 'invalid_input');
  assert.deepEqual(e.fields, { timeZone: 'format' });
  assert.equal(toHttpError(Object.assign(new Error('new row violates check constraint'), { code: '23514' })).fields, undefined);
});

test('places.format_words_per_box', () => {
  // public/js/form.js reasonWords() answers a "format" reason with formatProblem(field).
  const P = WORDS.problems;
  assert.equal(formatProblem('timeZone'), 'Please choose a time zone from the list.');
  assert.equal(formatProblem('country'), 'Please choose a country from the list.');
  assert.equal(formatProblem('currency'), 'Please choose a currency from the list.');
  assert.equal(formatProblem('email'), P.email);
  assert.equal(formatProblem('newEmail'), P.email);
  for (const field of ['timeZone', 'country', 'currency', 'accentColor', 'businessName', 'toString', null, undefined]) {
    assert.notEqual(formatProblem(field), P.email, `${field}: not the email wording`);
  }
  assert.equal(formatProblem('businessName'), P.format);
});
