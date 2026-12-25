import React from 'react';
import { ExternalLink, Quote, Star } from 'lucide-react';
import { useGoogleRating } from '../../hooks/useGoogleRating';
import { formatReviewCount } from '../../utils/googleRating';
import { useStore } from '../../context/StoreContext';
import { safeExternalUrl } from '../../utils/urls';

const FEATURED_REVIEWS = [
  {
    author: 'Anupam Singh',
    badge: 'Local Guide · 40 reviews',
    rating: 5,
    quote:
      'I recently visited FNP at Jagat Farm, Greater Noida, and had a really pleasant experience. The store has a very nice and welcoming atmosphere, with a good variety of flowers, cakes, gifts, hampers, and other options for different occasions.',
  },
  {
    author: 'Rishikesh Raj',
    badge: 'Local Guide · 78 reviews',
    rating: 5,
    quote:
      'Cake quality is very good and gifts is also good. Polite staff and reliable service for celebrations.',
  },
  {
    author: 'Amit Nishad',
    badge: 'Local Guide · 16 reviews',
    rating: 5,
    quote:
      'I went to get a sunflower bouquet there. They have a variety of bouquet and flower options and most of the flowers were fresh. The service was good and gave a beautiful bouquet at a reasonable price.',
  },
];

const REVIEW_HIGHLIGHTS = [
  'Fresh Flowers & Bouquets',
  'Delicious Cakes',
  'Curated Gift Hampers',
  'Reasonable Prices',
  'Polite & Helpful Staff',
];

export const CustomerReviewsSection: React.FC = () => {
  const { settings } = useStore();
  const google = useGoogleRating();
  const mapsUrl = safeExternalUrl(settings.mapsUrl);

  const tilts = ['sm:-rotate-2', 'sm:rotate-1 sm:translate-y-6', 'sm:-rotate-1'];

  return (
    <section className="relative overflow-hidden bg-[#F1DBA0] py-14 sm:py-24" aria-labelledby="reviews-heading">
      <div className="mx-auto max-w-[84rem] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <span className="bnb-pill">Kind words</span>
            <h2 id="reviews-heading" className="mt-4 text-[2.9rem] leading-[0.92] text-[#2E1A16] sm:text-[4.2rem] lg:text-[5.25rem]">
              Loved in Jagat Farm<br className="hidden sm:block" /> &amp; Greater Noida.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#5A4740] sm:text-base">
              Guests mention our fresh flowers, good cakes, the range of gifts, fair prices and a welcoming shop.
            </p>
          </div>
          <div className="flex items-end gap-4 lg:col-span-4 lg:justify-end">
            <span className="font-display text-[7rem] leading-[0.8] text-[#B83A52] sm:text-[9rem]">{google.rating.toFixed(1)}</span>
            <span className="pb-2 font-mono text-[12px] leading-relaxed text-[#2E1A16]">
              <span className="flex gap-0.5" role="img" aria-label={`${google.rating.toFixed(1)} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-[#B83A52] text-[#B83A52]" aria-hidden="true" />
                ))}
              </span>
              <span className="mt-1.5 block">{formatReviewCount(google.count)} Google reviews</span>
              {mapsUrl && (
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 underline decoration-[#B83A52] underline-offset-4 hover:text-[#B83A52]">
                  Read them on Google <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {REVIEW_HIGHLIGHTS.map((item) => (
            <span key={item} className="rounded-full border border-[#2E1A16]/15 bg-[#FDF9F4]/70 px-3 py-1 font-mono text-[11px] text-[#2E1A16]">
              {item}
            </span>
          ))}
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 pb-6 md:grid-cols-3 md:gap-7">
          {FEATURED_REVIEWS.map((review, index) => (
            <article key={review.author} className={`bnb-receipt flex flex-col justify-between p-6 transition-transform duration-300 hover:rotate-0 sm:p-7 ${tilts[index % tilts.length]}`}>
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-[#6E5A52]">
                  <span>Review · No. {String(index + 1).padStart(3, '0')}</span>
                  <Quote className="h-4 w-4 text-[#B83A52]" aria-hidden="true" />
                </div>
                <hr className="my-3" />
                <p className="font-sans text-[15px] leading-relaxed text-[#2E1A16]">“{review.quote}”</p>
              </div>
              <div className="mt-5 flex items-end justify-between gap-3 border-t border-dashed border-[#D8C6B6] pt-3.5">
                <div>
                  <p className="font-bagel text-[15px] text-[#2E1A16]">{review.author}</p>
                  <p className="text-[11px] text-[#6E5A52]">{review.badge}</p>
                </div>
                <span className="flex gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: review.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-[#B83A52] text-[#B83A52]" aria-hidden="true" />
                  ))}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
