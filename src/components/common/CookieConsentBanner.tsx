import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { isAnalyticsConfigured } from '../../utils/analytics';

export interface CookiePreferences {
  essential: boolean;
  preferences: boolean;
  analytics: boolean;
  timestamp: string;
}

export const COOKIE_PREFERENCES_STORAGE_KEY = 'bnb_cookie_consent_v1';
export const COOKIE_PREFERENCES_UPDATED_EVENT = 'bnb:cookie-preferences-updated';

export const CookieConsentBanner: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    if (!isAnalyticsConfigured()) return;
    try {
      const stored = localStorage.getItem(COOKIE_PREFERENCES_STORAGE_KEY);
      if (!stored) {
        // Small delay so it does not jump abruptly on page load
        const timer = setTimeout(() => setIsVisible(true), 1000);
        return () => clearTimeout(timer);
      }
    } catch {
      // oxlint-disable-next-line react/set-state-in-effect -- localStorage is an external system; failure is only known after trying to read it.
      setStorageError(true);
      setIsVisible(true);
    }
  }, []);

  // Listen for custom event to reopen preferences from the footer
  useEffect(() => {
    const handleReopen = () => setIsVisible(true);
    window.addEventListener('openCookiePreferences', handleReopen);
    return () => window.removeEventListener('openCookiePreferences', handleReopen);
  }, []);

  const savePreferences = (preferences: CookiePreferences) => {
    let saved = false;
    try {
      localStorage.setItem(COOKIE_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
      saved = true;
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
    window.dispatchEvent(new CustomEvent(COOKIE_PREFERENCES_UPDATED_EVENT, { detail: preferences }));
    if (saved) setIsVisible(false);
  };
  const handleAcceptAnalytics = () => {
    savePreferences({
      essential: true,
      preferences: true,
      analytics: true,
      timestamp: new Date().toISOString(),
    });
  };

  const handleEssentialOnly = () => {
    savePreferences({
      essential: true,
      preferences: false,
      analytics: false,
      timestamp: new Date().toISOString(),
    });
  };

  if (!isVisible) return null;

  return (
    <aside
      role="region"
      aria-label="Cookie consent and privacy preferences"
      className="fixed bottom-[calc(64px+max(0.6rem,env(safe-area-inset-bottom,0px)))] left-3 right-3 md:bottom-6 md:left-auto md:right-6 md:max-w-md z-50 animate-in fade-in slide-in-from-bottom-5 duration-300"
    >
      <div className="bg-white rounded-2xl border border-[#E7DACB] p-4 sm:p-5 shadow-[0_12px_36px_rgba(48,37,31,0.18)] text-[#2E1A16]">
        <div className="flex items-start gap-3">
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-[#F8F1E9] border border-[#E7DACB] items-center justify-center shrink-0 text-[#B83A52]">
            <Cookie className="w-4 h-4" />
          </div>
          <div className="space-y-1.5 flex-1 pr-2">
            <div className="flex items-center gap-1.5">
              <span className="font-serif font-semibold text-sm text-[#2E1A16]">
                Your Privacy &amp; Cookies
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#b83a52]" aria-hidden="true" />
            </div>
            <p className="text-xs text-[#6E5A52] leading-relaxed">
              <span className="sm:hidden">We use essential storage for your bag. Analytics (Google, Clarity) loads only if you allow it; no advertising.</span>
              <span className="hidden sm:inline">Essential browser storage supports your shopping bag and delivery checks. Google Analytics and Microsoft Clarity load only if you choose Accept Analytics. Advertising storage stays denied.</span>
            </p>
            {storageError && (
              <p role="alert" className="text-xs text-red-700 leading-relaxed">
                Your preference could not be saved in this browser. It applies for this visit only and may need to be chosen again later.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleEssentialOnly}
            className="-m-1.5 flex h-9 w-9 shrink-0 items-center justify-center text-[#6E5A52] hover:text-[#2E1A16] rounded-lg transition-colors cursor-pointer"
            aria-label="Dismiss cookie banner with essential cookies only"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 pt-3 border-t border-[#E7DACB] flex flex-wrap items-center justify-between gap-2.5">
          <Link
            to="/privacy-policy"
            className="order-last w-full text-center text-[11px] text-[#6E5A52] hover:text-[#2E1A16] hover:underline sm:order-none sm:w-auto sm:text-left"
          >
            Privacy Policy
          </Link>

          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <button
              type="button"
              onClick={handleEssentialOnly}
              className="min-h-11 flex-1 sm:flex-none px-3 py-1.5 rounded-full border border-[#E7DACB] text-xs font-semibold text-[#5F564C] hover:text-[#2E1A16] hover:bg-[#F8F1E9] transition-colors cursor-pointer"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={handleAcceptAnalytics}
              className="min-h-11 flex-1 sm:flex-none px-4 py-1.5 rounded-full bg-[#2E1A16] hover:bg-[#1f1310] text-white text-xs font-serif font-semibold tracking-wide transition-colors cursor-pointer shadow-xs"
            >
              Accept Analytics
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
