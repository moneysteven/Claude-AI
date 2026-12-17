// Money rules (docs/DESIGN.md section 3). Integer US cents everywhere in our code.
// Whop's dollar amounts appear only at the Whop boundary, through the two converters below.

export const CURRENCY = "usd";
export const MIN_PRICE_CENTS = 900; // US$9.00. Fixed forever.
export const MAX_PRICE_CENTS = 1_000_000; // US$10,000.00. Sanity cap (owner question Q13).
export const FEE_PERCENT = 3; // Set by the owner, 17 December 2026 (was 8). Sellers cannot change it.

export class MoneyError extends Error {
  /** @param {"not_integer_cents"|"price_below_minimum"|"price_above_maximum"|"bad_whop_amount"|"bad_currency"} code */
  constructor(code) {
    super(code);
    this.name = "MoneyError";
    this.code = code;
  }
}

/** Throws a MoneyError unless `price` is a whole number of cents in the allowed range. */
export function assertPriceCents(price) {
  if (typeof price !== "number" || !Number.isSafeInteger(price)) throw new MoneyError("not_integer_cents");
  if (price < MIN_PRICE_CENTS) throw new MoneyError("price_below_minimum");
  if (price > MAX_PRICE_CENTS) throw new MoneyError("price_above_maximum");
  return price;
}

/**
 * Meet Conroy's fee: 3% of the price, rounded to the nearest cent, half up: floor((cents * 3 + 50) / 100).
 * An exact half cent does happen (every price ending in 50 cents: 950 -> 28.5 -> 29), and it rounds up.
 * Whop's own processing fee (2.7% + US$0.30 per payment, set by Whop) is separate and is not in here.
 */
export function feeCents(price) {
  assertPriceCents(price);
  return Math.floor((price * FEE_PERCENT + 50) / 100);
}

export function sellerGetsBeforeWhopFeeCents(price) {
  return price - feeCents(price);
}

/**
 * Cents -> the JSON number Whop expects in major units (2000 -> 20, 60 -> 0.6, 27 -> 0.27).
 * Only non-negative safe integers are accepted. The result always round-trips to the same cents.
 */
export function centsToWhopAmount(cents) {
  if (typeof cents !== "number" || !Number.isSafeInteger(cents) || cents < 0) throw new MoneyError("not_integer_cents");
  const dollars = Math.trunc(cents / 100);
  const rest = cents % 100;
  // Build the decimal text first, then parse it: avoids any float artefact like 0.07 * 100.
  const text = rest === 0 ? String(dollars) : `${dollars}.${String(rest).padStart(2, "0")}`;
  const value = Number(text);
  if (whopAmountToCents(value) !== cents) throw new MoneyError("not_integer_cents");
  return value;
}

const DECIMAL = /^-?\d{1,12}(\.\d{1,2})?$/;

function decimalStringToCents(text) {
  if (typeof text !== "string" || !DECIMAL.test(text)) throw new MoneyError("bad_whop_amount");
  const negative = text.startsWith("-");
  const [whole, frac = ""] = (negative ? text.slice(1) : text).split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new MoneyError("bad_whop_amount");
  return negative ? -cents : cents;
}

/** A plain JSON number from Whop (list items) -> cents, only when it is an exact cent value. */
export function whopAmountToCents(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new MoneyError("bad_whop_amount");
  const scaled = value * 100;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) >= 1e-6 || !Number.isSafeInteger(rounded)) throw new MoneyError("bad_whop_amount");
  return rounded === 0 ? 0 : rounded; // no -0
}

/**
 * Parses a Whop money value into USD cents.
 * - `Money` object `{ amount: "10.00", currency: "usd" }` (full Payment, webhooks): strict decimal string.
 * - a plain number (PaymentListItem): exact cents only.
 * - `null` -> null.
 * Any other currency than usd is an error.
 */
export function parseWhopMoney(value, { currency } = {}) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    if (currency !== undefined && currency !== CURRENCY) throw new MoneyError("bad_currency");
    return whopAmountToCents(value);
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    if (value.currency !== CURRENCY) throw new MoneyError("bad_currency");
    return decimalStringToCents(value.amount);
  }
  if (typeof value === "string") {
    if (currency !== undefined && currency !== CURRENCY) throw new MoneyError("bad_currency");
    return decimalStringToCents(value);
  }
  throw new MoneyError("bad_whop_amount");
}
