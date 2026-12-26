import type { Product } from '../types';
import { getLowestPrice } from './productPricing';

export const PRODUCTION_ORIGIN = 'https://bakesnblooms.in';

/** Page title with the shop name, plus the city when it still fits in a Google result (about 60 characters). */
export function getPageTitle(name: string): string {
  const title = `${name} | Bakes N Blooms`;
  const withCity = `${title} Greater Noida`;
  return withCity.length <= 60 ? withCity : title;
}

export function getPublicOrigin(
  location: Pick<Location, 'hostname' | 'origin'> | undefined =
    typeof window !== 'undefined' ? window.location : undefined
): string {
  if (!location || !location.hostname.endsWith('.workers.dev')) return PRODUCTION_ORIGIN;
  try {
    const origin = new URL(location.origin);
    if (origin.protocol === 'https:' && origin.hostname === location.hostname && origin.origin === location.origin) {
      return origin.origin;
    }
  } catch {
    return PRODUCTION_ORIGIN;
  }
  return PRODUCTION_ORIGIN;
}

export function getProductionUrl(
  pathname: string,
  location?: Pick<Location, 'hostname' | 'origin'>
): string {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${getPublicOrigin(location)}${path === '/' ? '/' : path}`;
}

export function replaceProductionOrigin(
  value: string,
  publicOrigin = getPublicOrigin()
): string {
  return value.split(PRODUCTION_ORIGIN).join(publicOrigin);
}

export function getProductMetaDescription(product: Pick<Product, 'name' | 'description'>): string {
  const details = product.description.replace(/\s+/g, ' ').trim();
  const source = details
    ? `${product.name}. ${details}`
    : `${product.name}. View current product details and ask Bakes N Blooms, Jagat Farm, Greater Noida about availability.`;
  return source.length > 160 ? `${source.slice(0, 157).trimEnd()}...` : source;
}

/** A product page needs a name, description, photo and price to be worth indexing; the sitemap uses the same rule. */
export function isIndexableProduct(product: Product): boolean {
  const { price } = getLowestPrice(product);
  return Boolean(
    product.name.trim()
    && product.description.trim()
    && product.images.some((image) => typeof image === 'string' && image.trim())
    && Number.isFinite(price)
    && price > 0
  );
}
