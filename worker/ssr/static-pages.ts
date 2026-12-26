/// <reference types="@cloudflare/workers-types" />
/** SSR for fixed public pages (shop, about, contact, legal, links, showroom...) and the 404 page. */

import { getBusinessLinks } from '../../src/utils/businessLinks';
import { INITIAL_DELIVERY_SETTINGS, INITIAL_SETTINGS } from '../../src/data/initialData';
import type { DeliverySettings, StoreSettings } from '../../src/types';
import { getPageTitle } from '../../src/utils/seo';
import { getSsrProductLinks } from '../feeds';
import { setting } from '../store';
import { type SsrContext, escapeHtml, htmlResponse, injectSsrMeta } from './html';

export type StaticRouteMeta = { title: string; description: string; schema?: Record<string, unknown>; bodyHtml?: string; robots?: string };

function staticRouteMeta(publicOrigin: string, store: StoreSettings, delivery: DeliverySettings): Record<string, StaticRouteMeta> {
  const address = escapeHtml(store.address);
  const phoneLink = `<a href="tel:${escapeHtml(store.phone.replace(/[^0-9+]/g, ''))}" class="underline font-semibold text-[#2E1A16]">${escapeHtml(store.phone)}</a>`;
  const serviceArea = delivery.enabled
    ? `We deliver within ${delivery.radiusKm} km of our store at ${address}.`
    : `Online delivery checks are switched off right now. Contact our store at ${address} to ask about delivery.`;
  return {
    '/links': {
      title: 'Bakes N Blooms | Links & Contact',
      description: 'Save Bakes N Blooms to your contacts, get directions to Jagat Farm, Gamma 1, Greater Noida, and find our official ordering links.',
      schema: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${publicOrigin}/links`,
        name: 'Bakes N Blooms Links & Contact',
        url: `${publicOrigin}/links`,
        description: 'Official contact, ordering, directions, and social links for Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida.',
      },
    },
    '/showroom': {
      title: 'TV Showroom Display | Bakes N Blooms',
      description: 'A continuous product and price display for Bakes N Blooms, Jagat Farm, Gamma 1, Greater Noida.',
      robots: 'noindex,nofollow',
    },
    '/shop': {
      title: 'Shop Cakes, Flowers & Gift Hampers | Bakes N Blooms Greater Noida',
      description: 'Browse the Bakes N Blooms catalogue of cakes, fresh flowers, bouquets, plants and gift hampers in Jagat Farm, Greater Noida.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Shop</span>
        </nav>
        <div class="mb-10 text-center max-w-4xl mx-auto">
          <span class="inline-block px-3.5 py-1 text-[11px] font-bold text-[#B83A52] uppercase tracking-[0.2em] mb-3 rounded-full bg-white border border-[#E7DACB]">Current product catalogue</span>
          <h1 class="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#2E1A16] tracking-tight">Cakes, Flowers &amp; Gifts</h1>
          <p class="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-[#6E5A52] leading-relaxed">Browse cakes, flowers, bouquets, plants and gifts currently listed in the catalogue. Product pages show current details and options; contact the store to confirm availability and delivery for your address.</p>
          <div class="mt-6 flex flex-wrap justify-center gap-3">
            <a href="/category/cakes" class="px-4 py-2 bg-white rounded-full border border-[#E7DACB] text-xs font-semibold text-[#2E1A16]">Cakes</a>
            <a href="/category/flowers" class="px-4 py-2 bg-white rounded-full border border-[#E7DACB] text-xs font-semibold text-[#2E1A16]">Flowers</a>
            <a href="/category/bouquets" class="px-4 py-2 bg-white rounded-full border border-[#E7DACB] text-xs font-semibold text-[#2E1A16]">Bouquets</a>
            <a href="/category/gifts" class="px-4 py-2 bg-white rounded-full border border-[#E7DACB] text-xs font-semibold text-[#2E1A16]">Gifts</a>
            <a href="/category/plants" class="px-4 py-2 bg-white rounded-full border border-[#E7DACB] text-xs font-semibold text-[#2E1A16]">Plants</a>
            <a href="/category/hampers" class="px-4 py-2 bg-white rounded-full border border-[#E7DACB] text-xs font-semibold text-[#2E1A16]">Hampers</a>
          </div>
        </div>
      </main>`,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${publicOrigin}/shop`,
            name: 'Cakes, Flowers & Gift Hampers in Greater Noida | Bakes N Blooms',
            description: 'Browse the Bakes N Blooms catalogue of cakes, fresh flowers, bouquets, plants and gift hampers.',
            url: `${publicOrigin}/shop`,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${publicOrigin}/` },
              { '@type': 'ListItem', position: 2, name: 'Shop', item: `${publicOrigin}/shop` },
            ],
          },
        ],
      },
    },
    '/about': {
      title: 'About Bakes N Blooms | Jagat Farm, Greater Noida',
      description: 'Learn about Bakes N Blooms (FNP Flowers, Bakery & Gifts Hampers) at Savitri Market, Jagat Farm, Gamma 1, Greater Noida.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-8">
        <nav aria-label="Breadcrumb" class="text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">About Us</span>
        </nav>
        <div class="text-center max-w-3xl mx-auto">
          <span class="inline-block px-3.5 py-1 text-[11px] font-bold text-[#b83a52] uppercase tracking-[0.2em] mb-3 rounded-full bg-white border border-[#E7DACB]">Bakes N Blooms · Jagat Farm, Greater Noida</span>
          <h1 class="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#2E1A16] tracking-tight">Fresh Blooms, Artisan Cakes &amp; Gift Hampers</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Bakes N Blooms (FNP Flowers, Bakery &amp; Gifts Hampers) is located at ${address}.</p>
        </div>
      </main>`,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'AboutPage',
            '@id': `${publicOrigin}/about`,
            name: 'About Bakes N Blooms Jagat Farm Greater Noida',
            description: 'Bakes N Blooms is a flower, bakery and gift hamper shop in Jagat Farm, Gamma 1, Greater Noida.',
            url: `${publicOrigin}/about`,
            mainEntity: {
              '@id': `${publicOrigin}/#localbusiness`,
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${publicOrigin}/` },
              { '@type': 'ListItem', position: 2, name: 'About Us', item: `${publicOrigin}/about` },
            ],
          },
        ],
      },
    },
    '/contact': {
      title: 'Contact Bakes N Blooms | Jagat Farm, Greater Noida',
      description: `Visit Bakes N Blooms at ${store.address}. Call or message the store to ask about products and delivery availability.`,
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
        <nav aria-label="Breadcrumb" class="text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Contact Us</span>
        </nav>
        <div class="text-center max-w-2xl mx-auto">
          <span class="inline-block px-3.5 py-1 text-[11px] font-bold text-[#B83A52] uppercase tracking-[0.2em] mb-3 rounded-full bg-white border border-[#E7DACB]">Store Concierge &amp; Visit</span>
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16] tracking-tight">Visit Bakes N Blooms in Jagat Farm</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Visit us at ${address}. Opening hours: ${escapeHtml(store.openingHours)}. Call ${phoneLink} or use the contact page to ask about products and delivery availability.</p>
        </div>
      </main>`,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'ContactPage',
            '@id': `${publicOrigin}/contact`,
            name: 'Contact Bakes N Blooms Jagat Farm, Greater Noida',
            url: `${publicOrigin}/contact`,
            mainEntity: {
              '@id': `${publicOrigin}/#localbusiness`,
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${publicOrigin}/` },
              { '@type': 'ListItem', position: 2, name: 'Contact Us', item: `${publicOrigin}/contact` },
            ],
          },
        ],
      },
    },
    '/shipping-and-delivery': {
      title: getPageTitle('Shipping & Delivery Policy'),
      description: 'Check the configured delivery area, address verification, and how Bakes N Blooms confirms applicable charges and delivery timing.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Shipping &amp; Delivery</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Shipping &amp; Delivery Policy</h1>
          <section class="mt-6 space-y-3">
            <h2 class="font-serif text-xl font-semibold">Service area and address verification</h2>
            <p class="text-sm text-[#6E5A52] leading-relaxed">${serviceArea} Delivery eligibility is checked for your exact address. The store must confirm the product and address before a delivery is booked.</p>
            <h2 class="font-serif text-xl font-semibold">Delivery charges</h2>
            <p class="text-sm text-[#6E5A52] leading-relaxed">Any applicable delivery charge is confirmed for the verified address before the order is accepted. Ask the store to confirm the amount for your order.</p>
            <h2 class="font-serif text-xl font-semibold">Delivery timing</h2>
            <p class="text-sm text-[#6E5A52] leading-relaxed">Timing depends on the product, availability, address, and store confirmation. Contact the store with your preferred timing before placing an order; a request is not a confirmed slot.</p>
          </section>
          <p class="mt-6 text-sm"><a class="underline" href="/contact">Contact Bakes N Blooms about delivery</a></p>
        </div>
      </main>`,
    },
    '/returns-policy': {
      title: getPageTitle('Cancellation, Returns & Refund Policy'),
      description: 'Cancellation, return, and refund policy for products prepared on demand at Bakes N Blooms.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Cancellation, Returns &amp; Refund Policy</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Cancellation, Returns &amp; Refund Policy</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Our products are prepared on demand. Once an order is placed, it cannot be cancelled, returned, or refunded.</p>
        </div>
      </main>`,
    },
    '/terms-and-conditions': {
      title: getPageTitle('Terms & Conditions'),
      description: 'Terms and conditions governing online ordering, product fulfillment, and delivery at Bakes N Blooms Jagat Farm, Greater Noida.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Terms &amp; Conditions</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Terms &amp; Conditions</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">These terms govern use of the Bakes N Blooms website and orders confirmed by the store.</p>
        </div>
      </main>`,
    },
    '/privacy-policy': {
      title: getPageTitle('Privacy Policy'),
      description: 'How Bakes N Blooms collects, uses, and protects customer information on this website and order channels.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Privacy Policy</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Privacy Policy</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">How Bakes N Blooms handles customer order details and privacy with confidentiality, security, and statutory compliance.</p>
        </div>
      </main>`,
    },
    '/cancellation-and-refund-policy': {
      title: getPageTitle('Cancellation & Refund Policy'),
      description: 'Cancellation, return, and refund policy for products prepared on demand at Bakes N Blooms.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Cancellation &amp; Refund Policy</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Cancellation &amp; Refund Policy</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Our products are prepared on demand. Once an order is placed, it cannot be cancelled, returned, or refunded.</p>
        </div>
      </main>`,
    },
    '/refund-policy': {
      title: getPageTitle('Refund Policy'),
      description: 'Refund policy for products prepared on demand at Bakes N Blooms.',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Refund Policy</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Refund Policy</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Our products are prepared on demand. Once an order is placed, it cannot be cancelled, returned, or refunded.</p>
        </div>
      </main>`,
    },
    '/data-request': {
      title: 'Customer Data Access & Deletion Requests | Bakes N Blooms',
      description: 'Submit customer data access, correction, or deletion requests under Indian DPDP privacy regulations.',
      robots: 'noindex,nofollow',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
        <nav aria-label="Breadcrumb" class="mb-6 text-xs text-[#6E5A52]">
          <a href="/" class="hover:underline">Home</a> &gt; <span class="font-semibold text-[#2E1A16]">Data Rights Request</span>
        </nav>
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Customer Data Rights Portal</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Submit verified requests for personal data access, export, rectification, or permanent erasure.</p>
        </div>
      </main>`,
    },
    '/unsubscribe': {
      title: 'Unsubscribe from Marketing | Bakes N Blooms',
      description: 'Manage communication preferences and opt out of promotional messages.',
      robots: 'noindex,nofollow',
      bodyHtml: `<main class="min-h-screen bg-[#F8F1E9] text-[#2E1A16] py-12 px-4 sm:px-6 lg:px-8 max-w-2xl mx-auto">
        <div class="bg-white rounded-3xl p-8 border border-[#E7DACB]">
          <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Marketing Opt-Out</h1>
          <p class="mt-4 text-sm sm:text-base text-[#6E5A52] leading-relaxed">Manage your communication preferences or opt out of promotional messages.</p>
        </div>
      </main>`,
    },
  };
}

const POLICY_PAGES = new Set(['/shipping-and-delivery', '/returns-policy', '/terms-and-conditions', '/privacy-policy', '/cancellation-and-refund-policy', '/refund-policy']);

/** Page and breadcrumb data for the policy pages, matching what LegalPage.tsx adds in the browser. */
function policySchema(route: StaticRouteMeta, canonical: string, publicOrigin: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, name: route.title, description: route.description, url: canonical },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${publicOrigin}/` },
          { '@type': 'ListItem', position: 2, name: route.title.split(' | ')[0], item: canonical },
        ],
      },
    ],
  };
}

/** Fixed public pages; anything else renders the 404 page. */
export async function renderStaticOrNotFoundPage(ctx: SsrContext): Promise<Response> {
  const { assetRes, env, url, pathname, publicOrigin } = ctx;
  let { html } = ctx;
  const [storeSettings, deliverySettings] = await Promise.all([
    setting(env, 'store', INITIAL_SETTINGS).catch(() => INITIAL_SETTINGS),
    setting(env, 'delivery', INITIAL_DELIVERY_SETTINGS).catch(() => INITIAL_DELIVERY_SETTINGS),
  ]);
  const routes = staticRouteMeta(publicOrigin, storeSettings, deliverySettings);
  const routeConfig = Object.hasOwn(routes, pathname) ? routes[pathname] : undefined;
  if (routeConfig) {
    if (pathname === '/showroom') {
      html = html.replace(/<link\s+rel=["']preload["']\s+as=["']image["'][^>]*\/?>/i, '');
    }
    const canonical = pathname === '/cancellation-and-refund-policy' || pathname === '/refund-policy'
      ? `${publicOrigin}/returns-policy`
      : `${publicOrigin}${pathname}`;
    let bodyHtml = routeConfig.bodyHtml;
    if (pathname === '/links') {
      const publicLinks = getBusinessLinks(storeSettings, `${publicOrigin}/`);
      const linkItems = publicLinks.map((link) => {
        const isTelephone = link.destination.startsWith('tel:');
        const externalAttributes = isTelephone ? '' : ' target="_blank" rel="noopener noreferrer"';
        return `<li><a href="${escapeHtml(link.destination)}"${externalAttributes}>${escapeHtml(link.title)}${link.subtitle ? ` - ${escapeHtml(link.subtitle)}` : ''}</a></li>`;
      }).join('');
      bodyHtml = `<main id="business-links-fallback" class="min-h-screen bg-[#F8F1E9] px-5 py-10 text-[#2E1A16]">
        <div class="mx-auto max-w-2xl rounded-3xl border border-[#E7DACB] bg-white p-6">
          <img src="/website-logo.webp" alt="${escapeHtml(storeSettings.businessName)} official logo" width="400" height="400" style="width:64px;height:64px;object-fit:contain" />
          <h1 class="mt-4 font-serif text-3xl">${escapeHtml(storeSettings.businessName)}</h1>
          <p class="mt-2 text-sm">Thoughtful cakes and gifts for life's sweetest moments.</p>
          <p class="mt-4 text-sm">${escapeHtml(storeSettings.address)}</p>
          <p class="mt-2 text-sm">${escapeHtml(storeSettings.openingHours)}</p>
          <ul class="mt-5 space-y-3">${linkItems}</ul>
        </div>
      </main>`;
    }
    if (pathname === '/shop' && routeConfig.bodyHtml) {
      const productLinks = await getSsrProductLinks(env);
      bodyHtml = routeConfig.bodyHtml.replace('</main>', `${productLinks}</main>`);
    }
    html = injectSsrMeta(html, {
      title: routeConfig.title,
      description: routeConfig.description,
      canonical,
      schema: routeConfig.schema ?? (POLICY_PAGES.has(pathname) ? policySchema(routeConfig, canonical, publicOrigin) : undefined),
      bodyHtml,
      robots: routeConfig.robots,
    });
    return htmlResponse(assetRes, html, assetRes.status, assetRes.statusText, url);
  }

  const notFoundBodyHtml = `<main class="min-h-[70vh] bg-[#F8F1E9] text-[#2E1A16] py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
    <div class="max-w-xl text-center space-y-6 bg-white rounded-3xl p-8 sm:p-12 border border-[#E7DACB] shadow-xs">
      <span class="inline-block px-3.5 py-1 text-xs font-bold text-[#B83A52] bg-[#F8F1E9] rounded-full border border-[#E7DACB]">Error 404 • Not Found</span>
      <h1 class="font-serif text-3xl sm:text-5xl font-normal text-[#2E1A16]">Page Not Found</h1>
      <p class="text-sm text-[#6E5A52] leading-relaxed">The page you requested could not be found. Explore the current Bakes N Blooms catalogue or contact our Jagat Farm, Greater Noida shop.</p>
      <div class="flex flex-wrap justify-center gap-3 pt-2">
        <a href="/" class="px-5 py-2.5 bg-[#2E1A16] text-white text-xs font-semibold rounded-full">Return to Storefront</a>
        <a href="/shop" class="px-5 py-2.5 bg-white border border-[#E7DACB] text-[#2E1A16] text-xs font-semibold rounded-full">Browse Catalogue</a>
        <a href="/category/cakes" class="px-5 py-2.5 bg-white border border-[#E7DACB] text-[#2E1A16] text-xs font-semibold rounded-full">Cakes</a>
      </div>
    </div>
  </main>`;

  html = injectSsrMeta(html, {
    title: 'Page Not Found | Bakes N Blooms Jagat Farm, Greater Noida',
    description: 'This page could not be found. Browse cakes, flowers, and gifts from Bakes N Blooms in Jagat Farm, Greater Noida.',
    robots: 'noindex,nofollow',
    bodyHtml: notFoundBodyHtml,
  });
  return htmlResponse(assetRes, html, 404, 'Not Found', url);
}
