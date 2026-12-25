/// <reference types="@cloudflare/workers-types" />
/** SSR for /category/:slug: category meta, CollectionPage JSON-LD and product links. */

import { getLocalCategoryCopy } from '../../src/utils/localSeo';
import { INITIAL_CATEGORIES } from '../../src/data/initialData';
import type { Env } from '../config';
import { decodeURIComponentSafe } from '../http';
import { getSsrProductLinks, publicAssetUrl } from '../feeds';
import { CATEGORY_HERO_IMAGE_SIZES, getResponsiveSrcSet, getSizedImageSrc } from '../../src/utils/imageUrls';
import { type SsrContext, escapeHtml, htmlResponse, injectSsrMeta } from './html';

async function hasSavedCategories(env: Env): Promise<boolean> {
  try {
    return Boolean(await env.DB.prepare('SELECT id FROM categories LIMIT 1').first());
  } catch {
    return false;
  }
}

/** Returns null when the path is not a known category, so the caller can fall through. */
export async function renderCategoryPage(ctx: SsrContext): Promise<Response | null> {
  const { assetRes, env, url, pathname, publicOrigin } = ctx;
  let { html } = ctx;
  const slug = decodeURIComponentSafe(pathname.replace(/^\/category\//, ''));
  let category: { id?: string; name: string; slug?: string; image?: string; active?: unknown } | null | undefined = null;
  let lookupFailed = false;
  if (slug !== null) {
    try {
      category = await env.DB.prepare('SELECT * FROM categories WHERE slug = ? OR id = ?').bind(slug, slug).first<{ id: string; name: string; slug: string; image?: string; active?: unknown }>();
    } catch (err) {
      lookupFailed = true;
      console.warn('SSR category lookup failed; using initial category data when available.', err);
    }
  }
  // The built-in list only stands in while there is no saved one; otherwise a deleted category would live on.
  if (!category && slug !== null && (lookupFailed || !(await hasSavedCategories(env)))) {
    category = INITIAL_CATEGORIES.find((c) => c.slug === slug || c.id === slug);
  }

  // Hidden in the admin: treat it like any other missing page (404).
  if (category && 'active' in category && (category.active === 0 || category.active === false)) return null;

  if (category && slug !== null) {
    const categoryUrl = `${publicOrigin}/category/${encodeURIComponent(category.slug || slug)}`;
    const localCategoryCopy = getLocalCategoryCopy(String(category.slug || slug), String(category.name));
    const title = localCategoryCopy.title;
    const description = localCategoryCopy.description;
    const fullImageUrl = category.image ? publicAssetUrl(category.image, publicOrigin) : undefined;

    const categorySchema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': categoryUrl,
          name: localCategoryCopy.heading,
          description: localCategoryCopy.description,
          url: categoryUrl,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${publicOrigin}/` },
            { '@type': 'ListItem', position: 2, name: 'Shop', item: `${publicOrigin}/shop` },
            { '@type': 'ListItem', position: 3, name: category.name, item: categoryUrl },
          ],
        },
      ],
    };

    let categoryBodyHtml = `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
        <a href="/" class="hover:underline">Home</a> &gt; <a href="/shop" class="hover:underline">Shop</a> &gt; <span class="font-semibold text-[#2E1A16]">${escapeHtml(category.name)}</span>
      </nav>
      <div class="mb-10 text-center max-w-3xl mx-auto">
        <span class="inline-block px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#b83a52] rounded-full border border-[#E7DACB] bg-white mb-3">Bakes N Blooms · Jagat Farm, Greater Noida</span>
        <h1 class="font-serif text-3xl sm:text-5xl font-medium text-[#2E1A16] tracking-tight leading-tight">${escapeHtml(localCategoryCopy.heading)}</h1>
        <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed max-w-2xl mx-auto">${escapeHtml(localCategoryCopy.description)}</p>
        <p class="mt-3 text-sm text-[#6E5A52] leading-relaxed max-w-2xl mx-auto">${escapeHtml(localCategoryCopy.intro)}</p>
        <a class="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#2E1A16] underline underline-offset-4" href="/contact">Contact the store about availability and delivery</a>
      </div>
    </main>`;

    const productLinks = await getSsrProductLinks(env, {
      id: String(category.id || ''),
      name: String(category.name || 'products'),
      slug: String(category.slug || slug),
    });
    categoryBodyHtml = categoryBodyHtml.replace('</main>', `${productLinks}</main>`);

    html = injectSsrMeta(html, {
      title,
      description,
      canonical: categoryUrl,
      image: fullImageUrl,
      imageAlt: `${category.name} in Jagat Farm, Greater Noida - Bakes N Blooms`,
      type: 'website',
      schema: categorySchema,
      bodyHtml: categoryBodyHtml,
      preloadImage: category.image
        ? { href: getSizedImageSrc(category.image, 480), srcset: getResponsiveSrcSet(category.image), sizes: CATEGORY_HERO_IMAGE_SIZES }
        : undefined,
    });

    return htmlResponse(assetRes, html, assetRes.status, assetRes.statusText, url);
  }
  return null;
}
