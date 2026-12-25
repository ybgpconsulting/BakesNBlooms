import React from 'react';
import { FileCode, FileSpreadsheet, Sparkles } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Step 2 header: file bar, metric cards and new-category notice. */
export const ImportPreviewSummary: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { fileName, fileFormat, statusFilter, setStatusFilter, handleResetParsedData, summary } = vm;
  return (
    <>
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E7DACB] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] flex items-center justify-center font-bold">
            {fileFormat === 'json' ? <FileCode className="w-5 h-5 text-blue-700" /> : <FileSpreadsheet className="w-5 h-5 text-emerald-700" />}
          </div>
          <div>
            <h3 className="font-serif text-lg font-normal text-[#2E1A16] truncate max-w-sm sm:max-w-md">
              {fileName}
            </h3>
            <p className="text-xs text-[#6E5A52]">
              Format: <span className="uppercase font-semibold text-[#2E1A16]">{fileFormat}</span> • {summary.total} total rows parsed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetParsedData}
            className="px-4 py-2 rounded-full border border-[#E7DACB] text-[#2E1A16] hover:bg-[#F8F1E9] font-medium text-xs transition-colors"
          >
            Clear / Upload Different File
          </button>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          aria-pressed={statusFilter === 'all'}
          className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === 'all'
              ? 'bg-white border-[#2E1A16] ring-2 ring-[#2E1A16]/10 shadow-xs'
              : 'bg-white border-[#E7DACB] hover:border-[#6E5A52]'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-[#6E5A52] tracking-wider block">Total Items</span>
          <span className="text-2xl font-bold text-[#2E1A16]">{summary.total}</span>
          <span className="text-[11px] text-[#6E5A52] block mt-0.5">{summary.selectedCount} selected</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('valid_new')}
          aria-pressed={statusFilter === 'valid_new'}
          className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === 'valid_new'
              ? 'bg-emerald-50/70 border-emerald-600 ring-2 ring-emerald-600/20 shadow-xs'
              : 'bg-white border-[#E7DACB] hover:border-emerald-300'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-emerald-700 tracking-wider block">New Products</span>
          <span className="text-2xl font-bold text-emerald-800">{summary.newItems}</span>
          <span className="text-[11px] text-emerald-600 block mt-0.5">Ready to create</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('duplicate')}
          aria-pressed={statusFilter === 'duplicate'}
          className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === 'duplicate'
              ? 'bg-amber-50/70 border-amber-600 ring-2 ring-amber-600/20 shadow-xs'
              : 'bg-white border-[#E7DACB] hover:border-amber-300'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-amber-700 tracking-wider block">Duplicates</span>
          <span className="text-2xl font-bold text-amber-800">{summary.duplicates}</span>
          <span className="text-[11px] text-amber-600 block mt-0.5">Matches existing</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('missing_image')}
          aria-pressed={statusFilter === 'missing_image'}
          className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === 'missing_image'
              ? 'bg-orange-50/70 border-orange-600 ring-2 ring-orange-600/20 shadow-xs'
              : 'bg-white border-[#E7DACB] hover:border-orange-300'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-orange-700 tracking-wider block">Missing Image</span>
          <span className="text-2xl font-bold text-orange-800">{summary.missingImages}</span>
          <span className="text-[11px] text-orange-600 block mt-0.5">Needs Admin Review</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('invalid')}
          aria-pressed={statusFilter === 'invalid'}
          className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
            statusFilter === 'invalid'
              ? 'bg-rose-50/70 border-rose-600 ring-2 ring-rose-600/20 shadow-xs'
              : 'bg-white border-[#E7DACB] hover:border-rose-300'
          }`}
        >
          <span className="text-[10px] uppercase font-semibold text-rose-700 tracking-wider block">Errors / Invalid</span>
          <span className="text-2xl font-bold text-rose-800">{summary.invalid}</span>
          <span className="text-[11px] text-rose-600 block mt-0.5">Requires attention</span>
        </button>
      </div>

      {/* Missing Categories Alert Notice (Auto-create) */}
      {summary.newCategories.length > 0 && (
        <div className="bg-[#F8F1E9] border border-[#E7DACB] rounded-2xl p-4 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-[#B83A52] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-[#2E1A16]">
              {summary.newCategories.length} New Categories Will Be Created Automatically:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {summary.newCategories.map((cat) => (
                <span
                  key={cat}
                  className="px-2.5 py-0.5 rounded-full bg-white text-[#2E1A16] font-medium text-[11px] border border-[#E7DACB]"
                >
                  + {cat}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
