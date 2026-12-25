import { INITIAL_CATEGORIES, INITIAL_DELIVERY_SETTINGS, INITIAL_HOMEPAGE_CONFIG, INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../data/initialData';
import {
  Category,
  DeliverySettings,
  HomepageConfig,
  ImportHistoryRecord,
  MenuImportPayload,
  MenuImportResponse,
  Product,
  AdminOrder,
  StoreSettings,
} from '../types';
import { normalizeWhatsAppNumber } from '../utils/urls';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const LS_KEYS = { products: 'bnb_products_v1', categories: 'bnb_categories_v1', settings: 'bnb_settings_v1', homepage: 'bnb_homepage_v1', delivery: 'bnb_delivery_settings_v1' };

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/api/${path}`, { ...options, credentials: 'include', headers: { 'content-type': 'application/json', ...options?.headers } });
  if (!response.ok) { const payload = await response.json().catch(() => null) as { error?: string } | null; throw new Error(payload?.error || `Request failed (${response.status})`); }
  return response.json() as Promise<T>;
}

function normalizeStoreSettings(settings: StoreSettings): StoreSettings {
  const whatsappNumber = normalizeWhatsAppNumber(settings.whatsappNumber);
  return {
    ...settings,
    whatsappNumber,
  };
}
/** Like readLocal, but an empty or malformed cached list falls back to the built-in catalogue. */
function readLocalList<T>(key: string, fallback: T[]): T[] { const cached = readLocal<unknown>(key, null); return Array.isArray(cached) && cached.length > 0 ? cached as T[] : fallback; }
function writeLocalSafe(key: string, value: unknown): void { try { writeLocal(key, value); } catch { /* storage full or blocked: the cache is optional */ } }
function readLocal<T>(key: string, fallback: T): T { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } }
function writeLocal(key: string, value: unknown): void { localStorage.setItem(key, JSON.stringify(value)); }
function normalizeProduct(product: Product): Product { const legacy = product as Product & { flavorOptions?: string[]; selectedFlavor?: string }; const { flavorOptions: _flavorOptions, selectedFlavor: _selectedFlavor, ...normalized } = legacy; return normalized; }

export async function fetchProductsWithStatus(): Promise<{ products: Product[]; usedFallback: boolean }> {
  try {
    const products = (await request<Product[]>('products')).map(normalizeProduct);
    // Keep a copy so a later API outage still shows the real catalogue, not the 10 seed products.
    if (products.length > 0) writeLocalSafe(LS_KEYS.products, products);
    return { products, usedFallback: false };
  } catch {
    return {
      products: readLocalList(LS_KEYS.products, INITIAL_PRODUCTS).map(normalizeProduct),
      usedFallback: true,
    };
  }
}
export async function fetchProducts(): Promise<Product[]> {
  return (await fetchProductsWithStatus()).products;
}
export async function fetchProductBySlug(slug: string): Promise<Product | null> { try { return await request<Product>(`products/${encodeURIComponent(slug)}`); } catch { return (await fetchProducts()).find((product) => product.slug === slug) || null; } }
export async function saveProduct(product: Product): Promise<void> { await request('products', { method: 'PUT', body: JSON.stringify(product) }); }
export async function removeProduct(id: string): Promise<void> { await request(`products/${encodeURIComponent(id)}`, { method: 'DELETE' }); }

export async function fetchCategories(): Promise<Category[]> { try { const categories = await request<Category[]>('categories'); if (categories.length > 0) writeLocalSafe(LS_KEYS.categories, categories); return categories; } catch { return readLocalList(LS_KEYS.categories, INITIAL_CATEGORIES); } }
export async function saveCategory(category: Category): Promise<void> { await request('categories', { method: 'PUT', body: JSON.stringify(category) }); }
export async function removeCategory(id: string): Promise<void> { await request(`categories/${encodeURIComponent(id)}`, { method: 'DELETE' }); }

export async function fetchStoreSettings(): Promise<StoreSettings> { try { const settings = await request<StoreSettings>('settings/store'); writeLocal(LS_KEYS.settings, settings); return normalizeStoreSettings(settings); } catch { return normalizeStoreSettings(readLocal(LS_KEYS.settings, INITIAL_SETTINGS)); } }
export async function saveStoreSettings(settings: StoreSettings): Promise<void> { await request('settings/store', { method: 'PUT', body: JSON.stringify(settings) }); writeLocal(LS_KEYS.settings, settings); }
export async function fetchHomepageConfig(): Promise<HomepageConfig> { try { const config = await request<HomepageConfig>('homepage/config'); writeLocal(LS_KEYS.homepage, config); return config; } catch { return readLocal(LS_KEYS.homepage, INITIAL_HOMEPAGE_CONFIG); } }
export async function saveHomepageConfig(config: HomepageConfig): Promise<void> { await request('homepage/config', { method: 'PUT', body: JSON.stringify(config) }); writeLocal(LS_KEYS.homepage, config); }
export async function fetchDeliverySettings(): Promise<DeliverySettings> { try { const settings = await request<DeliverySettings>('settings/delivery'); writeLocal(LS_KEYS.delivery, settings); return settings; } catch { return readLocal(LS_KEYS.delivery, INITIAL_DELIVERY_SETTINGS); } }
export async function saveDeliverySettings(settings: DeliverySettings): Promise<void> { await request('settings/delivery', { method: 'PUT', body: JSON.stringify(settings) }); writeLocal(LS_KEYS.delivery, settings); }

export interface CheckoutRecord {
  orderKey: string;
  pincode?: string;
  items: { productId: string; quantity: number; weight?: string; flavour?: string }[];
}

/**
 * Records a checkout in the background. Uses keepalive so the request survives the page opening WhatsApp,
 * and never throws: a failed record must not stop the customer from ordering.
 */
export function recordCheckout(record: CheckoutRecord): void {
  try {
    void fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      keepalive: true,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(record),
    }).catch(() => undefined);
  } catch {
    // Older browsers without keepalive support: ignore.
  }
}

/** The admin queues return at most this many rows per request (ADMIN_PAGE_SIZE in worker/http.ts). */
export const ADMIN_PAGE_SIZE = 200;

export async function fetchAdminOrders(status?: AdminOrder['status'], offset = 0): Promise<AdminOrder[]> {
  const params = new URLSearchParams({ ...(status ? { status } : {}), ...(offset ? { offset: String(offset) } : {}) });
  return request<AdminOrder[]>(params.size ? `admin/orders?${params}` : 'admin/orders');
}

export async function updateOrderStatus(id: string, status: AdminOrder['status']): Promise<AdminOrder> {
  return request<AdminOrder>('admin/orders/status', { method: 'PUT', body: JSON.stringify({ id, status }) });
}

/** Throws when the server rejects the import, so the admin never sees "imported" for rows that were not saved. */
export async function executeMenuImport(payload: MenuImportPayload): Promise<MenuImportResponse> {
  return request<MenuImportResponse>('admin/menu-import', { method: 'POST', body: JSON.stringify(payload) });
}

export async function fetchMenuImportHistory(): Promise<ImportHistoryRecord[]> {
  try {
    return await request<ImportHistoryRecord[]>('admin/menu-import/history');
  } catch {
    return readLocal<ImportHistoryRecord[]>('bnb_import_history_v1', []);
  }
}

export interface AdminPrivacyRequest {
  id: string;
  requestType: string;
  customerName: string;
  contactInfo: string;
  details: string;
  status: 'pending' | 'in_review' | 'completed' | 'rejected';
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminUnsubscribe {
  id: string;
  contactValue: string;
  channel: string;
  reason: string;
  createdAt: string;
  handledAt: string | null;
}

export async function fetchPrivacyRequests(offset = 0): Promise<AdminPrivacyRequest[]> {
  return request<AdminPrivacyRequest[]>(offset ? `admin/privacy-requests?offset=${offset}` : 'admin/privacy-requests');
}

export async function updatePrivacyRequestStatus(id: string, status: AdminPrivacyRequest['status']): Promise<{ id: string; status: string; resolvedAt: string | null }> {
  return request('admin/privacy-requests/status', { method: 'PUT', body: JSON.stringify({ id, status }) });
}

export async function fetchUnsubscribes(offset = 0): Promise<AdminUnsubscribe[]> {
  return request<AdminUnsubscribe[]>(offset ? `admin/unsubscribes?offset=${offset}` : 'admin/unsubscribes');
}

export async function markUnsubscribeHandled(id: string, handled: boolean): Promise<{ id: string; handledAt: string | null }> {
  return request('admin/unsubscribes/handled', { method: 'PUT', body: JSON.stringify({ id, handled }) });
}


export interface GoogleRatingStatus {
  connected: boolean;
  source: 'google' | 'saved';
  rating: number;
  count: number;
  fetchedAt?: string;
  error?: string;
}

export async function fetchGoogleRatingStatus(): Promise<GoogleRatingStatus> {
  return request<GoogleRatingStatus>('admin/google-rating');
}

export async function syncGoogleRatingNow(): Promise<GoogleRatingStatus> {
  return request<GoogleRatingStatus>('admin/google-rating/sync', { method: 'POST', body: '{}' });
}
