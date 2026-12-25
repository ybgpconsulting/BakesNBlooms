import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ProductForm } from './useProductForm';

/** Weight-wise prices / size options editor. */
export const ProductWeightPricingField: React.FC<{ form: ProductForm }> = ({ form }) => {
  const { price, hasWeightPricing, setHasWeightPricing, weightPrices, setWeightPrices, weightOptionsStr, setWeightOptionsStr } = form;
  return (
    <div className="bg-[#F8F1E9] p-5 rounded-2xl border border-[#E7DACB] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-xs font-bold text-[#2E1A16] uppercase tracking-wider">
            Weight-Wise Pricing Options
          </h4>
          <p className="text-[11px] text-[#6E5A52]">
            Set separate rates for weights (e.g. 500gm, 1kg, 2kg). The lowest rate will automatically show in the menu as &ldquo;From ₹...&rdquo;.
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={hasWeightPricing}
            onChange={(e) => setHasWeightPricing(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2E1A16]"></div>
          <span className="ml-2 text-xs font-bold text-[#2E1A16]">Separate Rates</span>
        </label>
      </div>

      {hasWeightPricing ? (
        <div className="space-y-3">
          <div className="space-y-2">
            {weightPrices.map((wp, idx) => (
              <div key={idx} className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[#E7DACB]">
                <div className="flex-1">
                  <label htmlFor="product-form-size-weight" className="block text-[10px] font-bold text-[#6E5A52] uppercase tracking-wider mb-0.5">
                    Size / Weight
                  </label>
                  <input id="product-form-size-weight"
                    type="text"
                    placeholder="e.g. 500g, 1kg"
                    value={wp.weight}
                    onChange={(e) => {
                      const copy = [...weightPrices];
                      copy[idx].weight = e.target.value;
                      setWeightPrices(copy);
                    }}
                    className="w-full px-2.5 py-1.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-lg text-xs font-semibold text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="w-28 sm:w-32">
                  <label htmlFor="product-form-rate" className="block text-[10px] font-bold text-[#6E5A52] uppercase tracking-wider mb-0.5">
                    Rate (₹) *
                  </label>
                  <input id="product-form-rate"
                    type="number"
                    placeholder="Rate"
                    min={0}
                    value={wp.price}
                    onChange={(e) => {
                      const copy = [...weightPrices];
                      copy[idx].price = Number(e.target.value);
                      setWeightPrices(copy);
                    }}
                    className="w-full px-2.5 py-1.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-lg text-xs font-bold text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="w-28 sm:w-32">
                  <label htmlFor="product-form-old-rate" className="block text-[10px] font-bold text-[#6E5A52] uppercase tracking-wider mb-0.5">
                    Old Rate (₹)
                  </label>
                  <input id="product-form-old-rate"
                    type="number"
                    placeholder="Optional"
                    min={0}
                    value={wp.oldPrice || ''}
                    onChange={(e) => {
                      const copy = [...weightPrices];
                      copy[idx].oldPrice = e.target.value ? Number(e.target.value) : undefined;
                      setWeightPrices(copy);
                    }}
                    className="w-full px-2.5 py-1.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-lg text-xs text-[#6E5A52] focus:border-[#2E1A16] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (weightPrices.length > 1) {
                      setWeightPrices(weightPrices.filter((_, i) => i !== idx));
                    }
                  }}
                  disabled={weightPrices.length <= 1}
                  className="p-2 text-gray-400 hover:text-rose-600 disabled:opacity-30 rounded-lg self-end mb-0.5"
                  aria-label="Remove option"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setWeightPrices([...weightPrices, { weight: '', price: price || 599 }]);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#2E1A16] bg-white hover:bg-[#F8F1E9] border border-[#E7DACB] rounded-full transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#B83A52]" />
            <span>Add Another Weight Option</span>
          </button>
        </div>
      ) : (
        <div>
          <label htmlFor="product-form-weight-size-options-comma" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1">
            Weight / Size Options (Comma-separated)
          </label>
          <input id="product-form-weight-size-options-comma"
            type="text"
            placeholder="500g, 1kg, 2kg"
            value={weightOptionsStr}
            onChange={(e) => setWeightOptionsStr(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-[#E7DACB] rounded-xl text-xs text-[#2E1A16] focus:border-[#2E1A16] focus:outline-none"
          />
          <p className="text-[11px] text-[#6E5A52] mt-1">
            Customers can select among these weights at the base price of ₹{price}.
          </p>
        </div>
      )}
    </div>
  );
};
