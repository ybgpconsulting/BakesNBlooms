import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { SEO } from '../components/common/SEO';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { WhatsAppIcon } from '../components/common/WhatsAppIcon';
import { useDeliveryAvailability } from '../context/DeliveryContext';
import { getSizedImageSrc } from '../utils/imageUrls';

export const CartPage: React.FC = () => {
  const { cart, removeFromCart, updateQuantity, clearCart, subtotal, totalQuantity, generateWhatsAppOrderUrl, getItemUnitPrice, orderReference, recordCheckout } =
    useCart();
  const { settings } = useStore();
  const { verifiedLocation } = useDeliveryAvailability();
  const whatsappOrderUrl = generateWhatsAppOrderUrl(settings);
  const handleCheckout = () => recordCheckout(verifiedLocation?.pincode);

  if (cart.length === 0) {
    return (
      <div className="min-h-[70vh] bg-[#F8F1E9] text-[#1F1310] flex flex-col items-center justify-center p-6 text-center">
        <SEO title="Your Order Is Empty | Bakes N Blooms Jagat Farm, Greater Noida" noindex={true} />
        <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center border border-[#E7DACB] mb-4 text-[#b83a52]">
          <ShoppingBag className="w-9 h-9" />
        </div>
        <h1 className="font-serif text-[2.6rem] sm:text-[3.4rem] text-[#1F1310] mb-2 leading-[0.92]">Your order is empty</h1>
        <p className="text-[#6E5A52] max-w-sm mb-6 text-sm">
          Find a cake, bouquet or thoughtful gift for your next celebration.
        </p>
        <Link
          to="/shop"
          className="px-8 py-3.5 rounded-xl bg-[#b83a52] hover:bg-[#A3324A] text-white text-xs font-bold tracking-wider cursor-pointer"
        >
          Browse cakes, flowers &amp; gifts
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-[#2E1A16] pt-4 pb-24 sm:py-16">
      <SEO
        title={`Review Your Cart (${totalQuantity} items) | Bakes N Blooms Jagat Farm, Greater Noida`}
        description="Review your cart and continue to WhatsApp with your selected Bakes N Blooms products."
        noindex={true}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <h1 className="font-serif text-[2.6rem] sm:text-[3.4rem] lg:text-[4.2rem] text-[#2E1A16] mb-8 leading-[0.92]">
          Review your cart
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Cart Items List */}
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-[#FFFFFF] rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-xs divide-y divide-[#E7DACB]">
              {cart.map((item, index) => {
                const itemPrice = getItemUnitPrice(item);
                const itemSubtotal = itemPrice * item.quantity;
                const imageSrc =
                  item.product.images?.[0] ||
                  '/social-share-1200x630.jpg';

                return (
                  <div key={index} className="py-6 first:pt-0 last:pb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    {/* Item visual + Details */}
                    <div className="flex items-start sm:items-center gap-4">
                      <img
                        src={getSizedImageSrc(imageSrc, 240)}
                        alt={`${item.product.name} in cart`}
                        width={96}
                        height={96}
                        decoding="async"
                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shrink-0 border border-[#E7DACB]"
                      />

                      <div className="space-y-1">
                        <Link
                          to={`/product/${item.product.slug}`}
                          className="font-serif text-base sm:text-lg font-bold text-[#2E1A16] hover:text-[#B83A52] transition-colors line-clamp-1"
                        >
                          {item.product.name}
                        </Link>

                        <div className="text-xs text-[#6E5A52] space-y-0.5">
                          {item.selectedWeight && (
                            <p>
                              Weight: <strong className="text-[#2E1A16] font-semibold">{item.selectedWeight}</strong>
                            </p>
                          )}
                          {item.selectedFlavour && (
                            <p>
                              Flavour: <strong className="text-[#2E1A16] font-semibold">{item.selectedFlavour}</strong>
                            </p>
                          )}
                          {item.customMessage && (
                            <p className="text-[#2E1A16] font-medium italic">
                              Inscription: &ldquo;{item.customMessage}&rdquo;
                            </p>
                          )}
                        </div>

                        <p className="text-xs text-[#6E5A52]">₹{itemPrice} each</p>
                      </div>
                    </div>

                    {/* Quantity + Subtotal + Remove */}
                    <div className="flex items-center justify-between w-full sm:w-auto gap-6 self-end sm:self-center pt-2 sm:pt-0 border-t sm:border-0 border-[#E7DACB]">
                      {/* Quantity Controller */}
                      <div className="flex items-center border border-[#E7DACB] rounded-full bg-[#F8F1E9] px-1">
                        <button
                          type="button"
                          onClick={() => updateQuantity(index, item.quantity - 1)}
                          className="p-1.5 text-[#6E5A52] hover:text-[#2E1A16] transition-colors cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold text-[#2E1A16]">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(index, item.quantity + 1)}
                          className="p-1.5 text-[#6E5A52] hover:text-[#2E1A16] transition-colors cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Subtotal */}
                      <div className="text-right min-w-[70px]">
                        <span className="font-serif text-base sm:text-lg font-bold text-[#2E1A16]">₹{itemSubtotal}</span>
                      </div>

                      {/* Remove */}
                      <button
                        type="button"
                        onClick={() => removeFromCart(index)}
                        className="p-2 text-[#6E5A52] hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Back to Shopping button */}
            <div className="flex justify-between items-center pt-2">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#6E5A52] hover:text-[#2E1A16] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Keep browsing</span>
              </Link>

              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-[#6E5A52] hover:text-rose-600 hover:underline cursor-pointer"
              >
                Remove all items
              </button>
            </div>
          </div>

          {/* Right Column: Order Summary & WhatsApp Action */}
          <div className="lg:col-span-4">
            <div className="bg-[#FFFFFF] rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-xs sticky top-24 space-y-6">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#2E1A16] border-b border-[#E7DACB] pb-3">
                Your order
              </h2>

              <div className="space-y-3.5 text-sm">
                <div className="flex justify-between text-[#6E5A52]">
                  <span>Total Items</span>
                  <span className="font-semibold text-[#2E1A16]">{totalQuantity}</span>
                </div>

                <div className="pt-3.5 border-t border-[#E7DACB] flex justify-between items-baseline">
                  <span className="text-base font-serif font-bold text-[#2E1A16]">Items subtotal</span>
                  <span className="font-serif text-3xl font-bold text-[#2E1A16]">₹{subtotal}</span>
                </div>

                {/* Transparent Pricing Breakdown */}
                <div className="space-y-2 pt-3 border-t border-[#E7DACB] text-xs text-[#6E5A52]">
                  <div className="flex justify-between">
                    <span>Applicable Taxes (GST)</span>
                    <span className="font-semibold text-[#b83a52]">Inclusive (0% extra)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Platform / Convenience Fee</span>
                    <span className="font-semibold text-[#b83a52]">₹0 (FREE)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cake Knife &amp; Candles</span>
                    <span className="font-semibold text-[#b83a52]">Free upon request</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery Charge</span>
                    <span className="font-semibold text-[#2E1A16]">Confirmed on WhatsApp</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <a
                  href={whatsappOrderUrl}
                  aria-label={`Continue to WhatsApp with ${totalQuantity} items`}
                  onClick={handleCheckout}
                  className="w-full py-4 px-6 rounded-xl bg-[#b83a52] hover:bg-[#A3324A] text-white font-serif text-base font-bold tracking-wide shadow-md flex items-center justify-center gap-2.5 transition-all active:scale-98"
                >
                  <WhatsAppIcon className="w-5 h-5 text-white" />
                  <span>Continue to WhatsApp</span>
                </a>
                <p className="text-[11px] text-[#6E5A52] text-center leading-snug">
                  Order reference <span className="font-semibold text-[#2E1A16]">{orderReference}</span>. Your cart opens as a WhatsApp draft. Review and send it there; our team will confirm availability, delivery charges and timing.
                </p>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Sticky Mobile Checkout Bar */}
      <div className="sheet-up lg:hidden fixed inset-x-3 bottom-[calc(6.4rem+max(0.6rem,env(safe-area-inset-bottom,0px)))] z-30 mx-auto max-w-md rounded-[1.4rem] border border-[#EFE5DA] bg-white p-2.5 pl-4 text-[#2E1A16] shadow-[0_14px_34px_-10px_rgba(48,37,31,0.35)]">
        <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
          <div className="flex flex-col shrink-0">
            <span className="text-[10px] uppercase font-bold text-[#6E5A52]">Subtotal · {totalQuantity} items</span>
            <span className="font-serif text-xl font-bold text-[#2E1A16] leading-none">
              ₹{subtotal.toLocaleString('en-IN')}
            </span>
          </div>

          <a
            href={whatsappOrderUrl}
            aria-label={`Continue to WhatsApp with ${totalQuantity} items`}
            onClick={handleCheckout}
            className="pressable flex-1 min-h-12 py-3 px-4 rounded-full bg-gradient-to-br from-[#25D366] to-[#128C49] text-white font-bold text-[13px] shadow-[0_10px_22px_-8px_rgba(18,140,73,0.7)] flex items-center justify-center gap-2"
          >
            <WhatsAppIcon className="w-4 h-4 text-white" />
            <span>Continue to WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
