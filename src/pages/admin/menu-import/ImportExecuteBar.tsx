import React from 'react';
import { Check, Loader2, Package } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Step 2 sticky bar that runs the import. */
export const ImportExecuteBar: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { parsedItems, isImporting, handleResetParsedData, summary, handleExecuteImport } = vm;
  return (
    <div className="sticky bottom-4 inset-x-0 bg-white/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-[#E7DACB] shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4 z-20">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#2E1A16] text-[#F8F1E9] flex items-center justify-center font-bold">
          <Package className="w-5 h-5 text-[#B83A52]" />
        </div>
        <div>
          <p className="text-xs font-semibold text-[#2E1A16]">
            Ready to import <strong className="text-[#B83A52]">{summary.selectedCount}</strong> products
          </p>
          <p className="text-[11px] text-[#6E5A52]">
            {parsedItems.filter((i) => i.selected && i.status === 'valid_new').length} new •{' '}
            {parsedItems.filter((i) => i.selected && i.status === 'duplicate' && i.duplicateAction === 'update').length} updates •{' '}
            {parsedItems.filter((i) => i.selected && i.status === 'duplicate' && i.duplicateAction === 'create_new').length} clones
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 w-full sm:w-auto">
        <button
          type="button"
          onClick={handleResetParsedData}
          disabled={isImporting}
          className="flex-1 sm:flex-initial py-2.5 px-5 rounded-full border border-[#E7DACB] text-[#2E1A16] font-medium text-xs hover:bg-[#F8F1E9] transition-colors disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleExecuteImport}
          disabled={isImporting || summary.selectedCount === 0}
          className="flex-1 sm:flex-initial py-2.5 px-7 rounded-full bg-[#2E1A16] hover:bg-[#1F1310] active:scale-95 text-[#F8F1E9] font-medium text-xs shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
        >
          {isImporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#B83A52]" />
              <span>Writing to Database...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 text-[#B83A52]" />
              <span>Execute Menu Import ({summary.selectedCount})</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
