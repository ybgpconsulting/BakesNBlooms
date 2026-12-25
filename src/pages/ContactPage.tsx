import React, { useState } from 'react';
import { Clock, ExternalLink, MapPin, Navigation, Phone, Store } from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { useStore } from '../context/StoreContext';
import {
  generateWhatsAppUrl,
  formatIndianMobileNumber,
  normalizeWhatsAppNumber,
  safeExternalUrl,
  WHATSAPP_ORDER_MESSAGE,
} from '../utils/urls';
import { WhatsAppIcon } from '../components/common/WhatsAppIcon';
import { getProductionUrl } from '../utils/seo';

export const ContactPage: React.FC = () => {
  const { settings } = useStore();

  const [inquiryName, setInquiryName] = useState('');
  const [inquiryOccasion, setInquiryOccasion] = useState('Birthday');
  const [inquiryDate, setInquiryDate] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');

  const cleanPhone = settings.phone.replace(/[^0-9+]/g, '') || '+919999101013';
  const cleanWhatsApp = normalizeWhatsAppNumber(settings.whatsappNumber);
  const formattedPhone = formatIndianMobileNumber(settings.phone);
  const formattedWhatsApp = formatIndianMobileNumber(cleanWhatsApp);
  const whatsappUrl = generateWhatsAppUrl(cleanWhatsApp, WHATSAPP_ORDER_MESSAGE);
  const deliveryPartners = [
    { name: 'Zomato', url: settings.zomatoUrl, logo: 'https://cdn.simpleicons.org/zomato/E23744' },
    { name: 'Swiggy', url: settings.swiggyUrl, logo: 'https://cdn.simpleicons.org/swiggy/FC8019' },
    { name: 'Magicpin', url: settings.magicpinUrl, logo: '' },
  ].filter((partner) => partner.url && safeExternalUrl(partner.url));

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = `Hi Bakes N Blooms (Jagat Farm, Greater Noida),

Inquiry Details:
Name: ${inquiryName || 'Customer'}
Occasion: ${inquiryOccasion}
Required Date: ${inquiryDate || 'Today'}
Message / Custom Requirement:
${inquiryMessage || 'I would like to inquire about cake, flower and hamper delivery options.'}

Please let me know availability and pricing.`;

    const url = generateWhatsAppUrl(cleanWhatsApp, text);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.location.href = url;
    }
  };

  const contactSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ContactPage',
        '@id': getProductionUrl('/contact'),
        name: 'Contact Bakes N Blooms',
        url: getProductionUrl('/contact'),
        mainEntity: {
          '@id': `${getProductionUrl('/')}#localbusiness`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: getProductionUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Contact Us', item: getProductionUrl('/contact') },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen text-[#2E1A16] py-12 sm:py-20">
      <SEO
        title="Contact Bakes N Blooms | Jagat Farm, Gamma 1, Greater Noida"
        description={`Visit Bakes N Blooms at ${settings.address}. Call or message the store to ask about flowers, cakes, gift hampers and delivery availability.`}
        imageAlt="Contact Bakes N Blooms Jagat Farm Greater Noida Store and Map"
        schema={contactSchema}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: 'Contact Us' }]} />
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white text-[#2E1A16] border border-[#E7DACB] text-[11px] font-bold uppercase tracking-[0.2em] mb-4 shadow-sm">
            <Store className="w-3.5 h-3.5 text-[#b83a52]" />
            <span>Store Concierge &amp; Visit</span>
          </div>
          <h1 className="font-serif text-[2.6rem] sm:text-[4rem] text-[#2E1A16] leading-[0.92]">
            Visit Bakes N Blooms in Jagat Farm
          </h1>
          <p className="text-sm sm:text-base text-[#6E5A52] mt-3 leading-relaxed">
            Find our shop, view the current catalogue, or contact the team to confirm product availability and delivery details.
          </p>
        </div>

        {/* Quick Action Capsules */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto mb-14">
          <a
            href={`tel:${cleanPhone}`}
            className="btn-editorial-primary flex items-center justify-center gap-2 rounded-xl px-5 py-4 text-xs font-bold tracking-wider"
          >
            <Phone className="w-4 h-4 text-[#B83A52]" />
            <span>Call {formattedPhone || '+91 9999-10-10-13'}</span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-editorial-whatsapp flex items-center justify-center gap-2 rounded-xl px-5 py-4 text-xs font-bold tracking-wider"
          >
            <WhatsAppIcon className="w-4 h-4 text-white" />
            <span>Chat on WhatsApp</span>
          </a>
          <a
            href={safeExternalUrl(settings.mapsUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-white border border-[#E7DACB] px-5 py-4 text-xs font-bold tracking-wider text-[#1F1310] hover:border-[#b83a52] hover:bg-[#F8F1E9] transition-colors"
          >
            <Navigation className="w-4 h-4 text-[#B83A52]" />
            <span>Get Directions</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
          {/* Left Column: Contact Cards */}
          <div className="lg:col-span-5 space-y-5">
            
            {/* Address Card */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E7DACB] shadow-sm space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5 text-[#2E1A16]" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-normal text-[#2E1A16]">Boutique Address</h2>
                  <p className="text-xs sm:text-sm text-[#6E5A52] leading-relaxed mt-1">
                    {settings.address}
                  </p>
                  <p className="text-xs text-[#1F1310] bg-[#EFF4F0] border border-[#D4E0D8] rounded-lg px-2.5 py-1 mt-2.5 inline-block font-medium">
                    📍 Landmark: Nearby Amrit Plaza, Savitri Market, Jagat Farm (Plus Code: FGH2+V9)
                  </p>
                  <p className="text-xs text-[#6E5A52] leading-relaxed mt-2">
                    On Google Maps our shop appears as <span className="font-semibold text-[#1F1310]">FNP Flowers, Bakery &amp; Gifts Hampers — Bakes N Blooms</span>.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <a
                  href={safeExternalUrl(settings.mapsUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-[#F8F1E9] hover:bg-[#E7DACB] text-xs font-bold text-[#2E1A16] border border-[#E7DACB] flex items-center justify-center gap-2 transition-colors"
                >
                  <Navigation className="w-4 h-4 text-[#B83A52]" />
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#6E5A52]" />
                </a>
              </div>
            </div>

            {/* Direct Calling & WhatsApp */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E7DACB] shadow-sm space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-[#2E1A16]" />
                </div>
                <div>
                  <h2 className="font-serif text-base font-normal text-[#2E1A16]">Direct Telephone Concierge</h2>
                  <a href={`tel:${cleanPhone}`} className="text-sm font-bold text-[#2E1A16] hover:underline">
                    {formattedPhone || settings.phone}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-4 border-t border-[#E7DACB]">
                <div className="w-10 h-10 rounded-full bg-[#F8F1E9] text-[#b83a52] border border-[#E7DACB] flex items-center justify-center shrink-0">
                  <WhatsAppIcon className="w-5 h-5 text-[#b83a52]" />
                </div>
                <div>
                  <h2 className="font-serif text-base font-normal text-[#2E1A16]">WhatsApp orders and product questions</h2>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-bold text-[#b83a52] hover:underline"
                  >
                    {formattedWhatsApp || `+91 ${cleanWhatsApp.slice(-10)}`}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-4 border-t border-[#E7DACB]">
                <div className="w-10 h-10 rounded-full bg-[#F8F1E9] text-[#B83A52] border border-[#E7DACB] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-[#B83A52]" />
                </div>
                <div>
                  <h2 className="font-serif text-base font-normal text-[#2E1A16]">Operating Hours</h2>
                  <p className="text-xs text-[#6E5A52]">{settings.openingHours}</p>
                </div>
              </div>
            </div>

            {deliveryPartners.length > 0 && (
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E7DACB] space-y-4 shadow-sm">
                <div>
                  <h2 className="font-serif text-lg font-normal text-[#2E1A16]">Order on Delivery Apps</h2>
                  <p className="text-xs text-[#6E5A52] mt-1">Visit Bakes N Blooms on these current delivery platform listings.</p>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {deliveryPartners.map((partner) => (
                    <a
                      key={partner.name}
                      href={safeExternalUrl(partner.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col sm:flex-row items-center justify-center gap-2 rounded-xl bg-[#F8F1E9] border border-[#E7DACB] px-2 py-3 text-[11px] font-bold text-[#2E1A16] hover:border-[#2E1A16] hover:bg-white transition-colors"
                    >
                      {partner.logo
                        ? <img src={partner.logo} alt="" width={20} height={20} className="w-5 h-5 object-contain" />
                        : <MapPin aria-hidden="true" className="w-5 h-5 text-[#B83A52]" />}
                      <span>{partner.name}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Custom Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#E7DACB] shadow-sm">
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#8E2840]">Product inquiries</span>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#2E1A16] mt-1 mb-2">
                Ask about a product
              </h2>
              <p className="text-xs sm:text-sm text-[#6E5A52] mb-8 leading-relaxed">
                Tell us which product you are interested in. The store can confirm current availability, options and delivery details.
              </p>

              <form onSubmit={handleInquirySubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="contact-your-name" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-[0.14em] mb-2">
                      Your Name *
                    </label>
                    <input id="contact-your-name"
                      type="text"
                      required
                      placeholder="E.g., Priya Sharma"
                      value={inquiryName}
                      onChange={(e) => setInquiryName(e.target.value)}
                      className="w-full px-4 py-3 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] placeholder-[#6E5A52]/60 rounded-xl text-xs sm:text-sm focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-occasion" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-[0.14em] mb-2">
                      Occasion
                    </label>
                    <select id="contact-occasion"
                      value={inquiryOccasion}
                      onChange={(e) => setInquiryOccasion(e.target.value)}
                      className="w-full px-4 py-3 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-xs sm:text-sm focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
                    >
                      <option value="Birthday Celebration">Birthday Celebration</option>
                      <option value="Anniversary">Anniversary</option>
                      <option value="Romantic / Date Night">Romantic / Date Night</option>
                      <option value="Wedding / Engagement">Wedding / Engagement</option>
                      <option value="Corporate / Bulk Order">Corporate / Bulk Order</option>
                      <option value="Get Well Soon / General">Get Well Soon / General</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-event-delivery-date" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-[0.14em] mb-2">
                    Event / Delivery Date
                  </label>
                  <input id="contact-event-delivery-date"
                    type="date"
                    value={inquiryDate}
                    onChange={(e) => setInquiryDate(e.target.value)}
                    className="w-full px-4 py-3 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] rounded-xl text-xs sm:text-sm focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="contact-product-or-question" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-[0.14em] mb-2">
                    Product or question
                  </label>
                  <textarea id="contact-product-or-question"
                    rows={4}
                    required
                    placeholder="Tell us which product you are asking about and what you would like to confirm."
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    className="w-full px-4 py-3 bg-[#F8F1E9] border border-[#E7DACB] text-[#2E1A16] placeholder-[#6E5A52]/60 rounded-xl text-xs sm:text-sm focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-4 px-6 rounded-full btn-editorial-whatsapp font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <WhatsAppIcon className="w-5 h-5 text-white" />
                  <span>Send Inquiry via WhatsApp</span>
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Configured business details */}
        <div className="mt-12 bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-xs text-xs text-[#6E5A52]">
          <h3 className="font-serif text-lg font-bold text-[#2E1A16] mb-3">
            Business contact details
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-[#E7DACB]">
            <div>
              <p className="font-bold text-[#2E1A16] uppercase tracking-wider text-[11px] mb-1">
                Store
              </p>
              <p className="leading-relaxed">
                <strong>{settings.businessName}</strong><br />
                {settings.address}
              </p>
            </div>

            <div>
              <p className="font-bold text-[#2E1A16] uppercase tracking-wider text-[11px] mb-1">
                Contact and opening hours
              </p>
              <p className="leading-relaxed">
                Phone: <a href={`tel:${cleanPhone}`} className="text-[#2E1A16] font-semibold hover:underline">{formattedPhone || settings.phone}</a><br />
                Email: <a href={`mailto:${settings.email}`} className="text-[#2E1A16] font-semibold hover:underline">{settings.email}</a><br />
                Hours: {settings.openingHours}
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
