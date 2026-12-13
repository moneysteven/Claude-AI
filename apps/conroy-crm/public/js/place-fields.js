// Country, currency and time zone (UI.md §2.1, §14): three labelled boxes. Choosing a country fills in its currency
// and time zone, which can still be changed; the line under the time zone says the place and its time now. Used on
// sign-up step 1 and on Settings › Business and branding.
import { h } from './dom.js';
import { field } from './form.js';
import { countryList, countryInfo, suggestTimeZone, currencyName, countryName, countryZones } from '../shared/countries.js';
import { allZones, currentZone, zoneCountry, zoneCity } from '../shared/timezones.js';
import { WORDS } from '../shared/plain-words.js';

const W = WORDS.signup;

// The device's time zone by its current name (browsers still say "Asia/Calcutta" for "Asia/Kolkata").
export function deviceZone() {
  try { return currentZone(Intl.DateTimeFormat().resolvedOptions().timeZone) || null; } catch { return null; }
}

// The country to start with: the one the device's time zone belongs to, else the device language's region.
export function guessCountry(list = countryList()) {
  const byZone = zoneCountry(deviceZone());
  if (byZone && list.some((c) => c.code === byZone)) return byZone;
  try {
    const region = new Intl.Locale(navigator.language || 'en').maximize().region;
    if (list.some((c) => c.code === region)) return region;
  } catch { /* no region */ }
  return '';
}

// "India (Kolkata)": a zone in plain words, by the country it belongs to (UI.md §2.1). UTC stays "UTC".
const names = new Map();
export function zonePlace(zone) {
  const city = zoneCity(zone);
  const code = zoneCountry(zone);
  if (!code) return city;
  if (!names.has(code)) names.set(code, countryName(code));
  const name = names.get(code);
  return name && name !== city ? `${name} (${city})` : city;
}

// The line under the time-zone box: "Jamaica (Kingston) — now 9:14 am".
export function zoneLine(zone) {
  try {
    const time = new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(new Date());
    return `${zonePlace(zone)} — now ${time}`;
  } catch { return ''; }
}

// start: { country, currency, timeZone } to show (Settings), or null to guess from the device (sign-up).
// Returns { country, currency, zone } (each a form.js field), value() and set(start).
export function placeFields(start = null) {
  const list = countryList();
  const countrySel = h('select', { class: 'input', autocomplete: 'country' },
    h('option', { value: '' }, W.chooseCountry),
    list.map((c) => h('option', { value: c.code }, c.name)));
  const country = field({ label: W.country, help: W.countryHelp, name: 'country', input: countrySel });

  const currencies = (() => {
    let codes = [];
    try { codes = Intl.supportedValuesOf('currency'); } catch { codes = []; }
    const set = new Set([...codes, ...list.map((c) => c.currency)]);
    return [...set].sort().map((code) => ({ code, name: currencyName(code) }));
  })();
  const currencySel = h('select', { class: 'input' }, currencies.map((c) => h('option', { value: c.code }, c.name === c.code ? c.code : `${c.name} (${c.code})`)));
  const currency = field({ label: W.currency, help: W.currencyHelp, name: 'currency', input: currencySel });

  // The time-zone list: current names only, each once, as "Country (City)"; the chosen country's own zones first.
  const everyZone = allZones().map((z) => ({ z, label: zonePlace(z) })).sort((a, b) => a.label.localeCompare(b.label));
  const zoneSel = h('select', { class: 'input' });
  const zone = field({ label: W.timeZone, name: 'timeZone', input: zoneSel, help: ' ' });
  let listedFor = null;
  function listZones(code) {
    if (listedFor === code && zoneSel.options.length) return;
    listedFor = code;
    const own = countryZones(code);
    const ownSet = new Set(own);
    const option = (z) => h('option', { value: z }, zonePlace(z));
    const others = everyZone.filter((x) => !ownSet.has(x.z)).map((x) => option(x.z));
    zoneSel.replaceChildren(...(own.length
      ? [h('optgroup', { label: W.zonesIn(countryName(code)) }, own.map(option)), h('optgroup', { label: W.zonesElsewhere }, others)]
      : others));
  }

  function setZone(z) {
    const want = z ? currentZone(z) : zoneSel.value;
    listZones(countrySel.value);
    if (want && ![...zoneSel.options].some((o) => o.value === want)) zoneSel.append(h('option', { value: want }, zonePlace(want)));
    if (want) zoneSel.value = want;
    zone.help.textContent = zoneLine(zoneSel.value);
  }
  function setCurrency(code) {
    if (code && ![...currencySel.options].some((o) => o.value === code)) currencySel.append(h('option', { value: code }, code));
    if (code) currencySel.value = code;
  }
  function fromCountry() {
    const info = countryInfo(countrySel.value);
    if (!info) return;
    setCurrency(info.currency);
    setZone(suggestTimeZone(info.code, deviceZone()));
  }
  countrySel.addEventListener('change', fromCountry);
  zoneSel.addEventListener('change', () => setZone());

  function set(s) {
    if (s) {
      countrySel.value = s.country || '';
      setCurrency(s.currency);
      setZone(s.timeZone || deviceZone() || 'UTC');
      return;
    }
    const guess = guessCountry(list);
    if (guess) { countrySel.value = guess; fromCountry(); } else setZone(deviceZone() || 'UTC');
  }
  set(start);

  return {
    country, currency, zone,
    value: () => ({ country: countrySel.value, currency: currencySel.value, timeZone: zoneSel.value }),
    set,
  };
}
