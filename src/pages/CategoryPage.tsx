import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { ProductCard } from '../components/products/ProductCard';
import { useStore } from '../context/StoreContext';
import { getLocalCategoryCopy } from '../utils/localSeo';
import { getProductionUrl } from '../utils/seo';
import { CATEGORY_HERO_IMAGE_SIZES, getResponsiveSrcSet, getSizedImageSrc } from '../utils/imageUrls';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { categories, products, loading } = useStore();
  const [sortBy, setSortBy] = useState<string>('recommended');

  const currentCategory = categories.find((c) => c.active && (c.slug === slug || c.id === slug));

  const categoryProducts = useMemo(() => {
    if (!currentCategory) return [];

    return products
      .filter((p) => p.available)
      .filter((p) => p.categoryId === currentCategory.id || p.categoryName?.toLowerCase() === currentCategory.name.toLowerCase())
      .sort((a, b) => {
        if (sortBy === 'price-low') return a.price - b.price;
        if (sortBy === 'price-high') return b.price - a.price;
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
        return a.displayOrder - b.displayOrder;
      });
  }, [products, currentCategory, sortBy]);

  const localCategoryCopy = currentCategory
    ? getLocalCategoryCopy(currentCategory.slug, currentCategory.name)
    : undefined;
  const isCakeCategory = currentCategory?.slug.toLowerCase() === 'cakes' || currentCategory?.id === 'cat-cakes';

  const categorySchema = currentCategory
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': getProductionUrl(`/category/${currentCategory.slug}`),
            name: localCategoryCopy?.heading,
            description: localCategoryCopy?.description,
            url: getProductionUrl(`/category/${currentCategory.slug}`),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: getProductionUrl('/') },
              { '@type': 'ListItem', position: 2, name: 'Shop', item: getProductionUrl('/shop') },
              {
                '@type': 'ListItem',
                position: 3,
                name: currentCategory.name,
                item: getProductionUrl(`/category/${currentCategory.slug}`),
              },
            ],
          },
          ...(categoryProducts.length > 0
            ? [
                {
                  '@type': 'ItemList',
                  itemListElement: categoryProducts.slice(0, 16).map((item, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    name: item.name,
                    url: getProductionUrl(`/product/${item.slug}`),
                    image: item.images?.[0] ? (item.images[0].startsWith('/') ? getProductionUrl(item.images[0]) : item.images[0]) : undefined,
                  })),
                },
              ]
            : []),
        ],
      }
    : undefined;

  if (!currentCategory && loading) {
    return (
      <div role="status" className="min-h-[60vh] flex items-center justify-center p-6 text-[#6E5A52]">Loading this collection…</div>
    );
  }

  if (!currentCategory) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center text-[#2E1A16]">
        <SEO title="Collection Not Found | Bakes N Blooms" description="This collection is not available. Browse the current Bakes N Blooms catalogue." noindex omitCanonical />
        <h1 className="font-serif text-3xl font-bold text-[#2E1A16] mb-2">Collection Not Found</h1>
        <p className="text-[#6E5A52] mb-6">The category you are looking for does not exist or has been archived.</p>
        <Link
          to="/shop"
          className="px-6 py-3 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-[#F8F1E9] font-serif text-xs font-semibold cursor-pointer"
        >
          View All Creations
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-[#2E1A16] py-8 sm:py-16">
      <SEO
        title={localCategoryCopy?.title}
        description={localCategoryCopy?.description}
        image={currentCategory.image}
        imageAlt={`${currentCategory.name} from the Bakes N Blooms catalogue`}
        schema={categorySchema}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: 'Shop', path: '/shop' },
            { label: currentCategory.name },
          ]}
        />
        
        {/* Category Editorial Hero Banner */}
        <div className="relative mb-8 h-auto overflow-hidden rounded-3xl border border-[#E7DACB] bg-white shadow-[0_12px_36px_rgba(89,58,50,0.08)] md:mb-10 md:h-[320px] lg:h-[360px]">
          <div className="grid h-full grid-cols-1 md:grid-cols-12">
            <div className="flex min-h-[260px] flex-col justify-center p-6 sm:min-h-[280px] sm:p-10 md:col-span-8 md:min-h-0 md:p-10 lg:p-14">
              <div className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#F8F1E9] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E2840] sm:text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-[#B83A52]" />
                <span>{currentCategory.name} at Bakes N Blooms</span>
              </div>
              <h1 className="font-serif text-[3rem] text-[#2E1A16] sm:text-[4rem] lg:text-[5rem] leading-[0.92]">
                {localCategoryCopy?.heading}
              </h1>
              <p className="mt-4 line-clamp-2 max-w-2xl text-sm font-normal leading-relaxed text-[#6E5A52] sm:text-base">
                {localCategoryCopy?.description}
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs font-medium text-[#b83a52] sm:text-sm">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#b83a52]" />
                <span>Check product pages for current details and options.</span>
              </div>
            </div>

            <div className="group relative h-[220px] overflow-hidden bg-[#F8F1E9] sm:h-[280px] md:col-span-4 md:h-full">
              <img
                src={getSizedImageSrc(currentCategory.image, 480)}
                srcSet={getResponsiveSrcSet(currentCategory.image)}
                sizes={CATEGORY_HERO_IMAGE_SIZES}
                alt={`${currentCategory.name} catalogue`}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                width={400}
                height={300}
                className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2E1A16]/10 via-transparent to-transparent md:bg-gradient-to-l md:from-transparent md:to-white/10" />
            </div>
          </div>
        </div>

        {/* Toolbar: Count & Sort */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-[#E7DACB] shadow-xs">
          <p className="text-xs sm:text-sm text-[#6E5A52] font-medium">
            Presenting <strong className="text-[#2E1A16] font-semibold">{categoryProducts.length}</strong> {currentCategory.name.toLowerCase()} creations
          </p>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#6E5A52] font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort category products"
              className="bg-[#F8F1E9] border border-[#E7DACB] rounded-full px-3.5 py-1.5 text-xs font-medium text-[#2E1A16] focus:outline-none focus:border-[#2E1A16] focus:ring-1 focus:ring-[#2E1A16] cursor-pointer"
            >
              <option value="recommended" className="bg-white">Recommended</option>
              <option value="price-low" className="bg-white">Price: Low to High</option>
              <option value="price-high" className="bg-white">Price: High to Low</option>
              <option value="name-asc" className="bg-white">Alphabetical (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {categoryProducts.length === 0 ? (
          <div className="bg-[#FFFFFF] rounded-3xl p-12 text-center border border-[#E7DACB] shadow-xs space-y-4">
            <p className="text-[#6E5A52] font-serif text-xl">No items currently listed under this category.</p>
            <Link
              to="/shop"
              className="inline-flex items-center px-6 py-2.5 rounded-full bg-[#2E1A16] text-[#F8F1E9] font-serif text-xs font-semibold cursor-pointer"
            >
              Browse other collections
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {categoryProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {/* Category Context & Local Delivery Guide */}
        <div className="mt-14 sm:mt-16 bg-white rounded-3xl p-6 sm:p-10 border border-[#E7DACB] shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B83A52]" />
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#2E1A16]">
            {localCategoryCopy?.heading}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6E5A52] leading-relaxed">
            {localCategoryCopy?.intro}
          </p>
          <Link to="/contact" className="inline-flex pt-2 text-xs font-semibold text-[#2E1A16] underline underline-offset-4">
            Contact the store about availability and delivery
          </Link>
        </div>

        {isCakeCategory && (
          <section aria-labelledby="cake-category-faq" className="mt-10 rounded-3xl border border-[#E7DACB] bg-white p-6 sm:p-8">
            <h2 id="cake-category-faq" className="font-serif text-xl font-normal text-[#2E1A16] sm:text-2xl">
            Cake catalogue questions
            </h2>
            <dl className="mt-5 space-y-5 text-sm leading-relaxed">
            <div>
              <dt className="font-semibold text-[#2E1A16]">What cake sizes and prices are available?</dt>
              <dd className="mt-1 text-[#6E5A52]">Product pages show the sizes and prices currently listed for each cake. Contact the store to confirm details before ordering.</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#2E1A16]">Can I check cake delivery for my address?</dt>
              <dd className="mt-1 text-[#6E5A52]">Use the delivery checker and contact the store to confirm serviceability, timing and any applicable charges.</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#2E1A16]">Where can I find ingredient or customization details?</dt>
              <dd className="mt-1 text-[#6E5A52]">Review the individual product information and ask the store to confirm ingredients or options for a specific cake.</dd>
            </div>
            </dl>
          </section>
        )}

      </div>
    </div>
  );
};
