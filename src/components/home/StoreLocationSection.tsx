import React from 'react';
import { MapPin, Navigation, Phone } from 'lucide-react';
import { PillTag } from '../common/Brand';
import { useStore } from '../../context/StoreContext';
import { useDeliveryAvailability } from '../../context/DeliveryContext';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import {
  formatIndianMobileNumber,
  generateWhatsAppUrl,
  safeExternalUrl,
  WHATSAPP_ORDER_MESSAGE,
} from '../../utils/urls';

export const StoreLocationSection: React.FC = () => {
  const { settings } = useStore();
  const { openDeliveryGate, verifiedLocation } = useDeliveryAvailability();

  const cleanPhone = settings.phone.replace(/[^0-9+]/g, '') || '+919999101013';
  const formattedPhone = formatIndianMobileNumber(settings.phone) || '+91 9999-10-10-13';
  const formattedWhatsApp = formatIndianMobileNumber(settings.whatsappNumber) || '+91 9999-10-10-13';
  const whatsappUrl = generateWhatsAppUrl(settings.whatsappNumber, WHATSAPP_ORDER_MESSAGE);

  const mapsUrl = safeExternalUrl(settings.mapsUrl);
  const rows = [
    { label: 'Address', value: settings.address, note: 'Landmark: near Amrit Plaza · Plus Code FGH2+V9' },
    { label: 'Hours', value: settings.openingHours, note: 'Takeaway and local delivery' },
    { label: 'Call', value: formattedPhone, href: `tel:${cleanPhone}` },
    { label: 'WhatsApp', value: formattedWhatsApp, href: whatsappUrl, external: true },
  ];

  return (
    <section className="relative overflow-hidden bg-[#1F1310] py-14 text-[#FDF9F4] sm:py-24">
      <div className="mx-auto grid max-w-[84rem] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-5">
          <PillTag>Visit the shop</PillTag>
          <h2 className="mt-4 text-[2.9rem] leading-[0.92] !text-[#FDF9F4] sm:text-[4.2rem] lg:text-[5.25rem]">
            Savitri Market,<br /> Jagat Farm.
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#D9C9BE] sm:text-base">
            Open every day from 8 AM. Drop in for same-day bouquets, pick up a cake, or tell us what you need and we’ll have it ready.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            {mapsUrl && (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="bnb-btn bnb-btn--primary pressable">
                <Navigation className="h-4 w-4" aria-hidden="true" />
                Directions
              </a>
            )}
            <button type="button" onClick={openDeliveryGate} className="bnb-btn bnb-btn--ghost-light pressable">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {verifiedLocation?.verified ? 'Delivery confirmed ✓' : 'Check delivery'}
            </button>
          </div>
        </div>

        <dl className="border-t border-[#FDF9F4]/15 lg:col-span-7">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-[#FDF9F4]/15 py-5 sm:grid-cols-[9rem_1fr] sm:py-6">
              <dt className="pt-1 font-mono text-[12px] uppercase tracking-[0.12em] text-[#F2B8BF]">{row.label}</dt>
              <dd>
                {row.href ? (
                  <a
                    href={row.href}
                    {...(row.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="inline-flex items-center gap-2 font-bagel text-lg text-[#FDF9F4] transition-colors hover:text-[#F2B8BF] sm:text-2xl"
                  >
                    {row.label === 'WhatsApp' ? <WhatsAppIcon className="h-5 w-5" color="#25D366" /> : <Phone className="h-5 w-5 text-[#F2B8BF]" aria-hidden="true" />}
                    {row.value}
                  </a>
                ) : (
                  <p className="font-bagel text-lg leading-snug text-[#FDF9F4] sm:text-xl">{row.value}</p>
                )}
                {row.note && <p className="mt-1.5 text-[13px] text-[#B9A79B]">{row.note}</p>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};
