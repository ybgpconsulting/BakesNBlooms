import { Product, WeightPriceOption } from '../types';

export const SHOWROOM_PAGE_SIZE = 100;

export type ShowroomProduct = Pick<
  Product,
  | 'id'
  | 'name'
  | 'description'
  | 'price'
  | 'oldPrice'
  | 'categoryName'
  | 'categorySlug'
  | 'images'
  | 'available'
  | 'weightOptions'
  | 'weightPrices'
>;

export interface ShowroomPrice {
  price: number;
  originalPrice?: number;
  variant?: string;
}

interface ShowroomPage {
  products: ShowroomProduct[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

function validPrice(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function validWeightPrices(product: ShowroomProduct): WeightPriceOption[] {
  return (product.weightPrices || [])
    .filter((variant: WeightPriceOption) => (
      Boolean(variant) &&
      typeof variant.weight === 'string' &&
      variant.weight.trim().length > 0 &&
      validPrice(variant.price)
    ));
}

function showroomPrice(product: ShowroomProduct): ShowroomPrice | null {
  const variants = validWeightPrices(product).sort((a, b) => a.price - b.price);
  const variant = variants[0];
  const price = variant?.price ?? product.price;

  if (!validPrice(price)) return null;

  const variantOriginalPrice = variant?.oldPrice;
  const originalPrice =
    variantOriginalPrice !== undefined && validPrice(variantOriginalPrice)
      ? variantOriginalPrice
      : product.oldPrice;
  return {
    price,
    ...(originalPrice !== undefined && validPrice(originalPrice) && originalPrice > price ? { originalPrice } : {}),
    ...(variant ? { variant: variant.weight } : {}),
  };
}

export function getShowroomPrice(product: ShowroomProduct): ShowroomPrice | null {
  return showroomPrice(product);
}

export function getShowroomVariants(product: ShowroomProduct): ShowroomPrice[] {
  return validWeightPrices(product).map((variant) => ({
    price: variant.price,
    variant: variant.weight,
  }));
}

export function getEligibleShowroomProducts(products: ShowroomProduct[]): ShowroomProduct[] {
  const ids = new Set<string>();
  return products.filter((product) => {
    if (!product.available || !product.id || !product.name.trim() || !showroomPrice(product) || ids.has(product.id)) {
      return false;
    }
    ids.add(product.id);
    return true;
  });
}

export function getNextSlideIndex(
  products: ShowroomProduct[],
  currentIndex: number,
  viewedIds: ReadonlySet<string>
): number {
  if (products.length < 2) return currentIndex < 0 ? 0 : currentIndex;
  for (let offset = 1; offset <= products.length; offset += 1) {
    const index = (Math.max(currentIndex, -1) + offset) % products.length;
    if (!viewedIds.has(products[index].id)) return index;
  }
  return (Math.max(currentIndex, -1) + 1) % products.length;
}

export function getPreviousSlideIndex(products: ShowroomProduct[], currentIndex: number): number {
  if (!products.length) return -1;
  return (Math.max(currentIndex, 0) - 1 + products.length) % products.length;
}

export function preserveCurrentProduct(
  products: ShowroomProduct[],
  currentProductId: string | null
): string | null {
  if (!products.length) return null;
  return products.find((product) => product.id === currentProductId)?.id ?? products[0].id;
}

async function readPage(fetcher: typeof fetch, page: number, signal?: AbortSignal): Promise<ShowroomPage> {
  const response = await fetcher(`/api/showroom/products?page=${page}&pageSize=${SHOWROOM_PAGE_SIZE}`, {
    method: 'GET',
    credentials: 'omit',
    headers: { accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(`Catalogue request failed (${response.status}).`);

  const payload: unknown = await response.json();
  const data = payload as Partial<ShowroomPage> | null;
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(data?.products) ||
    data.page !== page ||
    typeof data.pageSize !== 'number' ||
    !Number.isInteger(data.pageSize) ||
    data.pageSize < 1 ||
    data.pageSize > SHOWROOM_PAGE_SIZE ||
    typeof data.total !== 'number' ||
    !Number.isInteger(data.total) ||
    data.total < 0 ||
    typeof data.hasMore !== 'boolean' ||
    data.products.length > data.pageSize ||
    data.hasMore !== page * data.pageSize < data.total ||
    data.products.some((product) => (
      !product ||
      typeof product.id !== 'string' ||
      typeof product.name !== 'string' ||
      typeof product.description !== 'string' ||
      typeof product.price !== 'number' ||
      typeof product.available !== 'boolean' ||
      !Array.isArray(product.images) ||
      product.images.some((image) => typeof image !== 'string')
    ))
  ) {
    throw new Error('The catalogue response was incomplete.');
  }
  return data as ShowroomPage;
}

function isShowroomProduct(product: unknown): product is ShowroomProduct {
  if (!product || typeof product !== 'object') return false;
  const candidate = product as Partial<ShowroomProduct>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.description === 'string' &&
    typeof candidate.price === 'number' &&
    typeof candidate.available === 'boolean' &&
    Array.isArray(candidate.images) &&
    candidate.images.every((image) => typeof image === 'string')
  );
}

async function readLegacyCatalogue(fetcher: typeof fetch, signal?: AbortSignal): Promise<ShowroomProduct[]> {
  const response = await fetcher('/api/products', {
    method: 'GET',
    credentials: 'omit',
    headers: { accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(`Public catalogue request failed (${response.status}).`);

  const payload: unknown = await response.json();
  if (!Array.isArray(payload) || !payload.every(isShowroomProduct)) {
    throw new Error('The public catalogue response was incomplete.');
  }
  return getEligibleShowroomProducts(payload);
}

export async function fetchShowroomCatalogue(
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<ShowroomProduct[]> {
  try {
    const products: ShowroomProduct[] = [];
    let page = 1;
    let total = Number.POSITIVE_INFINITY;

    while (products.length < total) {
      if (page > Math.ceil(total / SHOWROOM_PAGE_SIZE) + 1) {
        throw new Error('The catalogue pagination returned more pages than expected.');
      }
      const result = await readPage(fetcher, page, signal);
      products.push(...result.products);
      total = result.total;
      if (!result.hasMore) break;
      if (!result.products.length) throw new Error('The catalogue pagination did not advance.');
      page += 1;
    }

    if (products.length !== total) {
      throw new Error('The catalogue response did not include every product.');
    }
    return getEligibleShowroomProducts(products);
  } catch (error) {
    if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error;
    try {
      return await readLegacyCatalogue(fetcher, signal);
    } catch (fallbackError) {
      const primaryMessage = error instanceof Error ? error.message : 'Catalogue request failed.';
      const fallbackMessage = fallbackError instanceof Error
        ? fallbackError.message
        : 'Public catalogue request failed.';
      throw new Error(`${primaryMessage} ${fallbackMessage}`, { cause: fallbackError });
    }
  }
}

export type ShowroomKeyAction = 'next' | 'previous' | 'toggle' | 'controls' | 'exit';

export function getShowroomKeyAction(key: string): ShowroomKeyAction | null {
  if (key === 'ArrowRight') return 'next';
  if (key === 'ArrowLeft') return 'previous';
  if (key === 'Enter' || key === ' ') return 'toggle';
  if (key === 'ArrowUp' || key === 'ArrowDown') return 'controls';
  if (key === 'Escape') return 'exit';
  return null;
}

export interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  webkitRequestFullScreen?: () => Promise<void> | void;
}

export interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export function requestFullscreen(element: FullscreenElement): Promise<void> {
  const request = element.requestFullscreen || element.webkitRequestFullscreen || element.webkitRequestFullScreen;
  if (!request) return Promise.reject(new Error('Fullscreen is not supported by this browser.'));
  return Promise.resolve(request.call(element));
}

export function exitFullscreen(doc: FullscreenDocument): Promise<void> {
  const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
  if (!exit) return Promise.reject(new Error('Fullscreen exit is not supported by this browser.'));
  return Promise.resolve(exit.call(doc));
}

export function isFullscreen(doc: FullscreenDocument): boolean {
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}
