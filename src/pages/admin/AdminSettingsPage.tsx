import React, { useState } from 'react';
import { CheckCircle2, Globe, Phone, Save, Share2, Truck } from 'lucide-react';
import { SEO } from '../../components/common/SEO';
import { BusinessLinksManager } from '../../components/admin/BusinessLinksManager';
import { GoogleRatingCard } from '../../components/admin/GoogleRatingCard';
import { isValidRating } from '../../utils/googleRating';
import { useStore } from '../../context/StoreContext';
import { StoreSettings } from '../../types';
import { safeExternalUrl } from '../../utils/urls';
import { createDefaultBusinessLinks, normalizeBusinessLinkDestination, prepareBusinessLinks } from '../../utils/businessLinks';

function withBusinessLinks(settings: StoreSettings): StoreSettings {
  const links = prepareBusinessLinks(settings.linkCards ?? createDefaultBusinessLinks(settings), settings);
  return {
    ...settings,
    instagramUrl: links.find((link) => link.id === 'instagram')?.destination || settings.instagramUrl,
    linkCards: links,
  };
}

type StoreSettingTextField = {
  [Key in keyof StoreSettings]-?: Exclude<StoreSettings[Key], undefined> extends string ? Key : never
}[keyof StoreSettings];

export const AdminSettingsPage: React.FC = () => {
  const { settings, updateSettings } = useStore();

  const [formData, setFormData] = useState<StoreSettings>(() => withBusinessLinks(settings));
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Re-sync the form when settings (re)load, adjusting state during render instead of in an effect.
  const [syncedSettings, setSyncedSettings] = useState(settings);
  if (syncedSettings !== settings) {
    setSyncedSettings(settings);
    setFormData(withBusinessLinks(settings));
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (!/^[0-9+()\-\s]{10,30}$/.test(formData.phone.trim())) {
      setSaveError('Please enter a valid store phone number.');
      return;
    }
    if (!/^\d{10,15}$/.test(formData.whatsappNumber.replace(/\D/g, ''))) {
      setSaveError('Please enter a valid WhatsApp number with country code.');
      return;
    }
    if (!safeExternalUrl(formData.mapsUrl)) {
      setSaveError('Please enter a valid Google Maps URL.');
      return;
    }
    if ([formData.instagramUrl, formData.twitterUrl, formData.zomatoUrl, formData.swiggyUrl, formData.magicpinUrl].some((url) => url && !safeExternalUrl(url))) {
      setSaveError('All external links must use http or https URLs.');
      return;
    }
    if ((formData.linkCards || []).some((link) => (
      link.destination && !normalizeBusinessLinkDestination(link.icon, link.destination)
    ))) {
      setSaveError('Every configured business-card destination must be a valid web URL or phone number.');
      return;
    }
    if ((formData.googleRating !== undefined || formData.googleReviewCount !== undefined) && !isValidRating(formData.googleRating, formData.googleReviewCount)) {
      setSaveError('Enter both a Google rating from 1.0 to 5.0 and the number of reviews, or leave both empty.');
      return;
    }
    try {
      await updateSettings(withBusinessLinks(formData));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setSaveError('Could not save store settings. Please try again.');
    }
  };

  const handleChange = (field: StoreSettingTextField, value: string) => {
    setFormData((prev) => {
      const links = prev.linkCards ?? createDefaultBusinessLinks(prev);
      const linkedDestinationByField: Partial<Record<StoreSettingTextField, { id: string[]; destination: string }>> = {
        mapsUrl: { id: ['directions'], destination: safeExternalUrl(value) },
        whatsappNumber: {
          id: ['whatsapp'],
          destination: /^\d{10,15}$/.test(value.replace(/\D/g, ''))
            ? `https://wa.me/${value.replace(/\D/g, '')}?text=${encodeURIComponent('Hi Bakes N Blooms! I would like to place an order.')}`
            : '',
        },
        phone: {
          id: ['call'],
          destination: /^\+?\d{10,15}$/.test(value.replace(/[^\d+]/g, ''))
            ? `tel:${value.replace(/[^\d+]/g, '')}`
            : '',
        },
        instagramUrl: { id: ['instagram'], destination: safeExternalUrl(value) },
        zomatoUrl: { id: ['zomato'], destination: safeExternalUrl(value) },
        swiggyUrl: { id: ['swiggy'], destination: safeExternalUrl(value) },
        magicpinUrl: { id: ['magicpin'], destination: safeExternalUrl(value) },
      };
      const linkedDestination = linkedDestinationByField[field];
      return {
        ...prev,
        [field]: value,
        ...(linkedDestination && {
          linkCards: links.map((link) => linkedDestination.id.includes(link.id)
            ? { ...link, destination: linkedDestination.destination }
            : link),
        }),
      };
    });
  };

  return (
    <div className="space-y-6 text-[#2E1A16]">
      <SEO title="Store Settings | Bakes N Blooms Admin" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 sm:p-8 rounded-3xl border border-[#E7DACB] shadow-sm">
        <div>
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#B83A52]">Store Identity &amp; Channel Hub</span>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2E1A16] mt-1">
            Store &amp; Contact Settings
          </h1>
          <p className="text-xs text-[#6E5A52] mt-1">
            Update phone numbers, WhatsApp order destination, store address, and SEO metadata.
          </p>
        </div>

        <button
          onClick={handleSubmit}
          className="btn-editorial-primary inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-xs font-bold tracking-wider shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          <Save className="w-4 h-4 text-[#B83A52]" />
          <span>Save Store Settings</span>
        </button>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Store settings successfully updated!</span>
        </div>
      )}
      {saveError && <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold animate-in fade-in">{saveError}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Store Details & WhatsApp */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#E7DACB]">
            <Phone className="w-5 h-5 text-[#B83A52]" />
            <h2 className="font-serif text-lg font-normal text-[#2E1A16]">
              Store Identity &amp; WhatsApp Order Destination
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-settings-business-name" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Business Name *
              </label>
              <input id="admin-settings-business-name"
                type="text"
                required
                value={formData.businessName}
                onChange={(e) => handleChange('businessName', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] font-bold focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="admin-settings-store-phone-number" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Store Phone Number *
              </label>
              <input id="admin-settings-store-phone-number"
                type="text"
                required
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-settings-whatsapp-order-number-with" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                WhatsApp Order Number (with Country Code) *
              </label>
              <input id="admin-settings-whatsapp-order-number-with"
                type="text"
                required
                placeholder="919999101013"
                value={formData.whatsappNumber}
                onChange={(e) => handleChange('whatsappNumber', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#b83a52]/30 rounded-xl text-xs sm:text-sm font-bold text-[#b83a52] focus:border-[#b83a52] focus:bg-white focus:outline-none transition-colors"
              />
              <p className="text-[11px] text-[#6E5A52] mt-1">
                Customer clicks &ldquo;Order on WhatsApp&rdquo; will direct straight to this concierge number.
              </p>
            </div>

            <div>
              <label htmlFor="admin-settings-store-contact-email" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Store Contact Email
              </label>
              <input id="admin-settings-store-contact-email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-settings-store-physical-address" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
              Store Physical Address *
            </label>
            <textarea id="admin-settings-store-physical-address"
              rows={2}
              required
              value={formData.address}
              onChange={(e) => handleChange('address', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-settings-opening-hours" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Opening Hours
              </label>
              <input id="admin-settings-opening-hours"
                type="text"
                value={formData.openingHours}
                onChange={(e) => handleChange('openingHours', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="admin-settings-google-maps-navigation-url" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
                Google Maps Navigation URL
              </label>
              <input id="admin-settings-google-maps-navigation-url"
                type="url"
                value={formData.mapsUrl}
                onChange={(e) => handleChange('mapsUrl', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Social Media Links */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#E7DACB]">
            <Share2 className="w-5 h-5 text-[#B83A52]" />
            <h2 className="font-serif text-lg font-normal text-[#2E1A16]">
              Social Media Channels
            </h2>
          </div>
          <p className="text-xs text-[#6E5A52]">
            Instagram uses the Bakes N Blooms profile; X appears when a valid URL is added here.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-settings-instagram-profile-link" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1">
                Instagram Profile Link
              </label>
              <input id="admin-settings-instagram-profile-link"
                type="url"
                value={formData.instagramUrl || ''}
                onChange={(e) => handleChange('instagramUrl', e.target.value)}
                placeholder="https://instagram.com/bakesnblooms"
                className="w-full px-3.5 py-2 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs text-[#2E1A16] focus:outline-none focus:border-[#2E1A16]"
              />
            </div>

            <div>
              <label htmlFor="admin-settings-twitter-x-profile-link" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1">
                Twitter / X Profile Link
              </label>
              <input id="admin-settings-twitter-x-profile-link"
                type="url"
                value={formData.twitterUrl || ''}
                onChange={(e) => handleChange('twitterUrl', e.target.value)}
                placeholder="https://x.com/bakesnblooms"
                className="w-full px-3.5 py-2 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs text-[#2E1A16] focus:outline-none focus:border-[#2E1A16]"
              />
            </div>
          </div>
        </div>

        {/* Delivery Partner Links */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#E7DACB]">
            <Truck className="w-5 h-5 text-[#B83A52]" />
            <h2 className="font-serif text-lg font-normal text-[#2E1A16]">
              Delivery Partner Links
            </h2>
          </div>
          <p className="text-xs text-[#6E5A52]">
            Add your verified restaurant or cloud storefront URLs. Empty fields stay hidden on the website.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {([
              ['zomatoUrl', 'Zomato URL', 'https://www.zomato.com/...'],
              ['swiggyUrl', 'Swiggy URL', 'https://www.swiggy.com/...'],
              ['magicpinUrl', 'Magicpin URL', 'https://magicpin.in/...'],
            ] as const).map(([field, label, placeholder]) => (
              <div key={field}>
                <label className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1">
                  {label}
                </label>
                <input
                  type="url"
                  value={formData[field] || ''}
                  onChange={(e) => handleChange(field, e.target.value)}
                  placeholder={placeholder}
                  className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs text-[#2E1A16] focus:border-[#2E1A16] focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        <BusinessLinksManager
          links={formData.linkCards || []}
          onChange={(linkCards) => setFormData((prev) => ({ ...prev, linkCards }))}
        />

        {/* SEO & Meta Tags */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#E7DACB]">
            <Globe className="w-5 h-5 text-[#B83A52]" />
            <h2 className="font-serif text-lg font-normal text-[#2E1A16]">
              Search Engine Optimization (SEO) &amp; Meta Tags
            </h2>
          </div>

          <div>
            <label htmlFor="admin-settings-website-meta-title-browser" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
              Website Meta Title (Browser Tab &amp; Google Search)
            </label>
            <input id="admin-settings-website-meta-title-browser"
              type="text"
              value={formData.websiteTitle}
              onChange={(e) => handleChange('websiteTitle', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="admin-settings-meta-description-search-snippet" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
              Meta Description (Search Snippet)
            </label>
            <textarea id="admin-settings-meta-description-search-snippet"
              rows={2}
              value={formData.metaDescription}
              onChange={(e) => handleChange('metaDescription', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="admin-settings-global-header-banner-announcement" className="block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5">
              Global Header Banner Announcement
            </label>
            <input id="admin-settings-global-header-banner-announcement"
              type="text"
              value={formData.bannerAnnouncement}
              onChange={(e) => handleChange('bannerAnnouncement', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors"
            />
          </div>
        </div>

        <GoogleRatingCard settings={formData} onChange={(values) => setFormData((prev) => ({ ...prev, ...values }))} />

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            className="btn-editorial-primary px-8 py-3.5 rounded-full text-xs font-bold tracking-wider shadow-sm cursor-pointer"
          >
            Save Store Settings
          </button>
        </div>
      </form>
    </div>
  );
};
