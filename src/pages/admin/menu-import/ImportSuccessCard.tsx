import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Summary card shown after a completed import. */
export const ImportSuccessCard: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { importResult, setImportResult, handleResetParsedData } = vm;
  if (!(importResult)) return null;
  return (
    <div className="bg-[#F8F1E9] border border-emerald-300 rounded-3xl p-6 sm:p-8 shadow-sm animate-in fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-normal text-[#2E1A16]">
              Menu Import Completed Successfully!
            </h3>
            <p className="text-xs text-[#6E5A52] mt-0.5 font-sans">
              Import ID: <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#E7DACB]">{importResult.id}</code> • File: {importResult.fileName}
            </p>
          </div>
        </div>
        <button
          onClick={() => setImportResult(null)}
          className="p-1.5 text-[#6E5A52] hover:text-[#2E1A16] rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-[#E7DACB]">
        <div className="bg-white p-3.5 rounded-2xl border border-[#E7DACB]">
          <span className="text-[10px] uppercase font-semibold tracking-wider text-emerald-700 block">Created</span>
          <span className="text-xl font-bold text-[#2E1A16]">{importResult.createdCount} products</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E7DACB]">
          <span className="text-[10px] uppercase font-semibold tracking-wider text-blue-700 block">Updated</span>
          <span className="text-xl font-bold text-[#2E1A16]">{importResult.updatedCount} products</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E7DACB]">
          <span className="text-[10px] uppercase font-semibold tracking-wider text-purple-700 block">Categories Created</span>
          <span className="text-xl font-bold text-[#2E1A16]">{importResult.categoriesCreatedCount}</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-[#E7DACB]">
          <span className="text-[10px] uppercase font-semibold tracking-wider text-[#6E5A52] block">Skipped</span>
          <span className="text-xl font-bold text-[#2E1A16]">{importResult.skippedCount}</span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleResetParsedData}
          className="px-4 py-2 rounded-full bg-white text-[#2E1A16] font-medium text-xs border border-[#E7DACB] hover:bg-[#F8F1E9] transition-colors"
        >
          Import Another Menu
        </button>
        <Link
          to="/admin/products"
          className="px-5 py-2 rounded-full bg-[#2E1A16] hover:bg-[#1F1310] text-[#F8F1E9] font-medium text-xs shadow transition-colors"
        >
          View Products Catalogue →
        </Link>
      </div>
    </div>
  );
};
