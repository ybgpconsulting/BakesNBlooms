/// <reference types="@cloudflare/workers-types" />
/** Input validation for admin and public API payloads, plus upload type detection. */

import { isValidRating } from '../src/utils/googleRating';
import type { BusinessLink, BusinessLinkIcon, Category, DeliverySettings, HomepageConfig, Product, StoreSettings, WeightPriceOption } from '../src/types';
import { mediaKeyFromPath } from './http';
import { type JsonObject, MEDIA_KEY_PATTERN } from './config';

export function asBoolean(value: unknown): boolean {
  return value === true || value === 1;
}

export function isRecord(value: unknown): value is JsonObject { return typeof value === 'object' && value !== null && !Array.isArray(value); }
export function hasOnlyKeys(value: JsonObject, keys: string[]): boolean { return Object.keys(value).every((key) => keys.includes(key)); }
export function text(value: unknown, max: number, required = true): string | undefined { return typeof value === 'string' && value.trim().length <= max && (!required || value.trim().length > 0) ? value.trim() : undefined; }
export function numberValue(value: unknown, min: number, max: number): number | undefined { return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : undefined; }
export function booleanValue(value: unknown): boolean | undefined { return typeof value === 'boolean' ? value : undefined; }
export function urlValue(value: unknown, required = false): string | undefined { if (typeof value !== 'string' || value.length > 2048 || (!required && value === '')) return required ? undefined : ''; try { const parsed = new URL(value); return ['http:', 'https:'].includes(parsed.protocol) ? value : undefined; } catch { return undefined; } }
export function stringArray(value: unknown, maxItems: number, maxLength: number): string[] | undefined { return Array.isArray(value) && value.length <= maxItems && value.every((item) => typeof item === 'string' && item.length <= maxLength) ? value : undefined; }
export function validDate(value: unknown): boolean { return typeof value === 'string' && !Number.isNaN(Date.parse(value)); }
export function imageReference(value: unknown): string | undefined { if (typeof value !== 'string' || value.length > 2048) return undefined; if (value.startsWith('/media/')) return mediaKeyFromPath(value.slice(7)) ? value : undefined; return urlValue(value, true); }

export function validateWeightPrices(val: unknown): WeightPriceOption[] | undefined {
  if (!Array.isArray(val) || val.length === 0 || val.length > 20) return undefined;
  const list: WeightPriceOption[] = [];
  for (const item of val) {
    if (!isRecord(item)) return undefined;
    const w = text(item.weight, 80);
    const p = numberValue(item.price, 0, 10000000);
    const op = item.oldPrice == null ? undefined : numberValue(item.oldPrice, 0, 10000000);
    if (!w || p === undefined || (item.oldPrice != null && op === undefined)) return undefined;
    list.push({ weight: w, price: p, oldPrice: op });
  }
  return list;
}

export function validateProduct(value: unknown): Product | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ['id', 'name', 'slug', 'description', 'price', 'oldPrice', 'sku', 'categoryId', 'categoryName', 'categorySlug', 'images', 'featured', 'bestseller', 'available', 'displayOrder', 'weightOptions', 'weightPrices', 'selectedWeight', 'allowFlavourSelection', 'allowCustomMessage', 'customMessagePlaceholder', 'createdAt', 'updatedAt'])) return null;
  const item = value;
  const id = text(item.id, 120); const name = text(item.name, 160); const slug = text(item.slug, 160); const description = text(item.description, 5000, false); const categoryId = text(item.categoryId, 120); const images = stringArray(item.images, 20, 2048);
  const price = numberValue(item.price, 0, 10000000); const oldPrice = item.oldPrice == null ? undefined : numberValue(item.oldPrice, 0, 10000000);
  const featured = booleanValue(item.featured); const bestseller = booleanValue(item.bestseller); const available = booleanValue(item.available); const displayOrder = numberValue(item.displayOrder, 0, 1000000);
  if (!id || !name || !slug || description === undefined || !categoryId || !images || images.some((image) => !imageReference(image)) || price === undefined || (item.oldPrice != null && oldPrice === undefined) || featured === undefined || bestseller === undefined || available === undefined || displayOrder === undefined || !validDate(item.createdAt) || !validDate(item.updatedAt)) return null;
  const sku = item.sku == null ? undefined : text(item.sku, 120, false);
  const categoryName = item.categoryName == null ? undefined : text(item.categoryName, 160, false); const categorySlug = item.categorySlug == null ? undefined : text(item.categorySlug, 160, false);
  const weightOptions = item.weightOptions == null ? undefined : stringArray(item.weightOptions, 20, 80);
  const weightPrices = item.weightPrices == null ? undefined : validateWeightPrices(item.weightPrices);
  const selectedWeight = item.selectedWeight == null ? undefined : text(item.selectedWeight, 80, false); const allowFlavourSelection = item.allowFlavourSelection == null ? undefined : booleanValue(item.allowFlavourSelection); const allowCustomMessage = item.allowCustomMessage == null ? undefined : booleanValue(item.allowCustomMessage); const customMessagePlaceholder = item.customMessagePlaceholder == null ? undefined : text(item.customMessagePlaceholder, 300, false);
  if ((item.sku != null && sku === undefined) || (item.categoryName != null && categoryName === undefined) || (item.categorySlug != null && categorySlug === undefined) || (item.weightOptions != null && !weightOptions) || (item.weightPrices != null && !weightPrices) || (item.selectedWeight != null && selectedWeight === undefined) || (item.allowFlavourSelection != null && allowFlavourSelection === undefined) || (item.allowCustomMessage != null && allowCustomMessage === undefined) || (item.customMessagePlaceholder != null && customMessagePlaceholder === undefined)) return null;
  return { id, name, slug, description, price, oldPrice, sku, categoryId, categoryName, categorySlug, images, featured, bestseller, available, displayOrder, weightOptions, weightPrices, selectedWeight, allowFlavourSelection, allowCustomMessage, customMessagePlaceholder, createdAt: String(item.createdAt), updatedAt: String(item.updatedAt) };
}

export function validateCategory(value: unknown): Category | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ['id', 'name', 'slug', 'description', 'image', 'active', 'displayOrder'])) return null;
  const id = text(value.id, 120); const name = text(value.name, 160); const slug = text(value.slug, 160); const description = text(value.description, 2000, false); const image = imageReference(value.image); const active = booleanValue(value.active); const displayOrder = numberValue(value.displayOrder, 0, 1000000);
  return id && name && slug && description !== undefined && image && active !== undefined && displayOrder !== undefined ? { id, name, slug, description, image, active, displayOrder } : null;
}

export const BUSINESS_LINK_ICONS: BusinessLinkIcon[] = ['google', 'googlemaps', 'zomato', 'swiggy', 'whatsapp', 'instagram', 'facebook', 'magicpin', 'phone', 'map', 'website', 'link'];
export function validateBusinessLinks(value: unknown): BusinessLink[] | undefined {
  if (!Array.isArray(value) || value.length > 32) return undefined;
  const ids = new Set<string>();
  const links: BusinessLink[] = [];
  for (const item of value) {
    if (!isRecord(item) || !hasOnlyKeys(item, ['id', 'title', 'subtitle', 'destination', 'icon', 'visible', 'order'])) return undefined;
    const id = text(item.id, 80);
    const title = text(item.title, 80);
    const subtitle = text(item.subtitle, 160, false);
    const destination = text(item.destination, 2048, false);
    const icon = item.icon;
    const visible = booleanValue(item.visible);
    const order = numberValue(item.order, 0, 100000);
    if (
      !id || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id) || ids.has(id)
      || title === undefined || subtitle === undefined || destination === undefined
      || typeof icon !== 'string' || !BUSINESS_LINK_ICONS.includes(icon as BusinessLinkIcon)
      || visible === undefined || order === undefined || !Number.isInteger(order)
    ) return undefined;
    const normalizedDestination = icon === 'phone'
      ? (/^tel:\+?\d{10,15}$/.test(destination) ? destination : destination === '' ? '' : undefined)
      : (destination === '' ? '' : urlValue(destination, true));
    if (normalizedDestination === undefined) return undefined;
    ids.add(id);
    links.push({ id, title, subtitle, destination: normalizedDestination, icon: icon as BusinessLinkIcon, visible, order });
  }
  return links;
}

export const STORE_KEYS = ['googleRating', 'googleReviewCount', 'businessName', 'phone', 'whatsappNumber', 'email', 'address', 'mapsUrl', 'instagramUrl', 'facebookUrl', 'twitterUrl', 'zomatoUrl', 'swiggyUrl', 'magicpinUrl', 'openingHours', 'whatsappMessage', 'websiteTitle', 'metaDescription', 'logo', 'bannerAnnouncement', 'linkCards'];
export function validateStore(value: unknown): StoreSettings | null {
  if (!isRecord(value) || !hasOnlyKeys(value, STORE_KEYS)) return null;
  const linkCards = value.linkCards === undefined ? undefined : validateBusinessLinks(value.linkCards);
  if (value.linkCards !== undefined && linkCards === undefined) return null;
  const { googleRating, googleReviewCount } = value;
  const hasRating = googleRating != null || googleReviewCount != null;
  if (hasRating && !isValidRating(googleRating, googleReviewCount)) return null;
  const strings: Record<string, string | undefined> = {}; for (const key of STORE_KEYS) if (!['linkCards', 'googleRating', 'googleReviewCount'].includes(key)) strings[key] = text(value[key], key === 'whatsappMessage' ? 5000 : 2000, !['zomatoUrl', 'swiggyUrl', 'magicpinUrl', 'logo'].includes(key));
  const urls = ['mapsUrl', 'instagramUrl', 'facebookUrl', 'twitterUrl', 'zomatoUrl', 'swiggyUrl', 'magicpinUrl', 'logo']; if (urls.some((key) => strings[key] && !urlValue(strings[key], key === 'mapsUrl'))) return null;
  if (!strings.businessName || !strings.phone || !strings.whatsappNumber || !/^\d{10,15}$/.test(strings.whatsappNumber.replace(/\D/g, '')) || !strings.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strings.email) || !strings.address || !strings.mapsUrl || !strings.openingHours || !strings.whatsappMessage || !strings.websiteTitle || !strings.metaDescription || !strings.bannerAnnouncement) return null;
  return { ...strings, ...(linkCards ? { linkCards } : {}), ...(hasRating ? { googleRating, googleReviewCount } : {}) } as unknown as StoreSettings;
}

export function validateHomepage(value: unknown): HomepageConfig | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ['heroTitle', 'heroSubtitle', 'heroImage', 'heroCtaText', 'heroCtaLink', 'promoBannerActive', 'promoBannerText', 'whyUsPoints', 'footerNote']) || !Array.isArray(value.whyUsPoints) || value.whyUsPoints.length > 20) return null;
  const strings = ['heroTitle', 'heroSubtitle', 'heroImage', 'heroCtaText', 'heroCtaLink', 'promoBannerText', 'footerNote']; const result: Record<string, unknown> = {}; for (const key of strings) result[key] = text(value[key], key === 'heroSubtitle' ? 2000 : 500);
  const points = value.whyUsPoints.map((point) => isRecord(point) && hasOnlyKeys(point, ['title', 'description', 'icon']) && text(point.title, 200) && text(point.description, 1000) && text(point.icon, 100) ? { title: point.title as string, description: point.description as string, icon: point.icon as string } : null);
  const ctaLink = typeof result.heroCtaLink === 'string' && (result.heroCtaLink.startsWith('/') && !result.heroCtaLink.startsWith('//') || !!urlValue(result.heroCtaLink, true));
  if (strings.some((key) => !result[key]) || !imageReference(result.heroImage) || !ctaLink || booleanValue(value.promoBannerActive) === undefined || points.some((point) => !point)) return null;
  return { ...result, promoBannerActive: value.promoBannerActive, whyUsPoints: points as HomepageConfig['whyUsPoints'] } as HomepageConfig;
}

export function validateDelivery(value: unknown): DeliverySettings | null {
  if (!isRecord(value) || !hasOnlyKeys(value, ['enabled', 'radiusKm', 'storeName', 'storeLatitude', 'storeLongitude', 'deliveryMessage', 'minOrderValue', 'deliveryCharge', 'freeDeliveryThreshold', 'allowedPincodes', 'specialDeliveryAreas'])) return null;
  const enabled = booleanValue(value.enabled); const radiusKm = numberValue(value.radiusKm, 0, 500); const storeName = text(value.storeName, 200); const latitude = numberValue(value.storeLatitude, -90, 90); const longitude = numberValue(value.storeLongitude, -180, 180); const message = text(value.deliveryMessage, 2000); const optionalNumbers = ['minOrderValue', 'deliveryCharge', 'freeDeliveryThreshold'];
  if (enabled === undefined || radiusKm === undefined || !storeName || latitude === undefined || longitude === undefined || !message || optionalNumbers.some((key) => value[key] != null && numberValue(value[key], 0, 10000000) === undefined) || (value.allowedPincodes != null && !stringArray(value.allowedPincodes, 1000, 20)) || (value.specialDeliveryAreas != null && !stringArray(value.specialDeliveryAreas, 1000, 200))) return null;
  return { enabled, radiusKm, storeName, storeLatitude: latitude, storeLongitude: longitude, deliveryMessage: message, minOrderValue: value.minOrderValue as number | undefined, deliveryCharge: value.deliveryCharge as number | undefined, freeDeliveryThreshold: value.freeDeliveryThreshold as number | undefined, allowedPincodes: value.allowedPincodes as string[] | undefined, specialDeliveryAreas: value.specialDeliveryAreas as string[] | undefined };
}

export function mediaKey(value: unknown): string | null { return typeof value === 'string' && value.length <= 180 && MEDIA_KEY_PATTERN.test(value) ? value : null; }

export async function detectImageType(file: File): Promise<'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif' | null> {
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(1, 3) === 'PNG' && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp';
  if (bytes.length >= 12 && ascii(4, 4) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 4))) return 'image/avif';
  return null;
}

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  try { return raw ? JSON.parse(String(raw)) as T : fallback; } catch { return fallback; }
}
