import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  MapPin,
  Menu,
  Pause,
  Phone,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useHideOnScrollDown } from '../../hooks/useHideOnScrollDown';
import { useCart } from '../../context/CartContext';
import { useDeliveryAvailability } from '../../context/DeliveryContext';
import { useStore } from '../../context/StoreContext';
import { WhatsAppIcon } from './WhatsAppIcon';
import { Wordmark } from './Brand';
import { formatIndianMobileNumber, generateWhatsAppUrl, safeExternalUrl, WHATSAPP_ORDER_MESSAGE } from '../../utils/urls';

interface OrderOption {
  name: string;
  href: string;
  logo: string;
  color: string;
}

const OrderDropdown: React.FC<{ options: OrderOption[]; mobile?: boolean }> = ({
  options,
  mobile = false,
}) => {
  const primaryPartner = options.find((option) => option.name !== 'WhatsApp');

  return (
    <details className={`group relative ${mobile ? 'w-full' : 'block'}`}>
      <summary
        aria-label={`Order options: ${primaryPartner?.name || 'partners'}`}
        className={`flex cursor-pointer list-none items-center justify-center gap-2 rounded-lg text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83A52] focus-visible:ring-offset-2 ${
          mobile
            ? 'w-full border border-[#E7DACB] bg-[#FDF9F4] px-4 py-3 text-[#1F1310]'
            : 'h-10 rounded-full bg-[#B83A52] px-4 text-[11px] font-bold uppercase tracking-[0.06em] text-[#FDF9F4] hover:bg-[#8E2840] max-sm:gap-1.5 max-sm:px-3 sm:px-5 sm:text-[12px]'
        }`}
      >
        {primaryPartner?.logo && (
          <img src={primaryPartner.logo} alt={`${primaryPartner.name} logo`} className="h-4 w-4 shrink-0 sm:hidden" />
        )}
        <span className="max-[360px]:hidden sm:hidden">{primaryPartner?.name || 'Order'}</span>
        <span className="hidden whitespace-nowrap sm:inline">Order Now</span>
        <ChevronDown className="hidden h-3.5 w-3.5 transition-transform group-open:rotate-180 sm:block" />
      </summary>
      <div
        className={`absolute z-50 mt-2 overflow-hidden rounded-xl border border-[#E7DACB] bg-white p-1.5 shadow-[0_16px_40px_rgba(26,25,23,0.16)] ${
          mobile ? 'inset-x-0 bottom-full mb-2 mt-0' : 'right-0 top-full w-56'
        }`}
      >
        {options.map((option) => (
          <a
            key={option.name}
            href={option.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#1F1310] transition-colors hover:bg-[#F8F1E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B83A52]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-[#E7DACB]">
              {option.name === 'WhatsApp' ? (
                <WhatsAppIcon className="h-4 w-4" color="#25D366" />
              ) : (
                <img src={option.logo} alt={`${option.name} ordering option`} className="h-4 w-4" />
              )}
            </span>
            <span className="font-semibold">{option.name}</span>
          </a>
        ))}
      </div>
    </details>
  );
};

export const Header: React.FC = () => {
  const [announcementPaused, setAnnouncementPaused] = useState(false);
  const shouldReduceMotion = usePrefersReducedMotion();
  const { totalQuantity } = useCart();
  const { openDeliveryGate, verifiedLocation } = useDeliveryAvailability();
  const { settings, categories, homepageConfig } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const scrolledAway = useHideOnScrollDown();
  const hideOnPhone = scrolledAway && !mobileMenuOpen && !showSearchModal;

  useEffect(() => {
    const open = () => setShowSearchModal(true);
    window.addEventListener('bnb:open-search', open);
    return () => window.removeEventListener('bnb:open-search', open);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      setShowSearchModal(false);
      setSearchQuery('');
    }
  };

  const formattedPhone = formatIndianMobileNumber(settings.phone) || '+91 9999-10-10-13';
  const cleanPhoneHref = `tel:${settings.phone.replace(/[^0-9+]/g, '') || '+919999101013'}`;
  const directWhatsAppUrl = generateWhatsAppUrl(settings.whatsappNumber, WHATSAPP_ORDER_MESSAGE);
  const orderOptions: OrderOption[] = [
    {
      name: 'Swiggy',
      href: safeExternalUrl(settings.swiggyUrl),
      logo: '/brand-icons/swiggy.svg',
      color: '#FC8019',
    },
    {
      name: 'Zomato',
      href: safeExternalUrl(settings.zomatoUrl),
      logo: '/brand-icons/zomato.svg',
      color: '#E23744',
    },
    {
      name: 'WhatsApp',
      href: directWhatsAppUrl,
      logo: '',
      color: '#25D366',
    },
  ].filter((option) => option.name === 'WhatsApp' || option.href);

  const navLinks = [
    { name: 'Shop All', path: '/shop' },
    ...categories
      .filter((category) => category.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((category) => ({
        name: category.name,
        path: `/category/${category.slug}`,
      })),
    { name: 'About', path: '/about' },
    ...(!categories.some(
      (category) => category.active && category.name.trim().toLowerCase() === 'contact'
    )
      ? [{ name: 'Contact', path: '/contact' }]
      : []),
  ];
  const mobileCategoryLinks = categories
    .filter((category) => category.active)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((category) => ({
      name: category.name,
      path: `/category/${category.slug}`,
    }));

  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  return (
    <header
      className={`editorial-header sticky top-0 z-40 transition-transform duration-300 ease-out motion-reduce:transition-none ${
        hideOnPhone ? 'max-md:-translate-y-full' : ''
      }`}
    >
      {/* Tier 1: Full-Width Deep Emerald Utility & Announcement Strip */}
      {homepageConfig.promoBannerActive && (
        <div
          role="region"
          aria-label="Store announcement"
          className="flex min-h-9 items-center gap-2 overflow-hidden bg-[#2E1A16] px-3 font-mono text-[11px] tracking-wide text-[#F8F1E9] sm:px-6"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#F2B8BF]" aria-hidden="true" />
          <span className="sr-only">{settings.bannerAnnouncement || homepageConfig.promoBannerText}</span>
          <div className="min-w-0 flex-1 overflow-hidden" aria-hidden="true">
            {shouldReduceMotion ? (
              <p className="overflow-x-auto whitespace-nowrap text-[#F8F1E9]">
                {settings.bannerAnnouncement || homepageConfig.promoBannerText}
              </p>
            ) : (
              <div
                className="announcement-marquee-track flex w-max text-[#F8F1E9]"
                style={{ animationPlayState: announcementPaused ? 'paused' : 'running' }}
              >
                {[0, 1].map((copy) => (
                  <span key={copy} className="shrink-0 whitespace-nowrap px-8">
                    {settings.bannerAnnouncement || homepageConfig.promoBannerText}
                  </span>
                ))}
              </div>
            )}
          </div>
          {!shouldReduceMotion && (
            <button
              type="button"
              onClick={() => setAnnouncementPaused((paused) => !paused)}
              aria-label={announcementPaused ? 'Resume store announcement' : 'Pause store announcement'}
              aria-pressed={announcementPaused}
              className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-md text-[#F2B8BF] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F2B8BF] motion-reduce:hidden"
            >
              {announcementPaused
                ? <Play className="h-3 w-3" aria-hidden="true" />
                : <Pause className="h-3 w-3" aria-hidden="true" />}
            </button>
          )}
          <a
            href={cleanPhoneHref}
            className="hidden shrink-0 items-center gap-1.5 border-l border-white/15 pl-3 text-[#F2B8BF] transition-colors hover:text-white md:inline-flex"
          >
            <Phone className="h-3 w-3" aria-hidden="true" />
            <span>{formattedPhone}</span>
          </a>
        </div>
      )}

      {/* Tier 2: Full-Width Editorial Masthead */}
      <div className="mx-auto flex h-[4.5rem] max-w-7xl min-[1440px]:max-w-[96rem] items-center justify-between gap-2 px-4 sm:h-[5.5rem] sm:gap-4 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <div className="flex items-center gap-4">
          <Link to="/" aria-label="Bakes N Blooms home" className="group flex shrink-0 items-center gap-1.5 sm:gap-3">
            <img
              src="/website-logo.webp"
              alt=""
              width={400}
              height={400}
              fetchPriority="high"
              decoding="async"
              className="h-12 w-12 shrink-0 rounded-xl object-contain sm:h-20 sm:w-20 xl:h-16 xl:w-16"
            />
            <Wordmark className="whitespace-nowrap text-sm text-[#2E1A16] transition-colors group-hover:text-[#8E2840] min-[375px]:text-base sm:text-xl lg:text-[1.75rem] xl:text-[1.35rem]" />
            <span className="sr-only">Bakes N Blooms · Flowers, Bakery and Hampers</span>
          </Link>

          <button
            type="button"
            onClick={openDeliveryGate}
            className="hidden shrink-0 whitespace-nowrap lg:inline-flex xl:hidden 2xl:inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FDF9F4] px-3 py-1.5 font-mono text-[11px] text-[#1F1310] transition-colors hover:border-[#b83a52]"
            title="Check delivery availability for your address"
          >
            <MapPin className="h-3.5 w-3.5 text-[#B83A52]" />
            <span>{verifiedLocation?.verified ? 'Jagat Farm ✓' : 'Jagat Farm'}</span>
            <ChevronDown className="h-3 w-3 text-[#6E5A52]" />
          </button>
        </div>

        {/* Desktop Center Navigation */}
        <nav className="hidden xl:flex items-center min-[1440px]:gap-1">
          {navLinks.map((item) => (
            <Link
              key={item.name}
              to={item.path}
              aria-current={isActive(item.path) ? 'page' : undefined}
              className={`whitespace-nowrap px-1.5 py-2 text-[12px] font-bold uppercase tracking-[0.04em] transition-colors border-b-2 min-[1440px]:px-2.5 2xl:tracking-[0.08em] ${
                isActive(item.path)
                  ? 'border-[#b83a52] text-[#b83a52]'
                  : 'border-transparent text-[#2E1A16] hover:text-[#B83A52]'
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setShowSearchModal(true)}
            aria-label="Search cakes and flowers"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E7DACB] bg-[#FDF9F4] text-[#1F1310] transition-colors hover:border-[#b83a52]"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={openDeliveryGate}
            className="hidden md:inline-flex lg:hidden xl:inline-flex 2xl:hidden h-10 w-10 items-center justify-center rounded-full border border-[#E7DACB] bg-[#FDF9F4] text-[#1F1310] transition-colors hover:border-[#b83a52]"
            aria-label="Delivery location"
          >
            <MapPin className="h-4 w-4 text-[#B83A52]" />
          </button>

          <Link
            to="/cart"
            aria-label={`Shopping bag with ${totalQuantity} creations`}
            className="relative hidden h-10 items-center gap-2 rounded-full border border-[#E7DACB] bg-[#FDF9F4] px-4 text-[12px] font-bold uppercase tracking-[0.06em] text-[#1F1310] transition-colors hover:border-[#b83a52] md:inline-flex"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Bag</span>
            {totalQuantity > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B83A52] px-1 text-[10px] font-bold text-white">
                {totalQuantity}
              </span>
            )}
          </Link>

          <OrderDropdown options={orderOptions} />

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="xl:hidden flex h-10 w-10 items-center justify-center rounded-full bg-[#2E1A16] text-[#FDF9F4] transition-colors hover:bg-[#B83A52]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Tablet/Mobile Horizontal Category Strip */}
      <nav
        aria-label="Shop categories"
        className={`hide-scrollbar xl:hidden flex gap-2 overflow-x-auto border-t border-[#E7DACB] bg-[#F8F1E9] px-4 py-2 sm:px-6 ${
          location.pathname === '/' ? 'max-sm:hidden' : ''
        }`}
      >
        {mobileCategoryLinks.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            aria-current={isActive(item.path) ? 'page' : undefined}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              isActive(item.path)
                ? 'border-[#b83a52] bg-[#b83a52] text-white'
                : 'border-[#E7DACB] bg-[#FDF9F4] text-[#2E1A16] hover:border-[#B83A52]'
            }`}
          >
            {item.name}
          </Link>
        ))}
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden absolute inset-x-0 top-full z-50 flex max-h-[calc(100dvh-10rem)] flex-col overflow-y-auto border-t border-[#E7DACB] bg-[#F8F1E9] p-5 shadow-xl">
          <nav aria-label="More pages" className="flex flex-col space-y-1">
            {navLinks.map((item) => {
              const isCatalogLink = item.path === '/shop' || item.path.startsWith('/category/');
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`${isCatalogLink ? 'hidden md:flex' : 'flex'} border-b border-[#E7DACB] px-1 py-3 font-display text-[2.1rem] uppercase leading-none transition-colors ${
                    isActive(item.path)
                      ? 'text-[#B83A52]'
                      : 'text-[#2E1A16] hover:text-[#B83A52]'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* Search Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1310]/45 backdrop-blur-sm flex items-start justify-center pt-20 px-4">
          {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- only stops backdrop clicks from closing the dialog */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search products"
            className="bg-[#FDF9F4] border border-[#E7DACB] rounded-[1.75rem] w-full max-w-xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DACB]">
              <span className="eyebrow-tag text-[#b83a52]">Search Collection</span>
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="text-[#6E5A52] hover:text-[#1F1310] p-1 rounded-lg hover:bg-[#F8F1E9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearch} className="mt-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Type cake flavour, flower bouquet, hamper..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full pl-11 pr-4 py-3.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-full text-sm sm:text-base text-[#1F1310] placeholder-[#7A675E] focus:outline-none focus:border-[#b83a52]"
                />
                <Search className="w-5 h-5 text-[#6E5A52] absolute left-3.5 top-3.5" />
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="text-[#6E5A52] self-center text-[11px] font-semibold uppercase tracking-wider">Trending:</span>
                {['Truffle Cake', 'Crimson Roses', 'Gift Hamper', 'Oreo Cake', 'Snake Plant', 'Bouquet'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      navigate(`/shop?search=${encodeURIComponent(term)}`);
                      setShowSearchModal(false);
                    }}
                    className="px-3 py-1.5 bg-[#F8F1E9] hover:bg-[#FBE9EB] border border-[#E7DACB] rounded-full text-[#1F1310] text-xs font-medium transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="bnb-btn bnb-btn--primary w-full mt-5"
              >
                View Results
              </button>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
