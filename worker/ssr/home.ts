/// <reference types="@cloudflare/workers-types" />
/** SSR for the homepage and the (noindex) cart page. */

import { HOME_TITLE, normalizeHomepageConfig, normalizeStoreSeoSettings } from '../../src/utils/localSeo';
import { INITIAL_DELIVERY_SETTINGS, INITIAL_HOMEPAGE_CONFIG, INITIAL_SETTINGS } from '../../src/data/initialData';
import { withGoogleRating } from '../../src/utils/googleRating';
import { getLocalFaqs } from '../../src/utils/localFaqs';
import { getLowestPrice } from '../../src/utils/productPricing';
import { HERO_IMAGE_SIZES, getHeroSlides } from '../../src/data/heroSlides';
import { getResponsiveSrcSet } from '../../src/utils/imageUrls';
import type { Category, Product } from '../../src/types';
import { currentGoogleRating } from '../google-rating';
import { categoryFromRow, productFromRow, setting } from '../store';
import { type SsrContext, escapeHtml, htmlResponse, injectSsrMeta } from './html';

/** Homepage: LocalBusiness/WebSite JSON-LD plus crawlable featured content. */
export async function renderHomePage(ctx: SsrContext): Promise<Response> {
  const { assetRes, env, url, publicOrigin } = ctx;
  let { html } = ctx;
  let storeSettings = INITIAL_SETTINGS;
  let homepageConfig = INITIAL_HOMEPAGE_CONFIG;
  let deliverySettings = INITIAL_DELIVERY_SETTINGS;
  let categories: Category[] = [];
  let popularProducts: Product[] = [];
  try {
    const [savedStoreSettings, savedHomepageConfig, savedDelivery, categoryRows, productRows] = await Promise.all([
      setting(env, 'store', INITIAL_SETTINGS),
      setting(env, 'homepage', INITIAL_HOMEPAGE_CONFIG),
      setting(env, 'delivery', INITIAL_DELIVERY_SETTINGS),
      env.DB.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY display_order ASC, name ASC').all<Record<string, unknown>>(),
      env.DB.prepare('SELECT * FROM products WHERE available = 1 ORDER BY featured DESC, bestseller DESC, display_order ASC, name ASC LIMIT 12').all<Record<string, unknown>>(),
    ]);
    storeSettings = normalizeStoreSeoSettings(savedStoreSettings);
    homepageConfig = normalizeHomepageConfig(savedHomepageConfig);
    deliverySettings = savedDelivery;
    categories = categoryRows.results.map(categoryFromRow);
    popularProducts = productRows.results.map(productFromRow);
  } catch (err) {
    console.warn('SSR homepage metadata lookup failed; using initial store metadata.', err);
  }
  storeSettings = { ...storeSettings, metaDescription: withGoogleRating(storeSettings.metaDescription, await currentGoogleRating(env)) };
  const canonical = `${publicOrigin}/`;
  // FAQ text is rendered for readers and AI search, but not marked up as FAQPage:
  // Google limits FAQ rich results to authoritative health/government sites.
  const faqs = getLocalFaqs(deliverySettings);
  const homeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${publicOrigin}/`,
        name: storeSettings.websiteTitle || HOME_TITLE,
        description: storeSettings.metaDescription,
        url: `${publicOrigin}/`,
        about: { '@id': `${publicOrigin}/#localbusiness` },
        isPartOf: { '@id': `${publicOrigin}/#website` },
        inLanguage: 'en-IN',
      },
      ...(popularProducts.length
        ? [{
            '@type': 'ItemList',
            name: 'Popular at Bakes N Blooms',
            itemListElement: popularProducts.map((product, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: `${publicOrigin}/product/${encodeURIComponent(product.slug)}`,
              name: product.name,
            })),
          }]
        : []),
    ],
  };
  const categoryLinksHtml = categories
    .map((category) => `<li><a href="/category/${encodeURIComponent(category.slug)}" class="underline">${escapeHtml(category.name)} in Jagat Farm, Greater Noida</a></li>`)
    .join('');
  const productLinksHtml = popularProducts
    .map((product) => {
      const price = getLowestPrice(product).price;
      return `<li><a href="/product/${encodeURIComponent(product.slug)}" class="underline">${escapeHtml(product.name)}</a>${Number.isFinite(price) && price > 0 ? ` <span>from ₹${price}</span>` : ''}</li>`;
    })
    .join('');
  const faqHtml = faqs
    .map((faq) => `<div class="mt-4"><h3 class="font-semibold">${escapeHtml(faq.question)}</h3><p class="mt-1">${escapeHtml(faq.answer)}</p></div>`)
    .join('');

  const homeBodyHtml = `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
    <header class="mb-10 text-center max-w-3xl mx-auto">
      <p class="inline-block px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#b83a52] bg-white rounded-full border border-[#F2B8BF] shadow-xs mb-4">
        Bakes N Blooms • Jagat Farm, Greater Noida
      </p>
      <h1 class="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#2E1A16] tracking-tight leading-tight">
        ${escapeHtml(homepageConfig.heroTitle)}
      </h1>
      <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed max-w-2xl mx-auto">
        ${escapeHtml(homepageConfig.heroSubtitle)} ${escapeHtml(storeSettings.businessName)} is located at ${escapeHtml(storeSettings.address)}. Contact the store to confirm product availability and delivery details.
      </p>
      <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
        <a href="/shop" class="inline-flex items-center px-6 py-3 rounded-full bg-[#2E1A16] text-white text-xs font-semibold tracking-wider hover:bg-[#1f1310] transition-colors">
          Browse current catalogue
        </a>
        <a href="/category/cakes" class="inline-flex items-center px-5 py-3 rounded-full bg-white border border-[#E7DACB] text-[#2E1A16] text-xs font-semibold hover:border-[#B83A52] transition-colors">
          Browse Cakes
        </a>
        <a href="/category/flowers" class="inline-flex items-center px-5 py-3 rounded-full bg-white border border-[#E7DACB] text-[#2E1A16] text-xs font-semibold hover:border-[#B83A52] transition-colors">
          Flowers &amp; Bouquets
        </a>
        <a href="/category/gifts" class="inline-flex items-center px-5 py-3 rounded-full bg-white border border-[#E7DACB] text-[#2E1A16] text-xs font-semibold hover:border-[#B83A52] transition-colors">
          Gifts &amp; Hampers
        </a>
        <a href="/contact" class="inline-flex items-center px-5 py-3 rounded-full bg-white border border-[#E7DACB] text-[#2E1A16] text-xs font-semibold hover:border-[#B83A52] transition-colors">
          Address &amp; Contact
        </a>
      </div>
      <p class="mt-5 text-xs text-[#6E5A52]">Opening hours: ${escapeHtml(storeSettings.openingHours)}</p>
      <p class="mt-2 text-xs text-[#6E5A52]">Call <a href="tel:${escapeHtml(storeSettings.phone.replace(/[^0-9+]/g, ''))}" class="underline">${escapeHtml(storeSettings.phone)}</a></p>
      <nav class="mt-6 flex flex-wrap justify-center gap-4 text-xs" aria-label="About and policies">
        <a href="/about" class="underline">About Bakes N Blooms</a>
        <a href="/contact" class="underline">Contact</a>
        <a href="/terms-and-conditions" class="underline">Terms and conditions</a>
      </nav>
    </header>
    ${categoryLinksHtml ? `<section class="mx-auto max-w-3xl text-sm text-[#2E1A16]"><h2 class="font-serif text-2xl">Shop by category</h2><ul class="mt-3 space-y-1">${categoryLinksHtml}</ul></section>` : ''}
    ${productLinksHtml ? `<section class="mx-auto mt-8 max-w-3xl text-sm text-[#2E1A16]"><h2 class="font-serif text-2xl">Popular cakes, flowers and gifts</h2><ul class="mt-3 space-y-1">${productLinksHtml}</ul></section>` : ''}
    <section class="mx-auto mt-8 max-w-3xl text-sm text-[#2E1A16]">
      <h2 class="font-serif text-2xl">Visit Bakes N Blooms in Jagat Farm, Greater Noida</h2>
      <p class="mt-2 text-[#6E5A52]">${escapeHtml(storeSettings.businessName)}, ${escapeHtml(storeSettings.address)}. On Google Maps the shop appears as Fnp flowers bakery and Gifts Hampers bakes and blooms. ${deliverySettings.enabled ? `Delivery is checked for addresses within ${deliverySettings.radiusKm} km of the store, covering Greater Noida, Gamma 1, Beta 1, Jagat Farm, Noida and parts of Delhi NCR.` : 'Contact the store to ask about delivery.'}</p>
    </section>
    <section class="mx-auto mt-8 max-w-3xl text-sm text-[#2E1A16]"><h2 class="font-serif text-2xl">Frequently asked questions</h2>${faqHtml}</section>

  </main>`;

  const heroImage = getHeroSlides(homepageConfig.heroImage)[0].src;
  html = injectSsrMeta(html, {
    title: storeSettings.websiteTitle,
    description: storeSettings.metaDescription,
    canonical,
    schema: homeSchema,
    bodyHtml: homeBodyHtml,
    preloadImage: { href: heroImage, srcset: getResponsiveSrcSet(heroImage), sizes: HERO_IMAGE_SIZES },
  });
  return htmlResponse(assetRes, html, assetRes.status, assetRes.statusText, url);
}

/** Cart page: noindex shell. */
export async function renderCartPage(ctx: SsrContext): Promise<Response> {
  const { assetRes, url, publicOrigin } = ctx;
  let { html } = ctx;
  const canonical = `${publicOrigin}/cart`;
  html = injectSsrMeta(html, {
    title: 'Your Cart | Bakes N Blooms Jagat Farm, Greater Noida',
    description: 'Review your selected items before contacting Bakes N Blooms to confirm your order.',
    canonical,
    robots: 'noindex,nofollow',
  });
  return htmlResponse(assetRes, html, assetRes.status, assetRes.statusText, url);
}
