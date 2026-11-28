// Browser-safe settings shared by the page scripts and the build.
// Anything in [square brackets] is a placeholder the owner still has to supply.

/** Where the quote form posts. Until this is a real https:// URL, the form falls back to an email draft. */
export const FORM_ENDPOINT = '[Owner to fill in: Formspree/Netlify endpoint]';

/** Who receives quote requests when there is no endpoint. */
export const QUOTE_EMAIL = 'kevin@islandlumber.net';

/** Store time zone. Every open/closed and seasonal calculation runs in this zone. */
export const TIME_ZONE = 'America/New_York';

export const INSTAGRAM_URL = 'https://www.instagram.com/islandlumbercompany/';

/** True when a config value is a real link rather than a placeholder. */
export const isLive = (value) => typeof value === 'string' && /^(https?:|mailto:|tel:)/.test(value);
