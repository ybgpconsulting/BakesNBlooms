/** Homepage hero photos. Shared with the server, which preloads the first one. */
export interface HeroSlide {
  src: string;
  alt: string;
}

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?q=80&w=1600&auto=format&fit=crop`;

/** The stock photo the hero used before the slideshow; treated as "no custom image set". */
const LEGACY_DEFAULT_HERO_IMAGE = unsplash('1578985545062-69928b1d9587');

const HERO_SLIDES: HeroSlide[] = [
  { src: unsplash('1588195538326-c5b1e9f80a1b'), alt: 'White celebration cake with a dark chocolate drip' },
  { src: unsplash('1526047932273-341f2a7631f9'), alt: 'Hands holding a bright bunch of fresh pink and yellow flowers' },
  { src: unsplash('1549465220-1a8b9238cd48'), alt: 'Pink gift box tied with a gold ribbon' },
  { src: unsplash('1606890737304-57a1ca8a5b62'), alt: 'Layered black forest cake topped with cherries' },
];

/** sizes for the hero photo; the server preloads with the same value so the browser reuses the download. */
export const HERO_IMAGE_SIZES = '(min-width: 1344px) 1280px, 100vw';

/** A custom hero image set in the admin is shown first. */
export function getHeroSlides(customImage?: string): HeroSlide[] {
  return customImage && customImage !== LEGACY_DEFAULT_HERO_IMAGE
    ? [{ src: customImage, alt: 'Fresh flowers, celebration cakes and gift hampers from Bakes N Blooms in Greater Noida' }, ...HERO_SLIDES]
    : HERO_SLIDES;
}
