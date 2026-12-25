/**
 * Core TypeScript definitions for Bakes N Blooms (Jagat Farm, Gamma 1, Greater Noida)
 */

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  oldPrice?: number;
  sku?: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  images: string[];
  featured: boolean;
  bestseller: boolean;
  available: boolean;
  displayOrder: number;
  // Product options/attributes for future-readiness
  weightOptions?: string[]; // e.g. ['500g', '1kg', '2kg']
  weightPrices?: WeightPriceOption[]; // Weight-wise pricing options (e.g. 500g = ₹500, 1kg = ₹900)
  selectedWeight?: string;
  allowFlavourSelection?: boolean;
  allowCustomMessage?: boolean;
  customMessagePlaceholder?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeightPriceOption {
  weight: string;
  price: number;
  oldPrice?: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  active: boolean;
  displayOrder: number;
}

export type BusinessLinkIcon =
  | 'google'
  | 'googlemaps'
  | 'zomato'
  | 'swiggy'
  | 'whatsapp'
  | 'instagram'
  | 'facebook'
  | 'magicpin'
  | 'phone'
  | 'map'
  | 'website'
  | 'link';

export interface BusinessLink {
  id: string;
  title: string;
  subtitle: string;
  destination: string;
  icon: BusinessLinkIcon;
  visible: boolean;
  order: number;
}

export interface StoreSettings {
  businessName: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  mapsUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  twitterUrl: string;
  zomatoUrl?: string;
  swiggyUrl?: string;
  magicpinUrl?: string;
  openingHours: string;
  whatsappMessage: string;
  websiteTitle: string;
  metaDescription: string;
  logo: string;
  bannerAnnouncement: string;
  linkCards?: BusinessLink[];
  /** Shown when no newer figures have come from Google. */
  googleRating?: number;
  googleReviewCount?: number;
}

export interface HomepageConfig {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  heroCtaText: string;
  heroCtaLink: string;
  promoBannerActive: boolean;
  promoBannerText: string;
  whyUsPoints: {
    title: string;
    description: string;
    icon: string;
  }[];
  footerNote: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedWeight?: string;
  selectedFlavour?: string;
  unitPrice?: number;
  customMessage?: string;
}

export interface AdminUser {
  uid: string;
  email: string | null;
  displayName?: string | null;
  isAdmin: boolean;
}

/** A checkout record as the admin Orders page sees it. No customer personal data is stored. */
export interface AdminOrder {
  id: string;
  reference: string;
  items: {
    productId: string;
    name: string;
    weight: string | null;
    flavour: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  itemCount: number;
  subtotal: number;
  deliveryPincode: string | null;
  status: 'whatsapp_started' | 'confirmed' | 'delivered' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface DeliverySettings {
  enabled: boolean;
  radiusKm: number;
  storeName: string;
  storeLatitude: number;
  storeLongitude: number;
  deliveryMessage: string;
  minOrderValue?: number;
  deliveryCharge?: number;
  freeDeliveryThreshold?: number;
  allowedPincodes?: string[];
  specialDeliveryAreas?: string[];
}

export type DeliveryStatus = 'unknown' | 'checking' | 'available' | 'unavailable' | 'error';

export interface VerifiedLocation {
  verified: boolean;
  latitude: number;
  longitude: number;
  distanceKm: number;
  pincode?: string;
  source: 'gps' | 'map' | 'manual';
  addressText?: string;
  checkedAt: number;
}

export type DuplicateResolutionAction = 'skip' | 'update' | 'create_new';

export interface ImportItemRaw {
  category: string;
  name: string;
  description?: string;
  price: string | number;
  oldPrice?: string | number;
  sku?: string;
  images?: string | string[];
  available?: string | boolean | number;
  weightOptions?: string | string[];
  weightPrices?: unknown;
}

export interface ParsedImportItem {
  rowNumber: number;
  raw: ImportItemRaw;
  name: string;
  slug: string;
  categoryName: string;
  categorySlug: string;
  categoryId: string;
  isNewCategory: boolean;
  description: string;
  price: number;
  oldPrice?: number;
  sku?: string;
  images: string[];
  available: boolean;
  weightOptions?: string[];
  weightPrices?: WeightPriceOption[];
  featured: boolean;
  bestseller: boolean;
  displayOrder: number;
  status: 'valid_new' | 'duplicate' | 'invalid';
  errors: string[];
  warnings: string[];
  duplicateMatchId?: string;
  duplicateMatchName?: string;
  duplicateMatchType?: 'sku' | 'name_category';
  duplicateAction: DuplicateResolutionAction;
  selected: boolean;
  hasMissingImage?: boolean;
  needsImageReview?: boolean;
}

export interface ImportHistoryRecord {
  id: string;
  importedAt: string;
  fileName: string;
  fileFormat: string;
  totalItems: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  categoriesCreatedCount: number;
  errors: string[];
}

export interface MenuImportPayload {
  fileName: string;
  fileFormat: 'csv' | 'json';
  categoriesToCreate: Category[];
  productsToCreate: Product[];
  productsToUpdate: Product[];
  skippedCount: number;
}

export interface MenuImportResponse {
  ok: boolean;
  summary: ImportHistoryRecord;
}
