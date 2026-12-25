import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, Plus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { Product } from '../../types';
import { getLowestPrice, hasMultipleWeightPrices } from '../../utils/productPricing';
import { getResponsiveSrcSet, getSizedImageSrc } from '../../utils/imageUrls';
import { QuickViewModal } from './QuickViewModal';

interface ProductCardProps {
  product: Product;
  /** For cards visible as the page opens: load the photo at once and skip the fade. */
  priority?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, priority = false }) => {
  const { addToCart } = useCart();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(addedTimer.current), []);
  // Cached photos can finish before React attaches onLoad.
  const imageRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setImageLoaded(true);
  }, []);

  const lowest = getLowestPrice(product);
  const hasVariants = hasMultipleWeightPrices(product);

  const discountPercent =
    lowest.oldPrice && lowest.oldPrice > lowest.price
      ? Math.round(((lowest.oldPrice - lowest.price) / lowest.oldPrice) * 100)
      : 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.available) return;
    if (hasVariants || product.allowFlavourSelection) {
      setQuickViewOpen(true);
      return;
    }
    const defaultWeight = product.weightOptions?.[0];
    addToCart(product, 1, defaultWeight, undefined, lowest.price);
    // App-style confirmation: a tick on the button and a light tap on phones that support it.
    navigator.vibrate?.(12);
    setJustAdded(true);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setJustAdded(false), 1400);
  };

  const primaryImage =
    product.images && product.images.length > 0
      ? product.images[0]
      : '/social-share-1200x630.jpg';

  const secondaryImage =
    product.images && product.images.length > 1 ? product.images[1] : primaryImage;
  const displayedImage =
    isHovered && secondaryImage !== primaryImage ? secondaryImage : primaryImage;

  const badge =
    discountPercent > 0 ? `${discountPercent}% off` : product.bestseller ? 'Bestseller' : product.featured ? 'Featured' : product.categoryName;
  const details = (product.weightOptions?.length ? product.weightOptions.slice(0, 3) : []).join(' · ');

  return (
    <>
      <div
        className="group relative flex h-full flex-col"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Photo */}
        <div className="relative">
          <Link
            to={`/product/${product.slug}`}
            className={`skeleton relative block aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-[#EFE5DA] sm:rounded-[1.75rem] ${imageLoaded ? 'is-loaded' : ''}`}
          >
            <img
              ref={imageRef}
              onLoad={() => setImageLoaded(true)}
              src={getSizedImageSrc(displayedImage, 480)}
              srcSet={getResponsiveSrcSet(displayedImage)}
              sizes="(min-width: 1280px) 320px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 48vw"
              alt={product.name}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
              width={400}
              height={500}
              className={`${priority ? '' : 'fade-img'} h-full w-full object-cover duration-700 group-hover:scale-[1.04] ${imageLoaded ? 'is-loaded' : ''}`}
            />

            {badge && (
              <span
                className={`pointer-events-none absolute left-2.5 top-2.5 z-10 max-w-[80%] truncate rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] sm:left-3.5 sm:top-3.5 sm:px-3 ${
                  discountPercent > 0 || product.bestseller ? 'bg-[#B83A52] text-[#FDF9F4]' : 'bg-[#FDF9F4] text-[#2E1A16]'
                }`}
              >
                {badge}
              </span>
            )}

            {!product.available && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#F8F1E9]/75 backdrop-blur-[2px]">
                <span className="rounded-full bg-[#2E1A16] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#FDF9F4]">Sold out</span>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setQuickViewOpen(true);
              }}
              aria-label={`Quick view ${product.name}`}
              className="absolute right-3.5 top-3.5 z-10 hidden h-9 w-9 items-center justify-center rounded-full bg-[#FDF9F4] text-[#2E1A16] opacity-0 shadow-md transition-all duration-200 hover:bg-[#2E1A16] hover:text-[#FDF9F4] group-hover:opacity-100 sm:flex"
            >
              <Eye className="h-4 w-4" />
            </button>
          </Link>

          {/* Round add button sitting on the photo */}
          <button
            onClick={handleAddToCart}
            disabled={!product.available}
            aria-label={hasVariants ? `Select options for ${product.name}` : `Add ${product.name} to cart`}
            className={`pressable absolute bottom-2.5 right-2.5 z-10 inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-bold uppercase tracking-[0.06em] shadow-[0_10px_22px_-10px_rgba(46,26,22,0.7)] transition-all sm:bottom-3.5 sm:right-3.5 sm:px-4 ${
              product.available
                ? 'bg-[#B83A52] text-[#FDF9F4] hover:bg-[#8E2840]'
                : 'cursor-not-allowed bg-[#EFE5DA] text-[#9C8A80]'
            }`}
          >
            {justAdded ? (
              <Check key="added" aria-hidden="true" className="pop-in h-4 w-4" strokeWidth={3} />
            ) : (
              <Plus aria-hidden="true" className="h-4 w-4" />
            )}
            <span className="sr-only sm:not-sr-only">{justAdded ? 'Added' : hasVariants ? 'Choose' : 'Add'}</span>
          </button>
        </div>

        {/* Title, price, details */}
        <div className="flex flex-1 flex-col px-0.5 pt-3 sm:pt-4">
          <div className="flex items-start justify-between gap-3">
            <Link
              to={`/product/${product.slug}`}
              className="line-clamp-2 font-bagel text-[15px] leading-[1.15] text-[#2E1A16] transition-colors hover:text-[#B83A52] sm:text-[1.2rem]"
            >
              {product.name}
            </Link>
            <span className="shrink-0 pt-0.5 text-right font-mono text-[12px] leading-tight text-[#2E1A16] sm:text-[13px]">
              <span className="text-[#9C8A80]">{hasVariants ? 'from ' : ''}</span>₹{lowest.price.toLocaleString('en-IN')}
              {lowest.oldPrice && lowest.oldPrice > lowest.price && (
                <span className="block text-[11px] text-[#9C8A80] line-through">₹{lowest.oldPrice.toLocaleString('en-IN')}</span>
              )}
            </span>
          </div>
          {(details || product.categoryName) && (
            <p className="mt-1.5 truncate font-mono text-[11px] text-[#6E5A52] sm:text-[12px]">
              {details || product.categoryName}
            </p>
          )}
        </div>
      </div>

      {/* Quick View Modal */}
      {quickViewOpen && (
        <QuickViewModal product={product} onClose={() => setQuickViewOpen(false)} />
      )}
    </>
  );
};
