/// <reference types="@cloudflare/workers-types" />
/** SSR for /product/:slug: product meta, Product JSON-LD and crawlable detail markup. */

import { getLowestPrice, getLowestWeightOption, getWeightPrice } from '../../src/utils/productPricing';
import { getProductMetaDescription, isIndexableProduct } from '../../src/utils/seo';
import type { Product } from '../../src/types';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../../src/data/initialData';
import { normalizeWhatsAppNumber } from '../../src/utils/urls';
import { decodeURIComponentSafe } from '../http';
import { publicAssetUrl } from '../feeds';
import { productFromRow, setting } from '../store';
import { type SsrContext, escapeHtml, htmlResponse, injectSsrMeta } from './html';
import { PRODUCT_HERO_IMAGE_SIZES, getResponsiveSrcSet, getSizedImageSrc } from '../../src/utils/imageUrls';

/** Returns null when the path is not a known product, so the caller can fall through. */
export async function renderProductPage(ctx: SsrContext): Promise<Response | null> {
  const { assetRes, env, url, pathname, publicOrigin } = ctx;
  let { html } = ctx;
  const slug = decodeURIComponentSafe(pathname.replace(/^\/product\//, ''));
  // Either a raw D1 row (has images_json) or a seeded catalogue product.
  let product: Record<string, unknown> | Product | null | undefined = null;
  if (slug !== null) {
    try {
      product = await env.DB.prepare('SELECT * FROM products WHERE slug = ? OR id = ?').bind(slug, slug).first<Record<string, unknown>>();
    } catch (err) {
      console.error('SSR product lookup failed.', err);
      const unavailableHtml = injectSsrMeta(html, {
        title: 'Product availability could not be checked | Bakes N Blooms',
        description: 'The current product catalogue is temporarily unavailable. Please try again later.',
        robots: 'noindex,nofollow',
        bodyHtml: `<main><h1>Product availability could not be checked</h1><p>The current catalogue is temporarily unavailable. Please try again later.</p></main>`,
      });
      return htmlResponse(assetRes, unavailableHtml, 503, 'Service Unavailable', url);
    }
  }
  if (!product && slug !== null) {
    const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM products').first<{ total: number }>();
    const initialized = await env.DB.prepare('SELECT `key` FROM settings LIMIT 1').first();
    if (Number(count?.total) === 0 && !initialized) {
      product = INITIAL_PRODUCTS.find((p) => p.slug === slug || p.id === slug);
    }
  }

  if (product && slug !== null) {
    const productData: Product = Object.prototype.hasOwnProperty.call(product, 'images_json')
      ? productFromRow(product as Record<string, unknown>)
      : (product as Product);
    const images = productData.images.filter((image) => typeof image === 'string' && image.trim());
    const primaryImage = images[0];
    const fullImageUrl = primaryImage ? publicAssetUrl(primaryImage, publicOrigin) : undefined;
    const heroSrcSet = fullImageUrl ? getResponsiveSrcSet(fullImageUrl) : undefined;
    const productUrl = `${publicOrigin}/product/${encodeURIComponent(productData.slug || slug)}`;
    const categorySlug = productData.categorySlug;
    const title = `${productData.name} | Bakes N Blooms, Jagat Farm, Greater Noida`;
    const description = getProductMetaDescription(productData);
    const requestedWeight = url.searchParams.get('weight')?.trim();
    const selectedVariant = requestedWeight
      ? productData.weightPrices?.find((variant) => variant.weight.toLowerCase().trim() === requestedWeight.toLowerCase())
      : undefined;
    const currentPricing = selectedVariant
      ? getWeightPrice(productData, selectedVariant.weight)
      : getLowestPrice(productData);
    const defaultWeight = getLowestWeightOption(productData);
    const offerUrl = selectedVariant && productData.weightPrices && productData.weightPrices.length > 1
      ? `${productUrl}?weight=${encodeURIComponent(selectedVariant.weight)}`
      : productUrl;

    const productSchema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          url: productUrl,
          name: productData.name,
          ...(images.length > 0 ? { image: images.map((image) => publicAssetUrl(image, publicOrigin)) } : {}),
          description: productData.description,
          ...(productData.sku || productData.id ? { sku: productData.sku || productData.id } : {}),
          brand: { '@type': 'Brand', name: 'Bakes N Blooms' },
          itemCondition: 'https://schema.org/NewCondition',
          offers: {
            '@type': 'Offer',
            url: offerUrl,
            priceCurrency: 'INR',
            price: currentPricing.price,
            availability: productData.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            seller: {
              '@type': 'Organization',
              '@id': `${publicOrigin}/#localbusiness`,
              name: 'Bakes N Blooms',
              url: `${publicOrigin}/`,
            },
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${publicOrigin}/` },
            { '@type': 'ListItem', position: 2, name: 'Shop', item: `${publicOrigin}/shop` },
            ...(productData.categorySlug
              ? [{ '@type': 'ListItem', position: 3, name: productData.categoryName || 'Category', item: `${publicOrigin}/category/${encodeURIComponent(productData.categorySlug)}` }]
              : []),
            { '@type': 'ListItem', position: productData.categorySlug ? 4 : 3, name: productData.name, item: productUrl },
          ],
        },
      ],
    };

    const store = await setting(env, 'store', INITIAL_SETTINGS).catch(() => INITIAL_SETTINGS);
    const productBodyHtml = `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
        <a href="/" class="hover:underline">Home</a> &gt; <a href="/shop" class="hover:underline">Shop</a> &gt; ${categorySlug ? `<a href="/category/${encodeURIComponent(categorySlug)}" class="hover:underline">${escapeHtml(productData.categoryName || 'Category')}</a> &gt; ` : ''}<span class="font-semibold text-[#2E1A16]">${escapeHtml(productData.name)}</span>
      </nav>
      <div class="bg-white rounded-3xl p-6 sm:p-10 border border-[#E7DACB] max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-xs">
        <div class="md:col-span-6">
          ${fullImageUrl ? `<img src="${escapeHtml(getSizedImageSrc(fullImageUrl, 720))}"${heroSrcSet ? ` srcset="${escapeHtml(heroSrcSet)}" sizes="${PRODUCT_HERO_IMAGE_SIZES}"` : ''} fetchpriority="high" alt="${escapeHtml(productData.name)} - Bakes N Blooms Jagat Farm Greater Noida" width="600" height="600" class="w-full rounded-2xl object-cover aspect-square" />` : '<p>Product image not available.</p>'}
        </div>
        <div class="md:col-span-6 space-y-4">
          <span class="text-xs uppercase tracking-wider text-[#B83A52] font-bold">${escapeHtml(productData.categoryName || 'Catalogue')}</span>
          <p class="text-sm font-semibold ${productData.available ? 'text-[#b83a52]' : 'text-[#6E5A52]'}">${productData.available ? 'Available to order' : 'Currently unavailable'}</p>
          <h1 class="font-serif text-3xl sm:text-4xl font-normal text-[#2E1A16] tracking-tight">${escapeHtml(productData.name)}</h1>
          ${defaultWeight ? `<p class="text-sm text-[#6E5A52]">Selected size: ${escapeHtml(defaultWeight)}</p>` : ''}
          <p class="font-serif text-3xl font-bold text-[#2E1A16]">₹${currentPricing.price}</p>
          ${productData.description ? `<p class="text-sm text-[#6E5A52] leading-relaxed">${escapeHtml(productData.description)}</p>` : ''}
          <div class="pt-2 text-xs text-[#b83a52] font-semibold space-y-1">
            <p>✓ Contact our Jagat Farm, Greater Noida store with product questions</p>
            <p>✓ Delivery eligibility is checked for your address</p>
          </div>
          <div class="pt-4">
            ${productData.available ? `<a href="https://wa.me/${escapeHtml(normalizeWhatsAppNumber(store.whatsappNumber))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center px-6 py-3 rounded-full bg-[#25D366] text-[#123923] text-xs font-bold uppercase tracking-wider">Order on WhatsApp (${escapeHtml(store.phone)})</a>` : '<span>Contact the store to ask when this product may be available.</span>'}
          </div>
        </div>
      </div>
    </main>`;

    const indexable = isIndexableProduct(productData);
    const productStructuredData = indexable
      ? productSchema
      : {
          '@context': 'https://schema.org',
          '@graph': [productSchema['@graph'][1]],
        };

    html = injectSsrMeta(html, {
      title,
      description,
      canonical: productUrl,
      image: fullImageUrl,
      imageAlt: `${productData.name} from Bakes N Blooms, Jagat Farm, Greater Noida`,
      type: 'product',
      robots: indexable ? undefined : 'noindex,nofollow',
      schema: productStructuredData,
      bodyHtml: productBodyHtml,
      preloadImage: fullImageUrl
        ? { href: getSizedImageSrc(fullImageUrl, 720), srcset: heroSrcSet, sizes: PRODUCT_HERO_IMAGE_SIZES }
        : undefined,
    });

    return htmlResponse(assetRes, html, assetRes.status, assetRes.statusText, url);
  }
  return null;
}
