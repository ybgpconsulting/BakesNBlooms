(() => {
  const measurementId = document.querySelector('meta[name="bnb-ga-id"]')?.content || '';
  // A Tag Manager container replaces the plain Analytics tag: it brings its own Analytics setup.
  const containerId = document.querySelector('meta[name="bnb-gtm-id"]')?.content || '';
  const useContainer = /^GTM-[A-Z0-9]{4,12}$/.test(containerId);
  if (!useContainer && !/^G-[A-Z0-9]{4,20}$/.test(measurementId)) return;
  const scriptId = 'bnb-google-analytics';
  let isLoaded = false;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };
  if (!window.bnbGoogleTagDefaultsInitialized) {
    window.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.bnbGoogleTagDefaultsInitialized = true;
  }

  window.loadGoogleTag = function loadGoogleTag(analyticsAllowed) {
    if (
      !analyticsAllowed
      || isLoaded
      || window.bnbGoogleTagLoaded
      || document.getElementById(scriptId)
      || window.location.pathname.startsWith('/admin')
    ) return;
    isLoaded = true;
    window.bnbGoogleTagLoaded = true;

    window.gtag('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    if (useContainer) {
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      // The container counts page views itself; GoogleAnalytics.tsx must not send them again.
      window.bnbTagManagerLoaded = true;
    } else {
      window.gtag('config', measurementId, { send_page_view: false });
    }

    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = useContainer
      ? `https://www.googletagmanager.com/gtm.js?id=${containerId}`
      : `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    script.dataset.bnbGoogleAnalytics = useContainer ? containerId : measurementId;
    document.head.appendChild(script);
  };
})();
