// WhatsApp links (owner decision: SMS stays off; use in-app alerts, web
// push and WhatsApp links). A link only opens WhatsApp on the person's own
// phone with the text filled in; the person chooses to send it. Nothing
// is sent by ScholarHelm, and it costs nothing.
// Privacy: whatever is sent goes through WhatsApp (Meta), outside the
// school's system. Attorney to confirm what staff may send this way.

/** A phone number as WhatsApp wants it (country code, digits only), or null. Jamaica: +1 876 or +1 658. */
export function waNumber(phone: string | null | undefined): string | null {
  const d = (phone ?? '').replace(/\D/g, '');
  if (/^(876|658)\d{7}$/.test(d)) return `1${d}`;
  if (/^1(876|658)\d{7}$/.test(d)) return d;
  if (/^\d{8,15}$/.test(d) && (phone ?? '').trim().startsWith('+')) return d;
  return null;
}

/** https://wa.me link to a person (or to choose a chat or group when no number is given). */
export function waLink(text: string, phone?: string | null): string | null {
  const t = text.trim().slice(0, 1500);
  if (phone !== undefined) {
    const n = waNumber(phone);
    if (!n) return null;
    return `https://wa.me/${n}${t ? `?text=${encodeURIComponent(t)}` : ''}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(t)}`;
}
