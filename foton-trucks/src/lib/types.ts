export type Currency = 'JMD' | 'USD';
export type PaymentProvider = 'fygaro' | 'stripe';

export interface SiteConfig {
  businessName: string;
  tradingName: string;
  tagline: string;
  siteUrl: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  parish: string;
  country: string;
  hoursText: string;
  logoPath: string;
  fotonLogoPath: string;
  social: Record<'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'linkedin', string>;
  currencyPrimary: Currency;
  currencySecondary: Currency | '';
  paymentProvider: PaymentProvider;
  fygaroPaymentLinkBase: string;
  stripePublicKey: string;
  stripeCheckoutMode: 'payment-links';
  paymentAppendReference: boolean;
  reservationDepositDefaultJmd: string;
  reservationDepositDefaultUsd: string;
  defaultDepositPaymentLinks: Record<PaymentProvider, string>;
  quoteFormEndpoint: string;
  legalEntityName: string;
  legalAddress: string;
  authorisation: {
    brandUseAuthorised: boolean;
    authorisedBy: string;
    officialFotonDealer: boolean;
  };
}

export type Category = 'Tippers' | 'Refrigerated' | 'Tractor Heads' | 'Cargo' | 'Mixers';

export interface Truck {
  id: string;
  name: string;
  category: Category;
  summary: string;
  source_url: string;
  source_label: string;
  brochure_urls?: string[];
  related_urls?: string[];
  chassis_notes?: string;
  chassis_class?: string;
  specs: Record<string, string>;
  images: string[];
  image_notes: string;
}

export interface ImageInfo {
  alt: string;
  caption: string;
  look: 'studio' | 'photo';
  position?: string;
  crop?: { left: number; top: number; width: number; height: number };
  duplicateOf?: string;
}

export interface PriceRecord {
  id: string;
  price_jmd: string;
  price_usd: string;
  deposit_jmd: string;
  deposit_usd: string;
  payment_links: {
    fygaro_deposit: string;
    fygaro_full: string;
    stripe_deposit: string;
    stripe_full: string;
  };
}

export interface ModelNotes {
  source_name: string;
  badge?: string;
  class_note?: string;
  photo_note?: string;
  data_note?: string;
}
