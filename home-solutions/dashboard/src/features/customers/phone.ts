// Jamaican phone normalising, exactly like the database (app.normalise_phone, used by submit_quote,
// submit_site_visit and record_counter_sale), so a customer typed here matches the website's:
//   7 digits                    -> +1876xxxxxxx
//   10 digits starting 876/658  -> +1xxxxxxxxxx
//   11 digits starting 1        -> +1xxxxxxxxxx
//   anything else               -> null (refused)
// customers.phone is stored in this E.164 form (check constraint '^\+1[0-9]{10}$').

export function normalisePhoneE164(input: string | null | undefined): string | null {
  const d = (input ?? "").replace(/[^0-9]/g, "");
  if (/^[0-9]{7}$/.test(d)) return `+1876${d}`;
  if (/^(876|658)[0-9]{7}$/.test(d)) return `+1${d}`;
  if (/^1[0-9]{10}$/.test(d)) return `+${d}`;
  return null;
}

/** "+18769579360" -> "876-957-9360"; other +1 numbers -> "+1 305-555-0101". Unparseable input unchanged. */
export function displayPhone(input: string | null | undefined): string {
  if (!input) return "";
  const e = normalisePhoneE164(input);
  if (!e) return input;
  const d = e.slice(2);
  const local = `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return /^(876|658)/.test(d) ? local : `+1 ${local}`;
}

export const telLink = (e164: string) => `tel:${normalisePhoneE164(e164) ?? e164}`;
/** wa.me link (free; staff press send, nothing auto-sends). */
export const waLink = (e164: string) => { const e = normalisePhoneE164(e164); return e ? `https://wa.me/${e.slice(1)}` : null; };

/** The 14 parishes of Jamaica, spelled as the database stores branch parishes ("St. James"). */
export const PARISHES = [
  "Kingston", "St. Andrew", "St. Thomas", "Portland", "St. Mary", "St. Ann", "Trelawny",
  "St. James", "Hanover", "Westmoreland", "St. Elizabeth", "Manchester", "Clarendon", "St. Catherine"
] as const;
