import React, { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { Footer } from '../common/Footer';
import { FloatingWhatsAppButton } from '../common/FloatingWhatsAppButton';
import { Header } from '../common/Header';
import { MobileBottomNav } from '../common/MobileBottomNav';
import { Toast } from '../common/Toast';
import { CookieConsentBanner } from '../common/CookieConsentBanner';
import { useCart } from '../../context/CartContext';

export const PublicLayout: React.FC = () => {
  const { totalQuantity, subtotal } = useCart();
  const location = useLocation();
  // Fade only on in-app navigation: fading the first screen would delay its largest paint.
  const [initialLocationKey] = useState(location.key);
  const animateScreen = location.key !== initialLocationKey;

  const showFloatingCart =
    totalQuantity > 0 &&
    location.pathname !== '/cart' &&
    !location.pathname.startsWith('/product/') &&
    !location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col text-[#2E1A16] selection:bg-[#F2B8BF] selection:text-[#2E1A16]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#2E1A16] focus:text-[#F8F1E9] focus:rounded-full focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#B83A52] text-xs font-semibold"
      >
        Skip to main content
      </a>

      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-grow md:pb-0 focus:outline-none ${showFloatingCart ? 'pb-44' : 'pb-28'}`}
      >
        {/* Keyed on the path so each screen eases in like an app view. */}
        <div key={location.pathname} className={animateScreen ? 'page-enter' : undefined}>
          <Outlet />
        </div>
      </main>

      {/* Mobile "view bag" bar, sitting above the tab bar's raised WhatsApp button. */}
      {showFloatingCart && (
        <div className="md:hidden fixed inset-x-4 bottom-[calc(6.4rem+max(0.6rem,env(safe-area-inset-bottom,0px)))] z-40 mx-auto max-w-md sheet-up">
          <Link
            to="/cart"
            className="pressable flex h-12 items-center justify-between rounded-2xl bg-[#2E1A16] pl-3 pr-2 text-white shadow-[0_14px_30px_-10px_rgba(48,37,31,0.55)]"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/12">
                <ShoppingBag aria-hidden="true" className="h-4 w-4 text-[#E9CF9F]" />
              </span>
              <span className="truncate text-[13px] font-semibold">
                {totalQuantity} {totalQuantity === 1 ? 'item' : 'items'} · ₹{subtotal.toLocaleString('en-IN')}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#2E1A16]">
              View bag <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      )}

      <Footer />
      <MobileBottomNav />
      <FloatingWhatsAppButton />
      <CookieConsentBanner />
      <Toast />
    </div>
  );
};
