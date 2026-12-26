/// <reference types="@cloudflare/workers-types" />
/** Generated public documents: Google Merchant feed, sitemap, llms.txt, ARD manifest and robots.txt. */

import { INITIAL_DELIVERY_SETTINGS, INITIAL_SETTINGS } from '../src/data/initialData';
import type { WeightPriceOption } from '../src/types';
import { asBoolean, safeJsonParse } from './validation';
import { escapeHtml } from './ssr';
import { json } from './http';
import { productFromRow, seedIfEmpty, setting } from './store';
import { isIndexableProduct } from '../src/utils/seo';
import { getLowestPrice } from '../src/utils/productPricing';
import { type Env, PRODUCTION_ORIGIN, workerPublicOrigin } from './config';

export function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function publicAssetUrl(value: string, publicOrigin: string): string {
  if (value.startsWith('/')) return `${publicOrigin}${value}`;
  if (value.startsWith(PRODUCTION_ORIGIN)) {
    return `${publicOrigin}${value.slice(PRODUCTION_ORIGIN.length)}`;
  }
  return value;
}

export function sitemapUrl(
  path: string,
  publicOrigin: string,
  lastmod?: string,
  changefreq = 'weekly',
  priority = '0.8',
  images?: Array<{ loc: string; title?: string }>
): string {
  const lastmodXml = lastmod ? `\n    <lastmod>${xmlEscape(lastmod.slice(0, 10))}</lastmod>` : '';
  const imagesXml = (images || [])
    .filter((img) => img && img.loc)
    .map(
      (img) =>
        `\n    <image:image>\n      <image:loc>${xmlEscape(
          publicAssetUrl(img.loc, publicOrigin)
        )}</image:loc>${img.title ? `\n      <image:title>${xmlEscape(img.title)}</image:title>` : ''}\n    </image:image>`
    )
    .join('');
  return `  <url>\n    <loc>${xmlEscape(`${publicOrigin}${path}`)}</loc>${lastmodXml}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>${imagesXml}\n  </url>`;
}

export function feedXmlEscape(value: string): string {
  const xmlSafe = Array.from(value)
    .filter((character) => {
      const codePoint = character.codePointAt(0)!;
      return codePoint === 0x9 || codePoint === 0xa || codePoint === 0xd
        || (codePoint >= 0x20 && codePoint <= 0xd7ff)
        || (codePoint >= 0xe000 && codePoint <= 0xfffd)
        || (codePoint >= 0x10000 && codePoint <= 0x10ffff);
    })
    .join('');
  return xmlEscape(xmlSafe);
}

export function feedImageUrl(value: string, publicOrigin: string): string | null {
  const image = value.trim();
  if (!image || image.startsWith('//')) return null;
  try {
    const url = image.startsWith('/')
      ? new URL(image, publicOrigin)
      : new URL(image);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.origin === PRODUCTION_ORIGIN) {
      return `${publicOrigin}${url.pathname}${url.search}${url.hash}`;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function feedPrice(value: number): string {
  return `${value.toFixed(2)} INR`;
}

export const GOOGLE_PRODUCT_CATEGORIES: Record<string, string> = {
  cakes: 'Food, Beverages & Tobacco > Food Items > Bakery & Dessert Items > Cakes',
  flowers: 'Home & Garden > Plants > Flowers',
  bouquets: 'Home & Garden > Plants > Flowers',
  plants: 'Home & Garden > Plants',
};

export function feedCategory(categoryName: string, categorySlug?: string): string | undefined {
  const slugKey = categorySlug?.trim().toLowerCase();
  const nameKey = categoryName.trim().toLowerCase();
  return (slugKey ? GOOGLE_PRODUCT_CATEGORIES[slugKey] : undefined)
    || GOOGLE_PRODUCT_CATEGORIES[nameKey];
}

export function feedVariants(raw: unknown): WeightPriceOption[] {
  const parsed = safeJsonParse<unknown>(raw, null);
  if (!Array.isArray(parsed)) return [];

  const seenWeights = new Set<string>();
  const variants: WeightPriceOption[] = [];
  for (const value of parsed) {
    if (!value || typeof value !== 'object') continue;
    const variant = value as Record<string, unknown>;
    const weight = typeof variant.weight === 'string' ? variant.weight.trim() : '';
    const price = variant.price;
    const normalizedWeight = weight.toLowerCase();
    if (!weight || seenWeights.has(normalizedWeight) || typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      continue;
    }
    seenWeights.add(normalizedWeight);
    variants.push({ weight, price });
  }
  return variants;
}

export async function feedItemId(productId: string, variantWeight?: string): Promise<string> {
  const identity = JSON.stringify([productId, variantWeight?.trim().toLowerCase() ?? null]);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity)));
  const hash = Array.from(digest.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `bnb-${hash}`;
}

export function uniqueFeedId(candidate: string, usedIds: Set<string>): string {
  let id = candidate;
  let suffix = 2;
  while (usedIds.has(id)) {
    const suffixText = `-${suffix}`;
    id = `${candidate.slice(0, 50 - suffixText.length)}${suffixText}`;
    suffix += 1;
  }
  usedIds.add(id);
  return id;
}

export async function buildGoogleShoppingFeed(env: Env): Promise<Response> {
  try {
    const publicOrigin = workerPublicOrigin(env);
    const rows = await env.DB.prepare(
      `SELECT p.id, p.name, p.slug, p.description, p.price,
        p.images_json, p.available, p.weight_options_json,
        COALESCE(NULLIF(p.category_name, ''), c.name) AS category_name,
        COALESCE(NULLIF(p.category_slug, ''), c.slug) AS category_slug
       FROM products AS p
       LEFT JOIN categories AS c ON c.id = p.category_id
       ORDER BY p.display_order ASC, p.name ASC`
    ).all<Record<string, unknown>>();
    const usedIds = new Set<string>();
    const items: string[] = [];
    let skippedProducts = 0;

    for (const row of rows.results) {
      const id = typeof row.id === 'string' ? row.id.trim() : '';
      const name = typeof row.name === 'string' ? row.name.trim() : '';
      const slug = typeof row.slug === 'string' ? row.slug.trim() : '';
      const description = typeof row.description === 'string' ? row.description.trim() : '';
      const categoryName = typeof row.category_name === 'string' ? row.category_name.trim() : '';
      const price = row.price;
      const availability = row.available;
      const available = availability === true || availability === 1
        ? true
        : availability === false || availability === 0
          ? false
          : null;
      const rawImages = safeJsonParse<unknown>(row.images_json, []);
      const images = Array.isArray(rawImages)
        ? rawImages
          .filter((image): image is string => typeof image === 'string')
          .map((image) => feedImageUrl(image, publicOrigin))
          .filter((image): image is string => image !== null)
          .filter((image, index, list) => list.indexOf(image) === index)
        : [];
      if (
        !id || !name || !slug || !description || !categoryName
        || typeof price !== 'number' || !Number.isFinite(price) || price <= 0
        || available === null || !images.length
      ) {
        skippedProducts += 1;
        continue;
      }

      const productUrl = `${publicOrigin}/product/${encodeURIComponent(slug)}`;
      const imageXml = [
        `<g:image_link>${feedXmlEscape(images[0])}</g:image_link>`,
        ...images.slice(1).map((image) => `<g:additional_image_link>${feedXmlEscape(image)}</g:additional_image_link>`),
      ];
      const variants = feedVariants(row.weight_options_json);
      const isVariantProduct = variants.length > 1;
      const variantIds = isVariantProduct
        ? await Promise.all(variants.map((variant) => feedItemId(id, variant.weight)))
        : [];
      const entries = isVariantProduct
        ? variants.map((variant, index) => ({
          id: uniqueFeedId(variantIds[index], usedIds),
          title: `${name} - ${variant.weight}`,
          price: variant.price,
          weight: variant.weight,
          itemGroupId: id,
          link: `${productUrl}?weight=${encodeURIComponent(variant.weight)}`,
        }))
        : [{
          id: uniqueFeedId(await feedItemId(id), usedIds),
          title: name,
          price: variants[0]?.price ?? price,
          weight: variants[0]?.weight,
          itemGroupId: undefined,
          link: productUrl,
        }];

      for (const entry of entries) {
        const googleCategory = feedCategory(categoryName, typeof row.category_slug === 'string' ? row.category_slug : undefined);
        items.push(`    <item>
      <g:id>${feedXmlEscape(entry.id)}</g:id>
      <g:title>${feedXmlEscape(entry.title)}</g:title>
      <g:description>${feedXmlEscape(description)}</g:description>
      <g:link>${feedXmlEscape(entry.link)}</g:link>
      ${imageXml.join('\n      ')}
      <g:price>${feedPrice(entry.price)}</g:price>
      <g:availability>${available ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:condition>new</g:condition>
      <g:brand>Bakes N Blooms</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
      ${entry.weight ? `<g:size>${feedXmlEscape(entry.weight)}</g:size>\n      ` : ''}${entry.itemGroupId ? `<g:item_group_id>${feedXmlEscape(entry.itemGroupId)}</g:item_group_id>\n      ` : ''}${googleCategory ? `<g:google_product_category>${feedXmlEscape(googleCategory)}</g:google_product_category>\n      ` : ''}<g:product_type>${feedXmlEscape(categoryName)}</g:product_type>
    </item>`);
      }
    }

    if (skippedProducts) {
      console.warn(`Google Merchant Center feed omitted ${skippedProducts} incomplete or invalid catalogue product(s).`);
    }
    const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Bakes N Blooms Product Feed</title>
    <link>${publicOrigin}/</link>
    <description>Current product catalogue from Bakes N Blooms.</description>
${items.join('\n')}
  </channel>
</rss>
`;
    return new Response(body, {
      headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'no-store' },
    });
  } catch (err) {
    console.error('Google Merchant Center feed generation failed.', err);
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<error>Product feed temporarily unavailable.</error>\n',
      {
        status: 500,
        headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'no-store' },
      }
    );
  }
}

export async function buildSitemap(env: Env, options: { seedIfEmpty?: boolean } = {}): Promise<Response> {
  const publicOrigin = workerPublicOrigin(env);
  if (options.seedIfEmpty !== false) await seedIfEmpty(env);
  const [categories, products, homepageSetting, storeSetting] = await Promise.all([
    env.DB.prepare('SELECT slug, name, image FROM categories WHERE active = 1 ORDER BY display_order ASC, name ASC').all<{ slug: string; name: string; image?: string }>(),
    env.DB.prepare('SELECT * FROM products ORDER BY display_order ASC, name ASC').all<{ slug: string; name: string; images_json?: string; updated_at: string }>(),
    env.DB.prepare('SELECT updated_at FROM settings WHERE `key` = ?').bind('homepage').first<{ updated_at: string }>(),
    env.DB.prepare('SELECT updated_at FROM settings WHERE `key` = ?').bind('store').first<{ updated_at: string }>(),
  ]);
  const listedProducts = products.results.filter((row) => isIndexableProduct(productFromRow(row as Record<string, unknown>)));
  const productLastmod = products.results.map((product) => product.updated_at).filter(Boolean).sort().at(-1);
  // Image sitemaps should list our own photos only; stock placeholders (Unsplash/Pexels) are left out.
  const isOwnImage = (loc: string) => loc.startsWith('/') || loc.startsWith(PRODUCTION_ORIGIN) || loc.startsWith(publicOrigin);
  const homeImage = [{ loc: '/social-share-1200x630.jpg', title: 'Bakes N Blooms, flower, bakery and gift hamper shop in Jagat Farm, Greater Noida' }];
  const urls = [
    sitemapUrl('/', publicOrigin, homepageSetting?.updated_at || storeSetting?.updated_at, 'daily', '1.0', homeImage),
    sitemapUrl('/shop', publicOrigin, productLastmod, 'daily', '0.9'),
    ...categories.results.map((category) => {
      const images = category.image && isOwnImage(category.image) ? [{ loc: category.image, title: `${category.name} Jagat Farm Greater Noida` }] : undefined;
      return sitemapUrl(`/category/${encodeURIComponent(category.slug)}`, publicOrigin, undefined, 'weekly', '0.9', images);
    }),
    ...listedProducts.map((product) => {
      let productImages: Array<{ loc: string; title?: string }> = [];
      try {
        const parsed = JSON.parse(product.images_json || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) {
          productImages = parsed
            .filter((loc: unknown): loc is string => typeof loc === 'string' && isOwnImage(loc))
            .map((loc) => ({ loc, title: `${product.name} - Bakes N Blooms Jagat Farm Greater Noida` }));
        }
      } catch {}
      return sitemapUrl(`/product/${encodeURIComponent(product.slug)}`, publicOrigin, product.updated_at, 'weekly', '0.8', productImages);
    }),
    sitemapUrl('/about', publicOrigin, undefined, 'monthly', '0.7'),
    sitemapUrl('/contact', publicOrigin, undefined, 'monthly', '0.8'),
    sitemapUrl('/links', publicOrigin, undefined, 'monthly', '0.6'),
    sitemapUrl('/shipping-and-delivery', publicOrigin, undefined, 'monthly', '0.6'),
    sitemapUrl('/returns-policy', publicOrigin, undefined, 'monthly', '0.6'),
    sitemapUrl('/terms-and-conditions', publicOrigin, undefined, 'monthly', '0.5'),
    sitemapUrl('/privacy-policy', publicOrigin, undefined, 'monthly', '0.5'),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

export async function buildLlms(env: Env): Promise<Response> {
  const publicOrigin = workerPublicOrigin(env);
  await seedIfEmpty(env);
  const [store, delivery, categories, products] = await Promise.all([
    setting(env, 'store', INITIAL_SETTINGS),
    setting(env, 'delivery', INITIAL_DELIVERY_SETTINGS),
    env.DB.prepare('SELECT slug, name FROM categories WHERE active = 1 ORDER BY display_order ASC, name ASC')
      .all<{ slug: string; name: string }>(),
    env.DB.prepare('SELECT slug, name FROM products WHERE available = 1 ORDER BY display_order ASC, name ASC')
      .all<{ slug: string; name: string }>(),
  ]);
  const cleanText = (value: string | undefined) =>
    // oxlint-disable-next-line no-control-regex -- strip control characters from catalogue text
    (value || '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const markdownLabel = (value: string) =>
    cleanText(value).replace(/([\\`*_{}[\]()#+.!|>])/g, '\\$1');
  const categoryLinks = categories.results
    .map((category) => `- [${markdownLabel(category.name)}](${publicOrigin}/category/${encodeURIComponent(category.slug)})`)
    .join('\n');
  const productLinks = products.results
    .map((product) => `- [${markdownLabel(product.name)}](${publicOrigin}/product/${encodeURIComponent(product.slug)})`)
    .join('\n');
  const deliverySummary = delivery.enabled
    ? `Delivery availability is checked for the customer’s address; the configured service radius is ${delivery.radiusKm} km from the store. Confirm availability, timing, and any applicable charges with the store.`
    : 'Contact the store to ask whether delivery is available for your address.';
  const businessName = cleanText(store.businessName);
  const body = `# ${businessName} — Flowers, bakery and gift hampers in Greater Noida

> ${businessName} is a flower, bakery and gift hamper shop at ${cleanText(store.address)}.

## Business details
- Phone and WhatsApp: ${cleanText(store.phone)}
- Email: ${cleanText(store.email)}
- Opening hours: ${cleanText(store.openingHours)}
- Map: ${store.mapsUrl}

## Ordering and delivery
- Browse the current catalogue online or contact the store to ask about custom options.
- ${deliverySummary}
- Orders are sent to the store for confirmation; product availability and delivery details should be confirmed before payment.

## Key pages
- [Home](${publicOrigin}/)
- [Shop](${publicOrigin}/shop)
- [Links and contact](${publicOrigin}/links)
- [Showroom](${publicOrigin}/showroom)
- [About](${publicOrigin}/about)
- [Contact and directions](${publicOrigin}/contact)
- [Shipping and delivery policy](${publicOrigin}/shipping-and-delivery)
- [Returns policy](${publicOrigin}/returns-policy)
- [Terms and conditions](${publicOrigin}/terms-and-conditions)
- [Privacy policy](${publicOrigin}/privacy-policy)

## Current categories
${categoryLinks || '- Browse the [shop](' + publicOrigin + '/shop) for current products.'}

## Available products
${productLinks || '- Browse the [shop](' + publicOrigin + '/shop) for current availability.'}
`;
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'x-content-type-options': 'nosniff',
    },
  });
}

export async function buildHomeMarkdown(env: Env): Promise<Response> {
  const publicOrigin = workerPublicOrigin(env);
  const [store, categories, products] = await Promise.all([
    setting(env, 'store', INITIAL_SETTINGS),
    env.DB.prepare('SELECT slug, name FROM categories WHERE active = 1 ORDER BY display_order ASC, name ASC')
      .all<{ slug: string; name: string }>(),
    env.DB.prepare(
      'SELECT * FROM products WHERE available = 1 ORDER BY featured DESC, bestseller DESC, display_order ASC, name ASC LIMIT 12'
    ).all<Record<string, unknown>>(),
  ]);
  const clean = (value: string | undefined) =>
    // oxlint-disable-next-line no-control-regex -- remove controls and line breaks from public Markdown
    (value || '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const label = (value: string) => clean(value).replace(/([\\`*_{}[\]()#+.!|>])/g, '\\$1');
  const productLinks = products.results.map((row) => {
    const product = productFromRow(row);
    const price = getLowestPrice(product).price;
    return `- [${label(product.name)}](${publicOrigin}/product/${encodeURIComponent(product.slug)})${Number.isFinite(price) && price > 0 ? ` — from ₹${price}` : ''}`;
  });
  const body = `# ${label(store.businessName)} — flowers, bakery and gift hampers

> ${clean(store.businessName)} is located at ${clean(store.address)}.

## Visit or contact
- Address: ${clean(store.address)}
- Phone: ${clean(store.phone)}
- Email: ${clean(store.email)}
- Opening hours: ${clean(store.openingHours)}
- [Directions](${clean(store.mapsUrl)})

## Shop
- [Browse the current catalogue](${publicOrigin}/shop)
${categories.results.map((category) => `- [${label(category.name)}](${publicOrigin}/category/${encodeURIComponent(category.slug)})`).join('\n')}

## Featured products
${productLinks.join('\n') || `- Browse the [current catalogue](${publicOrigin}/shop) for available products.`}

## More information
- [About Bakes N Blooms](${publicOrigin}/about)
- [Contact](${publicOrigin}/contact)
- [Terms and conditions](${publicOrigin}/terms-and-conditions)
- [Privacy policy](${publicOrigin}/privacy-policy)
- [Delivery information](${publicOrigin}/shipping-and-delivery)
`;
  return new Response(body, {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'cache-control': 'public, max-age=60, stale-while-revalidate=300',
      vary: 'Accept',
      'x-content-type-options': 'nosniff',
      link: `<${publicOrigin}/>; rel="canonical"`,
    },
  });
}

export function buildArdManifest(env: Env): Response {
  const publicOrigin = workerPublicOrigin(env);
  const hostname = new URL(publicOrigin).hostname;
  return json(
    {
      entries: [
        {
          '@context': 'https://agenticresourcediscovery.org/context/v1',
          identifier: `urn:air:${hostname}:catalog:shop`,
          displayName: 'Bakes N Blooms Product Catalogue',
          type: 'text/html',
          url: new URL('/shop', publicOrigin).toString(),
          description:
            'Browse cakes, flowers, bouquets, plants and gift hampers listed in the Bakes N Blooms catalogue in Jagat Farm, Greater Noida. Product availability is confirmed by the store.',
          representativeQueries: [
            'Browse cakes currently listed by Bakes N Blooms in Greater Noida.',
            'Find fresh flowers, bouquets, plants and gift hampers in the current catalogue.',
            'Check product details and contact Bakes N Blooms about availability.',
          ],
        },
      ],
    },
    200,
    { 'cache-control': 'public, max-age=3600' }
  );
}

export async function getSsrProductLinks(
  env: Env,
  category?: { id: string; name: string; slug: string }
): Promise<string> {
  let products: Array<{ slug: string; name: string; available: boolean | number }> = [];
  try {
    const result = category
      ? await env.DB.prepare(
          'SELECT slug, name, available FROM products WHERE category_id = ? OR category_slug = ? ORDER BY display_order ASC, name ASC'
        ).bind(category.id, category.slug).all<{ slug: string; name: string; available: boolean | number }>()
      : await env.DB.prepare(
          'SELECT slug, name, available FROM products ORDER BY display_order ASC, name ASC'
        ).all<{ slug: string; name: string; available: boolean }>();
    products = result.results;
  } catch (err) {
    console.error('SSR product link lookup failed.', err);
    return '<p role="status">The product catalogue is temporarily unavailable. Please try again later.</p>';
  }

  if (products.length === 0) return '';

  const heading = category ? `Products in ${category.name}` : 'Catalogue products';
  const links = products
    .map((product) => `<li><a href="/product/${encodeURIComponent(product.slug)}">${escapeHtml(product.name)}</a>${asBoolean(product.available) ? '' : ' <span>(currently unavailable)</span>'}</li>`)
    .join('');
  return `<section aria-label="${escapeHtml(heading)}"><h2>${escapeHtml(heading)}</h2><ul>${links}</ul></section>`;
}

export function robotsResponse(publicOrigin: string, isStaging: boolean): Response {
  if (isStaging) {
    return new Response(
      `User-agent: *\nDisallow: /\n\nSitemap: ${publicOrigin}/sitemap.xml\n`,
      {
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=3600',
          'x-content-type-options': 'nosniff',
        },
      }
    );
  }

  return new Response(
    `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/

Content-Signal: search=yes, ai-train=no

User-agent: anthropic-ai
Disallow: /

User-agent: Bytespider
Disallow: /

User-agent: CCBot
Disallow: /

# Search and user-request crawlers can access public pages.
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Google-Agent
Allow: /

User-agent: MistralAI-User
Allow: /

Sitemap: ${publicOrigin}/sitemap.xml
`,
    {
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' },
    }
  );
}
