// Money and dates in the business's currency and time zone (PHASE-1-BRIEF.md §9.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minorUnits, toMinor, fromMinor, formatMoney } from '../../shared/money.js';
import { businessToday, businessClock, startOfBusinessDay, businessDayHours, addDays, zoneOffsetMinutes } from '../../shared/dates.js';
import { countryInfo, isCountry, isCurrency, countryList, suggestTimeZone } from '../../shared/countries.js';

test('money.minor_units_and_format', () => {
  assert.deepEqual(['JMD', 'USD', 'JPY', 'KWD'].map(minorUnits), [2, 2, 0, 3]);
  // Typed amounts: exact decimals, rounded half up.
  assert.equal(toMinor('1234.56', 'JMD'), 123456);
  assert.equal(toMinor('1,234.565', 'USD'), 123457);
  assert.equal(toMinor('0.1', 'USD') + toMinor('0.2', 'USD'), toMinor('0.3', 'USD'), 'no floating-point drift');
  assert.equal(toMinor('10.005', 'USD'), 1001);
  assert.equal(toMinor('10.004', 'USD'), 1000);
  assert.equal(toMinor('1500', 'JPY'), 1500);
  assert.equal(toMinor('10.5', 'JPY'), 11);
  assert.equal(toMinor('10.4', 'JPY'), 10);
  assert.equal(toMinor('1.2345', 'KWD'), 1235);
  assert.equal(toMinor('-2.345', 'USD'), -235);
  for (const bad of ['', 'abc', '1.2.3', '1e5', '١٢', '--1']) assert.throws(() => toMinor(bad, 'USD'), RangeError, bad);
  assert.equal(fromMinor(123456, 'JMD'), '1234.56');
  assert.equal(fromMinor(5, 'USD'), '0.05');
  assert.equal(fromMinor(1500, 'JPY'), '1500');
  assert.equal(fromMinor(1234567, 'KWD'), '1234.567');
  assert.equal(fromMinor(-5, 'KWD'), '-0.005');
  // Formatting in the business's language: the right digits for each currency.
  assert.match(formatMoney(123456, 'JMD', 'en-JM'), /^\$1,234\.56$/);
  assert.equal(formatMoney(123456, 'USD', 'en-US'), '$1,234.56');
  assert.match(formatMoney(1500, 'JPY', 'ja-JP'), /^[¥￥]1,500$/);
  assert.match(formatMoney(1234567, 'KWD', 'en'), /1,234\.567/);
  assert.equal(formatMoney(9007199254740991, 'USD', 'en-US'), '$90,071,992,547,409.91', 'large amounts stay exact');
  assert.throws(() => fromMinor(1.5, 'USD'), RangeError);
});

test('dates.business_today_across_dst', () => {
  const NY = 'America/New_York';
  // Spring forward, Sunday 8 March 2026: 02:00 EST becomes 03:00 EDT.
  assert.equal(businessToday(NY, new Date('2026-03-08T06:30:00Z')), '2026-03-08');   // 01:30 EST
  assert.equal(businessToday(NY, new Date('2026-03-09T03:30:00Z')), '2026-03-08');   // 23:30 EDT
  assert.equal(businessToday(NY, new Date('2026-03-09T04:30:00Z')), '2026-03-09');   // 00:30 EDT
  assert.equal(startOfBusinessDay('2026-03-08', NY).toISOString(), '2026-03-08T05:00:00.000Z');
  assert.equal(startOfBusinessDay('2026-03-09', NY).toISOString(), '2026-03-09T04:00:00.000Z');
  assert.equal(businessDayHours('2026-03-08', NY), 23);
  assert.equal(zoneOffsetMinutes(NY, new Date('2026-01-15T12:00:00Z')), -300);
  assert.equal(zoneOffsetMinutes(NY, new Date('2026-07-15T12:00:00Z')), -240);
  // Fall back, Sunday 25 October 2026 in London: a 25-hour day.
  assert.equal(businessDayHours('2026-10-25', 'Europe/London'), 25);
  assert.equal(businessToday('Europe/London', new Date('2026-10-25T23:30:00Z')), '2026-10-25');
  // A day that skips midnight (Santiago starts summer time at 00:00): the day starts at 01:00.
  assert.equal(startOfBusinessDay('2026-09-06', 'America/Santiago').toISOString(), '2026-09-06T04:00:00.000Z');
  // Jamaica has no daylight saving: "today" changes at local midnight, five hours after UTC midnight.
  assert.equal(businessToday('America/Jamaica', new Date('2026-06-15T03:00:00Z')), '2026-06-14');
  assert.equal(businessToday('America/Jamaica', new Date('2026-06-15T05:00:00Z')), '2026-06-15');
  assert.deepEqual(businessClock('America/Jamaica', new Date('2026-06-15T12:14:00Z')), { hour: 7, minute: 14 });
  // A day ahead of UTC.
  assert.equal(businessToday('Pacific/Auckland', new Date('2026-06-15T13:00:00Z')), '2026-06-16');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  // Countries fill currency and time zone.
  assert.deepEqual(countryInfo('JM'), { code: 'JM', currency: 'JMD', timeZone: 'America/Jamaica' });
  assert.ok(isCountry('TT') && !isCountry('XX') && !isCountry('jm'));
  assert.ok(isCurrency('JMD') && isCurrency('KWD') && !isCurrency('ZZZ'));
  assert.equal(suggestTimeZone('JM', 'Europe/London'), 'America/Jamaica');
  assert.equal(suggestTimeZone('US', 'America/Chicago'), 'America/Chicago');
  assert.ok(countryList('en').some((c) => c.code === 'JM' && c.name === 'Jamaica'));
});
