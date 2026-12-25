import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Clock3, Contact, MapPin } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { BusinessLinkIconView } from '../components/common/BusinessLinkIcon';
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
  const heroRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const coverY = useTransform(heroScrollProgress, [0, 1], [0, shouldReduceMotion ? 0 : -14]);
  const coverOpacity = useTransform(heroScrollProgress, [0, 1], [1, shouldReduceMotion ? 1 : 0.82]);
  const links = useMemo(() => getBusinessLinks(settings), [settings]);
  const directionsLink = links.find((link) => link.id === 'directions');
  const whatsappLink = links.find((link) => link.id === 'whatsapp');
  const pageUrl = getProductionUrl('/links');
  const logo = safeImageUrl(settings.logo) || '/logo-horizontal-320w.webp';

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
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-[#B83A52]"
          style={{ scaleX: scrollYProgress }}
        />
      )}
      <SEO
        title={`${settings.businessName} | Links & Contact`}
        description="Save Bakes N Blooms to your contacts, get directions, and find our official ordering and social links."
        canonical="/links"
      />
      <main className="min-h-dvh bg-[#F8F1E9] px-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-1 text-[#2E1A16] selection:bg-[#F2B8BF] selection:text-[#2E1A16] sm:px-6 sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-3xl">
          <motion.header
            ref={heroRef}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="overflow-hidden rounded-[2rem] border border-[#E7DACB] bg-white shadow-[0_18px_50px_rgba(48,37,31,0.10)]"
          >
            <div className="relative isolate flex min-h-36 items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#18352B_0%,#244438_55%,#355A47_100%)] px-4 py-4 sm:min-h-56 sm:px-6 sm:py-8">
              <motion.div
                aria-hidden="true"
                style={{ y: coverY, opacity: coverOpacity }}
                className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(223,199,158,0.34),transparent_44%),radial-gradient(ellipse_at_100%_100%,rgba(232,206,203,0.20),transparent_40%)]"
              />
              <div aria-hidden="true" className="absolute -right-10 -top-20 h-56 w-56 rounded-full border border-white/10" />
              <div aria-hidden="true" className="absolute -bottom-28 -left-12 h-64 w-64 rounded-full border border-[#B83A52]/25" />
              <div className="relative rounded-[1.4rem] border border-[#F2B8BF]/80 bg-[#FDF9F4] p-3 shadow-[0_18px_42px_rgba(10,25,18,0.32)] ring-1 ring-white/25 sm:p-4">
                <img
                  src={logo}
                  alt={`${settings.businessName} official logo`}
                  width={320}
                  height={128}
                  fetchPriority="high"
                  decoding="async"
                  className="h-14 w-[min(14rem,72vw)] max-w-full object-contain sm:h-24 sm:w-80"
                />
              </div>
            </div>

            <div className="px-4 pb-2 pt-2 sm:px-8 sm:pb-8 sm:pt-7">
              <p className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-[#B83A52]/35 bg-[#B83A52]/10 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-[#75572F] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-[10px] sm:tracking-[0.16em]">
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#A98043]" />
                Your neighbourhood bakery
              </p>
              <h1 className="mt-1 font-serif text-[2.6rem] text-[#2E1A16] sm:mt-3 sm:text-[4rem] leading-[0.92]">
                {settings.businessName}
              </h1>
              <p className="mt-1 hidden max-w-md text-xs leading-[1.15rem] text-[#6E5A52] sm:mt-2 sm:block sm:text-base sm:leading-6">
                Thoughtful cakes and gifts for life's sweetest moments.
              </p>

              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] leading-4 text-[#5A4740] sm:mt-5 sm:gap-3 sm:text-sm sm:leading-5">
                {settings.address && (
                  <div className="flex min-h-[3.25rem] items-center gap-2 rounded-2xl border border-[#EFE5DA] bg-gradient-to-br from-[#FDF9F4] to-[#F8F1E9] px-2 py-2 shadow-[0_3px_12px_rgba(48,37,31,0.035)] sm:min-h-[4rem] sm:gap-2.5 sm:px-3.5 sm:py-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#b83a52]/[0.07] text-[#b83a52] sm:h-9 sm:w-9 sm:rounded-xl">
                      <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </span>
                    <span className="line-clamp-2 min-w-0" title={settings.address}>{settings.address}</span>
                  </div>
                )}
                {settings.openingHours && (
                  <div className="flex min-h-[3.25rem] items-center gap-2 rounded-2xl border border-[#EFE5DA] bg-gradient-to-br from-[#FDF9F4] to-[#F8F1E9] px-2 py-2 shadow-[0_3px_12px_rgba(48,37,31,0.035)] sm:min-h-[4rem] sm:gap-2.5 sm:px-3.5 sm:py-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#B83A52]/15 text-[#8B6B42] sm:h-9 sm:w-9 sm:rounded-xl">
                      <Clock3 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </span>
                    <span className="line-clamp-2 min-w-0">{settings.openingHours}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={addToContacts}
                className="mt-2 hidden min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#b83a52] to-[#315542] px-3 py-1.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(36,68,56,0.22)] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:from-[#8E2840] hover:to-[#294B39] hover:shadow-[0_14px_30px_rgba(36,68,56,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] motion-reduce:transition-none motion-reduce:hover:transform-none sm:mt-5 sm:inline-flex sm:min-h-14 sm:w-auto sm:min-w-64 sm:gap-2.5 sm:px-5 sm:py-3.5"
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
            className="mt-2 sm:mt-9"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            <div className="mb-2 flex items-end justify-between px-1 sm:mb-3">
              <div>
                <p className="hidden text-[10px] font-bold uppercase tracking-[0.2em] text-[#8B6B42] sm:block">Stay connected</p>
                <h2 id="official-links-heading" className="font-serif text-lg font-medium text-[#2E1A16] sm:mt-1 sm:text-2xl">Find us here</h2>
              </div>
              <span className="pb-0.5 text-[10px] text-[#6E5A52] sm:pb-1 sm:text-xs">{links.length} official links</span>
            </div>

            {links.length > 0 ? (
              <ul className="grid list-none grid-cols-2 gap-2 p-0 sm:gap-3">
                {links.map((link, index) => {
                  const isTelephone = link.destination.startsWith('tel:');
                  return (
                    <motion.li
                      key={link.id}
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
                        className="group relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#E7DACB] bg-white px-2 py-1 text-center shadow-[0_3px_12px_rgba(48,37,31,0.045)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#B83A52]/70 hover:shadow-[0_10px_24px_rgba(48,37,31,0.09)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] motion-reduce:transition-none motion-reduce:hover:transform-none sm:min-h-[5.5rem] sm:flex-row sm:gap-3.5 sm:rounded-[1.35rem] sm:px-5 sm:py-3.5 sm:text-left"
                      >
                        <BusinessLinkIconView icon={link.icon} size="responsive" />
                        <span className="min-w-0 flex-1">
                          <span className="block line-clamp-2 text-xs font-semibold leading-4 text-[#2E1A16] sm:truncate sm:text-[15px] sm:leading-normal">{link.title}</span>
                          {link.subtitle && <span className="mt-0.5 hidden line-clamp-2 text-xs leading-5 text-[#6E5A52] sm:block">{link.subtitle}</span>}
                        </span>
                        <ArrowUpRight className="absolute right-2 top-2 h-3.5 w-3.5 text-[#9E8A6D] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:transform-none sm:static sm:h-4 sm:w-4 sm:shrink-0" aria-hidden="true" />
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

          <p className="mt-3 hidden text-center text-[10px] font-medium tracking-wide text-[#6E5A52] sm:mt-7 sm:block sm:text-xs">
            Made fresh with care, for life&apos;s sweetest moments
          </p>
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
          style={{ gridTemplateColumns: `repeat(${1 + Number(Boolean(directionsLink)) + Number(Boolean(whatsappLink))}, minmax(0, 1fr))` }}
        >
          {directionsLink && (
            <a
              href={directionsLink.destination}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-semibold text-[#5A4740] transition-colors hover:bg-[#F3E8DC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b83a52] motion-reduce:transition-none"
            >
              <MapPin className="h-4 w-4 text-[#b83a52]" aria-hidden="true" />
              Location
            </a>
          )}
          <button
            type="button"
            onClick={addToContacts}
            aria-label="Add Bakes N Blooms to contacts"
            className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#b83a52] px-1 text-[9px] font-semibold text-white shadow-[0_5px_16px_rgba(36,68,56,0.2)] transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-[#8E2840] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] motion-reduce:transition-none motion-reduce:hover:transform-none"
          >
            <Contact className="h-4 w-4" aria-hidden="true" />
            Save Contact
          </button>
          {whatsappLink && (
            <a
              href={whatsappLink.destination}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-semibold text-[#5A4740] transition-colors hover:bg-[#F3E8DC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b83a52] motion-reduce:transition-none"
            >
              <BusinessLinkIconView icon="whatsapp" size="small" />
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
