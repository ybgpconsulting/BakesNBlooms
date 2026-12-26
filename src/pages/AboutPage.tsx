import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Store } from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { useGoogleRating } from '../hooks/useGoogleRating';
import { formatReviewCount } from '../utils/googleRating';
import { useStore } from '../context/StoreContext';
import { getProductionUrl } from '../utils/seo';

export const AboutPage: React.FC = () => {
  const { settings, products } = useStore();
  const google = useGoogleRating();
  const catalogueProduct = products.find(
    (product) => product.available && product.images.some(Boolean)
  );
  const catalogueImage =
    catalogueProduct?.images.find(Boolean) || '/social-share-1200x630.jpg';

  const aboutSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': getProductionUrl('/about'),
        name: 'About Bakes N Blooms',
        description: 'Learn about Bakes N Blooms (FNP Flowers, Bakery & Gifts Hampers) in Jagat Farm, Gamma 1, Greater Noida, and browse the current catalogue.',
        url: getProductionUrl('/about'),
        mainEntity: {
          '@id': `${getProductionUrl('/')}#localbusiness`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: getProductionUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'About Us', item: getProductionUrl('/about') },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen text-[#2E1A16] py-12 sm:py-20">
      <SEO
        title="About Bakes N Blooms | Jagat Farm, Gamma 1, Greater Noida"
        description="Learn about Bakes N Blooms (FNP Flowers, Bakery & Gifts Hampers) at Savitri Market, Jagat Farm, Gamma 1, Greater Noida."
        imageAlt="Product from the Bakes N Blooms catalogue"
        schema={aboutSchema}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        <Breadcrumbs items={[{ label: 'About Us' }]} />

        {/* Header Block */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] text-[11px] font-bold uppercase tracking-[0.2em] shadow-sm">
            <Store className="w-3.5 h-3.5 text-[#b83a52]" />
            <span>Bakes N Blooms · Jagat Farm, Greater Noida</span>
          </div>
          <h1 className="font-serif text-[2.6rem] sm:text-[4rem] lg:text-[5rem] text-[#2E1A16] leading-[0.92]">
            Bakes N Blooms in Jagat Farm, Greater Noida
          </h1>
          <p className="text-sm sm:text-base text-[#6E5A52] max-w-2xl mx-auto leading-relaxed">
            Welcome to Bakes N Blooms (FNP Flowers, Bakery &amp; Gifts Hampers) at {settings.address}.
          </p>
        </div>

        {/* Story Section */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 lg:p-12 border border-[#E7DACB] shadow-[0_4px_25px_rgba(43,33,27,0.05)] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5 text-[#6E5A52] text-sm sm:text-base leading-relaxed">
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#b83a52]">About Bakes N Blooms</span>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#2E1A16]">
              Flowers, cakes and gift hampers in Greater Noida
            </h2>
            <p>
              Bakes N Blooms is a flower, bakery and gift hamper store at {settings.address}. Rated {google.rating.toFixed(1)}★ across {formatReviewCount(google.count)} Google reviews, our shop is known for fresh flowers, delicious cakes, diverse gift collections, reasonable prices, and polite, helpful service.
            </p>
            <p>
              Product pages show the descriptions, prices, sizes and options currently available for each item. Details can vary by product; contact the store to confirm ingredients or customization requests before ordering.
            </p>
            <p>
              Find the store address, phone number and opening hours on the contact page. Use the delivery checker and contact the team to confirm serviceability and delivery details for your address.
            </p>
          </div>

          <div className="md:col-span-5 aspect-[4/5] rounded-2xl overflow-hidden shadow-md border border-[#E7DACB]">
            <img
              src={catalogueImage}
              alt={catalogueProduct?.name || 'Product from the Bakes N Blooms catalogue'}
              loading="lazy"
              decoding="async"
              width={600}
              height={750}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Store information */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-7 border border-[#E7DACB] text-center space-y-3.5 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[#F8F1E9] text-[#b83a52] flex items-center justify-center mx-auto border border-[#E7DACB]">
              <Store className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-normal text-[#2E1A16]">Current catalogue</h3>
            <p className="text-xs sm:text-sm text-[#6E5A52] leading-relaxed">
              Browse cakes and the other products currently listed by the store.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-7 border border-[#E7DACB] text-center space-y-3.5 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[#F8F1E9] text-[#2E1A16] flex items-center justify-center mx-auto border border-[#E7DACB]">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-normal text-[#2E1A16]">Visit the store</h3>
            <p className="text-xs sm:text-sm text-[#6E5A52] leading-relaxed">
              See the address, configured opening hours and directions on our contact page.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-7 border border-[#E7DACB] text-center space-y-3.5 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[#F8F1E9] text-[#B83A52] flex items-center justify-center mx-auto border border-[#E7DACB]">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-normal text-[#2E1A16]">Check delivery</h3>
            <p className="text-xs sm:text-sm text-[#6E5A52] leading-relaxed">
              Check your address and contact the store to confirm availability, timing and any charges.
            </p>
          </div>
        </div>

        {/* Action Banner */}
        <div className="bg-[#b83a52] text-[#F8F1E9] rounded-2xl p-8 sm:p-12 text-center space-y-5 border border-[#8E2840]">
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#B83A52]">Visit or Order</span>
          <h2 className="font-serif text-2xl sm:text-4xl font-normal tracking-tight text-white">
            Visit Our Store or Order Online
          </h2>
          <p className="text-xs sm:text-sm text-[#F2B8BF] max-w-xl mx-auto leading-relaxed">
            Use the delivery checker and contact the store to confirm serviceability and delivery details.
          </p>
          <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/shop"
              className="px-8 py-3.5 rounded-xl bg-[#B83A52] hover:bg-[#8E2840] text-[#FDF9F4] text-xs font-bold font-sans tracking-wide inline-flex items-center gap-2 transition-colors"
            >
              <span>Explore Catalogue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="px-8 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold font-sans tracking-wide transition-all"
            >
              Store Location &amp; Contact
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
