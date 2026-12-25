import type { Category, DeliverySettings, HomepageConfig, Product, StoreSettings } from '../types';
import type { GoogleRating } from '../utils/googleRating';

/** Live store data the server put in the page (worker/ssr/page-data.ts), so the first render needs no API call. */
export interface ServerData {
  settings: StoreSettings;
  delivery: DeliverySettings;
  homepage: HomepageConfig;
  categories: Category[];
  rating: GoogleRating;
  /** Only on pages that show products. */
  products?: Product[];
}

function readServerData(): Partial<ServerData> {
  if (typeof document === 'undefined') return {};
  try {
    const element = document.getElementById('bnb-page-data');
    const parsed: unknown = element?.textContent ? JSON.parse(element.textContent) : null;
    return parsed && typeof parsed === 'object' ? parsed as Partial<ServerData> : {};
  } catch {
    return {};
  }
}

export const serverData: Partial<ServerData> = readServerData();
