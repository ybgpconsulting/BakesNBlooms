import React, { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, Share2 } from 'lucide-react';
import { PRODUCT_HERO_IMAGE_SIZES, getResponsiveSrcSet, getSizedImageSrc } from '../../utils/imageUrls';

interface MobileProductGalleryProps {
  images: string[];
  name: string;
  discountPercent: number;
  available: boolean;
}

const overlayButton =
  'pressable flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#2E1A16] shadow-[0_6px_16px_-6px_rgba(48,37,31,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83A52]';

/** Phone gallery: edge-to-edge swipeable photos with app-style back and share buttons. */
export const MobileProductGallery: React.FC<MobileProductGalleryProps> = ({ images, name, discountPercent, available }) => {
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const onScroll = () => {
    const rail = railRef.current;
    if (!rail || rail.clientWidth === 0) return;
    const next = Math.round(rail.scrollLeft / rail.clientWidth);
    if (next !== index) setIndex(next);
  };

  const goTo = (target: number) => {
    const rail = railRef.current;
    rail?.scrollTo({ left: target * rail.clientWidth, behavior: 'smooth' });
  };

  // Opened directly (no in-app history): go to the shop instead of leaving the site.
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/shop'));

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: name, text: `${name} from Bakes N Blooms`, url });
      } catch {
        /* dismissed */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="relative -mx-4 md:hidden">
      <div
        ref={railRef}
        onScroll={onScroll}
        className="snap-rail aspect-square bg-[#F3E8DC]"
        style={{ scrollPaddingInline: 0 }}
        aria-label={`${name} photos`}
      >
        {images.length > 0 ? (
          images.map((img, i) => (
            <img
              key={img}
              src={getSizedImageSrc(img, 720)}
              srcSet={getResponsiveSrcSet(img)}
              sizes={PRODUCT_HERO_IMAGE_SIZES}
              alt={i === 0 ? name : `${name}, photo ${i + 1}`}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : 'auto'}
              decoding="async"
              width={720}
              height={720}
              className="h-full w-full shrink-0 object-cover"
            />
          ))
        ) : (
          <div className="flex h-full w-full shrink-0 items-center justify-center text-sm text-[#6E5A52]">
            Product image not available
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3">
        <button type="button" onClick={goBack} aria-label="Go back" className={`pointer-events-auto ${overlayButton}`}>
          <ChevronLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2.2} />
        </button>
        <button
          type="button"
          onClick={share}
          aria-label={copied ? 'Link copied' : `Share ${name}`}
          className={`pointer-events-auto ${overlayButton}`}
        >
          {copied ? (
            <Check aria-hidden="true" className="pop-in h-[18px] w-[18px] text-[#b83a52]" strokeWidth={2.6} />
          ) : (
            <Share2 aria-hidden="true" className="h-[18px] w-[18px]" />
          )}
        </button>
      </div>

      {discountPercent > 0 && (
        <span className="absolute bottom-10 left-4 rounded-full bg-[#2E1A16] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow">
          {discountPercent}% off
        </span>
      )}

      {images.length > 1 && (
        <div className="absolute inset-x-0 bottom-8 flex justify-center">
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show photo ${i + 1} of ${images.length}`}
              aria-current={i === index ? 'true' : undefined}
              className="flex h-6 min-w-6 items-center justify-center px-1"
            >
              <span
                className={`block h-1.5 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.25)] transition-all duration-300 ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/65'}`}
              />
            </button>
          ))}
        </div>
      )}

      {!available && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#2E1A16]/45">
          <span className="rounded-full bg-[#F8F1E9] px-5 py-2.5 font-serif text-sm font-bold uppercase tracking-wider text-[#2E1A16] shadow-lg">
            Sold Out
          </span>
        </div>
      )}
    </div>
  );
};
