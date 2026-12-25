import React from 'react';
import { Loader2, X } from 'lucide-react';
import { type ProductFormModalProps, useProductForm } from './product-form/useProductForm';
import { ProductImagesField } from './product-form/ProductImagesField';
import { ProductWeightPricingField } from './product-form/ProductWeightPricingField';

export const ProductFormModal: React.FC<ProductFormModalProps> = (props) => {
  const { categories, onClose } = props;
  const form = useProductForm(props);
  const { isEdit, name, setName, categoryId, setCategoryId, isCakeCategory, price, setPrice, oldPrice, setOldPrice, description, setDescription, available, setAvailable, featured, setFeatured, bestseller, setBestseller, displayOrder, setDisplayOrder, allowCustomMessage, setAllowCustomMessage, allowFlavourSelection, setAllowFlavourSelection, isSubmitting, formError, handleSubmit } = form;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="product-form-modal-title" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="relative bg-white rounded-2xl sm:rounded-3xl max-w-3xl w-full max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-8 shadow-2xl border border-[#E7DACB] my-2 sm:my-8 animate-in fade-in zoom-in-95 duration-200 text-[#2E1A16]">
        <div className="flex items-center justify-between pb-4 border-b border-[#E7DACB]">
          <div>
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#B83A52]">Product Atelier</span>
            <h2 id="product-form-modal-title" className="font-serif text-2xl font-normal text-[#2E1A16] mt-0.5">
              {isEdit ? 'Edit Product' : 'Add New Product'}
            </h2>
            <p className="text-xs text-[#6E5A52]">
              Update catalogue information, stock availability, and image gallery.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#6E5A52] hover:text-[#2E1A16] rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div className="mt-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Row 1: Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="product-form-product-title" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Product Title *
              </label>
              <input id="product-form-product-title"
                type="text"
                required
                placeholder="E.g., Belgian Chocolate Truffle Cake"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="product-form-category" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Category *
              </label>
              <select id="product-form-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] font-bold focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Price & Old Price */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="product-form-selling-price" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Selling Price (₹) *
              </label>
              <input id="product-form-selling-price"
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm font-bold text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="product-form-original-old-price-optional" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Original / Old Price (₹) (Optional)
              </label>
              <input id="product-form-original-old-price-optional"
                type="number"
                placeholder="E.g., 799"
                value={oldPrice || ''}
                onChange={(e) => setOldPrice(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="product-form-display-order" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Display Order
              </label>
              <input id="product-form-display-order"
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Row 3: Description */}
          <div>
            <label htmlFor="product-form-description" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
              Description *
            </label>
            <textarea id="product-form-description"
              rows={3}
              required
              placeholder="Describe freshness, ingredients, packaging, and presentation..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          {/* Row 4: Image Management (Upload, Preview, Primary selection, Delete, Reorder) */}
          <ProductImagesField form={form} />

          {/* Row 5: Weight-Wise Pricing / Size Options */}
          <ProductWeightPricingField form={form} />

          {isCakeCategory && (
            <div className="bg-[#F8F1E9] p-4 rounded-2xl border border-[#E7DACB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[#2E1A16] block">Offer Cake Flavour Selection</span>
                <span className="text-[11px] text-[#6E5A52]">Customers must choose from the predefined cake flavours when ordering this product.</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowFlavourSelection}
                  aria-label="Allow customers to choose a flavour"
                  onChange={(e) => setAllowFlavourSelection(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2E1A16]"></div>
              </label>
            </div>
          )}

          {/* Row 6: Custom Message Toggle */}
          <div className="bg-[#F8F1E9] p-4 rounded-2xl border border-[#E7DACB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#2E1A16] block">Allow Custom Message on Cake or Card</span>
              <span className="text-[11px] text-[#6E5A52]">Provides text field for customer to add piping message</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={allowCustomMessage}
                  aria-label="Allow customers to add a personal message"
                onChange={(e) => setAllowCustomMessage(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2E1A16]"></div>
            </label>
          </div>

          {/* Row 7: Flags (In Stock, Featured, Bestseller) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <label className="flex items-center gap-2.5 p-3.5 bg-[#F8F1E9] rounded-xl border border-[#E7DACB] cursor-pointer">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="w-4 h-4 text-[#2E1A16] rounded accent-[#2E1A16]"
              />
              <span className="text-xs font-bold text-[#2E1A16]">In Stock for Order</span>
            </label>

            <label className="flex items-center gap-2.5 p-3.5 bg-[#F8F1E9] rounded-xl border border-[#E7DACB] cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 text-[#2E1A16] rounded accent-[#2E1A16]"
              />
              <span className="text-xs font-bold text-[#2E1A16]">Show on Featured</span>
            </label>

            <label className="flex items-center gap-2.5 p-3.5 bg-[#F8F1E9] rounded-xl border border-[#E7DACB] cursor-pointer">
              <input
                type="checkbox"
                checked={bestseller}
                onChange={(e) => setBestseller(e.target.checked)}
                className="w-4 h-4 text-[#2E1A16] rounded accent-[#2E1A16]"
              />
              <span className="text-xs font-bold text-[#2E1A16]">Show on Bestsellers</span>
            </label>
          </div>

          {/* Form Actions */}
          <div className="pt-5 border-t border-[#E7DACB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-full border border-[#E7DACB] text-xs font-bold text-[#6E5A52] hover:bg-[#F8F1E9] transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-editorial-primary px-7 py-2.5 rounded-full text-xs font-bold tracking-wider shadow-sm transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#B83A52]" />
                  <span>Saving Product...</span>
                </>
              ) : (
                <span>Save Product</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

