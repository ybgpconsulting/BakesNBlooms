import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  COOKIE_PREFERENCES_UPDATED_EVENT,
  COOKIE_PREFERENCES_STORAGE_KEY,
  type CookiePreferences,
} from './CookieConsentBanner';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
    bnbTagManagerLoaded?: boolean;
    loadGoogleTag?: (analyticsAllowed: boolean) => void;
    loadMicrosoftClarity?: (analyticsAllowed: boolean) => void;
  }
}

function hasAnalyticsConsent(): boolean {
  try {
    const stored = localStorage.getItem(COOKIE_PREFERENCES_STORAGE_KEY);
    if (!stored) return false;
    const preferences: unknown = JSON.parse(stored);
    return Boolean(
      preferences
      && typeof preferences === 'object'
      && 'analytics' in preferences
      && preferences.analytics === true
    );
  } catch {
    return false;
  }
}

function updateGoogleConsent(allowed: boolean): void {
  if (window.gtag) {
    window.gtag('consent', 'update', {
      analytics_storage: allowed ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }
  clearGoogleAdvertisingCookies();
  if (!allowed) clearGoogleAnalyticsCookies();
}

/**
 * A loaded container keeps sending cookieless pings on its own, even with consent denied.
 * Only a fresh page, which will not load it, really stops it.
 */
function unloadTagManager(): void {
  if (window.bnbTagManagerLoaded) window.location.reload();
}

function clearCookies(cookiePattern: RegExp): void {
  const hostname = window.location.hostname;
  const cookieNames = document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())
    .filter((name) => cookiePattern.test(name));
  const paths = [`path=/`, `path=/; domain=${hostname}`, `path=/; domain=.${hostname}`];

  for (const name of cookieNames) {
    for (const path of paths) {
      document.cookie = `${name}=; ${path}; max-age=0; SameSite=Lax`;
    }
  }
}

function clearGoogleAnalyticsCookies(): void {
  clearCookies(/^_(?:ga(?:_[A-Za-z0-9_-]+)?|gid|gat(?:_[A-Za-z0-9_-]+)?)$/);
}

function clearGoogleAdvertisingCookies(): void {
  clearCookies(/^_(?:gac|gcl)_[A-Za-z0-9_-]+$/);
}

function clearClarityCookies(): void {
  clearCookies(/^_(?:clck|clsk)$/);
}

function updateClarityConsent(allowed: boolean): void {
  window.clarity?.('consent', allowed);
  if (!allowed) clearClarityCookies();
}

export const GoogleAnalytics: React.FC = () => {
  const location = useLocation();
  const [analyticsAllowed, setAnalyticsAllowed] = useState(hasAnalyticsConsent);
  const analyticsConsentRef = useRef(analyticsAllowed);

  useEffect(() => {
    const syncConsent = (event: Event) => {
      const eventPreferences = event instanceof CustomEvent
        ? event.detail as Partial<CookiePreferences> | undefined
        : undefined;
      const allowed = typeof eventPreferences?.analytics === 'boolean'
        ? eventPreferences.analytics
        : hasAnalyticsConsent();
      analyticsConsentRef.current = allowed;
      updateGoogleConsent(allowed);
      updateClarityConsent(allowed);
      setAnalyticsAllowed(allowed);
      if (!allowed) unloadTagManager();
    };
    window.addEventListener(COOKIE_PREFERENCES_UPDATED_EVENT, syncConsent);
    window.addEventListener('storage', syncConsent);
    return () => {
      window.removeEventListener(COOKIE_PREFERENCES_UPDATED_EVENT, syncConsent);
      window.removeEventListener('storage', syncConsent);
    };
  }, []);

  useEffect(() => {
    if (location.pathname.startsWith('/admin')) {
      analyticsConsentRef.current = false;
      updateGoogleConsent(false);
      updateClarityConsent(false);
      unloadTagManager();
      return;
    }
    analyticsConsentRef.current = analyticsAllowed;
    updateGoogleConsent(analyticsAllowed);
    updateClarityConsent(analyticsAllowed);
    if (!analyticsAllowed) return;
    window.loadGoogleTag?.(true);
    window.loadMicrosoftClarity?.(true);
    const timer = window.setTimeout(() => {
      if (!analyticsConsentRef.current) return;
      // The Tag Manager container already counts page changes.
      if (window.bnbTagManagerLoaded) return;
      window.gtag?.('event', 'page_view', {
        page_path: location.pathname,
        page_location: `${window.location.origin}${location.pathname}`,
        page_title: document.title,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [analyticsAllowed, location.pathname]);

  return null;
};
