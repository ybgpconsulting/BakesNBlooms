import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, Truck, RotateCcw } from 'lucide-react';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { SEO } from '../components/common/SEO';
import { getProductionUrl } from '../utils/seo';

export type PolicyKey = 'privacy' | 'terms' | 'shipping' | 'returns';

interface LegalPageProps {
  page: PolicyKey;
}

const policyContent: Record<
  PolicyKey,
  {
    title: string;
    description: string;
    intro: string;
    icon: typeof ShieldCheck;
    sections: Array<{ heading: string; body: string[]; links?: Array<{ label: string; to: string }> }>;
  }
> = {
  privacy: {
    title: 'Privacy Policy',
    description: 'How Bakes N Blooms collects, uses, secures, retains, and honors customer data rights in Jagat Farm, Greater Noida.',
    icon: ShieldCheck,
    intro:
      'This Privacy Policy explains the information handled through the Bakes N Blooms website and related customer interactions, how it is used, and the controls currently available.',
    sections: [
      {
        heading: '1. Information We Collect',
        body: [
          'The cart stores selected products, quantities, options, and any custom cake or card message in your browser. The cart page creates a WhatsApp draft with those cart details and the item subtotal; it does not ask for or include your name, phone number, or delivery address.',
          'When you tap “Continue to WhatsApp”, the website records a checkout entry with an order reference, the products, sizes, flavours, quantities, catalogue prices, subtotal and, if you checked delivery by pincode, that pincode. It does not record your name, phone number, address, or any cake or card message.',
          'If you choose to send your contact or delivery details directly to the store through WhatsApp or another channel, those details are handled through that channel and the store’s separate systems.',
          'To verify doorstep delivery eligibility without requiring intrusive location tracking, our map checker calculates distance against our Jagat Farm, Gamma 1, Greater Noida studio solely for delivery feasibility verification.',
          'Technical browser session data (such as temporary cart selections and cookie preferences) are kept locally in your browser storage.',
        ],
      },
      {
        heading: '2. How We Use Your Information',
        body: [
          'Order Fulfillment: The cart prepares a WhatsApp draft with selected products and options. You choose whether to send it; the store then confirms availability, delivery options, charges, and timing directly with you before accepting an order.',
          'Transactional Communications: The store may use details you choose to provide directly through WhatsApp, phone, or another channel for order coordination and updates.',
          'Customer Support & Bespoke Coordination: To assist with custom tier-cake requests, midnight delivery slots, and post-delivery inquiries.',
        ],
      },
      {
        heading: '3. Customer Data Access & Deletion Requests',
        body: [
          'You have the legal right to request access to the personal records we hold about you, request corrections to inaccurate details, or request permanent deletion (Right to be Forgotten).',
          'You can submit a self-service privacy request through our dedicated Data Request portal.',
          'This website records submitted requests for review. Identity verification and fulfillment may require manual follow-up with the store. Submitting a request does not mean the requested action has been completed.',
        ],
        links: [{ label: 'Submit Customer Data Access or Deletion Request →', to: '/data-request' }],
      },
      {
        heading: '4. Data Retention Limits & Storage Periods',
        body: [
          'We do not retain personal customer information longer than strictly necessary for business and statutory legal compliance.',
          'This website keeps checkout entries (order reference, items, quantities, prices, subtotal, optional pincode and order status) so the store can match a WhatsApp conversation to the cart that was sent. These entries contain no name, phone number, address or cake message, and are kept for order follow-up and the store’s business records. The website does not keep payment or invoice records. You may choose to share personal or delivery details directly in that WhatsApp conversation; records in WhatsApp or other external systems are subject to those systems and applicable legal obligations.',
          'Cart items remain in browser local storage until the cart is changed or browser storage is cleared. Verified delivery location is kept in session storage.',
          'The website does not currently apply an automatic deletion schedule to consent or unsubscribe records. Unsubscribe records may be retained to honor your preferences. Contact the store through the Contact page to request a review of a record.',
        ],
      },
      {
        heading: '5. Security of Customer Information',
        body: [
          'We use technical safeguards to help protect information from unauthorized access, alteration, or disclosure; no internet service can guarantee absolute security.',
          'HTTPS is enabled for the public storefront. TLS versions and origin-encryption settings depend on the Cloudflare configuration and should be verified before making more specific claims.',
          'This website does not collect credit-card or UPI PIN credentials. Any payment arranged outside this website is subject to the selected provider\'s security controls.',
          'Administrator routes require password-based authentication and rate limiting. Access to order records outside this website depends on the separate systems used.',
        ],
      },
      {
        heading: '6. Marketing Messages & Easy Unsubscribe',
        body: [
          'The cart checkout does not request marketing consent. Sending a cart enquiry through WhatsApp does not itself opt you in to promotional messages.',
          'The unsubscribe form records a request but does not update independent email or messaging systems. For WhatsApp promotions, reply "STOP" directly to the sender as well.',
        ],
        links: [{ label: 'Manage Marketing Unsubscribe Preferences →', to: '/unsubscribe' }],
      },
      {
        heading: '7. Cookies & Local Browser Storage',
        body: [
          'Cart items and consent choices are stored in browser local storage. Verified delivery location is kept in session storage.',
          'Google Analytics and Microsoft Clarity are loaded only after you choose Accept Analytics (Google Analytics may be delivered through Google Tag Manager) and an analytics-enabled preference is applied. Until then, analytics storage is denied and neither tag is requested. Google and Microsoft may process browser, technical, and website interaction data after loading under their own privacy terms.',
          'This website does not request advertising consent; advertising storage, user data, and personalization remain denied even when analytics is accepted. Choosing Essential Only or later disabling analytics keeps analytics storage denied, stops page-view tracking (the page reloads if needed), tells Clarity that analytics consent was withdrawn, and removes accessible Google Analytics and Clarity cookies. Advertising cookies accessible to this site are also removed. Use Cookie Preferences in the footer to change your choice.',
        ],
      },
      {
        heading: '8. Privacy Request Contact',
        body: [
          'Use the Customer Data Request form to submit an access, correction, or deletion request. For questions about a submitted request, use the contact details on the Contact page.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    description: 'Terms governing use of the Bakes N Blooms website and the information shown for listed products.',
    icon: FileText,
    intro:
      'These Terms of Service govern your use of the Bakes N Blooms website and orders confirmed by the store.',
    sections: [
      {
        heading: '1. Product Prices and Order Total',
        body: [
          'Product prices are displayed in Indian Rupees (INR) as listed in the current catalogue.',
          'Before confirming an order, contact the store to confirm the final amount and any applicable charges.',
        ],
      },
      {
        heading: '2. Delivery Availability and Charges',
        body: [
          'You can send your cart to the store on WhatsApp without entering or verifying a delivery address on this website. The store must confirm delivery availability, the final address, any applicable charge, and requested timing before accepting an order.',
        ],
      },
      {
        heading: '3. Order Cancellation, Returns & Refunds',
        body: [
          'Our products are prepared on demand. Once an order is placed, it cannot be cancelled, returned, or refunded.',
        ],
        links: [{ label: 'Read Complete Cancellation & Refund Policy →', to: '/returns-policy' }],
      },
      {
        heading: '4. WhatsApp Order Requests',
        body: [
          'The cart page opens a WhatsApp draft containing the selected items, options, quantities, and item subtotal. The website records an order reference and the cart contents (no customer or delivery details) when you open the draft. It does not record separate terms acceptance. Opening or sending a draft is an enquiry, not confirmation that the store has accepted an order.',
        ],
      },
      {
        heading: '5. Customer Reviews',
        body: [
          'The website links to the configured public Maps profile for current customer feedback. First-party order verification and review publication are not currently implemented.',
        ],
      },
      {
        heading: '6. Product Descriptions and Photographs',
        body: [
          'Product pages show the descriptions, photographs, prices, sizes, and options currently provided in the catalogue. Contact the store to confirm details for a specific item before ordering.',
        ],
      },
      {
        heading: '7. Ingredients and Allergens',
        body: [
          'The online catalogue does not provide a complete ingredient and allergen list for every product. Contact the store to confirm ingredients and suitability for your dietary needs before ordering.',
        ],
      },
      {
        heading: '8. Governing Law & Jurisdiction',
        body: [
          'These terms and all order transactions shall be governed by and construed in accordance with the laws of India.',
          'Any disputes arising hereunder shall be subject to the exclusive jurisdiction of the competent courts in Gautam Buddha Nagar (Noida), Uttar Pradesh, India.',
        ],
      },
    ],
  },
  shipping: {
    title: 'Shipping & Delivery Policy',
    description: 'Check the configured delivery area, address verification, and how Bakes N Blooms confirms applicable charges and delivery timing.',
    icon: Truck,
    intro:
      'Delivery may be available within the configured service radius of our Jagat Farm, Gamma 1, Greater Noida store. The exact address, product availability, applicable delivery charge, and requested timing are confirmed with the store before an order is accepted.',
    sections: [
      {
        heading: '1. Service Area & Address Verification',
        body: [
          'The configured service radius is 25 km from our store at Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Jagat Farm, Gamma 1, Greater Noida 201310.',
          'Delivery eligibility is checked for the exact address. A location inside the radius is not by itself a confirmed delivery booking; the store must confirm the product and address.',
        ],
      },
      {
        heading: '2. Delivery Charges',
        body: [
          'Any applicable delivery charge is confirmed for the verified address before the order is accepted. Ask the store to confirm the amount for your order.',
        ],
      },
      {
        heading: '3. Delivery Timing',
        body: [
          'Delivery timing depends on the product, availability, address, and store confirmation. Contact the store with your preferred timing before placing an order; a request is not a confirmed slot.',
        ],
      },
    ],
  },
  returns: {
    title: 'Cancellation, Returns & Refund Policy',
    description: 'Cancellation, return, and refund policy for products prepared on demand at Bakes N Blooms.',
    icon: RotateCcw,
    intro: 'Please review the order cancellation, return, and refund terms for products prepared on demand.',
    sections: [
      {
        heading: '1. Orders Prepared on Demand',
        body: [
          'Our products are prepared on demand.',
          'Once an order is placed, it cannot be cancelled, returned, or refunded.',
        ],
      },
      {
        heading: '2. Questions',
        body: [
          'For questions about an order, contact us at +91 99991 01013 or email hello@bakesnblooms.in.',
        ],
      },
    ],
  },
};

const canonicalMap: Record<PolicyKey, string> = {
  privacy: '/privacy-policy',
  terms: '/terms-and-conditions',
  shipping: '/shipping-and-delivery',
  returns: '/returns-policy',
};

export const LegalPage: React.FC<LegalPageProps> = ({ page }) => {
  const content = policyContent[page];
  const Icon = content.icon;

  const legalSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': getProductionUrl(canonicalMap[page]),
        name: `${content.title} | Bakes N Blooms Jagat Farm, Greater Noida`,
        description: content.description,
        url: getProductionUrl(canonicalMap[page]),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: getProductionUrl('/') },
          { '@type': 'ListItem', position: 2, name: content.title, item: getProductionUrl(canonicalMap[page]) },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen text-[#2E1A16] py-12 sm:py-20">
      <SEO
        title={`${content.title} | Bakes N Blooms Jagat Farm, Greater Noida`}
        description={content.description}
        canonical={canonicalMap[page]}
        schema={legalSchema}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: content.title }]} />

        <div className="bg-white rounded-3xl border border-[#E7DACB] shadow-xs p-6 sm:p-12">
          {/* Header */}
          <div className="mb-10 pb-8 border-b border-[#E7DACB]">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8F1E9] text-[#2E1A16] border border-[#E7DACB] text-[11px] font-bold uppercase tracking-[0.2em] mb-4">
              <Icon className="w-3.5 h-3.5 text-[#B83A52]" />
              <span>Bakes N Blooms Official Store Policy</span>
            </div>
            <h1 className="font-serif text-[2.6rem] sm:text-[4rem] text-[#2E1A16] leading-[0.92]">
              {content.title}
            </h1>
            <p className="text-sm sm:text-base text-[#6E5A52] mt-3 max-w-2xl leading-relaxed">
              {content.intro}
            </p>
          </div>

          {/* Quick Policy Navigation Tabs */}
          <div className="flex flex-wrap gap-2 pb-8 mb-10 border-b border-[#F8F1E9]">
            {[
              { id: 'privacy', label: 'Privacy Policy', path: '/privacy-policy' },
              { id: 'terms', label: 'Terms of Service', path: '/terms-and-conditions' },
              { id: 'returns', label: 'Refund & Cancellation', path: '/returns-policy' },
              { id: 'shipping', label: 'Shipping & Delivery', path: '/shipping-and-delivery' },
            ].map((tab) => (
              <Link
                key={tab.id}
                to={tab.path}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                  page === tab.id
                    ? 'bg-[#8E2840] text-white shadow-xs'
                    : 'bg-[#F8F1E9] text-[#6E5A52] border border-[#E7DACB] hover:border-[#8E2840] hover:text-[#8E2840]'
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>

          {/* Policy Sections */}
          <div className="space-y-10">
            {content.sections.map((section) => (
              <section key={section.heading} className="space-y-3.5">
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#2E1A16] flex items-center gap-2">
                  <span>{section.heading}</span>
                </h2>
                <div className="space-y-3 text-sm sm:text-base text-[#6E5A52] leading-relaxed">
                  {section.body.map((paragraph, pIdx) => (
                    <p key={pIdx}>{paragraph}</p>
                  ))}
                </div>
                {section.links && (
                  <div className="pt-2 flex flex-wrap gap-3">
                    {section.links.map((link) => (
                      <Link
                        key={link.to}
                        to={link.to}
                        className="inline-flex items-center text-xs font-semibold text-[#b83a52] bg-[#F8F1E9] border border-[#E7DACB] px-3.5 py-1.5 rounded-full hover:border-[#b83a52] transition-colors"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Footer Contact Reminder */}
          <div className="mt-12 pt-8 border-t border-[#E7DACB] text-xs sm:text-sm text-[#6E5A52] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p>
                Have questions regarding our terms or policies? Message our concierge on WhatsApp or call{' '}
                <a href="tel:+919999101013" className="text-[#8E2840] font-bold hover:underline">
                  +91 99991 01013
                </a>
                .
              </p>
            </div>
            <div className="shrink-0">
              <span className="text-[11px] font-mono text-[#6E5A52] bg-[#F8F1E9] px-3 py-1 rounded-md border border-[#E7DACB]">
                Version 2026.1 • Updated March 2026
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
