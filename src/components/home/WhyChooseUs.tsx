import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cake, Gift, Heart, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { useGoogleRating } from '../../hooks/useGoogleRating';
import { withGoogleRating } from '../../utils/googleRating';
import { useStore } from '../../context/StoreContext';

const ICON_MAP: Record<string, React.ReactNode> = {
  Cake: <Cake className="w-5 h-5 text-[#2E1A16]" />,
  Gift: <Gift className="w-5 h-5 text-[#2E1A16]" />,
  MapPin: <MapPin className="w-5 h-5 text-[#2E1A16]" />,
  MessageCircle: <WhatsAppIcon className="w-5 h-5 text-[#b83a52]" />,
  Truck: <Truck className="w-5 h-5 text-[#2E1A16]" />,
};

export const WhyChooseUs: React.FC = () => {
  const { homepageConfig, products, settings } = useStore();
  const google = useGoogleRating();
  const points = (homepageConfig.whyUsPoints || []).map((point) => ({
    ...point,
    title: withGoogleRating(point.title, google),
    description: withGoogleRating(point.description, google),
  }));
  const editorialProduct = products.find(
    (product) => product.available && product.images.some(Boolean)
  );
  const editorialImage =
    editorialProduct?.images.find(Boolean) || '/social-share-1200x630.jpg';
  const shortAddress = settings.address.split(',').slice(0, 2).join(', ');

  return (
    <section className="py-16 sm:py-24 bg-[#F8F1E9] border-b border-[#E7DACB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 sm:space-y-24">
        
        {/* Part 1: Brand Story — Rich Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          
          {/* Visual Atelier Showcase */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden border border-[#E7DACB] aspect-[4/3] sm:aspect-[16/11] bg-white shadow-md">
              <img
                src={editorialImage}
                alt={editorialProduct?.name || 'Cakes, flowers and gift hampers at Bakes N Blooms'}
                loading="lazy"
                decoding="async"
                width={700}
                height={500}
                className="w-full h-full object-cover"
              />
            </div>
            
            {/* Small accent floating stat pill */}
            <div className="absolute -bottom-4 right-4 sm:right-8 bg-white p-4 rounded-2xl border border-[#E7DACB] shadow-lg flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#F8F1E9] border border-[#B83A52] flex items-center justify-center">
                <Heart className="w-5 h-5 text-[#B83A52] fill-[#B83A52]/20" />
              </div>
              <div>
                <p className="font-serif font-bold text-sm text-[#2E1A16]">Bakes N Blooms</p>
                <p className="line-clamp-2 text-xs text-[#6E5A52]">{shortAddress}</p>
              </div>
            </div>
          </div>

          {/* Narrative Content */}
          <div className="lg:col-span-6 space-y-5 text-left">
            <span className="eyebrow-tag text-[#b83a52]">Bakes N Blooms · Jagat Farm, Greater Noida</span>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[#2E1A16] tracking-tight leading-[1.15]">
              Fresh flowers, delicious cakes and curated gift hampers
            </h2>
            <p className="text-sm sm:text-base text-[#6E5A52] leading-relaxed">
              Bakes N Blooms (FNP Flowers, Bakery &amp; Gifts Hampers) is located at Savitri Market, Jagat Farm, Gamma 1, Greater Noida.
            </p>
            <p className="text-sm sm:text-base text-[#6E5A52] leading-relaxed">
              Review product details and contact the store to confirm availability, options and delivery before ordering.
            </p>

            <div className="pt-2">
              <Link
                to="/about"
                className="btn-editorial-secondary inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold"
              >
                <span>Learn about our store</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#B83A52]" />
              </Link>
            </div>
          </div>

        </div>

        {/* Part 2: Why Bakes N Blooms — Genuine Selling Points */}
        <div className="pt-8 sm:pt-12 border-t border-[#E7DACB]">
          <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
            <span className="eyebrow-tag text-[#8E2840] block mb-2">Made to match the moment</span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#2E1A16] tracking-tight">
              Pick the perfect gift for the occasion
            </h2>
            <p className="text-sm sm:text-base text-[#6E5A52] mt-2 font-normal">
              Explore our current collection of celebration cakes, flowers, bouquets, and thoughtful gifts made to feel personal.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
            {points.map((pt, idx) => (
              <div
                key={idx}
                className="editorial-card bg-white rounded-2xl p-6 border border-[#E7DACB] flex flex-col items-start"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F8F1E9] border border-[#E7DACB] flex items-center justify-center mb-4 text-[#2E1A16]">
                  {ICON_MAP[pt.icon] || <ShieldCheck className="w-5 h-5 text-[#2E1A16]" />}
                </div>
                <h3 className="font-serif text-base sm:text-lg font-bold text-[#2E1A16] mb-1.5 leading-snug">
                  {pt.title}
                </h3>
                <p className="text-xs text-[#6E5A52] leading-relaxed font-normal">
                  {pt.description}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};
