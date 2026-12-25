import React from 'react';
import { Search } from 'lucide-react';
import { cleanImageUrls } from '../../../utils/menuParser';
import type { MenuImport } from './useMenuImport';

/** Step 2 bulk selection, fallback-image toggle, duplicate action and search. */
export const ImportBulkControls: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { setParsedItems, allowGenericFallback, setAllowGenericFallback, searchFilter, setSearchFilter, globalDuplicateAction, summary, handleSelectAll, handleSelectValidOnly, handleApplyGlobalDuplicateAction } = vm;
  return (
    <div className="bg-white rounded-3xl p-5 border border-[#E7DACB] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      {/* Selection buttons */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-[#2E1A16] mr-1">Select:</span>
        <button
          type="button"
          onClick={() => handleSelectAll(true)}
          className="px-3 py-1.5 rounded-full border border-[#E7DACB] text-xs font-medium text-[#2E1A16] hover:bg-[#F8F1E9] transition-colors"
        >
          All
        </button>
        <button
          type="button"
          onClick={() => handleSelectAll(false)}
          className="px-3 py-1.5 rounded-full border border-[#E7DACB] text-xs font-medium text-[#6E5A52] hover:bg-[#F8F1E9] transition-colors"
        >
          None
        </button>
        <button
          type="button"
          onClick={handleSelectValidOnly}
          className="px-3 py-1.5 rounded-full border border-emerald-300 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 transition-colors"
        >
          Valid Only
        </button>

        {/* Requirement 6: Approved fallback images toggle */}
        <label className="flex items-center gap-2 ml-2 px-3 py-1.5 rounded-full border border-[#E7DACB] text-xs font-medium text-[#2E1A16] bg-[#F8F1E9] hover:bg-[#F3E8DC] cursor-pointer select-none transition-colors">
          <input
            type="checkbox"
            checked={allowGenericFallback}
            onChange={(e) => {
              const checked = e.target.checked;
              setAllowGenericFallback(checked);
              setParsedItems((prev) =>
                prev.map((item) => {
                  const images = cleanImageUrls(item.raw.images, {
                    allowGenericFallback: checked,
                    categorySlug: item.categorySlug,
                  });
                  const hasMissingImage = images.length === 0;
                  return {
                    ...item,
                    images,
                    hasMissingImage,
                    needsImageReview: hasMissingImage,
                    warnings: hasMissingImage
                      ? [
                          ...item.warnings.filter((w) => !w.includes('No product image')),
                          'No product image provided. Flagged for admin review (generic fallback will not be auto-published).',
                        ]
                      : item.warnings.filter((w) => !w.includes('No product image')),
                  };
                })
              );
            }}
            className="rounded text-[#2E1A16] focus:ring-[#B83A52] accent-[#2E1A16]"
          />
          <span>Allow fallback images</span>
        </label>
      </div>

      {/* Global Duplicate Action */}
      {summary.duplicates > 0 && (
        <div className="flex items-center gap-2 flex-wrap bg-amber-50/70 p-2 px-3.5 rounded-full border border-amber-200">
          <span className="text-xs font-semibold text-amber-900">For Duplicates:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApplyGlobalDuplicateAction('skip')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                globalDuplicateAction === 'skip'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => handleApplyGlobalDuplicateAction('update')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                globalDuplicateAction === 'update'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Update
            </button>
            <button
              type="button"
              onClick={() => handleApplyGlobalDuplicateAction('create_new')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                globalDuplicateAction === 'create_new'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Create as New
            </button>
          </div>
        </div>
      )}

      {/* Search Filter */}
      <div className="relative min-w-[220px]">
        <Search className="w-4 h-4 text-[#6E5A52] absolute left-3.5 top-2.5" />
        <input
          type="text"
          placeholder="Filter by name, category, SKU..."
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
          className="w-full pl-9 pr-3.5 py-1.5 text-xs bg-[#F8F1E9]/40 border border-[#E7DACB] rounded-full focus:outline-none focus:ring-2 focus:ring-[#B83A52] focus:border-[#B83A52]"
        />
      </div>
    </div>
  );
};
