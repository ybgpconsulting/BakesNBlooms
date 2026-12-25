import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  Clock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { ProductCard } from '../components/products/ProductCard';
import { MobileProductGallery } from '../components/products/MobileProductGallery';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { WhatsAppIcon } from '../components/common/WhatsAppIcon';
import { getProductMetaDescription, getProductionUrl } from '../utils/seo';
import { getLowestWeightOption, getWeightPrice } from '../utils/productPricing';
import { CAKE_FLAVOURS } from '../data/cakeFlavours';
import { useDeliveryAvailability } from '../context/DeliveryContext';
import { PRODUCT_HERO_IMAGE_SIZES, getResponsiveSrcSet, getSizedImageSrc } from '../utils/imageUrls';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { products, settings, loading, productsError, refreshData } = useStore();
  const { addToCart, generateSingleProductWhatsAppUrl } = useCart();
  const { openDeliveryGate, verifiedLocation } = useDeliveryAvailability();

  const product = useMemo(() => {
    return products.find((p) => p.slug === slug || p.id === slug);
  }, [products, slug]);


  const [activeImage, setActiveImage] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedWeight, setSelectedWeight] = useState<string | undefined>(undefined);
  const [selectedFlavour, setSelectedFlavour] = useState<string | undefined>(undefined);
  const [flavourPrompted, setFlavourPrompted] = useState(false);
  const [customMessage, setCustomMessage] = useState<string>('');
  const [justAdded, setJustAdded] = useState(false);
  const addedTimer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(addedTimer.current), []);

  // Sync initial state when product loads
  React.useEffect(() => {
    if (product) {
      // oxlint-disable-next-line react/set-state-in-effect -- resets selections when navigating to another product (reads ?weight= from the URL).
      setActiveImage(product.images?.[0] || '');
      const requestedWeight = searchParams.get('weight')?.trim().toLowerCase();
      const requestedVariant = requestedWeight
        ? product.weightPrices?.find((variant) => variant.weight.trim().toLowerCase() === requestedWeight)
        : undefined;
      setSelectedWeight(requestedVariant?.weight ?? getLowestWeightOption(product));
      setSelectedFlavour(undefined);
      setQuantity(1);
      setCustomMessage('');
    }
  }, [product, searchParams]);

  const currentPricing = useMemo(() => {
    if (!product) return { price: 0 };
    return getWeightPrice(product, selectedWeight);
  }, [product, selectedWeight]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-6 text-center text-[#6E5A52]"
      >
        <span className="w-8 h-8 border-2 border-[#FF6B4A] border-t-transparent rounded-full animate-spin" />
        <span>Checking current product availability…</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center text-[#2E1A16]">
        <SEO title="Product Not Found | Bakes N Blooms" description="This product is not available. Browse the current Bakes N Blooms catalogue." noindex omitCanonical />
        <h1 className="font-serif text-3xl font-bold text-[#2E1A16] mb-2">
          {productsError ? 'Availability Could Not Be Checked' : 'Creation Not Found'}
        </h1>
        <p className="text-[#6E5A52] mb-6">
          {productsError
            ? 'We could not load the current catalogue. Please retry before assuming this item is unavailable.'
            : 'The item you are searching for is no longer available in our boutique.'}
        </p>
        {productsError && (
          <button
            type="button"
            onClick={() => { void refreshData(); }}
            className="btn-editorial-primary px-6 py-3 rounded-full text-xs font-semibold mb-3"
          >
            Retry
          </button>
        )}
        <Link
          to="/shop"
          className="btn-editorial-primary px-6 py-3 rounded-full text-xs font-semibold"
        >
          Explore All Products
        </Link>
      </div>
    );
  }

  const discountPercent =
    currentPricing.oldPrice && currentPricing.oldPrice > currentPricing.price
      ? Math.round(((currentPricing.oldPrice - currentPricing.price) / currentPricing.oldPrice) * 100)
      : 0;

  const needsFlavour = Boolean(product.allowFlavourSelection && !selectedFlavour);

  /** Instead of a dead disabled button, take the shopper to the missing flavour choice. */
  const promptForFlavour = () => {
    setFlavourPrompted(true);
    const select = document.getElementById('cake-flavour');
    select?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    select?.focus({ preventScroll: true });
  };

  const handleAddToCart = () => {
    if (!product.available) return;
    if (needsFlavour) {
      promptForFlavour();
      return;
    }
    addToCart(product, quantity, selectedWeight, customMessage, currentPricing.price, selectedFlavour);
    navigator.vibrate?.(12);
    setJustAdded(true);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setJustAdded(false), 1600);
  };

  const directWhatsAppUrl = generateSingleProductWhatsAppUrl(
    product,
    settings,
    quantity,
    selectedWeight,
    customMessage,
    currentPricing.price,
    selectedFlavour
  );

  // Related products from same category
  const relatedProducts = products
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);

  const productUrl = getProductionUrl(`/product/${product.slug}`);
  const offerUrl = selectedWeight && product.weightPrices && product.weightPrices.length > 1
    ? `${productUrl}?weight=${encodeURIComponent(selectedWeight)}`
    : productUrl;
  const productImages = product.images.map((image) => (image.startsWith('/') ? getProductionUrl(image) : image));
  const mainImage = activeImage || product.images[0];
  const productSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        url: productUrl,
        name: product.name,
        ...(productImages.length > 0 ? { image: productImages } : {}),
        description: product.description,
        ...(product.sku || product.id ? { sku: product.sku || product.id } : {}),
        brand: { '@type': 'Brand', name: 'Bakes N Blooms' },
        itemCondition: 'https://schema.org/NewCondition',
        offers: {
          '@type': 'Offer',
          url: offerUrl,
          priceCurrency: 'INR',
          price: currentPricing.price,
          availability: product.available
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: {
            '@type': 'Organization',
            '@id': `${getProductionUrl('/')}#localbusiness`,
            name: 'Bakes N Blooms',
            url: getProductionUrl('/'),
          },
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: getProductionUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Shop', item: getProductionUrl('/shop') },
          ...(product.categorySlug
            ? [{ '@type': 'ListItem', position: 3, name: product.categoryName || 'Category', item: getProductionUrl(`/category/${product.categorySlug}`) }]
            : []),
          { '@type': 'ListItem', position: product.categorySlug ? 4 : 3, name: product.name, item: productUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen text-[#2E1A16] pb-36 md:py-16">
      <SEO
        title={`${product.name} | Bakes N Blooms, Jagat Farm, Greater Noida`}
        description={getProductMetaDescription(product)}
        canonical={productUrl}
        image={product.images?.[0]}
        imageAlt={`${product.name} from Bakes N Blooms`}
        schema={productSchema}
        noindex={!product.description.trim() || !product.images.length || !(currentPricing.price > 0)}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="hidden md:block">
        <Breadcrumbs
          items={[
            { label: 'Shop', path: '/shop' },
            ...(product.categorySlug && product.categoryName
              ? [{ label: product.categoryName, path: `/category/${product.categorySlug}` }]
              : []),
            { label: product.name },
          ]}
        />
        </div>

        {productsError && (
          <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Showing saved catalogue details; live product availability could not be verified.
          </p>
        )}
        
        {/* Product Showcase Grid */}
        <div className="mb-10 md:mb-16 md:rounded-3xl md:border md:border-[#E7DACB] md:bg-white md:p-7 md:shadow-xs lg:p-8">
          <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10">
            
            {/* Gallery Column (6 cols) */}
            <div className="min-w-0 lg:col-span-7">
              <MobileProductGallery
                images={product.images ?? []}
                name={product.name}
                discountPercent={discountPercent}
                available={product.available}
              />
              <div className="hidden space-y-4 md:block">
              {/* Primary Image View */}
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-[#E7DACB] bg-[#F8F1E9] shadow-inner sm:aspect-[5/4] lg:aspect-[4/3]">
                {mainImage ? (
                  <img
                    src={getSizedImageSrc(mainImage, 720)}
                    srcSet={getResponsiveSrcSet(mainImage)}
                    sizes={PRODUCT_HERO_IMAGE_SIZES}
                    alt={product.name}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    width={600}
                    height={600}
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-6 text-center text-sm text-[#6E5A52]">
                    Product image not available
                  </div>
                )}

                {discountPercent > 0 && (
                  <span className="absolute top-4 left-4 bg-[#F2B8BF] text-[#2E1A16] text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-md shadow-sm">
                    {discountPercent}% OFF
                  </span>
                )}

                {!product.available && (
                  <div className="absolute inset-0 bg-[#2E1A16]/60 backdrop-blur-sm flex items-center justify-center">
                    <span className="bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] font-serif font-bold text-sm px-5 py-2.5 rounded-full uppercase tracking-wider shadow-lg">
                      Sold Out
                    </span>
                  </div>
                )}
              </div>

              {/* Thumbnails row */}
              {product.images && product.images.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {product.images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImage(img)}
                      aria-label={`View ${product.name} photo ${idx + 1}`}
                      className={`w-20 h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                        activeImage === img
                          ? 'border-[#2E1A16] scale-105 shadow-sm'
                          : 'border-[#E7DACB] opacity-60 hover:opacity-100 hover:border-[#B83A52]'
                      }`}
                    >
                      <img
                        src={getSizedImageSrc(img, 240)}
                        alt={`${product.name}, view ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        width={80}
                        height={80}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
              </div>
            </div>

            {/* Product Details & Selection Column (6 cols) */}
            <div className="relative flex min-w-0 flex-col justify-between space-y-6 rounded-3xl border border-[#E7DACB] bg-[#F8F1E9] p-5 max-md:-mx-4 max-md:-mt-12 max-md:rounded-b-none max-md:rounded-t-[1.75rem] max-md:border-x-0 max-md:border-b-0 max-md:pt-6 max-md:shadow-[0_-12px_30px_-20px_rgba(48,37,31,0.35)] max-md:before:absolute max-md:before:left-1/2 max-md:before:top-2.5 max-md:before:h-1 max-md:before:w-10 max-md:before:-translate-x-1/2 max-md:before:rounded-full max-md:before:bg-[#E2D8CA] max-md:before:content-[''] sm:p-7 lg:sticky lg:top-28 lg:col-span-5 lg:self-start lg:p-8">
              <div>
                {/* Category & Availability Badge */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[11px] font-bold text-[#8E2840] uppercase tracking-[0.18em]">
                    {product.categoryName || 'Catalogue'}
                  </span>
                  <span className="text-[#E7DACB]">•</span>
                  {product.available ? (
                    <span className="text-xs bg-[#b83a52]/10 text-[#b83a52] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1.5 border border-[#b83a52]/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b83a52] inline-block" />
                      Ready to order
                    </span>
                  ) : (
                    <span className="text-xs bg-[#F8F1E9] text-[#6E5A52] font-semibold px-2.5 py-0.5 rounded-full border border-[#E7DACB]">
                      Currently Unavailable
                    </span>
                  )}
                </div>

                {/* Title */}
                <h1 className="font-serif text-[2.6rem] sm:text-[3.4rem] lg:text-[4.2rem] text-[#2E1A16] leading-[0.92]">
                  {product.name}
                </h1>

                {/* Price Display */}
                <div className="flex items-baseline gap-3 mt-3">
                  <span className="font-serif text-3xl sm:text-4xl font-bold text-[#2E1A16]">₹{currentPricing.price}</span>
                  {currentPricing.oldPrice && currentPricing.oldPrice > currentPricing.price && (
                    <>
                      <span className="text-base text-[#6E5A52] line-through">₹{currentPricing.oldPrice}</span>
                      <span className="text-xs bg-[#F2B8BF] text-[#2E1A16] font-bold px-2.5 py-0.5 rounded-md">
                        Save ₹{currentPricing.oldPrice - currentPricing.price}
                      </span>
                    </>
                  )}
                </div>

                {/* Description */}
                <div className="mt-4 pt-4 border-t border-[#E7DACB]">
                  <p className="text-sm text-[#6E5A52] leading-relaxed">
                    {product.description}
                  </p>
                </div>

                {/* Weight Options */}
                {product.weightOptions && product.weightOptions.length > 0 && (
                  <div className="mt-5">
                    <p id="product-detail-size-label" className="block text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2">
                      Select Size / Weight
                    </p>
                    <div role="group" aria-labelledby="product-detail-size-label" className="flex flex-wrap gap-2.5">
                      {product.weightOptions.map((weight) => {
                        const wp = getWeightPrice(product, weight);
                        const hasCustomRate = Boolean(product.weightPrices && product.weightPrices.length > 0);
                        return (
                          <button
                            key={weight}
                            type="button"
                            onClick={() => setSelectedWeight(weight)}
                            className={`px-4 py-2 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5 cursor-pointer ${
                              selectedWeight === weight
                                ? 'bg-[#2E1A16] text-[#F8F1E9] border-[#2E1A16] shadow-sm'
                                : 'bg-[#F8F1E9] text-[#6E5A52] border border-[#E7DACB] hover:border-[#2E1A16] hover:text-[#2E1A16]'
                            }`}
                          >
                            <span>{weight}</span>
                            {hasCustomRate && (
                              <span className={`text-[11px] font-semibold ${selectedWeight === weight ? 'text-[#F8F1E9]/80' : 'text-[#6E5A52]'}`}>
                                (₹{wp.price})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {product.allowFlavourSelection && (
                  <div className="mt-5">
                    <label htmlFor="cake-flavour" className="block text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2">
                      Select Cake Flavour *
                    </label>
                    <select
                      id="cake-flavour"
                      required
                      aria-invalid={flavourPrompted && needsFlavour ? true : undefined}
                      aria-describedby={flavourPrompted && needsFlavour ? 'cake-flavour-hint' : undefined}
                      value={selectedFlavour || ''}
                      onChange={(event) => setSelectedFlavour(event.target.value || undefined)}
                      className={`w-full min-h-12 px-4 py-2.5 bg-[#F8F1E9] border text-[#2E1A16] rounded-xl text-base sm:text-sm focus:border-[#2E1A16] focus:ring-1 focus:ring-[#2E1A16] focus:outline-none cursor-pointer ${
                        flavourPrompted && needsFlavour ? 'border-[#B4234F] ring-1 ring-[#B4234F]' : 'border-[#E7DACB]'
                      }`}
                    >
                      <option value="" disabled className="bg-white">Choose an artisanal flavour</option>
                      {CAKE_FLAVOURS.map((flavour) => (
                        <option key={flavour} value={flavour} className="bg-white">{flavour}</option>
                      ))}
                    </select>
                    {flavourPrompted && needsFlavour && (
                      <p id="cake-flavour-hint" role="alert" className="mt-2 text-xs font-semibold text-[#B4234F]">
                        Please choose a flavour to continue.
                      </p>
                    )}
                  </div>
                )}

                {/* Custom Message on Cake / Card */}
                {product.allowCustomMessage && (
                  <div className="mt-5">
                    <label htmlFor="product-detail-add-a-personal-message" className="block text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-1.5">
                      Add a personal message (free)
                    </label>
                    <input id="product-detail-add-a-personal-message"
                      type="text"
                      maxLength={100}
                      placeholder={product.customMessagePlaceholder || 'E.g., Happy 25th Anniversary Mom & Dad!'}
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] placeholder-[#6E5A52]/60 rounded-xl text-sm focus:border-[#2E1A16] focus:ring-1 focus:ring-[#2E1A16] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#6E5A52] mt-1">
                      Add a name, birthday note, or heartfelt message and we will include it with your order.
                    </p>
                  </div>
                )}

                {/* Quantity Selector */}
                <div className="mt-6 flex items-center gap-4">
                  <span className="text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em]">Quantity</span>
                  <div className="flex items-center border border-[#E7DACB] rounded-full bg-[#F8F1E9] px-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2 text-[#6E5A52] hover:text-[#2E1A16] transition-colors cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-4 text-sm font-semibold text-[#2E1A16]">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      className="p-2 text-[#6E5A52] hover:text-[#2E1A16] transition-colors cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 border-t border-[#E7DACB] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Add to Cart */}
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={!product.available}
                    className="w-full py-4 px-6 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-[#F8F1E9] font-serif text-sm font-bold tracking-wide flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-md"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to order (₹{currentPricing.price * quantity})</span>
                  </button>

                  {/* Order on WhatsApp Prominent Button */}
                  <a
                    href={product.available ? directWhatsAppUrl : undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-disabled={!product.available}
                    onClick={(event) => {
                      if (!product.available) {
                        event.preventDefault();
                      } else if (needsFlavour) {
                        event.preventDefault();
                        promptForFlavour();
                      }
                    }}
                    className={`w-full py-4 px-6 rounded-full font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 ${
                      product.available
                        ? 'bg-[#b83a52] hover:bg-[#8e2840] text-white cursor-pointer'
                        : 'bg-[#E7DACB] text-[#6E5A52] cursor-not-allowed'
                    }`}
                  >
                    <WhatsAppIcon className="w-4 h-4 text-white" />
                    <span>{!product.available ? 'Currently Unavailable' : needsFlavour ? 'Select a flavour first' : 'Send to WhatsApp'}</span>
                  </a>
                </div>

                {/* Delivery Notes & Trust info */}
                  <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-[#E7DACB] bg-white p-4 text-xs text-[#6E5A52] sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={openDeliveryGate}
                      className="flex min-h-10 items-center gap-2 text-left transition-colors hover:text-[#2E1A16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83A52] cursor-pointer"
                    >
                      <Truck className="h-4 w-4 shrink-0 text-[#2E1A16]" />
                      <span>
                        {verifiedLocation?.verified
                          ? 'Delivery address verified'
                          : 'Check delivery eligibility (25 km)'}
                      </span>
                    </button>
                  </div>

                  {/* Product and order information */}
                  <div className="mt-4 p-4 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] space-y-2.5 text-xs text-[#6E5A52]">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#b83a52] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#2E1A16]">Product details:</strong> Review the listed description and options, and contact the store to confirm any questions before ordering.
                      </div>
                    </div>
                    <div className="flex items-start gap-2 pt-1 border-t border-[#E7DACB]/60">
                      <Clock className="w-4 h-4 text-[#B83A52] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#2E1A16]">Made-to-Order Policy:</strong> Products are prepared on demand. Once an order is placed, it cannot be cancelled, returned, or refunded.{' '}
                        <Link to="/returns-policy" className="text-[#2E1A16] font-semibold underline hover:text-[#B83A52]">
                          View Policy
                        </Link>
                      </div>
                    </div>
                  </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products from same category */}
        {relatedProducts.length > 0 && (
          <section className="pt-6">
            <div className="flex items-center justify-between mb-6 pb-3 border-b border-[#E7DACB]">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2E1A16]">
                More from {product.categoryName || 'This Collection'}
              </h2>
              <Link
                to={`/category/${product.categorySlug || 'cakes'}`}
                className="text-xs sm:text-sm font-semibold text-[#2E1A16] hover:text-[#B83A52] hover:underline"
              >
                View Collection →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sticky Mobile Purchase Action Bar */}
      <div
        className="sheet-up fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-md rounded-[1.6rem] border border-[#EFE5DA] bg-white px-3 py-2.5 text-[#2E1A16] shadow-[0_14px_34px_-10px_rgba(48,37,31,0.35)] lg:hidden"
      >
        <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
          <div className="flex flex-col shrink-0">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#6E5A52]">Total</span>
            <span className="font-serif text-xl font-bold text-[#2E1A16] leading-none">
              ₹{(currentPricing.price * quantity).toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-grow justify-end">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!product.available}
              className="pressable btn-editorial-primary flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] font-bold disabled:opacity-50"
            >
              {justAdded ? (
                <Check key="added" aria-hidden="true" className="pop-in w-4 h-4" strokeWidth={3} />
              ) : (
                <ShoppingBag aria-hidden="true" className="w-4 h-4" />
              )}
              <span>{justAdded ? 'Added to Bag' : 'Add to Bag'}</span>
            </button>

            <a
              href={product.available ? directWhatsAppUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!product.available}
              onClick={(event) => {
                if (!product.available) {
                        event.preventDefault();
                      } else if (needsFlavour) {
                        event.preventDefault();
                        promptForFlavour();
                      }
              }}
              className={`flex min-h-12 items-center justify-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-semibold text-white transition-all ${
                product.available
                  ? 'pressable bg-[#b83a52] cursor-pointer'
                  : 'bg-[#E7DACB] text-[#6E5A52] cursor-not-allowed'
              }`}
            >
              <WhatsAppIcon className="w-3.5 h-3.5 text-white" />
              <span>{!product.available ? 'Unavailable' : needsFlavour ? 'Choose Flavour' : 'WhatsApp'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
