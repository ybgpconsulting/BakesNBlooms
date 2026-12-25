import React, { useEffect, useMemo } from 'react';
import { INITIAL_SETTINGS, STORE_MAPS_URL } from '../../data/initialData';
import { getProductionUrl, getPublicOrigin, PRODUCTION_ORIGIN, replaceProductionOrigin } from '../../utils/seo';

const baseOrganizationSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://bakesnblooms.in/#organization',
      name: INITIAL_SETTINGS.businessName,
      url: 'https://bakesnblooms.in/',
      logo: {
        '@type': 'ImageObject',
        url: 'https://bakesnblooms.in/organization-logo-1024x1024.png',
        width: 1024,
        height: 1024,
      },
      email: INITIAL_SETTINGS.email,
      telephone: INITIAL_SETTINGS.phone.replace(/[\s()-]/g, ''),
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'customer service',
          telephone: INITIAL_SETTINGS.phone.replace(/[\s()-]/g, ''),
          areaServed: 'IN',
        },
      ],
    },
    {
      '@type': 'Bakery',
      '@id': 'https://bakesnblooms.in/#localbusiness',
      name: INITIAL_SETTINGS.businessName,
      description: 'Bakes N Blooms (FNP Flowers, Bakery & Gifts Hampers) at Savitri Market, Jagat Farm, Gamma 1, Greater Noida. Fresh flowers, celebration cakes and gift hampers.',
      url: 'https://bakesnblooms.in/',
      logo: 'https://bakesnblooms.in/organization-logo-1024x1024.png',
      telephone: INITIAL_SETTINGS.phone.replace(/[\s()-]/g, ''),
      email: INITIAL_SETTINGS.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Jagat Farm, Block E, Block F, Gamma 1',
        addressLocality: 'Greater Noida',
        addressRegion: 'Uttar Pradesh',
        postalCode: '201310',
        addressCountry: 'IN',
      },
      hasMap: STORE_MAPS_URL,
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          opens: '08:00',
          closes: '22:00',
        },
      ],
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
        merchantReturnLink: 'https://bakesnblooms.in/returns-policy',
      },
    },
    {
      '@type': 'WebSite',
      '@id': 'https://bakesnblooms.in/#website',
      url: 'https://bakesnblooms.in/',
      name: 'Bakes N Blooms',
      description: 'Bakes N Blooms is a flower, bakery and gift hamper shop in Jagat Farm, Gamma 1, Greater Noida.',
      inLanguage: 'en-IN',
      publisher: {
        '@id': 'https://bakesnblooms.in/#localbusiness',
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://bakesnblooms.in/shop?search={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export interface SEOProps {
  title?: string;
  description?: string;
  canonical?: string;
  image?: string;
  imageAlt?: string;
  type?: string;
  robots?: string;
  noindex?: boolean;
  omitCanonical?: boolean;
  schema?: Record<string, unknown>;
}

export const SEO: React.FC<SEOProps> = ({
  title = 'Bakes N Blooms | FNP Flowers, Bakery & Gift Hampers in Greater Noida',
  description = 'Visit Bakes N Blooms (FNP Flowers, Bakery & Gifts Hampers) at Savitri Market, Jagat Farm, Gamma 1, Greater Noida. Takeaway & delivery from 8 AM.',
  canonical,
  image = 'https://bakesnblooms.in/social-share-1200x630.jpg',
  imageAlt = 'Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida',
  type = 'website',
  robots,
  noindex = false,
  omitCanonical = false,
  schema,
}) => {
  const mergedSchema = useMemo(() => {
    // The server already put the business details in the page from the saved settings; a second copy could contradict them.
    if (typeof document !== 'undefined' && document.getElementById('site-schema')) return schema;
    if (!schema) {
      return baseOrganizationSchema;
    }

    const graph = schema['@graph'];
    if (Array.isArray(graph)) {
      return {
        ...schema,
        '@context': 'https://schema.org',
        '@graph': [...baseOrganizationSchema['@graph'], ...graph],
      };
    }

    return {
      '@context': 'https://schema.org',
      '@graph': [...baseOrganizationSchema['@graph'], schema],
    };
  }, [schema]);

  const publicOrigin = getPublicOrigin();
  const publicImage = replaceProductionOrigin(image, publicOrigin);

  useEffect(() => {
    // Update document title
    document.title = title;

    // Helper to update or create meta tags
    const updateMeta = (nameAttr: string, key: string, content: string) => {
      let element = document.querySelector(`meta[${nameAttr}="${key}"]`);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(nameAttr, key);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    updateMeta('name', 'description', description);
    document.querySelector('meta[name="keywords"]')?.remove();
    updateMeta('property', 'og:title', title);
    updateMeta('property', 'og:description', description);
    updateMeta('property', 'og:image', publicImage);
    updateMeta('property', 'og:image:alt', imageAlt);
    updateMeta('property', 'og:type', type);
    updateMeta('property', 'og:site_name', 'Bakes N Blooms');
    updateMeta('property', 'og:locale', 'en_IN');
    updateMeta('name', 'twitter:card', 'summary_large_image');
    updateMeta('name', 'twitter:title', title);
    updateMeta('name', 'twitter:description', description);
    updateMeta('name', 'twitter:image', publicImage);
    updateMeta('name', 'twitter:image:alt', imageAlt);

    // Keep each client-side route canonical instead of inheriting index.html's URL.
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    const canonicalPath = canonical ? new URL(canonical, PRODUCTION_ORIGIN).pathname : window.location.pathname;
    if (omitCanonical) {
      link.remove();
      document.querySelector('meta[property="og:url"]')?.remove();
    } else {
      link.setAttribute('href', getProductionUrl(canonicalPath));
      updateMeta('property', 'og:url', getProductionUrl(canonicalPath));
    }

    const shouldNoindex = publicOrigin !== PRODUCTION_ORIGIN || noindex || window.location.pathname.startsWith('/admin');
    const effectiveRobots = shouldNoindex
      ? 'noindex,nofollow'
      : (robots || 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1');
    updateMeta('name', 'robots', effectiveRobots);

    // Clean up any previously attached server or dynamic page schema
    const existingServerScript = document.getElementById('server-page-schema');
    if (existingServerScript) {
      existingServerScript.remove();
    }
    const existingScript = document.getElementById('dynamic-page-schema');
    if (existingScript) {
      existingScript.remove();
    }

    // Dynamic JSON-LD script if provided
    let scriptEl: HTMLScriptElement | null = null;
    const structuredData = mergedSchema;
    if (structuredData) {
      scriptEl = document.createElement('script');
      scriptEl.type = 'application/ld+json';
      scriptEl.id = 'dynamic-page-schema';
      scriptEl.text = replaceProductionOrigin(JSON.stringify(structuredData), publicOrigin);
      document.head.appendChild(scriptEl);
    }

    return () => {
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
    };
  }, [title, description, canonical, publicImage, publicOrigin, imageAlt, type, robots, noindex, omitCanonical, mergedSchema]);

  return null;
};
