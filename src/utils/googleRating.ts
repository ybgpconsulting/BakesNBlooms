import type { StoreSettings } from '../types';

export interface GoogleRating {
  /** 1.0 to 5.0, one decimal. */
  rating: number;
  count: number;
}

/** Shown until the admin saves other figures or the Google sync supplies them. */
const DEFAULT_RATING: GoogleRating = { rating: 4.7, count: 484 };

export function isValidRating(rating: unknown, count: unknown): boolean {
  return typeof rating === 'number' && rating >= 1 && rating <= 5
    && typeof count === 'number' && Number.isSafeInteger(count) && count > 0 && count <= 10_000_000;
}

/** The figures typed into the admin settings. */
export function savedRating(settings: Pick<StoreSettings, 'googleRating' | 'googleReviewCount'>): GoogleRating {
  return isValidRating(settings.googleRating, settings.googleReviewCount)
    ? { rating: settings.googleRating!, count: settings.googleReviewCount! }
    : DEFAULT_RATING;
}

export function formatReviewCount(count: number): string {
  return count.toLocaleString('en-IN');
}

/** Puts the current figures into text such as "4.7★ rated (484 reviews)", whatever numbers it was saved with. */
export function withGoogleRating(text: string, { rating, count }: GoogleRating): string {
  return text
    .replace(/\b[1-5](?:\.\d)?(?=\s?★)/g, rating.toFixed(1))
    .replace(/\b\d[\d,]*(?=\+?\s(?:Google\s)?review(?:s|ers)\b)/gi, formatReviewCount(count));
}
