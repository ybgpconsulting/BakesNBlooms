import assert from 'node:assert/strict';
import React from 'react';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createServer } from 'vite';

const checkoutCart = [
  {
    product: {
      id: 'cart-test-cake',
      name: 'Celebration Cake',
      slug: 'celebration-cake',
      price: 1200,
      images: [],
      available: true,
    },
    quantity: 2,
    selectedWeight: '1 kg',
    selectedFlavour: 'Vanilla',
    unitPrice: 1250,
    customMessage: 'Happy birthday!',
  },
];

test('cart checkout links directly to WhatsApp with cart details and no customer or delivery form', async () => {
  const server = await createServer({
    appType: 'custom',
    server: { middlewareMode: true },
  });
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => key === 'bnb_cart_v1' ? JSON.stringify(checkoutCart) : null,
      setItem() {},
      removeItem() {},
    },
  });

  try {
    const [{ CartProvider }, { DeliveryProvider }, { StoreProvider }, { CartPage }] = await Promise.all([
      server.ssrLoadModule('/src/context/CartContext.tsx'),
      server.ssrLoadModule('/src/context/DeliveryContext.tsx'),
      server.ssrLoadModule('/src/context/StoreContext.tsx'),
      server.ssrLoadModule('/src/pages/CartPage.tsx'),
    ]);
    const markup = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/cart'] },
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
                  path: '/cart',
                  element: React.createElement(CartPage),
                })
              )
            )
          )
        )
      )
    );

    const whatsappLinks = [...markup.matchAll(/href="(https:\/\/wa\.me\/[^"]+)"/g)];
    assert.equal(whatsappLinks.length, 2);
    const references = new Set();
    for (const [, href] of whatsappLinks) {
      const url = new URL(href.replace(/&amp;/g, '&'));
      const message = url.searchParams.get('text') || '';

      assert.equal(url.hostname, 'wa.me');
      assert.match(message, /Celebration Cake/);
      assert.match(message, /Weight: 1 kg/);
      assert.match(message, /Flavour: Vanilla/);
      assert.match(message, /Qty: 2/);
      assert.match(message, /Message on Cake\/Card: "Happy birthday!"/);
      assert.match(message, /Items subtotal \(delivery not included\): ₹2500/);
      assert.doesNotMatch(message, /Customer Name:|Mobile:|Pincode:|Google Maps Location:/);
      const reference = message.match(/Order reference: (BNB-[0-9A-F]{8})/);
      assert.ok(reference, 'the WhatsApp draft carries an order reference');
      references.add(reference[1]);
    }

    assert.doesNotMatch(
      markup,
      /customer-delivery-address-form|Recipient name|Contact mobile number|Where should we deliver|terms-acceptance-checkbox|marketing-consent-checkbox|Check delivery availability/
    );
    assert.equal(references.size, 1, 'both checkout buttons share one order reference');
    assert.match(markup, new RegExp(`Order reference <span[^>]*>${[...references][0]}</span>`));
    assert.match(markup, /Your cart opens as a WhatsApp draft/);
  } finally {
    if (previousStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousStorage);
    } else {
      delete globalThis.localStorage;
    }
    await server.close();
  }
});

test('the saved cart survives while the live catalogue is still loading or unavailable', async () => {
  const { reconcileCart } = await import('../src/utils/cart.ts');
  const realProduct = { id: 'prod-live-only', name: 'Live Cake', slug: 'live-cake', price: 900, images: [], available: true };
  const seedProduct = { id: 'seed-1', name: 'Seed Cake', slug: 'seed-cake', price: 500, images: [], available: true };
  const saved = [{ product: realProduct, quantity: 1, unitPrice: 900 }];

  // Seed list or cached fallback: keep items we cannot find.
  assert.equal(reconcileCart(saved, [seedProduct], false), saved);

  // Live catalogue: refresh found items, drop missing or unavailable ones.
  const updated = { ...realProduct, name: 'Live Cake (new photo)' };
  assert.equal(reconcileCart(saved, [updated], true)[0].product.name, 'Live Cake (new photo)');
  assert.deepEqual(reconcileCart(saved, [seedProduct], true), []);
  assert.deepEqual(reconcileCart(saved, [{ ...realProduct, available: false }], true), []);
});
