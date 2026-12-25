import React from 'react';
import { Link } from 'react-router-dom';
import { Cake, Compass, Flower2, Gift, Home, MapPin } from 'lucide-react';
import { SEO } from '../components/common/SEO';
import { WhatsAppIcon } from '../components/common/WhatsAppIcon';
import { useStore } from '../context/StoreContext';
import { generateWhatsAppUrl } from '../utils/urls';

export const NotFoundPage: React.FC = () => {
  const { settings } = useStore();
  const whatsappUrl = generateWhatsAppUrl(
    settings.whatsappNumber,
    'Hi Bakes N Blooms, I was looking for a page or item on your website that could not be found. Could you please help me with what is available?'
  );

  return (
    <div className="min-h-[75vh] bg-[#F8F1E9] text-[#2E1A16] py-16 sm:py-24 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <SEO
        title="Page Not Found (404) | Bakes N Blooms Jagat Farm, Greater Noida"
        description="The page you requested could not be found. Browse the Bakes N Blooms catalogue or contact our Jagat Farm, Greater Noida shop."
        noindex={true}
        robots="noindex,nofollow"
        omitCanonical={true}
      />

      <div className="max-w-2xl w-full text-center space-y-8 bg-white rounded-3xl p-8 sm:p-14 border border-[#E7DACB] shadow-[0_12px_40px_rgba(48,37,31,0.06)]">
        {/* Decorative Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F8F1E9] border border-[#E7DACB] text-[#B83A52] text-xs font-bold uppercase tracking-[0.2em]">
          <Compass className="w-3.5 h-3.5 text-[#B83A52]" />
          <span>Error 404 • Page Not Found</span>
        </div>

        {/* Heading & Explanation */}
        <div className="space-y-3">
          <h1 className="font-serif text-[3rem] sm:text-6xl text-[#2E1A16] leading-[0.92]">
            Lost in the Sweetness?
          </h1>
          <p className="text-sm sm:text-base text-[#6E5A52] max-w-lg mx-auto leading-relaxed">
            The page you requested doesn’t exist or has moved. Explore the current catalogue or contact Bakes N Blooms in Jagat Farm, Gamma 1, Greater Noida.
          </p>
        </div>

        {/* Quick Nav Destination Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <Link
            to="/category/cakes"
            className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] hover:border-[#B83A52] hover:bg-white transition-all shadow-2xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-full bg-white border border-[#E7DACB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
              <Cake className="w-5 h-5 text-[#B83A52]" />
            </div>
            <span className="font-serif font-bold text-sm text-[#2E1A16]">Cakes</span>
            <span className="text-[11px] text-[#6E5A52] mt-0.5">Current catalogue</span>
          </Link>

          <Link
            to="/category/flowers"
            className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] hover:border-[#B83A52] hover:bg-white transition-all shadow-2xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-full bg-white border border-[#E7DACB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
              <Flower2 className="w-5 h-5 text-[#B83A52]" />
            </div>
            <span className="font-serif font-bold text-sm text-[#2E1A16]">Flowers</span>
            <span className="text-[11px] text-[#6E5A52] mt-0.5">Current catalogue</span>
          </Link>

          <Link
            to="/shop"
            className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] hover:border-[#B83A52] hover:bg-white transition-all shadow-2xs hover:shadow-sm"
          >
            <div className="w-10 h-10 rounded-full bg-white border border-[#E7DACB] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
              <Gift className="w-5 h-5 text-[#B83A52]" />
            </div>
            <span className="font-serif font-bold text-sm text-[#2E1A16]">All Creations</span>
            <span className="text-[11px] text-[#6E5A52] mt-0.5">Full Catalogue</span>
          </Link>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4 border-t border-[#E7DACB]">
          <Link
            to="/"
            className="btn-editorial-primary editorial-shimmer inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-xs font-semibold tracking-wider text-white"
          >
            <Home className="w-4 h-4 text-[#B83A52]" />
            <span>Return to Storefront</span>
          </Link>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-editorial-whatsapp inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-xs font-semibold tracking-wider text-white"
          >
            <WhatsAppIcon className="w-4 h-4 text-white" />
            <span>Ask on WhatsApp</span>
          </a>
        </div>

        {/* Local Address Reminder */}
        <div className="pt-2 text-xs text-[#6E5A52] flex items-center justify-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#B83A52] shrink-0" />
          <span>Shop No 1, S Block, Savitri Market, Jagat Farm, Gamma 1, Greater Noida 201310</span>
        </div>
      </div>
    </div>
  );
};
