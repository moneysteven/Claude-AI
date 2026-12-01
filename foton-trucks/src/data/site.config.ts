/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  BUSINESS DETAILS: the one file the owner fills in
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Every value below is intentionally blank. The site hides anything that is
 *  blank: no phone number, email, WhatsApp button, address or logo is ever
 *  made up. Fill in a field, run `npm run build`, and it appears.
 *
 *  Truck prices and deposits live in a separate file: src/data/prices.json.
 *  Payment set-up (Fygaro or Stripe) is explained in PAYMENTS.md.
 *
 *  `npm run build` prints a list of the fields that are still blank.
 */

export const site = {
  // ── Identity ───────────────────────────────────────────────────────────────

  /** Your registered business name, exactly as you want customers to see it. */
  businessName: '',

  /** Trading name, only if it differs from businessName. Leave blank otherwise. */
  tradingName: '',

  /** Short line shown under the name in the footer, e.g. what you sell and where. */
  tagline: '',

  // ── Contact ────────────────────────────────────────────────────────────────

  /** Phone number as you'd like it displayed, e.g. "876 555 0100". */
  phone: '',

  /**
   * WhatsApp number in international format, DIGITS ONLY, no "+" or spaces.
   * Jamaica example format: 1876XXXXXXX. While blank, every WhatsApp button
   * on the site is hidden.
   */
  whatsappNumber: '',

  /** Sales email address. Also used as the quote form's email fallback. */
  email: '',

  // ── Address ────────────────────────────────────────────────────────────────

  addressLine1: '',
  addressLine2: '',
  city: '',
  /** Jamaican parish, e.g. "St. Andrew". */
  parish: '',
  /** Country label. Defaults to Jamaica. */
  country: 'Jamaica',

  /** Opening hours as free text, e.g. "Mon–Fri 8:30am–5pm, Sat 9am–1pm". */
  hoursText: '',

  // ── Logos ──────────────────────────────────────────────────────────────────

  /**
   * YOUR company logo. Put the file in /public (e.g. public/logo.svg) and
   * enter its path here (e.g. "/logo.svg"). While blank, the header shows your
   * business name as text. Do not use the Foton logo here: it is not your
   * company's logo.
   */
  logoPath: '',

  /**
   * Optional Foton manufacturer mark, shown small as "Manufacturer: FOTON"
   * next to your own name. The official wordmark is supplied at
   * "/images/foton-logo.webp". Only switch this on once you have written
   * authorisation to use the Foton brand (see fotonAuthorisation below).
   */
  fotonLogoPath: '',

  // ── Website ────────────────────────────────────────────────────────────────

  /**
   * The full public address of the site, e.g. "https://www.example.com".
   * Needed for the sitemap, social-share images and canonical links. You can
   * also supply it at build time with the SITE_URL environment variable.
   */
  siteUrl: '',

  /** Social links (full URLs). Blank ones are hidden. */
  social: {
    facebook: '',
    instagram: '',
    youtube: '',
    tiktok: '',
    linkedin: '',
  },

  // ── Money ──────────────────────────────────────────────────────────────────

  /** Currency shown first on price blocks. */
  currencyPrimary: 'JMD' as 'JMD' | 'USD',

  /** Currency shown second, smaller. */
  currencySecondary: 'USD' as 'JMD' | 'USD',

  /**
   * Standard reservation deposit, used for any truck that has no deposit of
   * its own in prices.json. Numbers only, e.g. "500000". Leave both blank to
   * show "Price on request" and send buyers to the quote form instead.
   */
  reservationDepositDefaultJmd: '',
  reservationDepositDefaultUsd: '',

  // ── Payments (see PAYMENTS.md) ─────────────────────────────────────────────

  /** "fygaro" (default) or "stripe". See PAYMENTS.md. */
  paymentProvider: 'fygaro' as 'fygaro' | 'stripe',

  /**
   * Fygaro: the URL of a Fygaro payment button / payment link from your
   * Fygaro dashboard. The site adds the amount and a reference for the truck,
   * so one button covers every truck. Per-truck fixed-amount links in
   * prices.json take priority over this.
   */
  fygaroPaymentLinkBase: '',

  /** The currency your Fygaro button charges in: "JMD" or "USD". */
  fygaroCurrency: 'JMD' as 'JMD' | 'USD',

  /**
   * Stripe: this site uses Stripe Payment Links (hosted Stripe Checkout pages)
   * because it has no server. Paste each link into prices.json. The
   * publishable key below is NOT needed for Payment Links; it is kept here
   * only for a future server-based Stripe Checkout integration.
   * Note: Stripe only accepts businesses in its supported countries; check
   * https://stripe.com/global before choosing it.
   */
  stripePublicKey: '',

  /** Stripe Payment Link for the standard deposit (reservationDepositDefault*). */
  stripeDefaultDepositLink: '',

  // ── Quote form ─────────────────────────────────────────────────────────────

  /**
   * Where the quote form sends enquiries, e.g. a Formspree form URL
   * ("https://formspree.io/f/…") or any endpoint that accepts a normal form
   * POST. While blank, the form opens the visitor's email app addressed to
   * `email` above, or offers WhatsApp if only a WhatsApp number is set.
   */
  quoteFormEndpoint: '',

  // ── Legal (used on the terms / privacy / refund placeholder pages) ─────────

  /** The legal entity that sells the trucks, e.g. "Example Trucks Ltd". */
  legalEntityName: '',

  /** Registered address of that entity. */
  legalAddress: '',

  // ── Foton brand authorisation ──────────────────────────────────────────────

  /**
   * Leave `confirmed` as false until you hold WRITTEN authorisation from Foton
   * and/or its authorised Jamaica distributors to sell Foton trucks and use
   * the Foton name, logo and official images.
   *
   * While false, every page shows a short notice that this is an independent
   * sales site, not the official Foton or Key Motors storefront.
   *
   * When you have authorisation, set `confirmed: true` AND write the exact
   * wording you are allowed to use in `statement` (for example the dealer
   * status your agreement grants). The site shows your statement word for
   * word and never writes "official dealer" on its own.
   */
  fotonAuthorisation: {
    confirmed: false,
    statement: '',
  },
};

export type SiteConfig = typeof site;
