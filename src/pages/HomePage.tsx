import React from 'react';
import { SEO } from '../components/common/SEO';
import { CategoryCards } from '../components/home/CategoryCards';
import { FeaturedSection } from '../components/home/FeaturedSection';
import { Hero } from '../components/home/Hero';
import { LocalSeoFaqSection } from '../components/home/LocalSeoFaqSection';
import { CustomerReviewsSection } from '../components/home/CustomerReviewsSection';
import { StoreLocationSection } from '../components/home/StoreLocationSection';
import { useStore } from '../context/StoreContext';
import { useGoogleRating } from '../hooks/useGoogleRating';
import { formatReviewCount, withGoogleRating } from '../utils/googleRating';
import { HOME_DESCRIPTION, HOME_TITLE } from '../utils/localSeo';
import { getProductionUrl } from '../utils/seo';
import { CakeSlice, Flower2, MessageCircle, ShoppingBag } from 'lucide-react';
import { PillTag } from '../components/common/Brand';

const HOW_IT_WORKS = [
  { when: 'Any time', title: 'Pick or message', desc: 'Browse the shop online, or WhatsApp us a photo of what you have in mind.', icon: MessageCircle },
  { when: 'From 8 AM', title: 'Fresh blooms tied', desc: 'Roses, sunflowers and lilies, hand-tied the same day in our Savitri Market shop.', icon: Flower2 },
  { when: 'Same day', title: 'Cakes finished', desc: 'Celebration cakes baked fresh and finished with your message.', icon: CakeSlice },
  { when: 'The moment', title: 'Collect or delivered', desc: 'Take it away from Jagat Farm, or we deliver it nearby. Hampers start at ₹400–600.', icon: ShoppingBag },
];

export const HomePage: React.FC = () => {
  const { settings } = useStore();
  const google = useGoogleRating();
  const description = withGoogleRating(settings.metaDescription || HOME_DESCRIPTION, google);

  const homeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': getProductionUrl('/'),
        name: settings.websiteTitle || HOME_TITLE,
        description,
        url: getProductionUrl('/'),
        about: { '@id': `${getProductionUrl('/')}#localbusiness` },
      },
    ],
  };

  return (
    <div>
      <SEO
        title={settings.websiteTitle || HOME_TITLE}
        description={description}
        canonical={getProductionUrl('/')}
        schema={homeSchema}
      />

      <Hero />

      <CategoryCards />
      <FeaturedSection />

      {/* How it works: dark band */}
      <section className="bg-[#2E1A16] py-14 text-[#FDF9F4] sm:py-24">
        <div className="mx-auto max-w-[84rem] px-4 sm:px-6 lg:px-8">
          <PillTag>How it works</PillTag>
          <h2 className="mt-4 max-w-4xl text-[2.9rem] leading-[0.92] !text-[#FDF9F4] sm:text-[4.2rem] lg:text-[5.25rem]">
            From first message<br className="hidden sm:block" /> to the party table.
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#D9C9BE] sm:text-base">
            Every step, from the moment you order to the moment you hand it over. Rated {google.rating.toFixed(1)}★ by {formatReviewCount(google.count)} Google reviewers.
          </p>

          <ol className="mt-10 grid gap-px overflow-hidden rounded-[1.75rem] bg-[#FDF9F4]/12 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="flex flex-col bg-[#2E1A16] p-6 sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#F2B8BF]">{step.when}</span>
                    <span className="font-display text-5xl leading-none text-[#B83A52]">{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <span className="mt-10 flex h-12 w-12 items-center justify-center rounded-full bg-[#B83A52] text-[#FDF9F4]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-[1.45rem] !text-[#FDF9F4]">{step.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#D9C9BE]">{step.desc}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <CustomerReviewsSection />
      <StoreLocationSection />
      <LocalSeoFaqSection />
    </div>
  );
};
