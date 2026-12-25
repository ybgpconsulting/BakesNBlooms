import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getSizedImageSrc } from '../../utils/imageUrls';
import { getLowestPrice } from '../../utils/productPricing';
import { SectionHeading } from '../common/Brand';

/** Numbered collection rows: big condensed name, a tilted photo, the lowest price and an arrow. */
export const CategoryCards: React.FC = () => {
  const { categories, products } = useStore();

  const activeCategories = categories
    .filter((category) => category.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const rows = activeCategories.map((category) => {
    const items = products.filter(
      (product) =>
        product.available &&
        (product.categoryId === category.id || product.categoryName?.toLowerCase() === category.name.toLowerCase()),
    );
    const prices = items.map((product) => getLowestPrice(product).price).filter((price) => price > 0);
    const image =
      category.image || items.find((product) => product.images?.[0])?.images[0] || '/social-share-1200x630.jpg';
    return { category, count: items.length, from: prices.length ? Math.min(...prices) : undefined, image };
  });

  if (!rows.length) return null;

  return (
    <section id="collections" className="bg-[#F8F1E9] py-12 sm:py-20">
      <div className="mx-auto max-w-[84rem] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Collections"
          title={<>Whatever you’re<br className="hidden sm:block" /> celebrating.</>}
          intro="Flowers tied by hand, cakes baked to order and hampers packed in the shop. Pick a collection to see everything we have today."
          link={{ to: '/shop', label: 'See everything' }}
        />

        {/* Phones: round thumbnails you can swipe */}
        <div className="snap-rail -mx-4 mt-8 gap-4 px-4 pb-1 sm:hidden">
          {rows.map(({ category, image }) => (
            <Link key={category.id} to={`/category/${category.slug}`} className="pressable flex w-[5.25rem] shrink-0 flex-col items-center gap-2">
              <span className="block h-[5.25rem] w-[5.25rem] overflow-hidden rounded-full border-[3px] border-[#FDF9F4] bg-[#EFE5DA] shadow-[0_8px_20px_-10px_rgba(46,26,22,0.45)]">
                <img src={getSizedImageSrc(image, 240)} alt="" loading="lazy" decoding="async" width={84} height={84} className="h-full w-full object-cover" />
              </span>
              <span className="w-full truncate text-center text-[12px] font-semibold text-[#2E1A16]">{category.name}</span>
            </Link>
          ))}
        </div>

        {/* Numbered rows */}
        <ul className="mt-8 border-t border-[#E7DACB] sm:mt-12">
          {rows.map(({ category, count, from, image }, index) => (
            <li key={category.id} className="border-b border-[#E7DACB]">
              <Link
                to={`/category/${category.slug}`}
                className="group grid grid-cols-[2rem_1fr_auto] items-center gap-3 py-5 sm:grid-cols-[3.5rem_1fr_8rem_8rem_auto] sm:gap-6 sm:py-6"
              >
                <span className="font-mono text-[12px] text-[#B83A52]">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-[2.1rem] uppercase leading-none text-[#2E1A16] transition-colors group-hover:text-[#B83A52] sm:text-[3.4rem]">
                    {category.name}
                  </span>
                  <span className="mt-1.5 block text-[13px] text-[#6E5A52] sm:text-sm">
                    {category.description?.trim() || `${count} ${count === 1 ? 'item' : 'items'} in the shop today`}
                  </span>
                </span>
                <span className="hidden sm:block">
                  <span className="block h-24 w-24 rotate-[-4deg] overflow-hidden rounded-2xl border-4 border-[#FDF9F4] shadow-[0_14px_30px_-14px_rgba(46,26,22,0.55)] transition-transform duration-300 group-hover:rotate-[3deg] group-hover:scale-105">
                    <img src={getSizedImageSrc(image, 240)} alt="" loading="lazy" decoding="async" width={96} height={96} className="h-full w-full object-cover" />
                  </span>
                </span>
                <span className="hidden text-right font-mono text-[13px] text-[#2E1A16] sm:block">
                  {from !== undefined ? <>from ₹{from.toLocaleString('en-IN')}</> : `${count} items`}
                </span>
                <span className="bnb-round" aria-hidden="true">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
