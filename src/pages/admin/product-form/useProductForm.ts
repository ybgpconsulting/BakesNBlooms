import React, { useState } from 'react';
import { deleteProductImage, mediaKeyFromUrl, uploadProductImage } from '../../../services/mediaApi';
import { Category, Product, WeightPriceOption } from '../../../types';
import { errorMessage } from '../../../utils/errors';

export interface ProductFormModalProps {
  product?: Product | null;
  categories: Category[];
  onSave: (product: Product) => Promise<void>;
  onClose: () => void;
}

/** All state and handlers for the product form; sections receive it as `form`. */
export function useProductForm({ product, categories, onSave, onClose }: ProductFormModalProps) {
  const isEdit = !!product;

  const [name, setName] = useState(product?.name || '');
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || 'cakes');
  const selectedCategory = categories.find((category) => category.id === categoryId);
  const isCakeCategory = selectedCategory?.id === 'cat-cakes' || selectedCategory?.slug === 'cakes';
  const [price, setPrice] = useState<number>(product?.price || 599);
  const [oldPrice, setOldPrice] = useState<number | undefined>(product?.oldPrice);
  const [description, setDescription] = useState(product?.description || '');
  const [images, setImages] = useState<string[]>(
    product?.images && product.images.length > 0
      ? [...product.images]
      : ['https://images.unsplash.com/photo-1578985545062-69928b1d9587?q=80&w=800&auto=format&fit=crop']
  );
  const [available, setAvailable] = useState(product ? product.available : true);
  const [featured, setFeatured] = useState(product?.featured || false);
  const [bestseller, setBestseller] = useState(product?.bestseller || false);
  const [displayOrder, setDisplayOrder] = useState<number>(product?.displayOrder || 1);

  // Variations & Options
  const [hasWeightPricing, setHasWeightPricing] = useState<boolean>(() => {
    return Boolean(product?.weightPrices && product.weightPrices.length > 0);
  });

  const [weightPrices, setWeightPrices] = useState<WeightPriceOption[]>(() => {
    if (product?.weightPrices && product.weightPrices.length > 0) {
      return product.weightPrices.map((wp) => ({ ...wp }));
    }
    if (product?.weightOptions && product.weightOptions.length > 0) {
      return product.weightOptions.map((w) => ({
        weight: w,
        price: product.price || 599,
        oldPrice: product.oldPrice,
      }));
    }
    return [
      { weight: '500g', price: product?.price || 599 },
      { weight: '1kg', price: (product?.price || 599) * 2 - 100 },
    ];
  });

  const [weightOptionsStr, setWeightOptionsStr] = useState(
    product?.weightOptions?.join(', ') || '500g, 1kg, 1.5kg'
  );
  const [allowCustomMessage, setAllowCustomMessage] = useState(
    product?.allowCustomMessage ?? true
  );
  const [allowFlavourSelection, setAllowFlavourSelection] = useState(
    product?.allowFlavourSelection ?? false
  );
  const [customMessagePlaceholder] = useState(
    product?.customMessagePlaceholder || 'Name or greeting on cake/card'
  );

  // Image Upload State
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setFormError(null);

    try {
      const uploadPromises = Array.from(files).map((file) => uploadProductImage(file, 'products'));
      const uploadedUrls = await Promise.all(uploadPromises);
      setImages((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      setFormError(errorMessage(err, 'Failed to upload image.'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleAddUrl = () => {
    if (imageUrlInput.trim()) {
      setImages((prev) => [...prev, imageUrlInput.trim()]);
      setImageUrlInput('');
    }
  };

  const handleRemoveImage = async (index: number) => {
    const image = images[index];
    setImages((prev) => prev.filter((_, i) => i !== index));
    const key = mediaKeyFromUrl(image);
    if (key) await deleteProductImage(key).catch((error) => console.warn('Could not delete R2 image:', error));
  };

  const handleSetPrimary = (index: number) => {
    if (index === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const [chosen] = copy.splice(index, 1);
      copy.unshift(chosen);
      return copy;
    });
  };

  const handleMoveImage = (index: number, direction: 'up' | 'down') => {
    setImages((prev) => {
      const copy = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= copy.length) return prev;
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Product title is required.');
      return;
    }
    const numericPrice = Number(price);
    if (isNaN(numericPrice) || numericPrice < 0) {
      setFormError('Please enter a valid price (must be 0 or greater).');
      return;
    }
    if (oldPrice !== undefined && oldPrice !== null && (isNaN(Number(oldPrice)) || Number(oldPrice) < 0)) {
      setFormError('Original price must be a valid positive number if provided.');
      return;
    }
    if (images.length === 0) {
      setFormError('Please add at least one product photo.');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedCategoryObj = categories.find((c) => c.id === categoryId);
      const generatedSlug =
        product?.slug ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') +
          '-' +
          Math.floor(100 + Math.random() * 900);

      let finalWeightPrices: WeightPriceOption[] | undefined;
      let finalWeightOptions: string[] | undefined;
      let finalPrice = Number(price);
      let finalOldPrice = oldPrice ? Number(oldPrice) : undefined;

      if (hasWeightPricing) {
        const validOptions = weightPrices
          .map((wp) => ({
            weight: wp.weight.trim(),
            price: Number(wp.price),
            oldPrice: wp.oldPrice ? Number(wp.oldPrice) : undefined,
          }))
          .filter((wp) => wp.weight.length > 0 && !isNaN(wp.price) && wp.price >= 0);

        if (validOptions.length === 0) {
          setFormError('Please configure at least one valid weight/size with price, or disable weight pricing.');
          setIsSubmitting(false);
          return;
        }

        finalWeightPrices = validOptions;
        finalWeightOptions = validOptions.map((wp) => wp.weight);
        // Base price is lowest variant price so catalog defaults to lowest rate
        const minRate = Math.min(...validOptions.map((wp) => wp.price));
        finalPrice = minRate;
      } else {
        const parsedWeights = weightOptionsStr
          .split(',')
          .map((w) => w.trim())
          .filter(Boolean);
        finalWeightOptions = parsedWeights.length > 0 ? parsedWeights : undefined;
      }

      const updatedProduct: Product = {
        id: product?.id || `prod_${Date.now()}`,
        name: name.trim(),
        slug: generatedSlug,
        categoryId: categoryId,
        categoryName: selectedCategoryObj?.name || 'Cakes',
        categorySlug: selectedCategoryObj?.slug || 'cakes',
        price: finalPrice,
        oldPrice: finalOldPrice,
        description: description.trim(),
        images,
        available,
        featured,
        bestseller,
        weightOptions: finalWeightOptions,
        weightPrices: finalWeightPrices,
        allowFlavourSelection: isCakeCategory && allowFlavourSelection,
        allowCustomMessage,
        customMessagePlaceholder: customMessagePlaceholder.trim() || undefined,
        displayOrder: Number(displayOrder),
        createdAt: product?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await onSave(updatedProduct);
      onClose();
    } catch (err) {
      setFormError(errorMessage(err, 'Failed to save product.'));
    } finally {
      setIsSubmitting(false);
    }
  };


  return {
    isEdit,
    name,
    setName,
    categoryId,
    setCategoryId,
    selectedCategory,
    isCakeCategory,
    price,
    setPrice,
    oldPrice,
    setOldPrice,
    description,
    setDescription,
    images,
    setImages,
    available,
    setAvailable,
    featured,
    setFeatured,
    bestseller,
    setBestseller,
    displayOrder,
    setDisplayOrder,
    hasWeightPricing,
    setHasWeightPricing,
    weightPrices,
    setWeightPrices,
    weightOptionsStr,
    setWeightOptionsStr,
    allowCustomMessage,
    setAllowCustomMessage,
    allowFlavourSelection,
    setAllowFlavourSelection,
    imageUrlInput,
    setImageUrlInput,
    isUploading,
    setIsUploading,
    isSubmitting,
    setIsSubmitting,
    formError,
    setFormError,
    handleFileUpload,
    handleAddUrl,
    handleRemoveImage,
    handleSetPrimary,
    handleMoveImage,
    handleSubmit,
  };
}

export type ProductForm = ReturnType<typeof useProductForm>;
