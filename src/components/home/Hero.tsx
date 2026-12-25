import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Search, Star } from 'lucide-react';
import { useGoogleRating } from '../../hooks/useGoogleRating';
import { formatReviewCount } from '../../utils/googleRating';
import { useStore } from '../../context/StoreContext';
import { useDeliveryAvailability } from '../../context/DeliveryContext';
import { getLowestPrice } from '../../utils/productPricing';
import { generateWhatsAppUrl, safeCtaUrl, safeExternalUrl, WHATSAPP_ORDER_MESSAGE } from '../../utils/urls';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { PillTag, RotatingStamp, Ticker } from '../common/Brand';
import { HeroSlideshow } from './HeroSlideshow';

const TICKER_ITEMS = ['Fresh flowers daily', 'Celebration cakes', 'Gift hampers', 'Takeaway & delivery', 'Jagat Farm · Greater Noida'];

export const Hero: React.FC = () => {
  const { homepageConfig, settings, getFeaturedProducts } = useStore();
  const google = useGoogleRating();
  const { openDeliveryGate, deliverySettings, verifiedLocation } = useDeliveryAvailability();

  const whatsappUrl = generateWhatsAppUrl(settings.whatsappNumber, WHATSAPP_ORDER_MESSAGE);
  const mapsUrl = safeExternalUrl(settings.mapsUrl);
  const heroTitle = homepageConfig.heroTitle || 'Fresh blooms, artisan cakes & thoughtful hampers.';

  // The receipt card shows a real featured product, so the price on it is always true.
  const spotlight = getFeaturedProducts()[0];
  const spotlightPrice = spotlight ? getLowestPrice(spotlight).price : undefined;

  const deliveryLabel = verifiedLocation?.verified
    ? 'Delivery confirmed ✓'
    : deliverySettings.enabled
      ? 'Check delivery'
      : 'Ask about delivery';

  return (
    <section className="bg-[#F8F1E9]">
      {/* Phones: quick search first, the way a shopping app opens. */}
      <div className="px-4 pb-4 pt-3 md:hidden">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('bnb:open-search'))}
          className="pressable flex h-12 w-full items-center gap-3 rounded-full border border-[#E7DACB] bg-[#FDF9F4] px-4 text-left text-sm text-[#6E5A52]"
        >
          <Search aria-hidden="true" className="h-4 w-4 text-[#B83A52]" />
          <span>Search cakes, bouquets, hampers…</span>
        </button>
      </div>

      <div className="bnb-stripes px-2.5 pb-2.5 pt-4 sm:px-5 sm:pb-5 sm:pt-7">
        <div className="bnb-scallop mx-auto max-w-[84rem]">
          <div className="bnb-scallop-panel px-3 pb-8 pt-3 sm:px-6 sm:pb-12 sm:pt-6 lg:px-8">
            {/* Arched photo with a receipt card and a turning stamp */}
            <div className="relative">
              <div className="bnb-arch relative aspect-[4/5] overflow-hidden bg-[#EFE5DA] sm:aspect-[16/10] lg:aspect-[16/8.2]">
                <HeroSlideshow customImage={homepageConfig.heroImage} />
              </div>

              <RotatingStamp className="absolute -top-1 right-1 h-[92px] w-[92px] sm:right-6 sm:top-10 sm:h-[150px] sm:w-[150px]" />

              {spotlight && spotlightPrice !== undefined && (
                <Link
                  to={`/product/${spotlight.slug}`}
                  className="bnb-receipt absolute bottom-4 left-3 w-[13.5rem] -rotate-3 p-4 transition-transform hover:rotate-0 sm:bottom-10 sm:left-8 sm:w-[16rem] sm:p-5"
                >
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-[#6E5A52]">Today’s pick · No. 0484</span>
                  <hr className="my-2.5" />
                  <span className="line-clamp-2 block text-[13px] leading-snug text-[#2E1A16]">{spotlight.name}</span>
                  {spotlight.categoryName && (
                    <span className="mt-1 block text-[11px] text-[#9C8A80]">{spotlight.categoryName}</span>
                  )}
                  <span className="mt-3 flex items-end justify-between gap-3">
                    <span className="font-bagel text-[1.75rem] leading-none text-[#2E1A16]">
                      ₹{spotlightPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="pb-0.5 text-[11px] text-[#B83A52]">View →</span>
                  </span>
                </Link>
              )}
            </div>

            {/* Labels + headline */}
            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-9">
              <PillTag tilt>Flowers, bakery &amp; gift hampers</PillTag>
              <span className="bnb-tag">Greater Noida · opens 8 AM</span>
            </div>

            <div className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-end">
              <h1 className="text-[3.1rem] leading-[0.9] text-[#2E1A16] sm:text-[5rem] lg:col-span-8 lg:text-[6.4rem] xl:text-[7rem]">
                {heroTitle}
              </h1>

              <div className="lg:col-span-4 lg:pb-3">
                <p className="text-[15px] leading-relaxed text-[#6E5A52] sm:text-base">
                  {homepageConfig.heroSubtitle ||
                    'FNP Flowers, Bakery & Gift Hampers at Savitri Market, Jagat Farm, Gamma 1, Greater Noida. Opens 8 AM for takeaway & delivery.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <Link to={safeCtaUrl(homepageConfig.heroCtaLink) || '/shop'} className="bnb-btn bnb-btn--primary pressable">
                    {homepageConfig.heroCtaText || 'Explore the collection'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="bnb-btn bnb-btn--ghost pressable">
                    <WhatsAppIcon className="h-4 w-4" color="currentColor" />
                    WhatsApp us
                  </a>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[12px] text-[#6E5A52]">
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 fill-[#B83A52] text-[#B83A52]" aria-hidden="true" />
                    <span className="text-[#2E1A16]">{google.rating.toFixed(1)}</span> · {formatReviewCount(google.count)} Google reviews
                  </span>
                  <button type="button" onClick={openDeliveryGate} className="underline decoration-[#B83A52] underline-offset-4 hover:text-[#B83A52]">
                    {deliveryLabel}
                  </button>
                  {mapsUrl && (
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[#B83A52]">
                      <MapPin className="h-3.5 w-3.5 text-[#B83A52]" aria-hidden="true" />
                      Directions
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Ticker items={TICKER_ITEMS} className="bg-[#2E1A16] text-[#FDF9F4]" />
    </section>
  );
};
