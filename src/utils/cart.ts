import type { CartItem, Product } from '../types';
import { getWeightPrice } from './productPricing';

/**
 * Refreshes saved cart items with the current catalogue.
 *
 * Items are only removed when the catalogue is the live one from the API. While the
 * store is still loading (it starts with the built-in seed products) or fell back to a
 * cached copy, an item we cannot find is kept as it is, so a customer's bag is never
 * emptied by a slow or failed catalogue request.
 *
 * Returns the same array when nothing changed.
 */
export function reconcileCart(previous: CartItem[], products: Product[], catalogueIsLive: boolean): CartItem[] {
  const currentProducts = new Map(products.map((product) => [product.id, product]));
  const reconciled = previous.flatMap((item) => {
    const currentProduct = currentProducts.get(item.product.id);
    if (!currentProduct) return catalogueIsLive ? [] : [item];
    if (!currentProduct.available && catalogueIsLive) return [];
    // Prices saved with the cart go stale when the store edits them; the order API always charges the current one.
    const unitPrice = catalogueIsLive ? getWeightPrice(currentProduct, item.selectedWeight).price : item.unitPrice;
    return [{ ...item, product: currentProduct, unitPrice }];
  });
  const unchanged = reconciled.length === previous.length && reconciled.every(
    (item, index) => item.product === previous[index].product && item.unitPrice === previous[index].unitPrice
  );
  return unchanged ? previous : reconciled;
}
