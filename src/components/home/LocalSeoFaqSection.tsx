import React, { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { PillTag } from '../common/Brand';
import { useDeliveryAvailability } from '../../context/DeliveryContext';
import { useStore } from '../../context/StoreContext';
import { getLocalFaqs } from '../../utils/localFaqs';

export const LocalSeoFaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { deliverySettings } = useDeliveryAvailability();
  const { settings } = useStore();
  const faqs = getLocalFaqs(deliverySettings);

  const toggleFaq = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section className="bg-[#F8F1E9] py-14 sm:py-24">
      <div className="mx-auto grid max-w-[84rem] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <PillTag>Good to know</PillTag>
            <h2 className="mt-4 text-[2.9rem] leading-[0.92] text-[#2E1A16] sm:text-[4.2rem] lg:text-[5rem]">
              Questions,<br /> answered.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#6E5A52]">
              Browse the Bakes N Blooms catalogue for fresh flowers, celebration cakes, bouquets and gift hampers. Get in touch with
              the Savitri Market shop to confirm ingredients, changes or delivery timing.
            </p>
            <p className="mt-4 font-mono text-[12px] leading-relaxed text-[#2E1A16]">{settings.address}</p>
            {deliverySettings.enabled && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FBE9EB] px-3.5 py-2 font-mono text-[12px] text-[#8E2840]">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Delivery radius: {deliverySettings.radiusKm} km
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-[#2E1A16]/15 lg:col-span-7">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={faq.question} className="border-b border-[#2E1A16]/15">
                <button
                  type="button"
                  onClick={() => toggleFaq(index)}
                  className="group flex w-full cursor-pointer items-center justify-between gap-5 py-6 text-left"
                  aria-expanded={isOpen}
                >
                  <span className="flex gap-4">
                    <span className="pt-1 font-mono text-[12px] text-[#B83A52]">{String(index + 1).padStart(2, '0')}</span>
                    <span className="font-bagel text-[17px] leading-snug text-[#2E1A16] transition-colors group-hover:text-[#B83A52] sm:text-xl">
                      {faq.question}
                    </span>
                  </span>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all duration-300 ${
                      isOpen ? 'rotate-45 border-[#B83A52] bg-[#B83A52] text-[#FDF9F4]' : 'border-[#E7DACB] text-[#2E1A16]'
                    }`}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
                {isOpen && <div className="pb-6 pl-9 pr-12 text-[15px] leading-relaxed text-[#6E5A52]">{faq.answer}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
