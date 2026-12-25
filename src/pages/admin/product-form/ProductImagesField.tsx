import React from 'react';
import { ArrowDown, ArrowUp, Loader2, Star, Trash2, Upload } from 'lucide-react';
import type { ProductForm } from './useProductForm';

/** Image upload, URL entry, primary selection, reorder and delete. */
export const ProductImagesField: React.FC<{ form: ProductForm }> = ({ form }) => {
  const { images, imageUrlInput, setImageUrlInput, isUploading, handleFileUpload, handleAddUrl, handleRemoveImage, handleSetPrimary, handleMoveImage } = form;
  return (
    <div className="bg-[#F8F1E9] p-5 rounded-2xl border border-[#E7DACB] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-xs font-bold text-[#2E1A16] uppercase tracking-wider">
            Product Images ({images.length})
          </h4>
          <p className="text-[11px] text-[#6E5A52]">
            The first image is the Primary photo shown in product cards.
          </p>
        </div>

        {/* Upload Input Button */}
        <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#2E1A16] text-white text-xs font-bold rounded-full hover:bg-[#1F1310] shadow-sm transition-colors">
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#B83A52]" />
              <span>Processing...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 text-[#B83A52]" />
              <span>Upload Image Files</span>
            </>
          )}
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileUpload}
            disabled={isUploading}
            className="hidden"
          />
        </label>
      </div>

      {/* Direct Image URL input */}
      <div className="flex gap-2">
        <input
          type="url"
          placeholder="Or paste image web link URL (https://...)"
          value={imageUrlInput}
          onChange={(e) => setImageUrlInput(e.target.value)}
          className="flex-1 px-3.5 py-2 bg-white border border-[#E7DACB] rounded-xl text-xs text-[#2E1A16] focus:outline-none focus:border-[#2E1A16]"
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-4 py-2 bg-[#2E1A16] text-white rounded-xl text-xs font-bold hover:bg-[#1F1310] transition-colors"
        >
          Add Link
        </button>
      </div>

      {/* Thumbnail previews */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        {images.map((img, idx) => (
          <div
            key={idx}
            className={`relative rounded-xl overflow-hidden border-2 bg-white aspect-square shadow-sm ${
              idx === 0 ? 'border-[#2E1A16] ring-2 ring-[#B83A52]/30' : 'border-[#E7DACB]'
            }`}
          >
            <img src={img} alt="" className="w-full h-full object-cover" />

            {/* Primary Badge */}
            {idx === 0 && (
              <span className="absolute top-1 left-1 bg-[#2E1A16] text-white text-[9px] font-bold px-2 py-0.5 rounded shadow">
                PRIMARY
              </span>
            )}

            {/* Image Controls Overlay */}
            <div className="absolute inset-x-0 bottom-0 bg-black/75 backdrop-blur-xs p-1 flex items-center justify-around text-white">
              {idx > 0 && (
                <button
                  type="button"
                  onClick={() => handleSetPrimary(idx)}
                  title="Set as Primary"
                  className="p-1 hover:text-[#B83A52] text-gray-300"
                >
                  <Star className="w-3.5 h-3.5" />
                </button>
              )}
              {idx > 0 && (
                <button
                  type="button"
                  onClick={() => handleMoveImage(idx, 'up')}
                  title="Move left"
                  className="p-1 hover:text-white text-gray-300"
                >
                  <ArrowUp className="w-3.5 h-3.5 rotate-[-90deg]" />
                </button>
              )}
              {idx < images.length - 1 && (
                <button
                  type="button"
                  onClick={() => handleMoveImage(idx, 'down')}
                  title="Move right"
                  className="p-1 hover:text-white text-gray-300"
                >
                  <ArrowDown className="w-3.5 h-3.5 rotate-[-90deg]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => handleRemoveImage(idx)}
                title="Delete image"
                className="p-1 hover:text-rose-400 text-gray-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
