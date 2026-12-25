import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, MapPin, ShoppingBag, Store } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useDeliveryAvailability } from '../../context/DeliveryContext';
import { useStore } from '../../context/StoreContext';
import { generateWhatsAppUrl, WHATSAPP_ORDER_MESSAGE } from '../../utils/urls';
import { WhatsAppIcon } from './WhatsAppIcon';

const tabClass = (active: boolean) =>
  `app-tab pressable relative flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B83A52] ${
    active ? 'is-active font-semibold text-[#b83a52]' : 'font-medium text-[#6E5A52]'
  }`;

/** Bag badge that pops whenever an item is added. */
const useBumpOnIncrease = (value: number) => {
  const previous = useRef(value);
  const [bumpKey, setBumpKey] = useState(0);
  useEffect(() => {
    if (value > previous.current) {
      // oxlint-disable-next-line react/set-state-in-effect -- restarts the badge animation on each add.
      setBumpKey((key) => key + 1);
    }
    previous.current = value;
  }, [value]);
  return bumpKey;
};

export const MobileBottomNav: React.FC = () => {
  const { totalQuantity } = useCart();
  const { settings } = useStore();
  const { openDeliveryGate, verifiedLocation } = useDeliveryAvailability();
  const location = useLocation();
  const bumpKey = useBumpOnIncrease(totalQuantity);

  // Product pages have their own sticky purchase bar; stacking the dock under it hid the page.
  if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/product/')) {
    return null;
  }

  const whatsappUrl = generateWhatsAppUrl(settings.whatsappNumber, WHATSAPP_ORDER_MESSAGE);
  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
  const shopActive = isActive('/shop') || isActive('/category');

  return (
    <nav
      aria-label="Mobile Bottom App Dock"
      className="app-dock md:hidden fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-md rounded-[1.6rem] border border-[#EFE5DA] bg-white px-1.5 py-1 shadow-[0_12px_32px_-8px_rgba(48,37,31,0.28),0_2px_6px_rgba(48,37,31,0.06)]"
    >
      <div className="flex items-center justify-between">
        <Link to="/" aria-current={isActive('/') ? 'page' : undefined} className={tabClass(isActive('/'))}>
          <Home aria-hidden="true" className="h-[21px] w-[21px]" strokeWidth={isActive('/') ? 2.3 : 1.8} />
          <span className="truncate">Home</span>
        </Link>

        <Link
          to="/shop"
          state={{ resetShopFilters: 1 }}
          aria-current={shopActive ? 'page' : undefined}
          className={tabClass(shopActive)}
        >
          <Store aria-hidden="true" className="h-[21px] w-[21px]" strokeWidth={shopActive ? 2.3 : 1.8} />
          <span className="truncate">Shop</span>
        </Link>

        {/* Raised centre action: ordering happens on WhatsApp. */}
        <div className="flex flex-1 justify-center">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Order on WhatsApp"
            className="pressable -mt-7 flex h-[3.6rem] w-[3.6rem] items-center justify-center rounded-full bg-gradient-to-br from-[#25D366] to-[#128C49] shadow-[0_10px_22px_-6px_rgba(18,140,73,0.65)] ring-[5px] ring-white focus-visible:outline-none focus-visible:ring-[#B83A52]"
          >
            <WhatsAppIcon className="h-6 w-6" color="#FFFFFF" />
          </a>
        </div>

        <button
          type="button"
          onClick={openDeliveryGate}
          className={tabClass(false)}
          aria-label="Check delivery availability"
        >
          <span className="relative">
            <MapPin aria-hidden="true" className="h-[21px] w-[21px]" strokeWidth={1.8} />
            <span
              className={`absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                verifiedLocation?.verified ? 'bg-[#b83a52]' : 'bg-[#B83A52]'
              }`}
            />
          </span>
          <span className="truncate">{verifiedLocation?.verified ? 'Delivers ✓' : 'Delivery'}</span>
        </button>

        <Link
          to="/cart"
          aria-current={isActive('/cart') ? 'page' : undefined}
          className={tabClass(isActive('/cart'))}
          aria-label={`Shopping Bag (${totalQuantity})`}
        >
          <span className="relative">
            <ShoppingBag aria-hidden="true" className="h-[21px] w-[21px]" strokeWidth={isActive('/cart') ? 2.3 : 1.8} />
            {totalQuantity > 0 && (
              <span
                key={bumpKey}
                className="badge-bump absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B83A52] px-1 text-[9px] font-bold text-white ring-2 ring-white"
              >
                {totalQuantity}
              </span>
            )}
          </span>
          <span className="truncate">Bag</span>
        </Link>
      </div>
    </nav>
  );
};
