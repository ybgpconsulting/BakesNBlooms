import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Clock3, Contact, MapPin, Phone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { BusinessLinkIconView } from '../components/common/BusinessLinkIcon';
import { Wordmark } from '../components/common/Brand';
import { CookieConsentBanner } from '../components/common/CookieConsentBanner';
import { SEO } from '../components/common/SEO';
import { Toast } from '../components/common/Toast';
import { useStore } from '../context/StoreContext';
import { buildBusinessVCard, getBusinessLinks } from '../utils/businessLinks';
import { getProductionUrl } from '../utils/seo';
import { safeImageUrl } from '../utils/urls';

function contactFileName(businessName: string): string {
  const slug = businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'business'}-contact.vcf`;
}

export const LinksPage: React.FC = () => {
  const { settings } = useStore();
  const [contactMessage, setContactMessage] = useState('');
  const shouldReduceMotion = useReducedMotion();
  const links = useMemo(() => getBusinessLinks(settings), [settings]);
  const directionsLink = links.find((link) => link.id === 'directions');
  const phoneLink = links.find((link) => link.destination.startsWith('tel:'));
  const whatsappLink = links.find((link) => link.id === 'whatsapp');
  const mobileLinks = links.filter((link) => link !== directionsLink && link !== phoneLink && link !== whatsappLink);
  const pageUrl = getProductionUrl('/links');
  const logo = safeImageUrl(settings.logo) || '/website-logo.webp';
  const mobileOpeningHours = settings.openingHours
    .replace(/^.*?:\s*/, '')
    .replace(/08:00\s*AM/gi, '08 AM')
    .replace(/10:00\s*PM/gi, '10 PM')
    .replace(/^(.+?)\s+(AM|PM)\s*-\s*(.+?)\s+(AM|PM)$/i, '$1 $2 - $3 $4')
    .trim();

  const addToContacts = () => {
    const contact = new Blob([buildBusinessVCard(settings, pageUrl)], { type: 'text/vcard;charset=utf-8' });
    const objectUrl = URL.createObjectURL(contact);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = contactFileName(settings.businessName);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    setContactMessage('Contact card ready. Open the downloaded file to save Bakes N Blooms.');
  };

  return (
    <>
      <SEO
        title={`${settings.businessName} | Links & Contact`}
        description="Save Bakes N Blooms to your contacts, get directions, and find our official ordering and social links."
        canonical="/links"
      />
      <main className="flex min-h-dvh flex-col bg-[#F8F1E9] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-[#2E1A16] selection:bg-[#F2B8BF] selection:text-[#2E1A16] sm:block sm:pb-10">
        <header className="w-full bg-[#F8F1E9]">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-1 px-3 py-1 sm:px-6 sm:py-3 lg:px-8">
            <h1
              aria-label={settings.businessName}
              className="flex min-w-0 items-center gap-2 max-[280px]:gap-1 sm:gap-4"
            >
              <img
                src={logo}
                alt=""
                width={400}
                height={400}
                fetchPriority="high"
                decoding="async"
                className="h-12 w-12 shrink-0 rounded-xl object-contain max-[420px]:h-10 max-[420px]:w-10 sm:h-24 sm:w-24"
              />
              <Wordmark className="whitespace-nowrap normal-case text-2xl text-[#2E1A16] min-[375px]:text-[1.375rem] max-[280px]:text-lg sm:text-[2rem] lg:text-[2.25rem]" />
            </h1>
            {settings.openingHours && (
              <div
                aria-label={`Opening hours: ${settings.openingHours}`}
                title={settings.openingHours}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E7DACB] bg-white px-2 py-2 text-left shadow-[0_4px_14px_rgba(48,37,31,0.06)] max-[280px]:gap-1 max-[280px]:px-1.5 sm:hidden"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[#F0B7BF] bg-[#FFF8F7] text-[#B83A52] max-[280px]:h-6 max-[280px]:w-6">
                  <Clock3 className="h-3.5 w-3.5 max-[280px]:h-3 max-[280px]:w-3" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[8px] font-bold uppercase tracking-[0.12em] text-[#B83A52] max-[280px]:text-[7px] min-[375px]:text-[9px]">Daily</span>
                  <span className="mt-0.5 block whitespace-nowrap text-[10px] font-bold leading-4 tabular-nums text-[#2E1A16] max-[280px]:text-[7px] min-[375px]:text-[10.5px]">
                    {mobileOpeningHours}
                  </span>
                </span>
              </div>
            )}
          </div>
        </header>

        <div className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-y-2 px-2 pt-2 sm:flex-initial sm:grid-rows-none sm:gap-y-6 sm:px-6 sm:pt-6 lg:grid-cols-[minmax(18rem,0.85fr)_minmax(0,2fr)] lg:gap-x-8 lg:px-8">
          <motion.header
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="rounded-[1.5rem] border border-[#E7DACB] bg-white shadow-[0_18px_50px_rgba(48,37,31,0.10)] sm:rounded-[2rem]"
          >
            <div className="px-3 py-2 sm:px-6 sm:pb-4 sm:pt-4">
              <div className="grid grid-cols-1 gap-1.5 text-[11px] leading-4 text-[#5A4740] sm:grid-cols-2 sm:gap-3 sm:text-sm sm:leading-5 lg:grid-cols-1">
                {settings.address && (
                  <div className="flex min-h-11 items-center gap-1.5 rounded-2xl border border-[#EFE5DA] bg-gradient-to-br from-[#FDF9F4] to-[#F8F1E9] px-1.5 py-1 shadow-[0_3px_12px_rgba(48,37,31,0.035)] sm:min-h-14 sm:gap-2.5 sm:px-3 sm:py-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#b83a52]/[0.07] text-[#b83a52] sm:h-9 sm:w-9 sm:rounded-xl">
                      <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 sm:hidden" title={settings.address}>
                      <span className="block">Shop No 1, Savitri Market, Jagat Farms</span>
                      <span className="block">Gamma 1, Greater Noida</span>
                    </span>
                    <span className="line-clamp-2 hidden min-w-0 sm:block" title={settings.address}>{settings.address}</span>
                  </div>
                )}
                {settings.openingHours && (
                  <div className="hidden min-h-11 items-center gap-1.5 rounded-2xl border border-[#EFE5DA] bg-gradient-to-br from-[#FDF9F4] to-[#F8F1E9] px-1.5 py-1 shadow-[0_3px_12px_rgba(48,37,31,0.035)] sm:flex sm:min-h-14 sm:gap-2.5 sm:px-3 sm:py-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#B83A52]/15 text-[#8B6B42] sm:h-9 sm:w-9 sm:rounded-xl">
                      <Clock3 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </span>
                    <span className="line-clamp-2 min-w-0">{settings.openingHours}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={addToContacts}
                className="mt-3 hidden min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#b83a52] to-[#8E2840] px-3 py-1.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(142,40,64,0.22)] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:from-[#8E2840] hover:to-[#74203A] hover:shadow-[0_14px_30px_rgba(142,40,64,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] motion-reduce:transition-none motion-reduce:hover:transform-none sm:mt-3 sm:inline-flex sm:min-h-11 sm:w-auto sm:min-w-56 sm:gap-2 sm:px-4 sm:py-2"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10">
                  <Contact className="h-4 w-4" aria-hidden="true" />
                </span>
                Add to Contacts
                <ArrowUpRight className="ml-1 h-4 w-4 text-white/75" aria-hidden="true" />
              </button>
              {contactMessage && (
                <p role="status" aria-live="polite" className="mt-2 text-center text-xs text-[#6E5A52] sm:text-left">
                  {contactMessage}
                </p>
              )}
            </div>
          </motion.header>

          <motion.section
            aria-labelledby="official-links-heading"
            className="flex min-h-0 min-w-0 flex-col sm:block"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            <h2 id="official-links-heading" className="sr-only">Official links</h2>

            {links.length > 0 ? (
              <ul className="grid min-h-0 flex-1 auto-rows-fr list-none grid-cols-1 gap-2 p-0 sm:auto-rows-auto sm:flex-none sm:grid-cols-2 sm:gap-3 xl:grid-cols-2 xl:gap-4 2xl:grid-cols-3">
                {links.map((link, index) => {
                  const isTelephone = link.destination.startsWith('tel:');
                  return (
                    <motion.li
                      key={link.id}
                      className={mobileLinks.includes(link) ? undefined : 'hidden sm:list-item'}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                      whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{
                        duration: 0.38,
                        delay: Math.min(index * 0.055, 0.22),
                        ease: 'easeOut',
                      }}
                    >
                      <motion.a
                        href={link.destination}
                        target={isTelephone ? undefined : '_blank'}
                        rel={isTelephone ? undefined : 'noopener noreferrer'}
                        aria-label={`${link.title}${link.subtitle ? `. ${link.subtitle}` : ''}`}
                        whileHover={shouldReduceMotion ? undefined : { scale: 1.012 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                        className="group relative flex h-full min-h-14 flex-row items-center justify-start gap-3 rounded-2xl border border-[#E7DACB] bg-white px-3 py-2 text-left shadow-[0_3px_12px_rgba(48,37,31,0.045)] transition-[transform,border-color,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:border-[#B83A52]/70 hover:bg-[#FDF9F4] hover:shadow-[0_10px_24px_rgba(48,37,31,0.09)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] motion-reduce:transition-none motion-reduce:hover:transform-none sm:min-h-20 sm:gap-4 sm:rounded-[1.5rem] sm:px-5 sm:py-3"
                      >
                        <BusinessLinkIconView icon={link.icon} size="responsive" />
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 text-base font-semibold leading-5 text-[#2E1A16] sm:truncate sm:leading-normal">{link.title}</span>
                          {link.subtitle && <span className="mt-0.5 block line-clamp-2 text-[11px] leading-4 text-[#6E5A52] sm:text-[13px] sm:leading-5">{link.subtitle}</span>}
                        </span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9E8A6D] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:transform-none" aria-hidden="true" />
                      </motion.a>
                    </motion.li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl border border-[#E7DACB] bg-white p-5 text-sm text-[#6E5A52]">
                Our links are being updated. Please call the store for assistance.
              </p>
            )}
          </motion.section>

        </div>
      </main>

      <motion.nav
        aria-label="Quick actions"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1, ease: 'easeOut' }}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7DACB]/90 bg-[#FDF9F4]/95 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] shadow-[0_-8px_28px_rgba(48,37,31,0.08)] backdrop-blur-xl sm:hidden"
      >
        <div
          className="mx-auto grid max-w-md gap-2"
          style={{
            gridTemplateColumns: `repeat(${1 + Number(Boolean(phoneLink)) + Number(Boolean(directionsLink)) + Number(Boolean(whatsappLink))}, minmax(0, 1fr))`,
          }}
        >
          {phoneLink && (
            <a
              href={phoneLink.destination}
              aria-label={`Call ${settings.businessName}`}
              className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap text-[9px] font-semibold text-[#5A4740] transition-colors hover:bg-[#F3E8DC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b83a52] motion-reduce:transition-none"
            >
              <span className="grid h-8 w-8 place-items-center">
                <Phone className="h-5 w-5 text-[#b83a52]" aria-hidden="true" />
              </span>
              Call
            </a>
          )}
          {directionsLink && (
            <a
              href={directionsLink.destination}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap text-[9px] font-semibold text-[#5A4740] transition-colors hover:bg-[#F3E8DC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b83a52] motion-reduce:transition-none"
            >
              <span className="grid h-8 w-8 place-items-center">
                <BusinessLinkIconView icon="googlemaps" size="small" />
              </span>
              Location
            </a>
          )}
          <button
            type="button"
            onClick={addToContacts}
            aria-label="Add Bakes N Blooms to contacts"
            className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-2xl px-1 text-[9px] font-semibold text-[#5A4740] transition-colors hover:bg-[#F3E8DC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b83a52] motion-reduce:transition-none"
          >
            <span className="grid h-8 w-8 place-items-center">
              <Contact className="h-5 w-5 text-[#b83a52]" aria-hidden="true" />
            </span>
            Save Contact
          </button>
          {whatsappLink && (
            <a
              href={whatsappLink.destination}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl whitespace-nowrap text-[9px] font-semibold text-[#5A4740] transition-colors hover:bg-[#F3E8DC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b83a52] motion-reduce:transition-none"
            >
              <span className="grid h-8 w-8 place-items-center">
                <BusinessLinkIconView icon="whatsapp" size="small" />
              </span>
              WhatsApp
            </a>
          )}
        </div>
      </motion.nav>

      <CookieConsentBanner />
      <Toast />
    </>
  );
};
