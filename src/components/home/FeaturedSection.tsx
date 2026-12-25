import React from 'react';
import { SectionHeading } from '../common/Brand';
import { useStore } from '../../context/StoreContext';
import { Product } from '../../types';
import { ProductCard } from '../products/ProductCard';

interface ProductRailProps {
  eyebrow: string;
  title: React.ReactNode;
  viewAllTo: string;
  products: Product[];
  tone?: 'white' | 'ivory';
}

/** Swipeable carousel on phones, a four-up grid from tablets up. */
const ProductRail: React.FC<ProductRailProps & { intro?: string }> = ({ eyebrow, title, intro, viewAllTo, products, tone = 'white' }) => (
  <section className={`py-12 sm:py-20 ${tone === 'white' ? 'bg-[#FDF9F4]' : 'bg-[#F8F1E9]'}`}>
    <div className="mx-auto max-w-[84rem] px-4 sm:px-6 lg:px-8">
      <SectionHeading eyebrow={eyebrow} title={title} intro={intro} link={{ to: viewAllTo, label: 'See all' }} />

      <div className="snap-rail -mx-4 mt-8 gap-4 px-4 pb-2 sm:mx-0 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4 lg:[&>*:nth-child(n+9)]:hidden">
        {products.slice(0, 8).map((product) => (
          <div key={product.id} className="w-[46vw] max-w-[14rem] shrink-0 sm:w-auto sm:max-w-none">
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </div>
  </section>
);

export const FeaturedSection: React.FC = () => {
  const { getFeaturedProducts, getBestsellerProducts } = useStore();
  const featuredProducts = getFeaturedProducts();
  const featuredIds = new Set(featuredProducts.map((product) => product.id));
  const bestsellers = getBestsellerProducts().filter((product) => !featuredIds.has(product.id));

  return (
    <>
      {featuredProducts.length > 0 && (
        <ProductRail
          eyebrow="Signature picks"
          title={<>The ones people<br className="hidden sm:block" /> come back for.</>}
          intro="Handpicked from today’s shop: our most-ordered cakes, bouquets and hampers. Prices shown are the smallest size."
          viewAllTo="/shop?filter=featured"
          products={featuredProducts}
        />
      )}
      {bestsellers.length > 0 && (
        <ProductRail
          eyebrow="Bestsellers"
          title="Most-loved right now."
          viewAllTo="/shop?filter=bestseller"
          products={bestsellers}
          tone="ivory"
        />
      )}
    </>
  );
};
