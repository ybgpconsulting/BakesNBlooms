import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { SEO } from '../components/common/SEO';
import { ProductCard } from '../components/products/ProductCard';
import { useStore } from '../context/StoreContext';
import { getLowestPrice } from '../utils/productPricing';
import { getProductionUrl } from '../utils/seo';

export const ShopPage: React.FC = () => {
  const { products } = useStore();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters State
  const initialSearch = searchParams.get('search') || '';
  const initialFilter = searchParams.get('filter') || ''; // 'featured' or 'bestseller'

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortBy, setSortBy] = useState<string>('recommended');
  // null = no limit, so a product above the slider's range is never hidden by default.
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [featuredOnly, setFeaturedOnly] = useState<boolean>(initialFilter === 'featured');
  const [bestsellerOnly, setBestsellerOnly] = useState<boolean>(initialFilter === 'bestseller');
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);
  const [showSearchInput, setShowSearchInput] = useState<boolean>(Boolean(initialSearch));
  const hasSearchOrFilterParams = Boolean(searchParams.get('search') || searchParams.get('filter'));

  useEffect(() => {
    const navigationState = location.state as { resetShopFilters?: number } | null;
    if (!navigationState?.resetShopFilters) return;

    // oxlint-disable-next-line react/set-state-in-effect -- reset requested through router navigation state (bottom-nav "Shop" tap).
    setSearchQuery('');
    setSortBy('recommended');
    setMaxPrice(null);
    setFeaturedOnly(false);
    setBestsellerOnly(false);
    setShowSearchInput(false);

    if (searchParams.size > 0) {
      setSearchParams({}, { replace: true, state: null });
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- location.key re-runs the reset when the same nav link is tapped again.
  }, [location.key, location.state, searchParams, setSearchParams]);

  const shopSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': getProductionUrl('/shop'),
        name: 'Shop Cakes, Flowers & Gift Hampers | Bakes N Blooms Greater Noida',
        description: 'Browse the current Bakes N Blooms catalogue of fresh flowers, celebration cakes, bouquets, plants and gift hampers in Jagat Farm, Greater Noida.',
        url: getProductionUrl('/shop'),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: getProductionUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Shop', item: getProductionUrl('/shop') },
        ],
      },
      {
        '@type': 'ItemList',
        itemListElement: products.filter((item) => item.available).slice(0, 16).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.name,
          url: getProductionUrl(`/product/${item.slug}`),
          image: item.images?.[0] ? (item.images[0].startsWith('/') ? getProductionUrl(item.images[0]) : item.images[0]) : undefined,
        })),
      },
    ],
  };

  // The slider always reaches the dearest item, rounded up to the next ₹500.
  const priceCeiling = useMemo(
    () => Math.max(3000, Math.ceil(Math.max(0, ...products.map((p) => getLowestPrice(p).price)) / 500) * 500),
    [products]
  );

  // Filter & Sort Logic
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Search matching
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchName = p.name.toLowerCase().includes(q);
          const matchDesc = p.description.toLowerCase().includes(q);
          const matchCat = p.categoryName?.toLowerCase().includes(q);
          if (!matchName && !matchDesc && !matchCat) return false;
        }

        // Price filter
        if (maxPrice !== null && getLowestPrice(p).price > maxPrice) {
          return false;
        }

        // Featured & Bestseller flags
        if (featuredOnly && !p.featured) return false;
        if (bestsellerOnly && !p.bestseller) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-low') return getLowestPrice(a).price - getLowestPrice(b).price;
        if (sortBy === 'price-high') return getLowestPrice(b).price - getLowestPrice(a).price;
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
        return a.displayOrder - b.displayOrder;
      });
  }, [
    products,
    searchQuery,
    maxPrice,
    featuredOnly,
    bestsellerOnly,
    sortBy,
  ]);

  const resetFilters = () => {
    setSearchQuery('');
    setSortBy('recommended');
    setMaxPrice(null);
    setFeaturedOnly(false);
    setBestsellerOnly(false);
    setSearchParams({});
  };

  return (
    <div className="min-h-screen text-[#2E1A16] pt-4 pb-8 sm:py-16">
      <SEO
        title="Shop Cakes, Flowers & Gift Hampers | Bakes N Blooms Greater Noida"
        description="Browse the Bakes N Blooms catalogue of cakes, fresh flowers, bouquets, plants and gift hampers in Jagat Farm, Greater Noida."
        imageAlt="Flowers, cakes and gift hampers in the Bakes N Blooms catalogue"
        canonical={getProductionUrl('/shop')}
        noindex={hasSearchOrFilterParams}
        schema={shopSchema}
      />

      <div className="w-full px-4 sm:px-6 lg:px-8">
        
        {/* Editorial Page Title Header */}
        <div className="mx-auto mb-5 max-w-5xl text-left sm:mb-10 sm:text-center">
          <div className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8E2840] uppercase tracking-[0.2em] mb-3 px-3.5 py-1 rounded-full bg-[#FFFFFF] border border-[#E7DACB] shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#B83A52]" />
            <span>Current product catalogue</span>
          </div>
          <h1 className="font-serif text-[2.4rem] sm:text-[4rem] lg:text-[5rem] text-[#2E1A16] leading-[0.92]">
            Cakes, Flowers &amp; Gifts
          </h1>
          <p className="mx-auto mt-1.5 max-w-2xl text-[13px] font-normal leading-relaxed text-[#6E5A52] sm:mt-3 sm:text-base">
            Fresh flowers, celebration cakes, bouquets, plants and gift hampers from our Jagat Farm, Gamma 1, Greater Noida store. Pick a size, add a personal message and order on WhatsApp.
          </p>
        </div>

        {/* Search & Top Action Bar */}
        <div className="mx-auto mb-5 flex w-full max-w-7xl flex-col items-center justify-center gap-4 rounded-2xl border border-[#E7DACB] bg-[#FFFFFF] p-3 shadow-xs sm:mb-8 sm:p-5 xl:flex-row xl:flex-wrap">
          <div className="flex w-full items-center justify-center gap-3 xl:w-auto xl:flex-none">
            <button
              type="button"
              onClick={() => setShowSearchInput((show) => !show)}
              aria-label={showSearchInput ? 'Close product search' : 'Search products'}
              aria-expanded={showSearchInput}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E7DACB] bg-[#F8F1E9] text-[#6E5A52] transition-colors hover:border-[#B83A52] hover:text-[#2E1A16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83A52]"
            >
              {showSearchInput ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#6E5A52]">
              <span className="max-[340px]:sr-only">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort by"
                className="min-w-0 max-w-[12rem] cursor-pointer rounded-full border border-[#E7DACB] bg-[#F8F1E9] px-3.5 py-2 text-xs font-medium text-[#2E1A16] focus:border-[#2E1A16] focus:outline-none focus:ring-1 focus:ring-[#2E1A16]"
              >
                <option value="recommended" className="bg-white">Recommended</option>
                <option value="price-low" className="bg-white">Price: Low to High</option>
                <option value="price-high" className="bg-white">Price: High to Low</option>
                <option value="name-asc" className="bg-white">Alphabetical (A - Z)</option>
              </select>
            </label>

            <button
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="md:hidden flex shrink-0 items-center gap-1.5 px-4 py-2 rounded-full bg-[#2E1A16] text-[#F8F1E9] text-xs font-semibold shadow-xs cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>
          </div>

          {showSearchInput && (
            <div className="relative w-full border-t border-[#E7DACB] pt-4 xl:basis-full xl:flex-none">
              <input
                type="search"
                autoFocus
                placeholder="Search cakes, flowers and gifts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search products"
                className="w-full rounded-full border border-[#E7DACB] bg-[#F8F1E9] py-2.5 pl-10 pr-4 text-sm text-[#2E1A16] placeholder-[#6E5A52]/60 transition-all focus:border-[#2E1A16] focus:outline-none focus:ring-1 focus:ring-[#2E1A16]"
              />
              <Search className="absolute left-3.5 top-[1.9rem] h-4 w-4 text-[#6E5A52]" />
            </div>
          )}
        </div>

        <div className="mx-auto w-full max-w-7xl">
        {/* Main Grid + Sidebar Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Desktop Filter Sidebar */}
          <aside className="hidden md:block md:col-span-3 bg-[#FFFFFF] rounded-2xl p-6 border border-[#E7DACB] shadow-xs h-fit space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DACB]">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#B83A52]" />
                <h3 className="font-serif text-lg font-bold text-[#2E1A16]">Filter Catalogue</h3>
              </div>
              <button
                onClick={resetFilters}
                className="text-xs text-[#6E5A52] hover:text-[#2E1A16] hover:underline flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            {/* Price Filter Slider */}
            <div>
              <div className="flex justify-between text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2">
                <span>Max Budget</span>
                <span className="text-[#2E1A16] font-serif font-bold text-sm">{maxPrice === null ? 'Any price' : `Up to ₹${maxPrice}`}</span>
              </div>
              <input
                type="range"
                min={300}
                max={priceCeiling}
                step={50}
                value={maxPrice ?? priceCeiling}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#2E1A16] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[#6E5A52] mt-1 font-medium">
                <span>₹300</span>
                <span>₹{(priceCeiling / 2).toLocaleString('en-IN')}</span>
                <span>₹{priceCeiling.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Tags / Badges Filter */}
            <div className="space-y-2.5 pt-3 border-t border-[#E7DACB]">
              <p className="block text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2">
                Special Collections
              </p>
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#2E1A16] cursor-pointer hover:text-[#B83A52] transition-colors">
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => setFeaturedOnly(e.target.checked)}
                  className="rounded bg-[#F8F1E9] border-[#E7DACB] text-[#2E1A16] focus:ring-[#2E1A16]"
                />
                <span>Featured Creations Only</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#2E1A16] cursor-pointer hover:text-[#B83A52] transition-colors">
                <input
                  type="checkbox"
                  checked={bestsellerOnly}
                  onChange={(e) => setBestsellerOnly(e.target.checked)}
                  className="rounded bg-[#F8F1E9] border-[#E7DACB] text-[#2E1A16] focus:ring-[#2E1A16]"
                />
                <span>Bestsellers Only</span>
              </label>
            </div>

            {/* Local Store Assurance */}
            <div className="pt-4 border-t border-[#E7DACB] text-xs text-[#6E5A52] space-y-1.5 bg-[#F8F1E9] p-4 rounded-xl border">
              <p className="font-semibold text-[#2E1A16] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#8E2840]" />
                Jagat Farm, Greater Noida Store
              </p>
              <p className="leading-relaxed">
                Review each product’s details and availability. Contact the store to confirm delivery
                or collection arrangements.
              </p>
            </div>
          </aside>

          {/* Mobile Filter Drawer Modal */}
          {showMobileFilters && (
            <div className="md:hidden fixed inset-0 z-50 bg-[#2E1A16]/65 backdrop-blur-md flex items-end justify-center">
              <div className="bg-[#F8F1E9] w-full rounded-t-[32px] max-h-[85dvh] overflow-y-auto p-6 pb-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))] border-t border-[#E7DACB] shadow-2xl animate-in slide-in-from-bottom duration-200 text-[#2E1A16]">
                <div className="flex justify-center pb-2">
                  <span className="w-10 h-1 rounded-full bg-[#DDCBBB]" />
                </div>
                <div className="flex items-center justify-between pb-3 border-b border-[#E7DACB]">
                  <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-[#B83A52]" />
                    <h3 className="font-serif text-lg font-bold text-[#2E1A16]">Filter Catalogue</h3>
                  </div>
                  <button
                    onClick={() => setShowMobileFilters(false)}
                    className="p-1.5 text-[#6E5A52] hover:text-[#2E1A16] rounded-full cursor-pointer"
                    aria-label="Close filters"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-6 py-4">
                  {/* Price Filter Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em] mb-2">
                      <span>Max Budget</span>
                      <span className="text-[#2E1A16] font-serif font-bold text-sm">{maxPrice === null ? 'Any price' : `Up to ₹${maxPrice}`}</span>
                    </div>
                    <input
                      type="range"
                      min={300}
                      max={priceCeiling}
                      step={50}
                      value={maxPrice ?? priceCeiling}
                      onChange={(e) => setMaxPrice(Number(e.target.value))}
                      className="w-full accent-[#2E1A16] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#6E5A52] mt-1 font-medium">
                      <span>₹300</span>
                      <span>₹{(priceCeiling / 2).toLocaleString('en-IN')}</span>
                      <span>₹{priceCeiling.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  {/* Collections Filter */}
                  <div className="space-y-3 pt-2">
                    <span className="block text-[11px] font-bold text-[#6E5A52] uppercase tracking-[0.14em]">
                      Special Collections
                    </span>
                    <label className="flex items-center gap-3 text-sm font-medium text-[#2E1A16] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={featuredOnly}
                        onChange={(e) => setFeaturedOnly(e.target.checked)}
                        className="w-4 h-4 rounded bg-[#FFFFFF] border-[#E7DACB] text-[#2E1A16] focus:ring-[#2E1A16]"
                      />
                      <span>Featured Creations Only</span>
                    </label>
                    <label className="flex items-center gap-3 text-sm font-medium text-[#2E1A16] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bestsellerOnly}
                        onChange={(e) => setBestsellerOnly(e.target.checked)}
                        className="w-4 h-4 rounded bg-[#FFFFFF] border-[#E7DACB] text-[#2E1A16] focus:ring-[#2E1A16]"
                      />
                      <span>Bestsellers Only</span>
                    </label>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E7DACB] flex items-center gap-3">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="flex-1 py-3 border border-[#E7DACB] bg-[#FFFFFF] rounded-full text-xs font-bold text-[#6E5A52] hover:text-[#2E1A16] active:scale-95 transition-all cursor-pointer"
                  >
                    Reset All
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMobileFilters(false)}
                    className="flex-1 py-3 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-[#F8F1E9] font-serif text-xs font-bold shadow-xs active:scale-95 transition-transform cursor-pointer"
                  >
                    Show Results ({filteredProducts.length})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Product Grid Area */}
          <main className="md:col-span-9">
            {filteredProducts.length === 0 ? (
              <div className="bg-[#FFFFFF] rounded-3xl p-12 text-center border border-[#E7DACB] shadow-xs space-y-4">
                <div className="w-16 h-16 bg-[#F8F1E9] text-[#B83A52] rounded-full flex items-center justify-center mx-auto border border-[#E7DACB]">
                  <Search className="w-7 h-7" />
                </div>
                <h3 className="font-serif text-2xl font-bold text-[#2E1A16]">No items match your criteria</h3>
                <p className="text-sm text-[#6E5A52] max-w-md mx-auto">
                  Try clearing your search or adjusting your price filters to explore all available creations in our catalogue.
                </p>
                <button
                  onClick={resetFilters}
                  className="px-6 py-2.5 rounded-full bg-[#2E1A16] text-[#F8F1E9] font-serif text-xs font-semibold cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-4 text-xs text-[#6E5A52]">
                  <span>
                    Presenting <strong className="text-[#2E1A16] font-semibold">{filteredProducts.length}</strong> creations
                  </span>
                </div>

                {/* Responsive Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
                  {filteredProducts.map((product, index) => (
                    <ProductCard key={product.id} product={product} priority={index < 2} />
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
      </div>
    </div>
  );
};
