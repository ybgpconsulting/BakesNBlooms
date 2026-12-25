const UNSPLASH_IMAGE_PREFIX = 'https://images.unsplash.com/';
const RESPONSIVE_IMAGE_WIDTHS = [320, 480, 800, 1200, 1600];
/** Must match MEDIA_VARIANT_WIDTHS in worker/media.ts; the server ignores any other width. */
export const MEDIA_IMAGE_WIDTHS = [240, 360, 480, 720, 960, 1440] as const;

/** Our own uploads, served by the Worker from R2 (relative or absolute production URL). */
function mediaPath(src: string): string | null {
  const [imageUrl] = src.split('?', 1);
  if (imageUrl.startsWith('/media/')) return imageUrl;
  try {
    const parsed = new URL(imageUrl);
    if (parsed.hostname === 'bakesnblooms.in' && parsed.pathname.startsWith('/media/')) return parsed.pathname;
  } catch {
    return null;
  }
  return null;
}

export function getResponsiveUnsplashSrcSet(src: string): string | undefined {
  const [imageUrl, query = ''] = src.split('?', 2);
  if (!imageUrl.startsWith(UNSPLASH_IMAGE_PREFIX)) return undefined;

  return RESPONSIVE_IMAGE_WIDTHS.map((width) => {
    const params = new URLSearchParams(query);
    params.set('w', String(width));
    params.set('q', '75');
    params.set('auto', 'format');
    params.set('fit', 'crop');
    return `${imageUrl}?${params.toString()} ${width}w`;
  }).join(', ');
}

/** srcset for any image we can resize: Unsplash via its CDN, our uploads via /media/...?w=. */
export function getResponsiveSrcSet(src: string): string | undefined {
  const media = mediaPath(src);
  if (media) return MEDIA_IMAGE_WIDTHS.map((width) => `${media}?w=${width} ${width}w`).join(', ');
  return getResponsiveUnsplashSrcSet(src);
}

/** A single resized URL (fallback src, thumbnails). Unknown hosts are returned unchanged. */
export function getSizedImageSrc(src: string, width: (typeof MEDIA_IMAGE_WIDTHS)[number]): string {
  const media = mediaPath(src);
  return media ? `${media}?w=${width}` : src;
}

/** sizes for the product page hero image; the Worker preloads the same srcset, so keep them in sync. */
export const PRODUCT_HERO_IMAGE_SIZES = '(min-width: 1024px) 56vw, 100vw';


/** sizes for the category page banner photo; also preloaded by the server. */
export const CATEGORY_HERO_IMAGE_SIZES = '(min-width: 1280px) 400px, (min-width: 768px) 33vw, 100vw';
