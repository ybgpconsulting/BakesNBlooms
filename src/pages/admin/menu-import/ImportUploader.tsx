import React from 'react';
import { FileCode, FileSpreadsheet, Info, Sparkles, Upload } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Step 1: file dropzone or pasted CSV/JSON, plus column help. */
export const ImportUploader: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { activeTab, setActiveTab, pastedContent, setPastedContent, dragActive, fileInputRef, parsedItems, importResult, handleFileChange, handleDrag, handleDrop, handleParsePasted } = vm;
  if (!(parsedItems.length === 0 && !importResult)) return null;
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-sm space-y-6">
      {/* Method Tabs */}
      <div className="flex border-b border-[#E7DACB] gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`pb-3 px-3 text-xs font-medium uppercase tracking-wider transition-all border-b-2 ${
            activeTab === 'upload'
              ? 'border-[#2E1A16] text-[#2E1A16]'
              : 'border-transparent text-[#6E5A52] hover:text-[#2E1A16]'
          }`}
        >
          Upload File (CSV or JSON)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('paste')}
          className={`pb-3 px-3 text-xs font-medium uppercase tracking-wider transition-all border-b-2 ${
            activeTab === 'paste'
              ? 'border-[#2E1A16] text-[#2E1A16]'
              : 'border-transparent text-[#6E5A52] hover:text-[#2E1A16]'
          }`}
        >
          Paste Raw Data
        </button>
      </div>

      {/* TAB 1: File Dropzone */}
      {activeTab === 'upload' && (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Choose a CSV or JSON menu file to import"
          className={`border-2 border-dashed rounded-3xl p-8 sm:p-14 text-center cursor-pointer transition-all ${
            dragActive
              ? 'border-[#B83A52] bg-[#F8F1E9]'
              : 'border-[#E7DACB] hover:border-[#B83A52] bg-[#F8F1E9]/40 hover:bg-[#F8F1E9]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv, .json, text/csv, application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-16 h-16 rounded-2xl bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] flex items-center justify-center mx-auto mb-4 shadow-xs">
            <Upload className="w-8 h-8 text-[#B83A52]" />
          </div>
          <h3 className="font-serif text-lg sm:text-xl font-normal text-[#2E1A16]">
            Choose a CSV or JSON file or drag it here
          </h3>
          <p className="text-xs text-[#6E5A52] max-w-md mx-auto mt-1.5 leading-relaxed font-sans">
            Upload your menu spreadsheet or JSON export. Formats like comma/semicolon CSV and standard JSON are supported.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E7DACB] text-[11px] font-medium text-[#2E1A16]">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              .csv (Excel / Sheets export)
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E7DACB] text-[11px] font-medium text-[#2E1A16]">
              <FileCode className="w-3.5 h-3.5 text-blue-700" />
              .json (Structured catalogue)
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: Textarea Paste */}
      {activeTab === 'paste' && (
        <div className="space-y-4">
          <label htmlFor="admin-menu-import-paste-csv-or-json" className="block text-xs font-semibold text-[#2E1A16] uppercase tracking-wider">
            Paste CSV or JSON contents below
          </label>
          <textarea id="admin-menu-import-paste-csv-or-json"
            rows={10}
            value={pastedContent}
            onChange={(e) => setPastedContent(e.target.value)}
            placeholder="Category,Product Name,Price,Old Price,SKU,Description,Images&#10;Cakes,Eggless Truffle Cake,699,799,CK-01,Rich chocolate cake,https://...&#10;..."
            className="w-full font-mono text-xs p-4 bg-[#F8F1E9]/40 border border-[#E7DACB] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#B83A52] focus:border-[#B83A52]"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleParsePasted}
              className="px-6 py-2.5 rounded-full bg-[#2E1A16] hover:bg-[#1F1310] text-[#F8F1E9] font-medium text-xs shadow flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#B83A52]" />
              <span>Parse &amp; Preview Items</span>
            </button>
          </div>
        </div>
      )}

      {/* Instructions & Help */}
      <div className="bg-[#F8F1E9] rounded-2xl p-5 border border-[#E7DACB] space-y-2 text-xs text-[#6E5A52]">
        <div className="flex items-center gap-1.5 font-semibold text-[#2E1A16]">
          <Info className="w-4 h-4 text-[#B83A52]" />
          <span>Supported Menu Columns &amp; Aliases:</span>
        </div>
        <ul className="list-disc list-inside space-y-1 text-[#6E5A52] ml-1">
          <li>
            <strong className="text-[#2E1A16]">Category:</strong> `category`, `category_name`, `menu_category`, `department`. Auto-creates missing categories!
          </li>
          <li>
            <strong className="text-[#2E1A16]">Product Name:</strong> `name`, `product_name`, `item_name`, `title`. (Required)
          </li>
          <li>
            <strong className="text-[#2E1A16]">Price:</strong> `price`, `selling_price`, `item_price`, `mrp`. Currency symbols (₹) are cleaned automatically.
          </li>
          <li>
            <strong className="text-[#2E1A16]">Old Price:</strong> `old_price`, `compare_at_price`, `original_price`. (Optional strike-through price)
          </li>
          <li>
            <strong className="text-[#2E1A16]">SKU / Item Code:</strong> `sku`, `item_code`, `barcode`. Used for accurate duplicate detection.
          </li>
          <li>
            <strong className="text-[#2E1A16]">Images:</strong> `images`, `image_url`, `photo`. Comma or pipe-separated URLs.
          </li>
          <li>
            <strong className="text-[#2E1A16]">Availability:</strong> `available`, `status`, `in_stock`. Accepts `true`, `1`, `yes`, `in_stock`.
          </li>
          <li>
            <strong className="text-[#2E1A16]">Weights / Options:</strong> `weight_options`, `variants`. E.g. `500g, 1kg, 2kg`.
          </li>
        </ul>
      </div>
    </div>
  );
};
