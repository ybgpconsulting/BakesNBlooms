import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileSpreadsheet } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Title, breadcrumb and template downloads. */
export const ImportPageHeader: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { handleDownloadCsvTemplate, handleDownloadJsonTemplate } = vm;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 sm:p-8 rounded-3xl border border-[#E7DACB] shadow-sm">
      <div>
        <div className="flex items-center gap-2 text-xs text-[#6E5A52] mb-2 font-sans">
          <Link to="/admin/products" className="hover:text-[#2E1A16] flex items-center gap-1 font-medium transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Products</span>
          </Link>
          <span>•</span>
          <span className="text-[#B83A52] font-semibold uppercase tracking-wider text-[10px]">Menu Importer</span>
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2E1A16] flex items-center gap-3">
          <FileSpreadsheet className="w-7 h-7 text-[#B83A52]" />
          <span>Admin Menu Import</span>
        </h1>
        <p className="text-xs text-[#6E5A52] mt-1.5 max-w-2xl leading-relaxed font-sans">
          Import or update restaurant menu items in bulk from CSV or JSON. Automatically detects duplicates, creates missing categories, and guarantees database integrity.
        </p>
      </div>

      {/* Template Downloads */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          type="button"
          onClick={handleDownloadCsvTemplate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F8F1E9] hover:bg-[#F3E8DC] text-[#2E1A16] text-xs font-medium border border-[#E7DACB] transition-colors"
          title="Download CSV sample file with pre-filled columns"
        >
          <Download className="w-3.5 h-3.5 text-[#B83A52]" />
          <span>Sample CSV</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadJsonTemplate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F8F1E9] hover:bg-[#F3E8DC] text-[#2E1A16] text-xs font-medium border border-[#E7DACB] transition-colors"
          title="Download JSON sample file format"
        >
          <Download className="w-3.5 h-3.5 text-[#B83A52]" />
          <span>Sample JSON</span>
        </button>
      </div>
    </div>
  );
};
