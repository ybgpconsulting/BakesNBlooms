import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_CATEGORIES,
  INITIAL_HOMEPAGE_CONFIG,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from '../data/initialData';
import {
  fetchCategories,
  fetchHomepageConfig,
  fetchProductsWithStatus,
  fetchStoreSettings,
  removeCategory,
  removeProduct,
  saveCategory,
  saveHomepageConfig,
  saveProduct,
  saveStoreSettings,
} from '../services/storeApi';
import { Category, HomepageConfig, Product, StoreSettings } from '../types';
import { normalizeHomepageConfig, normalizeStoreSeoSettings } from '../utils/localSeo';
import { errorMessage } from '../utils/errors';
import { serverData } from '../services/serverData';

interface StoreContextType {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  homepageConfig: HomepageConfig;
  loading: boolean;
  error: string | null;
  productsError: string | null;
  refreshData: () => Promise<void>;
  upsertProduct: (product: Product) => Promise<void>;
  deleteProductById: (productId: string) => Promise<void>;
  toggleProductAvailability: (productId: string) => Promise<void>;
  upsertCategory: (category: Category) => Promise<void>;
  deleteCategoryById: (categoryId: string) => Promise<{ success: boolean; error?: string }>;
  updateSettings: (newSettings: StoreSettings) => Promise<void>;
  updateHomepage: (newConfig: HomepageConfig) => Promise<void>;
  getProductsByCategory: (categoryIdOrSlug: string) => Product[];
  getFeaturedProducts: () => Product[];
  getBestsellerProducts: () => Product[];
}

/** Keeps the previous object for products that did not change, so an open product page does not reset its choices. */
function reuseUnchanged(previous: Product[], next: Product[]): Product[] {
  const byId = new Map(previous.map((product) => [product.id, product]));
  return next.map((product) => {
    const existing = byId.get(product.id);
    return existing && JSON.stringify(existing) === JSON.stringify(product) ? existing : product;
  });
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(serverData.products ?? INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(serverData.categories ?? INITIAL_CATEGORIES);
  const [settings, setSettings] = useState<StoreSettings>(() => normalizeStoreSeoSettings(serverData.settings ?? INITIAL_SETTINGS));
  const [homepageConfig, setHomepageConfig] = useState<HomepageConfig>(() => normalizeHomepageConfig(serverData.homepage ?? INITIAL_HOMEPAGE_CONFIG));
  const [loading, setLoading] = useState<boolean>(!serverData.products);
  const [error, setError] = useState<string | null>(null);
  const [productsError, setProductsError] = useState<string | null>(null);

  const loadAllData = async () => {
    try {
      setLoading(true);
      setError(null);
      setProductsError(null);
      const [productResult, cats, sets, home] = await Promise.all([
        fetchProductsWithStatus(),
        fetchCategories(),
        fetchStoreSettings(),
        fetchHomepageConfig(),
      ]);

      setProducts((previous) => reuseUnchanged(previous, productResult.products));
      setProductsError(
        productResult.usedFallback ? 'Live product availability could not be checked.' : null
      );
      setCategories(cats);
      setSettings(normalizeStoreSeoSettings(sets));
      setHomepageConfig(normalizeHomepageConfig(home));
    } catch (err) {
      console.warn('Error loading store data:', err);
      setError('Unable to fetch live store data. Using cached catalogue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // The page came with the live catalogue, so there is nothing to fetch.
    if (serverData.products) return;
    // oxlint-disable-next-line react/set-state-in-effect -- fetches the catalogue from the API on mount.
    loadAllData();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- load the catalogue once on mount; later reloads are explicit.
  }, []);

  const upsertProduct = async (product: Product) => {
    await saveProduct(product);
    await loadAllData();
  };

  const deleteProductById = async (productId: string) => {
    await removeProduct(productId);
    await loadAllData();
  };

  const toggleProductAvailability = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (target) {
      const updated = { ...target, available: !target.available };
      await saveProduct(updated);
      await loadAllData();
    }
  };

  const upsertCategory = async (category: Category) => {
    await saveCategory(category);
    await loadAllData();
  };

  const deleteCategoryById = async (categoryId: string): Promise<{ success: boolean; error?: string }> => {
    // Safe check: do not allow deleting if products still belong to this category
    const linkedProducts = products.filter((p) => p.categoryId === categoryId);
    if (linkedProducts.length > 0) {
      return {
        success: false,
        error: `Cannot delete category: ${linkedProducts.length} product(s) are currently assigned to it. Please reassign or delete the products first.`,
      };
    }
    try {
      await removeCategory(categoryId);
      await loadAllData();
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: errorMessage(err, 'Failed to delete category.'),
      };
    }
  };

  const updateSettingsHandler = async (newSettings: StoreSettings) => {
    await saveStoreSettings(newSettings);
    setSettings(normalizeStoreSeoSettings(newSettings));
  };

  const updateHomepageHandler = async (newConfig: HomepageConfig) => {
    await saveHomepageConfig(newConfig);
    setHomepageConfig(normalizeHomepageConfig(newConfig));
  };

  const getProductsByCategory = (categoryIdOrSlug: string) => {
    const category = categories.find((c) => c.id === categoryIdOrSlug || c.slug === categoryIdOrSlug);
    if (!category) return [];
    return products.filter((p) => (p.categoryId === category.id || p.categoryName?.toLowerCase() === category.name.toLowerCase()) && p.available);
  };

  const getFeaturedProducts = () => {
    return products.filter((p) => p.featured && p.available);
  };

  const getBestsellerProducts = () => {
    return products.filter((p) => p.bestseller && p.available);
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        settings,
        homepageConfig,
        loading,
        error,
        productsError,
        refreshData: loadAllData,
        upsertProduct,
        deleteProductById,
        toggleProductAvailability,
        upsertCategory,
        deleteCategoryById,
        updateSettings: updateSettingsHandler,
        updateHomepage: updateHomepageHandler,
        getProductsByCategory,
        getFeaturedProducts,
        getBestsellerProducts,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = (): StoreContextType => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
