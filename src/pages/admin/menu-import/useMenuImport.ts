import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../../context/StoreContext';
import { executeMenuImport, fetchMenuImportHistory } from '../../../services/storeApi';
import { DuplicateResolutionAction, ImportHistoryRecord, MenuImportPayload, ParsedImportItem, Product } from '../../../types';
import { generateSampleCsvTemplate, generateSampleJsonTemplate, parseCsvMenu, parseJsonMenu, nextFreeSlug, validateAndMatchImportItems } from '../../../utils/menuParser';

/** All state and actions for the menu import page; sections receive it as `vm`. */
export function useMenuImport() {
  const { products, categories, refreshData } = useStore();

  // Tab state: 'upload' vs 'paste'
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');
  const [pastedContent, setPastedContent] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parsed data state
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState<'csv' | 'json'>('csv');
  const [parsedItems, setParsedItems] = useState<ParsedImportItem[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [allowGenericFallback, setAllowGenericFallback] = useState(false);

  // Filters & Table Controls
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid_new' | 'duplicate' | 'missing_image' | 'invalid'>('all');
  const [globalDuplicateAction, setGlobalDuplicateAction] = useState<DuplicateResolutionAction>('skip');

  // Import Execution state
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportHistoryRecord | null>(null);

  // History state
  const [history, setHistory] = useState<ImportHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const records = await fetchMenuImportHistory();
      setHistory(records);
    } catch (err) {
      console.error('Failed to load import history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Load history on mount
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetches import history from the API on mount.
    loadHistory();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- load history once on mount; the Refresh button reloads it.
  }, []);

  // Handle parsing raw text
  const processRawData = (
    text: string,
    name: string,
    format: 'csv' | 'json',
    useGenericFallback = allowGenericFallback
  ) => {
    setParseError(null);
    setImportResult(null);

    try {
      const rawItems = format === 'json' ? parseJsonMenu(text) : parseCsvMenu(text);
      if (rawItems.length === 0) {
        setParseError('The file contains no menu items to import.');
        return;
      }

      const { items } = validateAndMatchImportItems(rawItems, products, categories, {
        allowGenericFallback: useGenericFallback,
      });
      setParsedItems(items);
      setFileName(name);
      setFileFormat(format);
    } catch (err) {
      setParseError((err as Error).message || 'Failed to parse file.');
      setParsedItems([]);
    }
  };

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    const format = ext === 'json' ? 'json' : 'csv';

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        processRawData(content, file.name, format);
      }
    };
    reader.onerror = () => {
      setParseError('Failed to read selected file.');
    };
    reader.readAsText(file);
  };

  // Handle drag and drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    const format = ext === 'json' ? 'json' : 'csv';

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        processRawData(content, file.name, format);
      }
    };
    reader.readAsText(file);
  };

  // Handle pasted text parse
  const handleParsePasted = () => {
    if (!pastedContent.trim()) {
      setParseError('Please paste CSV or JSON content into the box.');
      return;
    }

    const trimmed = pastedContent.trim();
    const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
    const format = isJson ? 'json' : 'csv';
    processRawData(trimmed, isJson ? 'pasted_menu.json' : 'pasted_menu.csv', format);
  };

  // Template download helpers
  const handleDownloadCsvTemplate = () => {
    const csv = generateSampleCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'bakesnblooms_menu_sample.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadJsonTemplate = () => {
    const jsonStr = generateSampleJsonTemplate();
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'bakesnblooms_menu_sample.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Clear current parsed data
  const handleResetParsedData = () => {
    setParsedItems([]);
    setFileName('');
    setParseError(null);
    setPastedContent('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Summary counts
  const summary = useMemo(() => {
    const total = parsedItems.length;
    const newItems = parsedItems.filter((i) => i.status === 'valid_new').length;
    const duplicates = parsedItems.filter((i) => i.status === 'duplicate').length;
    const missingImages = parsedItems.filter((i) => i.hasMissingImage).length;
    const invalid = parsedItems.filter((i) => i.status === 'invalid').length;
    const selectedCount = parsedItems.filter((i) => i.selected).length;

    // Distinct new categories
    const newCategories = Array.from(
      new Set(parsedItems.filter((i) => i.isNewCategory).map((i) => i.categoryName))
    );

    return { total, newItems, duplicates, missingImages, invalid, selectedCount, newCategories };
  }, [parsedItems]);

  // Bulk Selection Handlers
  const handleSelectAll = (select: boolean) => {
    setParsedItems((prev) =>
      prev.map((item) => ({
        ...item,
        selected: item.status === 'invalid' ? false : select,
      }))
    );
  };

  const handleSelectValidOnly = () => {
    setParsedItems((prev) =>
      prev.map((item) => ({
        ...item,
        selected: item.status !== 'invalid',
      }))
    );
  };

  const handleToggleRowSelect = (rowNumber: number) => {
    setParsedItems((prev) =>
      prev.map((item) =>
        item.rowNumber === rowNumber ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const handleRowDuplicateActionChange = (rowNumber: number, action: DuplicateResolutionAction) => {
    setParsedItems((prev) =>
      prev.map((item) =>
        item.rowNumber === rowNumber ? { ...item, duplicateAction: action } : item
      )
    );
  };

  const handleApplyGlobalDuplicateAction = (action: DuplicateResolutionAction) => {
    setGlobalDuplicateAction(action);
    setParsedItems((prev) =>
      prev.map((item) =>
        item.status === 'duplicate' ? { ...item, duplicateAction: action } : item
      )
    );
  };

  // Filtered Items for display in preview table
  const displayedItems = useMemo(() => {
    return parsedItems.filter((item) => {
      // Status filter
      if (statusFilter === 'missing_image') {
        if (!item.hasMissingImage) return false;
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      // Search filter
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase().trim();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesCategory = item.categoryName.toLowerCase().includes(q);
        const matchesSku = item.sku?.toLowerCase().includes(q);
        if (!matchesName && !matchesCategory && !matchesSku) {
          return false;
        }
      }
      return true;
    });
  }, [parsedItems, statusFilter, searchFilter]);

  // Execute Import
  const handleExecuteImport = async () => {
    const selectedItems = parsedItems.filter((i) => i.selected && i.status !== 'invalid');
    if (selectedItems.length === 0) {
      alert('Please select at least one valid item to import.');
      return;
    }

    setIsImporting(true);
    setParseError(null);

    try {
      const now = new Date().toISOString();

      // Collect categories to auto-create
      const newCategoryNames = Array.from(
        new Set(selectedItems.filter((i) => i.isNewCategory).map((i) => i.categoryName))
      );

      const categoriesToCreate = newCategoryNames.map((catName, idx) => {
        const catSlug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        return {
          id: `cat-${catSlug}`,
          name: catName,
          slug: catSlug,
          description: `${catName} listed in the current catalogue.`,
          image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?q=80&w=800&auto=format&fit=crop',
          active: true,
          displayOrder: categories.length + idx + 1,
        };
      });

      const productsToCreate: Product[] = [];
      const productsToUpdate: Product[] = [];
      let skippedCount = 0;
      const usedIds = new Set(products.map((p) => p.id));
      const usedSlugs = new Set(products.map((p) => p.slug));
      for (const item of selectedItems) {
        // Products being updated keep their ids; never hand those ids to new products.
        if (item.status === 'duplicate' && item.duplicateAction === 'update' && item.duplicateMatchId) {
          usedIds.add(item.duplicateMatchId);
        }
      }

      selectedItems.forEach((item, idx) => {
        if (item.status === 'duplicate') {
          if (item.duplicateAction === 'skip') {
            skippedCount++;
            return;
          } else if (item.duplicateAction === 'update') {
            // Match existing product
            const existing = products.find((p) => p.id === item.duplicateMatchId);
            if (existing) {
              productsToUpdate.push({
                ...existing,
                name: item.name,
                description: item.description || existing.description,
                price: item.price,
                oldPrice: item.oldPrice !== undefined ? item.oldPrice : existing.oldPrice,
                sku: item.sku || existing.sku,
                images: item.images.length > 0 ? item.images : existing.images,
                available: item.available,
                weightOptions: item.weightOptions || existing.weightOptions,
                weightPrices: item.weightPrices || existing.weightPrices,
                updatedAt: now,
              });
              return;
            }
          }
          // If 'create_new', proceed to create with a unique slug & id
        }

        // Create as new product, with an id and slug that no saved product or earlier row in this file uses.
        const skuId = item.sku ? `prod-${item.sku.toLowerCase().replace(/[^a-z0-9]/g, '-')}` : '';
        const uniqueId = skuId && !usedIds.has(skuId)
          ? skuId
          : `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${idx}`;
        usedIds.add(uniqueId);

        const uniqueSlug = nextFreeSlug(item.slug || 'product', item.categorySlug, usedSlugs);
        usedSlugs.add(uniqueSlug);

        productsToCreate.push({
          id: uniqueId,
          name: item.name,
          slug: uniqueSlug,
          description: item.description || `Handcrafted ${item.name} prepared fresh daily.`,
          price: item.price,
          oldPrice: item.oldPrice,
          sku: item.sku,
          categoryId: item.categoryId,
          categoryName: item.categoryName,
          categorySlug: item.categorySlug,
          images: item.images,
          featured: false,
          bestseller: false,
          available: item.available,
          displayOrder: products.length + idx + 1,
          weightOptions: item.weightOptions,
          weightPrices: item.weightPrices,
          createdAt: now,
          updatedAt: now,
        });
      });

      const payload: MenuImportPayload = {
        fileName: fileName || 'manual_menu_import',
        fileFormat,
        categoriesToCreate,
        productsToCreate,
        productsToUpdate,
        skippedCount,
      };

      const res = await executeMenuImport(payload);
      setImportResult(res.summary);

      // Refresh store context to reflect newly imported items immediately
      await refreshData();
      await loadHistory();
    } catch (err) {
      setParseError((err as Error).message || 'Failed to complete menu import.');
    } finally {
      setIsImporting(false);
    }
  };


  return {
    products,
    categories,
    refreshData,
    activeTab,
    setActiveTab,
    pastedContent,
    setPastedContent,
    dragActive,
    setDragActive,
    fileInputRef,
    fileName,
    setFileName,
    fileFormat,
    setFileFormat,
    parsedItems,
    setParsedItems,
    parseError,
    setParseError,
    allowGenericFallback,
    setAllowGenericFallback,
    searchFilter,
    setSearchFilter,
    statusFilter,
    setStatusFilter,
    globalDuplicateAction,
    setGlobalDuplicateAction,
    isImporting,
    setIsImporting,
    importResult,
    setImportResult,
    history,
    setHistory,
    loadingHistory,
    setLoadingHistory,
    loadHistory,
    processRawData,
    handleFileChange,
    handleDrag,
    handleDrop,
    handleParsePasted,
    handleDownloadCsvTemplate,
    handleDownloadJsonTemplate,
    handleResetParsedData,
    summary,
    handleSelectAll,
    handleSelectValidOnly,
    handleToggleRowSelect,
    handleRowDuplicateActionChange,
    handleApplyGlobalDuplicateAction,
    displayedItems,
    handleExecuteImport,
  };
}

export type MenuImport = ReturnType<typeof useMenuImport>;
