import type { HomepageConfig, StoreSettings } from '../types';

export const HOME_TITLE = 'Bakes N Blooms | FNP Flowers, Bakery & Gift Hampers in Greater Noida';
export const HOME_DESCRIPTION =
  'Visit Bakes N Blooms (FNP Flowers, Bakery & Gifts Hampers) at Savitri Market, Jagat Farm, Gamma 1, Greater Noida. 4.7★ rated (484 reviews). Takeaway & delivery from 8 AM.';
export const HOME_HERO_TITLE = 'Fresh blooms, artisan cakes & thoughtful hampers.';
export const HOME_HERO_SUBTITLE =
  'FNP Flowers, Bakery & Gift Hampers at Savitri Market, Jagat Farm, Gamma 1, Greater Noida. Opens 8 AM for takeaway & delivery.';
export const HOME_ANNOUNCEMENT =
  'Fresh flowers, celebration cakes & gift hampers in Jagat Farm, Gamma 1, Greater Noida • Opens 8 AM • Takeaway & Delivery';

const LEGACY_HOME_TITLES = new Set<string>();
const LEGACY_HOME_DESCRIPTIONS = new Set<string>([
  'Eggless and custom cakes, pastries, flowers, bouquets & gift hampers. Delivery near Noida, Greater Noida and Delhi NCR within 25 km.',
]);
const LEGACY_ANNOUNCEMENTS = new Set<string>();

const SAFE_HOMEPAGE_POINTS: Record<string, HomepageConfig['whyUsPoints'][number]> = {
  'Freshly Baked in Noida': {
    title: 'Browse the catalogue',
    description: 'Explore the cakes and gifting products currently listed by the store.',
    icon: 'Cake',
  },
  'Freshly Prepared Products': {
    title: 'Browse the catalogue',
    description: 'Explore the cakes and gifting products currently listed by the store.',
    icon: 'Cake',
  },
  'Custom Gifts That Feel Personal': {
    title: 'Check product options',
    description: 'Product pages show the sizes, prices, and options currently available.',
    icon: 'Gift',
  },
  'Beautiful Gifting Options': {
    title: 'Check product options',
    description: 'Product pages show the sizes, prices, and options currently available.',
    icon: 'Gift',
  },
  'A Local Boutique You Can Trust': {
    title: 'Visit our Jagat Farm shop',
    description: 'Find the store address, opening hours, and directions on our contact page.',
    icon: 'MapPin',
  },
  'Easy WhatsApp Ordering': {
    title: 'Contact the store',
    description: 'Ask the team to confirm product availability and ordering details.',
    icon: 'MessageCircle',
  },
  'Fast Delivery Check': {
    title: 'Check delivery availability',
    description: 'Use the address checker and contact the store to confirm delivery details.',
    icon: 'Truck',
  },
  'Pickup & Delivery Options': {
    title: 'Check delivery availability',
    description: 'Use the address checker and contact the store to confirm delivery details.',
    icon: 'Truck',
  },
};

export function normalizeStoreSeoSettings(settings: StoreSettings): StoreSettings {
  return {
    ...settings,
    websiteTitle:
      !settings.websiteTitle || LEGACY_HOME_TITLES.has(settings.websiteTitle)
        ? HOME_TITLE
        : settings.websiteTitle,
    metaDescription:
      !settings.metaDescription || LEGACY_HOME_DESCRIPTIONS.has(settings.metaDescription)
        ? HOME_DESCRIPTION
        : settings.metaDescription,
    bannerAnnouncement: LEGACY_ANNOUNCEMENTS.has(settings.bannerAnnouncement)
      ? HOME_ANNOUNCEMENT
      : settings.bannerAnnouncement,
    openingHours: settings.openingHours
      .replace(/\s*\(Same Day Delivery Available\)/i, '')
      .trim(),
  };
}

export function normalizeHomepageConfig(config: HomepageConfig): HomepageConfig {
  const legacyTitles = new Set<string>([
    'Fresh Cakes, Flowers & Gifts for Every Occasion',
    'Cakes, Flowers & Gifts for Every Celebration',
  ]);
  const legacySubtitles = new Set<string>([
    'From birthdays and anniversaries to thoughtful surprises, choose custom cakes, fresh flowers, bouquets and gift hampers delivered across Noida, Greater Noida and Delhi NCR within 25 km.',
  ]);
  const legacyPromo = new Set<string>();
  const legacyFooterNotes = new Set<string>();

  return {
    ...config,
    heroTitle: legacyTitles.has(config.heroTitle) ? HOME_HERO_TITLE : config.heroTitle,
    heroSubtitle: legacySubtitles.has(config.heroSubtitle)
      ? HOME_HERO_SUBTITLE
      : config.heroSubtitle,
    heroCtaText:
      config.heroCtaText === 'Order Your Celebration'
        ? 'Explore the collection'
        : config.heroCtaText,
    promoBannerText: legacyPromo.has(config.promoBannerText)
      ? HOME_ANNOUNCEMENT
      : config.promoBannerText,
    whyUsPoints: config.whyUsPoints.map((point) => SAFE_HOMEPAGE_POINTS[point.title] || point),
    footerNote: legacyFooterNotes.has(config.footerNote)
      ? 'Bakes N Blooms — FNP Flowers, Bakery & Gift Hampers at Savitri Market, Jagat Farm, Gamma 1, Greater Noida.'
      : config.footerNote,
  };
}

export interface LocalCategoryCopy {
  heading: string;
  title: string;
  description: string;
  intro: string;
}

const CATEGORY_COPY: Record<string, LocalCategoryCopy> = {
  cakes: {
    heading: 'Cakes in Jagat Farm, Greater Noida',
    title: 'Cakes in Greater Noida | Bakes N Blooms',
    description:
      'Browse cakes at Bakes N Blooms, Savitri Market, Jagat Farm, Gamma 1, Greater Noida. See available designs, sizes and prices, then contact the store to confirm details.',
    intro:
      'The current catalogue includes celebration and themed cakes, chocolate cakes, cheesecakes and bento cakes. Product pages show size and price options when provided; ask the store to confirm availability, ingredients and delivery for your order.',
  },
  flowers: {
    heading: 'Fresh Flowers in Greater Noida',
    title: 'Flowers in Greater Noida | Bakes N Blooms',
    description:
      'Browse fresh flowers at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Check product details and contact the store to confirm current availability.',
    intro:
      'Bakes N Blooms offers a wide variety of fresh flowers and arrangements. Check the product page and contact the store with questions about availability or delivery.',
  },
  bouquets: {
    heading: 'Bouquets in Greater Noida',
    title: 'Bouquets in Greater Noida | Bakes N Blooms',
    description:
      'Explore handcrafted bouquets at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Contact the store to confirm the current selection and delivery details.',
    intro:
      'Browse the bouquet designs currently listed in the catalogue—including roses, sunflowers, lilies and seasonal mixes. Contact the store to confirm availability before ordering.',
  },
  gifts: {
    heading: 'Gifts in Greater Noida',
    title: 'Gifts in Greater Noida | Bakes N Blooms',
    description:
      'Browse gifts at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Check product details and confirm availability with the store.',
    intro:
      'The catalogue includes curated gift items and combinations. Review current product details and contact the store with questions about availability or delivery.',
  },
  hampers: {
    heading: 'Gift Hampers in Greater Noida',
    title: 'Gift Hampers in Greater Noida | Bakes N Blooms',
    description:
      'Explore gift hampers at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Check the current product details and confirm availability with the store.',
    intro:
      'Browse the hamper options currently listed by the store. Contact Bakes N Blooms to confirm current availability and delivery details.',
  },
  plants: {
    heading: 'Plants in Greater Noida',
    title: 'Plants in Greater Noida | Bakes N Blooms',
    description:
      'Browse plants at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Check product details and contact the store to confirm availability.',
    intro:
      'The current catalogue includes indoor plants as thoughtful gifting options. Review the product information and contact the store before ordering.',
  },
  combos: {
    heading: 'Cake and Gift Combos in Greater Noida',
    title: 'Cake and Gift Combos in Greater Noida | Bakes N Blooms',
    description:
      'Explore cake and gift combinations at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Confirm current product and delivery details with the store.',
    intro:
      'Browse combinations currently listed in the catalogue. Product pages show the available details; contact the store to confirm your order.',
  },
};

export function getLocalCategoryCopy(slug: string, name: string): LocalCategoryCopy {
  return CATEGORY_COPY[slug.toLowerCase()] || {
    heading: `${name} in Greater Noida`,
    title: `${name} in Greater Noida | Bakes N Blooms`,
    description: `Browse ${name.toLowerCase()} at Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida. Check product details and contact the store to confirm availability.`,
    intro: `Review the current ${name.toLowerCase()} catalogue and contact Bakes N Blooms with questions about product availability or delivery.`,
  };
}
