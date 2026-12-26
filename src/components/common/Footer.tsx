import React from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  Phone,
  Twitter,
} from 'lucide-react';
import { isAnalyticsConfigured } from '../../utils/analytics';
import { useStore } from '../../context/StoreContext';
import {
  formatIndianMobileNumber,
  generateWhatsAppUrl,
  normalizeWhatsAppNumber,
  safeExternalUrl,
  WHATSAPP_ORDER_MESSAGE,
} from '../../utils/urls';
import { INSTAGRAM_PROFILE_URL } from '../../utils/businessLinks';
import { WhatsAppIcon } from './WhatsAppIcon';
import { RotatingStamp } from './Brand';

const currentYear = new Date().getFullYear();

export const Footer: React.FC = () => {
  const { settings, categories } = useStore();

  const instagramUrl = safeExternalUrl(settings.instagramUrl || INSTAGRAM_PROFILE_URL);
  const twitterUrl = safeExternalUrl(settings.twitterUrl);
  const zomatoUrl = safeExternalUrl(settings.zomatoUrl);
  const swiggyUrl = safeExternalUrl(settings.swiggyUrl);
  const phoneHref = `tel:${settings.phone.replace(/[^0-9+]/g, '') || '+919999101013'}`;
  const formattedPhone = formatIndianMobileNumber(settings.phone) || '+91 9999-10-10-13';
  const formattedWhatsApp = formatIndianMobileNumber(normalizeWhatsAppNumber(settings.whatsappNumber)) || '+91 9999-10-10-13';
  const whatsappUrl = generateWhatsAppUrl(settings.whatsappNumber, WHATSAPP_ORDER_MESSAGE);

  return (
    <footer className="site-footer relative overflow-hidden pb-28 pt-16 text-[#F8F1E9] md:pb-12 sm:pt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Studio Concierge Banner */}
        <div className="mb-14 flex flex-col items-start justify-between gap-6 border-b border-white/15 pb-12 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow-tag text-[11px] text-[#F2B8BF]">Jagat Farm · Gamma 1 · Greater Noida</p>
            <h2 className="mt-3 text-[2.6rem] leading-[0.92] !text-[#FDF9F4] sm:text-[4rem]">
              Planning a celebration today?
            </h2>
            <p className="mt-1 text-sm text-[#F2B8BF]">
              Speak directly with our Savitri Market studio for same-day flowers, cakes &amp; hampers.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={phoneHref}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 font-mono text-xs text-white transition-colors hover:bg-white/20"
            >
              <Phone className="h-4 w-4 text-[#F2B8BF]" />
              <span>{formattedPhone}</span>
            </a>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#B83A52] px-5 py-3 text-xs font-bold uppercase tracking-[0.06em] text-[#FDF9F4] transition-colors hover:bg-[#8E2840]"
            >
              <WhatsAppIcon className="h-4 w-4" color="#FDF9F4" />
              <span>WhatsApp Order</span>
            </a>
          </div>
        </div>

        {/* 4-Column Editorial Grid */}
        <div className="mb-10 grid grid-cols-1 items-start gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr_1.1fr] lg:gap-10">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="font-bagel text-3xl leading-none tracking-tight text-white">
                bakes<span className="text-[#F2B8BF]">n</span>blooms
              </p>
              <p className="eyebrow-tag text-[11px] leading-relaxed text-[#F2B8BF]">
                FNP Flowers · Bakery · Gift Hampers
              </p>
            </div>

            <p className="max-w-sm pt-1 text-sm leading-relaxed text-[#F2B8BF]">
              Fresh flowers, celebration cakes, bouquets and curated gift hampers at Savitri Market, Jagat Farm, Gamma 1, Greater Noida.
            </p>

            {(instagramUrl || twitterUrl) && (
              <div className="flex items-center gap-2.5 pt-1">
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow us on Instagram"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:border-[#B83A52] hover:bg-[#B83A52] hover:text-white"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                )}
                {twitterUrl && (
                  <a
                    href={twitterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow us on Twitter/X"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:border-[#B83A52] hover:bg-[#B83A52] hover:text-white"
                  >
                    <Twitter className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}

            {(zomatoUrl || swiggyUrl) && (
              <div className="grid max-w-sm grid-cols-2 gap-3 pt-2">
                {zomatoUrl && (
                  <a
                    href={zomatoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-h-14 items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 transition-colors hover:border-[#E23744]/70 hover:bg-white/10"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white">
                      <img src="/brand-icons/zomato.svg" alt="" width={20} height={20} loading="lazy" className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] text-[#F2B8BF]">Order on</span>
                      <span className="block text-xs font-semibold text-white">Zomato</span>
                    </span>
                    <ExternalLink className="ml-auto h-3.5 w-3.5 shrink-0 text-[#E23744]" />
                  </a>
                )}
                {swiggyUrl && (
                  <a
                    href={swiggyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-h-14 items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 transition-colors hover:border-[#FC8019]/70 hover:bg-white/10"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white">
                      <img src="/brand-icons/swiggy.svg" alt="" width={20} height={20} loading="lazy" className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] text-[#F2B8BF]">Order on</span>
                      <span className="block text-xs font-semibold text-white">Swiggy</span>
                    </span>
                    <ExternalLink className="ml-auto h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="eyebrow-tag text-[11px] text-[#F2B8BF]">Collections</h2>
            <ul className="space-y-2.5 text-sm">
              {categories
                .filter((category) => category.active)
                .sort((a, b) => a.displayOrder - b.displayOrder)
                .map((cat) => (
                  <li key={cat.id}>
                    <Link to={`/category/${cat.slug}`} className="text-[#E9DCD2] transition-colors hover:text-white">
                      {cat.name}
                    </Link>
                  </li>
                ))}
              <li className="pt-2 border-t border-white/15">
                <Link to="/shop" className="text-[#F2B8BF] transition-colors hover:underline font-semibold text-xs">
                  Browse All Collections &rarr;
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="eyebrow-tag text-[11px] text-[#F2B8BF]">Studio &amp; Info</h2>
            <ul className="space-y-2.5 text-sm text-[#E9DCD2]">
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact &amp; Directions</Link></li>
              <li><Link to="/showroom" className="hover:text-white transition-colors">TV Showroom Display</Link></li>
              <li><Link to="/links" className="hover:text-white transition-colors">Official Store Links</Link></li>
              <li><Link to="/shipping-and-delivery" className="hover:text-white transition-colors">Delivery Policy</Link></li>
              <li><Link to="/returns-policy" className="hover:text-white transition-colors">Refund Policy</Link></li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="eyebrow-tag text-[11px] text-[#F2B8BF]">Visit Studio</h2>
            <div className="space-y-3.5 text-xs text-[#F2B8BF]">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B8BF]" />
                <p className="leading-relaxed">{settings.address}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#F2B8BF]" />
                <a href={phoneHref} className="hover:text-white font-semibold">
                  {formattedPhone}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <WhatsAppIcon className="h-4 w-4 shrink-0 text-[#F2B8BF]" />
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white text-[#F2B8BF] font-semibold">
                  WhatsApp: {formattedWhatsApp}
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B8BF]" />
                <span>{settings.openingHours}</span>
              </div>
              <div className="pt-2 border-t border-white/15">
                <a
                  href={safeExternalUrl(settings.mapsUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#F2B8BF] hover:underline font-semibold"
                >
                  <span>Google Maps Directions</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="relative mb-8 select-none" aria-hidden="true">
          <p className="bnb-wordmark whitespace-nowrap text-[10.6vw] xl:text-[8.6rem]">bakes n blooms</p>
          <RotatingStamp tone="cream" className="absolute -top-16 right-0 hidden h-[110px] w-[110px] lg:block" />
        </div>

        <div className="relative flex flex-col items-center gap-4 border-t border-white/15 pt-6 text-xs text-[#F2B8BF] sm:flex-row">
          <p>&copy; {currentYear} Bakes N Blooms. All rights reserved.</p>
          <nav aria-label="Footer legal and consumer rights navigation" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:max-w-xl sm:mx-auto text-center">
            <Link to="/privacy-policy" className="inline-flex min-h-6 items-center hover:text-white transition-colors">Privacy Policy</Link>
            <span aria-hidden="true">&bull;</span>
            <Link to="/terms-and-conditions" className="inline-flex min-h-6 items-center hover:text-white transition-colors">Terms &amp; Conditions</Link>
            <span aria-hidden="true">&bull;</span>
            <Link to="/data-request" className="inline-flex min-h-6 items-center hover:text-white transition-colors">Data Rights (DPDP)</Link>
            <span aria-hidden="true">&bull;</span>
            <Link to="/unsubscribe" className="inline-flex min-h-6 items-center hover:text-white transition-colors">Marketing Opt-Out</Link>
            {isAnalyticsConfigured() && (
              <>
                <span aria-hidden="true">&bull;</span>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('openCookiePreferences'))}
                  className="hover:text-white transition-colors cursor-pointer text-[#F2B8BF] underline underline-offset-2"
                >
                  Cookie Settings
                </button>
              </>
            )}
          </nav>
          <a
            href="https://ybgp.in"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Looking to grow your business? Designed and developed by YBGP. Visit ybgp.in"
            className="flex w-full max-w-[24.5rem] items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-left transition-colors hover:bg-white/10 sm:ml-auto sm:gap-3 sm:px-4"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="whitespace-nowrap text-xs font-semibold leading-snug text-white sm:text-[13px]">Looking to grow your business?</span>
              <span className="whitespace-nowrap text-[11px] leading-snug text-[#F2B8BF] sm:text-xs">Designed and developed by YBGP</span>
            </span>
            <span className="flex h-9 w-16 shrink-0 items-center justify-center rounded-lg bg-white px-2 sm:h-10 sm:w-24">
              <img src="/ybgp-logo-240w.webp" alt="Designed and developed by YBGP" width={240} height={96} loading="lazy" decoding="async" className="h-auto max-h-7 w-full object-contain" />
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
};
