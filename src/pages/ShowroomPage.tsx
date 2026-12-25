import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SEO } from '../components/common/SEO';
import {
  ArrowLeft,
  ArrowRight,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Tv,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { getProductionUrl } from '../utils/seo';
import {
  exitFullscreen,
  fetchShowroomCatalogue,
  getEligibleShowroomProducts,
  FullscreenDocument,
  FullscreenElement,
  getNextSlideIndex,
  getPreviousSlideIndex,
  getShowroomKeyAction,
  getShowroomPrice,
  getShowroomVariants,
  isFullscreen,
  preserveCurrentProduct,
  requestFullscreen,
  ShowroomProduct,
} from '../utils/showroom';

const SLIDE_DURATION_MS = 8000;
const CATALOGUE_REFRESH_MS = 5 * 60 * 1000;
const RETRY_DELAY_MS = 30 * 1000;
const CONTROLS_HIDE_MS = 4 * 1000;

const formatPrice = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

export const ShowroomPage: React.FC = () => {
  const navigate = useNavigate();
  const { products: cachedProducts, loading: storeLoading } = useStore();
  const rootRef = useRef<HTMLElement>(null);
  const productsRef = useRef<ShowroomProduct[]>([]);
  const currentIdRef = useRef<string | null>(null);
  const viewedIdsRef = useRef(new Set<string>());
  const controlsRef = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<ShowroomProduct[]>([]);
  const [currentProductId, setCurrentProductId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [controlsActivity, setControlsActivity] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [catalogueLoaded, setCatalogueLoaded] = useState(false);
  const [refreshRequest, setRefreshRequest] = useState(0);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [fullscreenActive, setFullscreenActive] = useState(false);
  const [fullscreenMessage, setFullscreenMessage] = useState<string | null>(null);

  useLayoutEffect(() => {
    productsRef.current = products;
    currentIdRef.current = currentProductId;
  }, [products, currentProductId]);
  const currentIndex = products.findIndex((product) => product.id === currentProductId);
  const product = currentIndex >= 0 ? products[currentIndex] : null;
  const price = product ? getShowroomPrice(product) : null;
  const variants = product ? getShowroomVariants(product) : [];

  useEffect(() => {
    let active = true;
    let timeoutId: number | undefined;
    let controller: AbortController | undefined;

    const refreshCatalogue = async () => {
      controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
      try {
        const updatedProducts = await fetchShowroomCatalogue(fetch, controller?.signal);
        if (!active) return;
        setProducts(updatedProducts);
        setCurrentProductId((currentId) => preserveCurrentProduct(updatedProducts, currentId));
        setCatalogueError(null);
        setCatalogueLoaded(true);
        timeoutId = window.setTimeout(refreshCatalogue, CATALOGUE_REFRESH_MS);
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) return;
        setCatalogueError(error instanceof Error ? error.message : 'Unable to refresh the catalogue.');
        setCatalogueLoaded(true);
        timeoutId = window.setTimeout(refreshCatalogue, RETRY_DELAY_MS);
      }
    };

    void refreshCatalogue();
    return () => {
      active = false;
      controller?.abort();
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- refreshRequest is a manual "reload catalogue" trigger.
  }, [refreshRequest]);

  useEffect(() => {
    if (!catalogueError || products.length || storeLoading) return;
    const fallbackProducts = getEligibleShowroomProducts(cachedProducts);
    if (!fallbackProducts.length) return;
    // oxlint-disable-next-line react/set-state-in-effect -- falls back to cached products only after the live request has failed.
    setProducts(fallbackProducts);
    setCurrentProductId((currentId) => preserveCurrentProduct(fallbackProducts, currentId));
  }, [cachedProducts, catalogueError, products.length, storeLoading]);

  const currentImage = product?.images[0];
  useEffect(() => {
    if (currentProductId) viewedIdsRef.current.add(currentProductId);
    // oxlint-disable-next-line react/set-state-in-effect -- clears the previous slide's image error.
    setImageFailed(false);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a new slide or image clears the previous image error.
  }, [currentProductId, currentImage]);

  const moveToProduct = useCallback((direction: 'next' | 'previous') => {
    const currentProducts = productsRef.current;
    if (!currentProducts.length) return;
    const current = currentProducts.findIndex((item) => item.id === currentIdRef.current);
    let nextIndex: number;

    if (direction === 'previous') {
      nextIndex = getPreviousSlideIndex(currentProducts, current);
    } else {
      if (current >= 0) viewedIdsRef.current.add(currentProducts[current].id);
      const cycleFinished = currentProducts.every((item) => viewedIdsRef.current.has(item.id));
      if (cycleFinished) {
        viewedIdsRef.current.clear();
        nextIndex = (Math.max(current, -1) + 1) % currentProducts.length;
      } else {
        nextIndex = getNextSlideIndex(currentProducts, current, viewedIdsRef.current);
      }
    }

    const nextProduct = currentProducts[nextIndex];
    if (nextProduct) {
      viewedIdsRef.current.add(nextProduct.id);
      setCurrentProductId(nextProduct.id);
    }
  }, []);

  useEffect(() => {
    if (isPaused || !currentProductId || products.length < 2) return;
    const timeoutId = window.setTimeout(() => moveToProduct('next'), SLIDE_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [currentProductId, isPaused, moveToProduct, products.length]);

  useEffect(() => {
    if (!controlsVisible) return;
    const timeoutId = window.setTimeout(() => {
      setControlsVisible(false);
    }, CONTROLS_HIDE_MS);
    return () => window.clearTimeout(timeoutId);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- controlsActivity restarts the auto-hide timer on each interaction.
  }, [controlsActivity, controlsVisible]);

  useEffect(() => {
    const current = document as FullscreenDocument;
    const updateFullscreenState = () => {
      setFullscreenActive(isFullscreen(current));
    };
    const element = rootRef.current as FullscreenElement | null;
    setFullscreenAvailable(Boolean(
      element &&
      (element.requestFullscreen || element.webkitRequestFullscreen || element.webkitRequestFullScreen)
    ));
    document.addEventListener('fullscreenchange', updateFullscreenState);
    document.addEventListener('webkitfullscreenchange', updateFullscreenState);
    updateFullscreenState();
    return () => {
      document.removeEventListener('fullscreenchange', updateFullscreenState);
      document.removeEventListener('webkitfullscreenchange', updateFullscreenState);
    };
  }, []);

  useEffect(() => {
    if (!product || products.length < 2) return;
    const images = [1, 2]
      .map((offset) => products[(currentIndex + offset) % products.length]?.images[0])
      .filter((image): image is string => Boolean(image));
    images.forEach((source) => {
      const preload = new Image();
      preload.src = source;
    });
  }, [currentIndex, product, products]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    setControlsActivity((activity) => activity + 1);
  }, []);

  const togglePlayback = useCallback(() => {
    setIsPaused((paused) => !paused);
    revealControls();
  }, [revealControls]);

  const enterFullscreen = async () => {
    const element = rootRef.current as FullscreenElement | null;
    if (!element) return;
    try {
      await requestFullscreen(element);
      setFullscreenMessage(null);
    } catch {
      setFullscreenMessage('Use the TV browser menu to enter full screen.');
    }
  };

  const leaveFullscreen = useCallback(async () => {
    try {
      await exitFullscreen(document as FullscreenDocument);
      setFullscreenMessage(null);
    } catch {
      setFullscreenMessage('Use the TV browser menu to leave full screen.');
    }
  }, []);

  const restartShow = () => {
    viewedIdsRef.current.clear();
    setCurrentProductId(productsRef.current[0]?.id ?? null);
    setIsPaused(false);
    revealControls();
  };

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    const target = event.target;
    if (target instanceof HTMLElement && (
      target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    )) return;

    const action = getShowroomKeyAction(event.key);
    if (!action) return;
    if (event.key === 'Enter' && target instanceof HTMLElement && target.closest('button, a')) return;

    if (action === 'controls') {
      event.preventDefault();
      revealControls();
      const buttons = controlsRef.current?.querySelectorAll('button');
      if (buttons?.length) {
        const activeIndex = Array.from(buttons).indexOf(document.activeElement as HTMLButtonElement);
        const nextIndex = activeIndex < 0 ? 0 : (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
        buttons[nextIndex].focus();
      }
      return;
    }

    if (action === 'exit') {
      event.preventDefault();
      revealControls();
      if (isFullscreen(document as FullscreenDocument)) {
        void leaveFullscreen();
      }
      return;
    }

    event.preventDefault();
    revealControls();
    if (action === 'next') moveToProduct('next');
    if (action === 'previous') moveToProduct('previous');
    if (action === 'toggle') togglePlayback();
  }, [leaveFullscreen, moveToProduct, revealControls, togglePlayback]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const category = product?.categoryName || product?.categorySlug || 'Uncategorized';
  const discount = price?.originalPrice
    ? Math.round((1 - price.price / price.originalPrice) * 100)
    : 0;

  useEffect(() => {
    document.title = 'TV Showroom Display | Bakes N Blooms';
  }, []);

  const showroomSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': getProductionUrl('/showroom'),
        name: 'Showroom Catalogue | Bakes N Blooms Greater Noida',
        description: 'Browse the Bakes N Blooms showroom collection featuring fresh flowers, celebration cakes and gift hampers from Jagat Farm, Greater Noida.',
        url: getProductionUrl('/showroom'),
      },
    ],
  };

  return (
    <>
      <SEO
        title="Showroom Catalogue | Bakes N Blooms Greater Noida"
        description="Browse the Bakes N Blooms showroom collection featuring fresh flowers, celebration cakes and gift hampers from Jagat Farm, Greater Noida."
        canonical={getProductionUrl('/showroom')}
        image={getProductionUrl('/social-share-1200x630.jpg')}
        imageAlt="Showroom collection from Bakes N Blooms Jagat Farm Greater Noida"
        schema={showroomSchema}
        noindex={true}
      />
      <main
        ref={rootRef}
        className="showroom-root"
        onPointerMove={revealControls}
        onPointerDown={revealControls}
        aria-label="Bakes N Blooms showroom product display"
      >
      <div className="showroom-topbar">
        <div className="showroom-brand">
          <img src="/logo-horizontal-320w.webp" alt="Bakes N Blooms" width={81} height={56} />
          <span>JAGAT FARM, GREATER NOIDA</span>
        </div>
        <div className="showroom-status" aria-live="polite">
          {!catalogueLoaded && 'Loading catalogue…'}
          {catalogueLoaded && catalogueError && products.length > 0 && 'Connection interrupted · retrying'}
          {catalogueLoaded && !catalogueError && products.length > 0 && `${currentIndex + 1} / ${products.length}`}
          {catalogueLoaded && !products.length && !catalogueError && 'Catalogue update'}
        </div>
      </div>

      <div className="showroom-content" aria-live="polite" aria-atomic="true">
        {product && price ? (
          <>
            <div className="showroom-image-panel">
              {product.images[0] && !imageFailed ? (
                <img
                  key={`${product.id}-${product.images[0]}`}
                  className="showroom-product-image"
                  src={product.images[0]}
                  alt={product.name}
                  width={1200}
                  height={900}
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <div className="showroom-image-fallback" role="img" aria-label={`No product image available for ${product.name}`}>
                  <Tv aria-hidden="true" />
                  <span>Product image unavailable</span>
                </div>
              )}
              <div className="showroom-image-count">
                {currentIndex + 1} <span>/</span> {products.length}
              </div>
            </div>
            <section className="showroom-product-details" aria-label="Product details">
              <p className="showroom-eyebrow">{category}</p>
              <h1 key={product.id} className="showroom-product-name">{product.name}</h1>
              <div className="showroom-price-row">
                <span className="showroom-price">{formatPrice(price.price)}</span>
                {price.originalPrice && discount > 0 && (
                  <>
                    <span className="showroom-original-price">{formatPrice(price.originalPrice)}</span>
                    <span className="showroom-discount">{discount}% OFF</span>
                  </>
                )}
              </div>
              {price.variant && (
                <div className="showroom-variant">
                  <p>Price shown · {price.variant}</p>
                  {variants.length > 1 && (
                    <p className="showroom-other-variants">
                      Other sizes · {variants.filter((variant) => variant.variant !== price.variant)
                        .map((variant) => `${variant.variant} ${formatPrice(variant.price)}`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}
              {!price.variant && product.weightOptions && product.weightOptions.length > 0 && (
                <p className="showroom-variant">Available sizes · {product.weightOptions.join(' · ')}</p>
              )}
              {product.description.trim() && <p className="showroom-description">{product.description}</p>}
              <div className="showroom-availability">
                <span aria-hidden="true" />
                Available to order
              </div>
            </section>
          </>
        ) : (
          <section className="showroom-empty" aria-live="polite">
            <Tv aria-hidden="true" />
            <h1>{catalogueError ? 'Catalogue connection unavailable' : catalogueLoaded ? 'No products available' : 'Loading Bakes N Blooms catalogue'}</h1>
            <p>
              {catalogueError
                ? 'The display will retry automatically. Check the network connection if this continues.'
                : catalogueLoaded
                  ? 'There are no available products to display right now.'
                  : 'Please wait while available products are loaded.'}
            </p>
            {catalogueError && (
              <button type="button" className="showroom-action" onClick={() => setRefreshRequest((request) => request + 1)}>Retry connection</button>
            )}
          </section>
        )}
      </div>

      <div className="showroom-bottom">
        <p className="showroom-brand-caption">Thoughtful cakes, flowers &amp; gifts for every celebration</p>
        <p className="showroom-setup-note">
          {fullscreenMessage || (fullscreenAvailable
            ? 'Use the TV browser menu if full screen is unavailable.'
            : 'Use the TV browser menu or display settings for full screen.')}
        </p>
        {catalogueError && products.length > 0 && (
          <p className="showroom-network-error" role="status">Offline · showing the last loaded catalogue</p>
        )}
      </div>

      {controlsVisible && (
        <div className="showroom-controls" ref={controlsRef} role="group" aria-label="Showroom display controls">
          <button type="button" className="showroom-action" onClick={() => moveToProduct('previous')} disabled={products.length < 2} aria-label="Previous product">
            <ArrowLeft aria-hidden="true" /><span>Previous</span>
          </button>
          <button type="button" className="showroom-action showroom-action-primary" onClick={togglePlayback} aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}>
            {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>
          <button type="button" className="showroom-action" onClick={() => moveToProduct('next')} disabled={products.length < 2} aria-label="Next product">
            <span>Next</span><ArrowRight aria-hidden="true" />
          </button>
          <button type="button" className="showroom-action" onClick={restartShow} aria-label="Restart slideshow">
            <RotateCcw aria-hidden="true" /><span>Restart</span>
          </button>
          {fullscreenAvailable && (
            <button
              type="button"
              className="showroom-action"
              onClick={fullscreenActive ? leaveFullscreen : enterFullscreen}
              aria-label={fullscreenActive ? 'Exit full screen' : 'Enter full screen'}
            >
              {fullscreenActive ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
              <span>{fullscreenActive ? 'Exit Full Screen' : 'Full Screen'}</span>
            </button>
          )}
          <button type="button" className="showroom-action showroom-exit-action" onClick={() => navigate('/')} aria-label="Exit showroom display">
            <X aria-hidden="true" /><span>Exit Display</span>
          </button>
        </div>
      )}
    </main>
    </>
  );
};
