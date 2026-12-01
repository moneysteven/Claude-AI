/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  SITE CONFIG — the ONE place for your business details.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Everything below starts EMPTY on purpose. Fill in your own real details.
 *  Never put in a name, number, address or link that isn't yours.
 *
 *  • A blank field is simply hidden on the site (for example: no WhatsApp
 *    number → no WhatsApp button; no phone → no phone link).
 *  • Truck prices and deposits live in src/data/prices.json, not here.
 *  • After editing, run `npm run build` (or keep `npm run dev` running).
 *
 *  See README.md for a walkthrough and PAYMENTS.md for payments.
 */
import type { SiteConfig } from '../lib/types';

export const site: SiteConfig = {
  // ── Identity ───────────────────────────────────────────────────────────────
  /** Your registered business name, e.g. as on your TRN / company documents. */
  businessName: '',
  /** Trading name, only if different from businessName. */
  tradingName: '',
  /** One short line about your business. Leave blank rather than inventing a slogan. */
  tagline: '',
  /**
   * The live address of the site, with https and no trailing slash,
   * e.g. 'https://www.example-trucks.com'. Used for canonical links, the
   * sitemap, social-share previews and payment return URLs.
   */
  siteUrl: '',

  // ── Contact ────────────────────────────────────────────────────────────────
  /** Phone number as you want it shown, e.g. '+1 876 000 0000'. */
  phone: '',
  /**
   * WhatsApp number in international format, DIGITS ONLY (no +, spaces or dashes).
   * Jamaica numbers start with 1876, e.g. '1876XXXXXXX'.
   * Blank = the WhatsApp button is hidden everywhere.
   */
  whatsappNumber: '',
  /** Sales email address. */
  email: '',

  // ── Address ────────────────────────────────────────────────────────────────
  addressLine1: '',
  addressLine2: '',
  city: '',
  /** e.g. 'St. Andrew', 'Kingston', 'St. Catherine'. */
  parish: '',
  country: 'Jamaica',
  /** Opening hours as plain text, e.g. 'Mon–Fri 8:30 am – 5:00 pm'. */
  hoursText: '',

  // ── Logos ──────────────────────────────────────────────────────────────────
  /**
   * YOUR company logo. Put the file in /public/brand/ and write its path,
   * e.g. '/brand/logo.svg'. Do NOT use the Foton logo here — Foton is the
   * manufacturer, not your company. Blank = your businessName is shown as text.
   */
  logoPath: '',
  /**
   * Optional Foton manufacturer mark, shown small as "Manufacturer" artwork
   * next to the authorisation notice. Set to '' to hide it until you have
   * written authorisation to use it.
   */
  fotonLogoPath: '/images/foton-logo.webp',

  /** Social links (full URLs). Blank = hidden. */
  social: {
    facebook: '',
    instagram: '',
    youtube: '',
    tiktok: '',
    linkedin: '',
  },

  // ── Money ──────────────────────────────────────────────────────────────────
  /** Shown first. 'JMD' or 'USD'. */
  currencyPrimary: 'JMD',
  /** Shown second, smaller. 'USD' or 'JMD' (or '' to show only the primary). */
  currencySecondary: 'USD',

  // ── Payments (see PAYMENTS.md) ─────────────────────────────────────────────
  /** 'fygaro' (default, Jamaica-friendly) or 'stripe'. */
  paymentProvider: 'fygaro',
  /**
   * Base address of your Fygaro payment buttons, e.g. 'https://fygaro.com/en/pb/'.
   * Only needed if you paste bare Fygaro button IDs (instead of full links)
   * into prices.json. Full https:// links work without it.
   */
  fygaroPaymentLinkBase: '',
  /**
   * Stripe publishable key (pk_live_… / pk_test_…). NOT needed for the
   * Payment Links mode this site uses — kept here for a future server-side
   * Checkout integration. Never put a secret key (sk_…) anywhere in this project.
   */
  stripePublicKey: '',
  /**
   * 'payment-links' — the only mode a static site can use safely: you create a
   * Stripe Payment Link (Stripe's hosted Checkout page) per amount in the Stripe
   * Dashboard and paste it into prices.json. See PAYMENTS.md.
   */
  stripeCheckoutMode: 'payment-links',
  /**
   * Add the truck id and payment type to the payment link so you can tell
   * payments apart in your dashboard (Fygaro: client_reference, Stripe:
   * client_reference_id). Turn off if your provider rejects the extra parameter.
   */
  paymentAppendReference: true,
  /**
   * Default reservation deposit, used for any truck whose own deposit is blank
   * in prices.json. Numbers only, e.g. '500000'. Blank = no default deposit.
   */
  reservationDepositDefaultJmd: '',
  reservationDepositDefaultUsd: '',
  /**
   * Payment links for the DEFAULT deposit amount above (one fixed-amount link
   * per provider). Used when a truck has no deposit link of its own.
   */
  defaultDepositPaymentLinks: {
    fygaro: '',
    stripe: '',
  },

  // ── Quote form ─────────────────────────────────────────────────────────────
  /**
   * Where the quote form is sent, e.g. a Formspree endpoint
   * 'https://formspree.io/f/xxxxxxx' (or Basin, Getform, your own API).
   * Blank = the form opens the visitor's email app addressed to `email`,
   * and offers WhatsApp if `whatsappNumber` is set.
   */
  quoteFormEndpoint: '',

  // ── Legal ──────────────────────────────────────────────────────────────────
  /** Legal entity that sells the trucks (used on the terms/privacy pages). */
  legalEntityName: '',
  /** Registered address of the legal entity. */
  legalAddress: '',

  // ── Brand authorisation ────────────────────────────────────────────────────
  /**
   * Leave these as they are until you hold WRITTEN authorisation from Foton
   * and/or the authorised Jamaica distributors. While `brandUseAuthorised` is
   * false, every page carries an "independent sales site" notice.
   */
  authorisation: {
    /** true only once you have written permission to use Foton's name, logo and photos. */
    brandUseAuthorised: false,
    /** Who authorised you, e.g. the company name on the letter. Shown on the About page. */
    authorisedBy: '',
    /** true ONLY if Foton/its distributor has appointed you an official Foton dealer in writing. */
    officialFotonDealer: false,
  },
};
