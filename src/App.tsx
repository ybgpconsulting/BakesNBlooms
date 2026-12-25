import { Suspense } from 'react';
import { BrowserRouter, Route, Routes, matchPath } from 'react-router-dom';
import { ScrollToTop } from './components/common/ScrollToTop';
import { GoogleAnalytics } from './components/common/GoogleAnalytics';
import { DeliveryAvailabilityGate } from './components/delivery/DeliveryAvailabilityGate';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { DeliveryProvider } from './context/DeliveryContext';
import { StoreProvider } from './context/StoreContext';

import { lazyPage } from './utils/lazyPage';

// Each page is its own download; main.tsx fetches the one being opened before the first render.
const HomePage = lazyPage(() => import('./pages/HomePage').then(m => m.HomePage));
const CartPage = lazyPage(() => import('./pages/CartPage').then(m => m.CartPage));
const CategoryPage = lazyPage(() => import('./pages/CategoryPage').then(m => m.CategoryPage));
const ProductDetailPage = lazyPage(() => import('./pages/ProductDetailPage').then(m => m.ProductDetailPage));
const ShopPage = lazyPage(() => import('./pages/ShopPage').then(m => m.ShopPage));

// Lazy-load secondary and admin pages to keep the initial bundle focused.
const AboutPage = lazyPage(() => import('./pages/AboutPage').then(m => m.AboutPage));
const ContactPage = lazyPage(() => import('./pages/ContactPage').then(m => m.ContactPage));
const LegalPage = lazyPage(() => import('./pages/LegalPage').then(m => m.LegalPage));
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage').then(m => m.NotFoundPage));
const ShowroomPage = lazyPage(() => import('./pages/ShowroomPage').then(m => m.ShowroomPage));
const PrivacyDataRequestPage = lazyPage(() => import('./pages/PrivacyDataRequestPage').then(m => m.PrivacyDataRequestPage));
const MarketingUnsubscribePage = lazyPage(() => import('./pages/MarketingUnsubscribePage').then(m => m.MarketingUnsubscribePage));
const LinksPage = lazyPage(() => import('./pages/LinksPage').then(m => m.LinksPage));

const AdminLoginPage = lazyPage(() => import('./pages/admin/AdminLoginPage').then(m => m.AdminLoginPage));
const AdminLayout = lazyPage(() => import('./pages/admin/AdminLayout').then(m => m.AdminLayout));
const AdminProductsPage = lazyPage(() => import('./pages/admin/AdminProductsPage').then(m => m.AdminProductsPage));
const AdminCategoriesPage = lazyPage(() => import('./pages/admin/AdminCategoriesPage').then(m => m.AdminCategoriesPage));
const AdminHomepagePage = lazyPage(() => import('./pages/admin/AdminHomepagePage').then(m => m.AdminHomepagePage));
const DeliverySettingsPage = lazyPage(() => import('./pages/admin/DeliverySettingsPage').then(m => m.DeliverySettingsPage));
const AdminSettingsPage = lazyPage(() => import('./pages/admin/AdminSettingsPage').then(m => m.AdminSettingsPage));
const AdminOrdersPage = lazyPage(() => import('./pages/admin/AdminOrdersPage').then(m => m.AdminOrdersPage));
const AdminRequestsPage = lazyPage(() => import('./pages/admin/AdminRequestsPage').then(m => m.AdminRequestsPage));
const AdminMenuImportPage = lazyPage(() => import('./pages/admin/AdminMenuImportPage').then(m => m.AdminMenuImportPage));

const PAGE_BY_PATH: Array<[pattern: string, page: { preload: () => Promise<void> }]> = [
  ['/', HomePage],
  ['/shop', ShopPage],
  ['/category/:slug', CategoryPage],
  ['/product/:slug', ProductDetailPage],
  ['/cart', CartPage],
  ['/about', AboutPage],
  ['/contact', ContactPage],
  ['/links', LinksPage],
  ['/privacy-policy', LegalPage],
  ['/terms-and-conditions', LegalPage],
  ['/shipping-and-delivery', LegalPage],
  ['/returns-policy', LegalPage],
];

/** Downloads the code for a path, so the server-rendered page stays on screen until the app can replace it. */
export async function preloadPage(pathname: string): Promise<void> {
  await PAGE_BY_PATH.find(([pattern]) => matchPath(pattern, pathname))?.[1].preload();
}

const PageSuspenseFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center" aria-label="Loading page">
    <div className="w-8 h-8 border-2 border-[#8E2840] border-t-transparent rounded-full animate-spin" />
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <GoogleAnalytics />
      <StoreProvider>
        <DeliveryProvider>
          <CartProvider>
            <AuthProvider>
              <ScrollToTop />
              <DeliveryAvailabilityGate />
              <Suspense fallback={<PageSuspenseFallback />}>
                <Routes>
                  <Route path="/links" element={<LinksPage />} />

                  {/* Public Storefront Routes */}
                  <Route path="/" element={<PublicLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="shop" element={<ShopPage />} />
                    <Route path="category/:slug" element={<CategoryPage />} />
                    <Route path="product/:slug" element={<ProductDetailPage />} />
                    <Route path="cart" element={<CartPage />} />
                    <Route path="about" element={<AboutPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="privacy-policy" element={<LegalPage page="privacy" />} />
                    <Route path="terms-and-conditions" element={<LegalPage page="terms" />} />
                    <Route path="shipping-and-delivery" element={<LegalPage page="shipping" />} />
                    <Route path="returns-policy" element={<LegalPage page="returns" />} />
                    <Route path="cancellation-and-refund-policy" element={<LegalPage page="returns" />} />
                    <Route path="refund-policy" element={<LegalPage page="returns" />} />
                    <Route path="data-request" element={<PrivacyDataRequestPage />} />
                    <Route path="unsubscribe" element={<MarketingUnsubscribePage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>

                  <Route path="/showroom" element={<ShowroomPage />} />

                  {/* Admin Portal Routes */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/admin" element={<AdminLoginPage />} />
                  <Route element={<AdminLayout />}>
                    <Route path="/admin/orders" element={<AdminOrdersPage />} />
                    <Route path="/admin/requests" element={<AdminRequestsPage />} />
                    <Route path="/admin/products" element={<AdminProductsPage />} />
                    <Route path="/admin/categories" element={<AdminCategoriesPage />} />
                    <Route path="/admin/import-menu" element={<AdminMenuImportPage />} />
                    <Route path="/admin/homepage" element={<AdminHomepagePage />} />
                    <Route path="/admin/delivery" element={<DeliverySettingsPage />} />
                    <Route path="/admin/settings" element={<AdminSettingsPage />} />
                  </Route>
                </Routes>
              </Suspense>
            </AuthProvider>
          </CartProvider>
        </DeliveryProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
