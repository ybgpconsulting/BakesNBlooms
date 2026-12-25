/** True when this build has a Google Tag Manager, Google Analytics or Microsoft Clarity ID, so there is something to ask consent for. */
export function isAnalyticsConfigured(): boolean {
  if (typeof document === 'undefined') return false;
  return ['bnb-gtm-id', 'bnb-ga-id', 'bnb-clarity-id'].some(
    (name) => Boolean(document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content),
  );
}
