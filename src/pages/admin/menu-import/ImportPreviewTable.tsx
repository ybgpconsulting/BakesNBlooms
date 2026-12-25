import React from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { DuplicateResolutionAction } from '../../../types';
import type { MenuImport } from './useMenuImport';

/** Step 2 row-by-row preview table. */
export const ImportPreviewTable: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { summary, handleSelectAll, handleToggleRowSelect, handleRowDuplicateActionChange, displayedItems } = vm;
  return (
    <div className="bg-white rounded-3xl border border-[#E7DACB] shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8F1E9] border-b border-[#E7DACB] text-[#6E5A52] font-semibold uppercase tracking-wider text-[10px]">
              <th className="py-3 px-3 w-10 text-center">
                <input
                  type="checkbox"
                  checked={summary.selectedCount > 0 && summary.selectedCount === summary.total - summary.invalid}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  aria-label="Select all valid rows"
                  className="rounded text-[#2E1A16] focus:ring-[#B83A52] accent-[#2E1A16]"
                />
              </th>
              <th className="py-3 px-3">#</th>
              <th className="py-3 px-4">Status &amp; Action</th>
              <th className="py-3 px-4">Product Details</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-3">Price</th>
              <th className="py-3 px-3">Variants</th>
              <th className="py-3 px-3">Image</th>
              <th className="py-3 px-3">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7DACB]/60">
            {displayedItems.map((item) => (
              <tr
                key={item.rowNumber}
                className={`hover:bg-[#F8F1E9]/60 transition-colors ${
                  !item.selected ? 'opacity-60 bg-gray-50/40' : ''
                }`}
              >
                {/* Select Checkbox */}
                <td className="py-3 px-3 text-center">
                  <input
                    type="checkbox"
                    checked={item.selected}
                    disabled={item.status === 'invalid'}
                    onChange={() => handleToggleRowSelect(item.rowNumber)}
                    aria-label={`Select row ${item.rowNumber}`}
                    className="rounded text-[#2E1A16] focus:ring-[#B83A52] accent-[#2E1A16] disabled:opacity-30"
                  />
                </td>

                {/* Row Number */}
                <td className="py-3 px-3 text-[#6E5A52] font-mono text-[11px]">
                  {item.rowNumber}
                </td>

                {/* Status & Duplicate Action */}
                <td className="py-3 px-4 min-w-[160px]">
                  {item.status === 'valid_new' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-medium border border-emerald-200">
                      <Check className="w-3 h-3 text-emerald-600" />
                      New Item
                    </span>
                  )}

                  {item.status === 'duplicate' && (
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold border border-amber-200">
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Matches {item.duplicateMatchType === 'sku' ? `SKU` : `Name`}
                      </span>
                      <div className="text-[10px] text-[#6E5A52] truncate max-w-[140px]" title={item.duplicateMatchName}>
                        vs: <strong>{item.duplicateMatchName}</strong>
                      </div>
                      {/* Action selector */}
                      <select
                        value={item.duplicateAction}
                        onChange={(e) =>
                          handleRowDuplicateActionChange(
                            item.rowNumber,
                            e.target.value as DuplicateResolutionAction
                          )
                        }
                        className="bg-[#F8F1E9] border border-[#E7DACB] rounded-lg px-2 py-1 text-[11px] font-medium text-[#2E1A16] focus:outline-none focus:ring-1 focus:ring-[#B83A52]"
                      >
                        <option value="skip">Skip Existing</option>
                        <option value="update">Update Existing</option>
                        <option value="create_new">Create as New</option>
                      </select>
                    </div>
                  )}

                  {item.status === 'invalid' && (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 text-[11px] font-medium border border-rose-200">
                        <X className="w-3 h-3 text-rose-600" />
                        Invalid
                      </span>
                      {item.errors.map((err, i) => (
                        <p key={i} className="text-[10px] text-rose-600 leading-tight">
                          • {err}
                        </p>
                      ))}
                    </div>
                  )}
                </td>

                {/* Product Details */}
                <td className="py-3 px-4 max-w-xs">
                  <div className="font-semibold text-[#2E1A16] truncate" title={item.name}>
                    {item.name || <span className="text-rose-500 italic">Missing name</span>}
                  </div>
                  {item.sku && (
                    <span className="inline-block mt-0.5 px-1.5 py-0.2 bg-[#F8F1E9] border border-[#E7DACB] text-[#6E5A52] font-mono text-[10px] rounded">
                      SKU: {item.sku}
                    </span>
                  )}
                  {item.description && (
                    <p className="text-[11px] text-[#6E5A52] line-clamp-1 mt-0.5">
                      {item.description}
                    </p>
                  )}
                </td>

                {/* Category */}
                <td className="py-3 px-4 whitespace-nowrap">
                  <span className="font-medium text-[#2E1A16] block">
                    {item.categoryName}
                  </span>
                  {item.isNewCategory && (
                    <span className="text-[10px] text-[#B83A52] font-semibold bg-[#F8F1E9] border border-[#E7DACB] px-2 py-0.5 rounded-full inline-block mt-0.5">
                      + New Category
                    </span>
                  )}
                </td>

                {/* Price */}
                <td className="py-3 px-3 whitespace-nowrap">
                  <div className="font-bold text-[#2E1A16]">
                    {item.price > 0 ? `₹${item.price}` : <span className="text-rose-500">Invalid</span>}
                  </div>
                  {item.oldPrice && item.oldPrice > item.price && (
                    <div className="text-[10px] text-[#6E5A52] line-through">
                      ₹{item.oldPrice}
                    </div>
                  )}
                </td>

                {/* Variant Options */}
                <td className="py-3 px-3">
                  {item.weightOptions && item.weightOptions.length > 0 ? (
                    <div className="flex flex-wrap gap-1 max-w-[120px]">
                      {item.weightOptions.map((opt, i) => (
                        <span
                          key={i}
                          className="px-1.5 py-0.5 rounded bg-[#F8F1E9] border border-[#E7DACB] text-[#6E5A52] text-[10px]"
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[#6E5A52] text-[11px]">—</span>
                  )}
                </td>

                {/* Image Thumbnail */}
                <td className="py-3 px-3">
                  {item.images.length > 0 ? (
                    <div className="relative group">
                      <img
                        src={item.images[0]}
                        alt=""
                        className="w-10 h-10 rounded-lg object-cover border border-[#E7DACB]"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1578985545062-69928b1d9587?q=80&w=200';
                        }}
                      />
                      {item.images.length > 1 && (
                        <span className="absolute -top-1 -right-1 bg-[#2E1A16] text-[#F8F1E9] text-[9px] px-1 rounded-full font-bold">
                          +{item.images.length - 1}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-start gap-1">
                      <div className="w-10 h-10 rounded-lg bg-orange-50 border border-dashed border-orange-300 flex items-center justify-center text-orange-500" title="No image provided. Generic fallback will not be auto-published.">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-bold text-orange-700 bg-orange-100/70 px-1 py-0.5 rounded leading-none whitespace-nowrap">
                        Needs Image
                      </span>
                    </div>
                  )}
                </td>

                {/* Availability */}
                <td className="py-3 px-3 whitespace-nowrap">
                  {item.available ? (
                    <span className="text-emerald-700 font-medium text-[11px]">In Stock</span>
                  ) : (
                    <span className="text-[#6E5A52] text-[11px]">Out of Stock</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
