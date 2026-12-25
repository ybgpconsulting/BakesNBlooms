import assert from 'node:assert/strict';
import React from 'react';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createServer } from 'vite';
import { getResponsiveUnsplashSrcSet } from '../src/utils/imageUrls.ts';

test('responsive Unsplash sources offer smaller image candidates and ignore local assets', () => {
  const srcSet = getResponsiveUnsplashSrcSet(
    'https://images.unsplash.com/photo-123?auto=format&fit=crop&w=800&q=80'
  );

  assert.equal(
    srcSet,
    'https://images.unsplash.com/photo-123?auto=format&fit=crop&w=320&q=75 320w, https://images.unsplash.com/photo-123?auto=format&fit=crop&w=480&q=75 480w, https://images.unsplash.com/photo-123?auto=format&fit=crop&w=800&q=75 800w, https://images.unsplash.com/photo-123?auto=format&fit=crop&w=1200&q=75 1200w, https://images.unsplash.com/photo-123?auto=format&fit=crop&w=1600&q=75 1600w'
  );
  assert.equal(getResponsiveUnsplashSrcSet('/local/product-image.webp'), undefined);
});

test('product detail shows a loading state instead of claiming an uncached product is unavailable', async () => {
  const server = await createServer({
    appType: 'custom',
    server: { middlewareMode: true },
  });
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem() {}, removeItem() {} },
  });

  try {
    const [{ CartProvider }, { DeliveryProvider }, { StoreProvider }, { ProductDetailPage }] = await Promise.all([
      server.ssrLoadModule('/src/context/CartContext.tsx'),
      server.ssrLoadModule('/src/context/DeliveryContext.tsx'),
      server.ssrLoadModule('/src/context/StoreContext.tsx'),
      server.ssrLoadModule('/src/pages/ProductDetailPage.tsx'),
    ]);
    const markup = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/product/not-in-initial-catalogue'] },
        React.createElement(
          StoreProvider,
          null,
          React.createElement(
            DeliveryProvider,
            null,
            React.createElement(
              CartProvider,
              null,
              React.createElement(
                Routes,
                null,
                React.createElement(Route, {
                  path: '/product/:slug',
                  element: React.createElement(ProductDetailPage),
                })
              )
            )
          )
        )
      )
    );

    assert.match(markup, /Checking current product availability/);
    assert.doesNotMatch(markup, /Creation Not Found|no longer available/);
  } finally {
    if (previousStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousStorage);
    } else {
      delete globalThis.localStorage;
    }
    await server.close();
  }
});

test('product catalogue reports when it has to fall back after a failed live request', async () => {
  const server = await createServer({
    appType: 'custom',
    server: { middlewareMode: true },
  });
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousFetch = globalThis.fetch;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem() {}, removeItem() {} },
  });
  globalThis.fetch = async () => {
    throw new Error('network unavailable');
  };

  try {
    const { fetchProductsWithStatus } = await server.ssrLoadModule('/src/services/storeApi.ts');
    const result = await fetchProductsWithStatus();

    assert.equal(result.usedFallback, true);
    assert.ok(result.products.length > 0);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousStorage);
    } else {
      delete globalThis.localStorage;
    }
    await server.close();
  }
});

test('listing and product detail default to the same lowest priced variant', async () => {
  const server = await createServer({
    appType: 'custom',
    server: { middlewareMode: true },
  });

  try {
    const { getLowestPrice, getLowestWeightOption, getWeightPrice } = await server.ssrLoadModule('/src/utils/productPricing.ts');
    const product = {
      id: 'product-with-variants',
      name: 'Variant Cake',
      slug: 'variant-cake',
      description: 'A cake with verified size-specific prices.',
      price: 1599,
      oldPrice: 1999,
      categoryId: 'cat-cakes',
      images: ['/variant-cake.jpg'],
      featured: false,
      bestseller: false,
      available: true,
      displayOrder: 1,
      weightOptions: ['1kg', '500g'],
      weightPrices: [
        { weight: '1kg', price: 1599 },
        { weight: '500g', price: 1439, oldPrice: 1799 },
      ],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const listingPrice = getLowestPrice(product);
    const defaultWeight = getLowestWeightOption(product);

    assert.equal(listingPrice.price, 1439);
    assert.equal(listingPrice.oldPrice, 1799);
    assert.equal(defaultWeight, '500g');
    assert.deepEqual(getWeightPrice(product, defaultWeight), listingPrice);
  } finally {
    await server.close();
  }
});
