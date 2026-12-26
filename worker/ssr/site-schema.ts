/// <reference types="@cloudflare/workers-types" />
/**
 * Site-wide Organization / Bakery / WebSite JSON-LD, built from the saved store settings so the
 * name, address, phone, email, hours and map link Google reads always match what the admin set
 * (index.html only carries a static fallback).
 */

import type { DeliverySettings, StoreSettings } from '../../src/types';

/** Names the physical shop is listed under (Google Business Profile). */
export const PHYSICAL_STORE_NAMES = [
  'FNP Flowers Bakery and Gifts Hampers Bakes and Blooms',
  'Bakes N Blooms',
  'FNP Jagat Farm Greater Noida',
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function to24h(hour: string, minute: string, meridiem?: string): string | null {
  let h = Number(hour);
  const m = Number(minute);
  if (!Number.isInteger(h) || !Number.isInteger(m) || m < 0 || m > 59) return null;
  const suffix = meridiem?.toUpperCase();
  if (suffix) {
    if (h < 1 || h > 12) return null;
    if (suffix === 'PM' && h !== 12) h += 12;
    if (suffix === 'AM' && h === 12) h = 0;
  } else if (h < 0 || h > 23) {
    return null;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Reads "Mon - Sun: 10:00 AM - 10:00 PM" (or "Daily ...") into one opening-hours spec.
 * Anything it does not understand returns null, so we publish no hours rather than wrong ones.
 */
export function parseDailyOpeningHours(text: string): { opens: string; closes: string } | null {
  const value = text.trim();
  if (!/^(mon(day)?\s*[-–to]+\s*sun(day)?|daily|all days|everyday|open daily)\b/i.test(value)) return null;
  const times = [...value.matchAll(/(\d{1,2})[:.](\d{2})\s*(AM|PM)?/gi)];
  if (times.length !== 2) return null;
  const opens = to24h(times[0][1], times[0][2], times[0][3]);
  const closes = to24h(times[1][1], times[1][2], times[1][3]);
  return opens && closes ? { opens, closes } : null;
}

/** Profile links worth listing in sameAs: real https URLs with a path, never a bare homepage. */
export function profileUrls(store: StoreSettings): string[] {
  const candidates = [store.instagramUrl, store.facebookUrl, store.twitterUrl, store.zomatoUrl, store.swiggyUrl, store.magicpinUrl, store.mapsUrl];
  const urls = new Set<string>();
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate.trim());
      if (url.protocol !== 'https:' || url.pathname.replace(/\/+$/, '') === '') continue;
      urls.add(url.href);
    } catch {
      // ignore malformed admin input
    }
  }
  return [...urls];
}

/** Street and pincode from the saved address, so Google never reads a different one from the page. */
export function addressParts(address: string): { streetAddress: string; postalCode?: string } {
  const streetAddress = address.split(/,\s*(?:Greater\s+)?Noida\b/i)[0].trim() || address;
  const postalCode = address.match(/\b[1-9]\d{5}\b(?!.*\b[1-9]\d{5}\b)/)?.[0];
  return { streetAddress, ...(postalCode ? { postalCode } : {}) };
}

function phoneE164(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export function buildSiteGraph(store: StoreSettings, delivery: DeliverySettings | null, publicOrigin: string) {
  const origin = `${publicOrigin}/`;
  const telephone = phoneE164(store.phone);
  const hours = parseDailyOpeningHours(store.openingHours || '');
  const sameAs = profileUrls(store);
  // No GeoCoordinates: the saved latitude/longitude is the delivery-radius centre, not a verified
  // storefront pin, and a wrong pin hurts local ranking more than none (Google uses the address).

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}#organization`,
        name: store.businessName,
        url: origin,
        logo: { '@type': 'ImageObject', url: `${origin}organization-logo-1024x1024.png`, width: 1024, height: 1024 },
        address: store.address,
        ...(store.email ? { email: store.email } : {}),
        telephone,
        ...(sameAs.length ? { sameAs } : {}),
        contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', telephone, areaServed: 'IN', availableLanguage: ['en', 'hi'] }],
      },
      {
        '@type': 'Bakery',
        '@id': `${origin}#localbusiness`,
        name: store.businessName,
        // The shop's Google Business Profile uses its full store name, FNP Flowers Bakery and Gifts Hampers Bakes and Blooms;
        // naming it here lets search engines join the website, the Maps listing and its reviews.
        alternateName: PHYSICAL_STORE_NAMES,
        description: `${store.businessName} is a flower, bakery and gift hamper shop in Jagat Farm, Gamma 1, Greater Noida.`,
        url: origin,
        logo: `${origin}organization-logo-1024x1024.png`,
        image: [`${origin}social-share-1200x630.jpg`, `${origin}organization-logo-1024x1024.png`],
        telephone,
        ...(store.email ? { email: store.email } : {}),
        priceRange: '₹₹',
        currenciesAccepted: 'INR',
        address: {
          '@type': 'PostalAddress',
          ...addressParts(store.address),
          addressLocality: 'Greater Noida',
          addressRegion: 'Uttar Pradesh',
          addressCountry: 'IN',
        },
        ...(delivery?.enabled
          ? { areaServed: [{ '@type': 'City', name: 'Noida' }, { '@type': 'City', name: 'Greater Noida' }] }
          : {}),
        ...(store.mapsUrl ? { hasMap: store.mapsUrl } : {}),
        ...(hours
          ? { openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: DAYS, opens: hours.opens, closes: hours.closes }] }
          : {}),
        ...(sameAs.length ? { sameAs } : {}),
        parentOrganization: { '@id': `${origin}#organization` },
        hasMerchantReturnPolicy: {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: 'IN',
          returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
          merchantReturnLink: `${origin}returns-policy`,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}#website`,
        url: origin,
        name: store.businessName,
        alternateName: ['Bakes N Blooms Greater Noida', 'Bakes N Blooms Jagat Farm'],
        publisher: { '@id': `${origin}#localbusiness` },
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${origin}shop?search={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
        inLanguage: 'en-IN',
      },
    ],
  };
}

const STATIC_GRAPH_PATTERN = /<script type="application\/ld\+json">\s*\{\s*"@context":\s*"https:\/\/schema\.org",\s*"@graph"[\s\S]*?<\/script>/;

/** Swaps index.html's static fallback graph for the settings-driven one. */
export function replaceSiteGraph(html: string, graph: ReturnType<typeof buildSiteGraph>): string {
  if (!STATIC_GRAPH_PATTERN.test(html)) return html;
  const json = JSON.stringify(graph).replace(/</g, '\\u003c');
  return html.replace(STATIC_GRAPH_PATTERN, () => `<script type="application/ld+json" id="site-schema">${json}</script>`);
}
