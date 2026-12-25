import React, { createContext, useContext, useEffect, useState } from 'react';
import { CartItem, Product, StoreSettings } from '../types';
import { getWeightPrice } from '../utils/productPricing';
import { generateWhatsAppUrl, normalizeWhatsAppNumber } from '../utils/urls';
import { newOrderKey, orderReference } from '../utils/orders';
import { recordCheckout as sendCheckoutRecord } from '../services/storeApi';
import { useStore } from './StoreContext';
import { reconcileCart } from '../utils/cart';

interface CartContextType {
  cart: CartItem[];
  addToCart: (
    product: Product,
    quantity?: number,
    selectedWeight?: string,
    customMessage?: string,
    unitPrice?: number,
    selectedFlavour?: string
  ) => void;
  removeFromCart: (index: number) => void;
  updateQuantity: (index: number, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  totalQuantity: number;
  toastMessage: string | null;
  hideToast: () => void;
  getItemUnitPrice: (item: CartItem) => number;
  generateWhatsAppOrderUrl: (settings: StoreSettings) => string;
  /** Short reference for the current cart, included in the WhatsApp message. */
  orderReference: string;
  /** Records the current cart (no personal data) when the customer opens WhatsApp. */
  recordCheckout: (pincode?: string) => void;
  generateSingleProductWhatsAppUrl: (
    product: Product,
    settings: StoreSettings,
    quantity?: number,
    weight?: string,
    customMessage?: string,
    unitPrice?: number,
    selectedFlavour?: string
  ) => string;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'bnb_cart_v1';

function readStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CartItem => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as Partial<CartItem>;
      return Boolean(
        candidate.product &&
        typeof candidate.product.id === 'string' &&
        typeof candidate.product.name === 'string' &&
        typeof candidate.product.price === 'number' &&
        Number.isFinite(candidate.product.price) &&
        typeof candidate.quantity === 'number' &&
        Number.isFinite(candidate.quantity) &&
        candidate.quantity > 0
      );
    });
  } catch {
    localStorage.removeItem(CART_STORAGE_KEY);
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { products, loading, productsError, error: storeError } = useStore();
  const [cart, setCart] = useState<CartItem[]>(() => {
    return readStoredCart();
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // A fresh key whenever the customer changes the cart, so retries of the same cart are idempotent.
  const [orderKey, setOrderKey] = useState<string>(() => newOrderKey());
  const renewOrderKey = () => setOrderKey(newOrderKey());

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      console.warn('Could not save cart to localStorage', e);
    }
  }, [cart]);

  useEffect(() => {
    // Until the live catalogue has loaded, `products` is the built-in seed list (or a cached
    // fallback); dropping items against it would empty the customer's bag on every page load.
    if (loading) return;
    const catalogueIsLive = !productsError && !storeError;
    // oxlint-disable-next-line react/set-state-in-effect -- reconciles the persisted cart when the live catalogue arrives; returns the same array when nothing changed.
    setCart((previous) => reconcileCart(previous, products, catalogueIsLive));
  }, [products, loading, productsError, storeError]);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const hideToast = () => setToastMessage(null);

  const getItemUnitPrice = (item: CartItem): number => {
    if (typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice >= 0) {
      return item.unitPrice;
    }
    return getWeightPrice(item.product, item.selectedWeight).price;
  };

  const addToCart = (
    product: Product,
    quantity = 1,
    selectedWeight?: string,
    customMessage?: string,
    unitPrice?: number,
    selectedFlavour?: string
  ) => {
    if (!product.available) {
      showToast(`"${product.name}" is currently unavailable`);
      return;
    }
    if (product.allowFlavourSelection && !selectedFlavour) {
      showToast(`Please select a flavour for "${product.name}"`);
      return;
    }
    const safeQuantity = Math.max(1, Math.min(99, Math.floor(quantity || 1)));
    const sanitizedProduct: Product = {
      ...product,
      price: Math.max(0, Number(product.price) || 0),
    };
    const effectiveUnitPrice = typeof unitPrice === 'number' && Number.isFinite(unitPrice) && unitPrice >= 0
      ? unitPrice
      : getWeightPrice(product, selectedWeight).price;

    setCart((prev) => {
      // Find if identical product with exact same variations already in cart
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedWeight === selectedWeight &&
          item.selectedFlavour === selectedFlavour &&
          item.customMessage === customMessage
      );

      if (existingIndex > -1) {
        const existing = prev[existingIndex];
        const updated = [...prev];
        updated[existingIndex] = {
          ...existing,
          quantity: Math.min(99, existing.quantity + safeQuantity),
          unitPrice: existing.unitPrice ?? effectiveUnitPrice,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            product: sanitizedProduct,
            quantity: safeQuantity,
            selectedWeight,
            selectedFlavour,
            customMessage,
            unitPrice: effectiveUnitPrice,
          },
        ];
      }
    });

    renewOrderKey();
    showToast(`Added "${product.name}" to your order`);
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
    renewOrderKey();
  };

  const updateQuantity = (index: number, quantity: number) => {
    const safeQuantity = Math.floor(quantity);
    if (safeQuantity <= 0) {
      removeFromCart(index);
      return;
    }
    setCart((prev) => prev.map((item, i) => (i === index ? { ...item, quantity: Math.min(99, safeQuantity) } : item)));
    renewOrderKey();
  };

  const clearCart = () => {
    setCart([]);
    renewOrderKey();
  };

  const currentOrderReference = orderReference(orderKey);

  const recordCheckout = (pincode?: string) => {
    if (cart.length === 0) return;
    sendCheckoutRecord({
      orderKey,
      pincode: pincode && /^[1-9]\d{5}$/.test(pincode) ? pincode : undefined,
      items: cart.map((item) => ({
        productId: item.product.id,
        quantity: Math.max(1, Math.floor(item.quantity) || 1),
        weight: item.selectedWeight,
        flavour: item.selectedFlavour,
      })),
    });
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + getItemUnitPrice(item) * Math.max(1, Math.floor(item.quantity) || 1),
    0
  );
  const totalQuantity = cart.reduce((sum, item) => sum + Math.max(1, Math.floor(item.quantity) || 1), 0);

  const generateWhatsAppOrderUrl = (settings: StoreSettings): string => {
    const cleanNumber = normalizeWhatsAppNumber(settings?.whatsappNumber);

    // Format products list
    const productLines = cart.map((item, index) => {
      const optionsParts = [];
      if (item.selectedWeight) optionsParts.push(`Weight: ${item.selectedWeight}`);
      if (item.selectedFlavour) optionsParts.push(`Flavour: ${item.selectedFlavour}`);
      if (item.customMessage) optionsParts.push(`Message on Cake/Card: "${item.customMessage}"`);
      const optionsText = optionsParts.length > 0 ? `\n   (${optionsParts.join(', ')})` : '';

      const itemPrice = getItemUnitPrice(item);
      const itemSubtotal = itemPrice * item.quantity;
      return `${index + 1}. ${item.product.name}${optionsText}\n   Qty: ${item.quantity}\n   Price: ₹${itemPrice}\n   Subtotal: ₹${itemSubtotal}`;
    });

    const productsBlock = productLines.join('\n\n');

    const messageParts = [
      'Hi, I would like to place an order from Bakes N Blooms (Jagat Farm, Gamma 1, Greater Noida).',
      `Order reference: ${currentOrderReference}`,
      `Order Details:\n\n${productsBlock}`,
      `Items subtotal (delivery not included): ₹${subtotal}`,
      'Please confirm product availability, delivery availability, charges, and timing.',
    ];

    const message = messageParts.join('\n\n');
    return generateWhatsAppUrl(cleanNumber, message);
  };

  /**
   * Quick order directly for a single product from the Product Detail Page
   */
  const generateSingleProductWhatsAppUrl = (
    product: Product,
    settings: StoreSettings,
    quantity = 1,
    weight?: string,
    customMessage?: string,
    unitPrice?: number,
    selectedFlavour?: string
  ): string => {
    const cleanNumber = normalizeWhatsAppNumber(settings?.whatsappNumber);

    const effectiveUnitPrice = typeof unitPrice === 'number' && Number.isFinite(unitPrice) && unitPrice >= 0
      ? unitPrice
      : getWeightPrice(product, weight).price;

    const optionsParts = [];
    if (weight) optionsParts.push(`Weight: ${weight}`);
    if (selectedFlavour) optionsParts.push(`Flavour: ${selectedFlavour}`);
    if (customMessage) optionsParts.push(`Message: "${customMessage}"`);
    const optionsText = optionsParts.length > 0 ? `\n   (${optionsParts.join(', ')})` : '';

    const total = effectiveUnitPrice * quantity;

    const message = `Hi, I would like to order directly from Bakes N Blooms (Jagat Farm, Gamma 1, Greater Noida).

Product: ${product.name}${optionsText}
Quantity: ${quantity}
Price: ₹${effectiveUnitPrice} each
Total Amount: ₹${total}

Please confirm availability, delivery options, charges, and timing with the store.`;

    return generateWhatsAppUrl(cleanNumber, message);
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        subtotal,
        totalQuantity,
        toastMessage,
        hideToast,
        getItemUnitPrice,
        generateWhatsAppOrderUrl,
        generateSingleProductWhatsAppUrl,
        orderReference: currentOrderReference,
        recordCheckout,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
