import React, { useState } from 'react';
import { ExternalLink, Plus, QrCode, Trash2 } from 'lucide-react';
import { BusinessLinkIconView } from '../common/BusinessLinkIcon';
import { BUSINESS_LINK_ICON_OPTIONS, normalizeBusinessLinkDestination } from '../../utils/businessLinks';
import { getProductionUrl } from '../../utils/seo';
import type { BusinessLink } from '../../types';

interface BusinessLinksManagerProps {
  links: BusinessLink[];
  onChange: (links: BusinessLink[]) => void;
}

function createLinkId(): string {
  const randomPart = globalThis.crypto?.randomUUID?.().replace(/-/g, '').slice(0, 12)
    || Math.random().toString(36).slice(2, 14);
  return `custom-${Date.now().toString(36)}-${randomPart}`;
}

function getPermanentQrUrl(): string {
  const endpoint = new URL('https://api.qrserver.com/v1/create-qr-code/');
  endpoint.searchParams.set('size', '280x280');
  endpoint.searchParams.set('format', 'svg');
  endpoint.searchParams.set('margin', '8');
  endpoint.searchParams.set('data', getProductionUrl('/links'));
  return endpoint.href;
}

export const BusinessLinksManager: React.FC<BusinessLinksManagerProps> = ({ links, onChange }) => {
  const [qrUnavailable, setQrUnavailable] = useState(false);
  const sortedLinks = [...links].sort((left, right) => left.order - right.order || left.title.localeCompare(right.title));
  const qrUrl = getPermanentQrUrl();
  const qrTarget = getProductionUrl('/links');

  const updateLink = (id: string, values: Partial<BusinessLink>) => {
    onChange(links.map((link) => link.id === id ? { ...link, ...values } : link));
  };

  const addCustomLink = () => {
    onChange([
      ...links,
      {
        id: createLinkId(),
        title: 'New link',
        subtitle: '',
        destination: '',
        icon: 'link',
        visible: false,
        order: Math.max(0, ...links.map((link) => link.order)) + 10,
      },
    ]);
  };

  const removeLink = (id: string) => {
    onChange(links.filter((link) => link.id !== id));
  };

  return (
    <section className="space-y-5 rounded-3xl border border-[#E7DACB] bg-white p-5 shadow-sm sm:p-7" aria-labelledby="business-links-heading">
      <div className="flex flex-col gap-3 border-b border-[#E7DACB] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="business-links-heading" className="font-serif text-xl text-[#2E1A16]">Digital Business Card</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#6E5A52]">
            Choose which destinations appear, select their official logo or icon, and set their order. Empty or invalid destinations are never published.
          </p>
        </div>
        <button
          type="button"
          onClick={addCustomLink}
          disabled={links.length >= 32}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[#b83a52]/20 bg-[#F3F6F1] px-4 text-sm font-semibold text-[#b83a52] transition-colors hover:bg-[#E9F0E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add custom link
        </button>
      </div>

      <div className="space-y-4">
        {sortedLinks.map((link) => {
          const safeDestination = normalizeBusinessLinkDestination(link.icon, link.destination);
          const isCustom = link.id.startsWith('custom-');
          return (
            <fieldset key={link.id} className="min-w-0 rounded-2xl border border-[#E7DACB] bg-[#FDF9F4] p-4 sm:p-5">
              <legend className="sr-only">{link.title || 'Business link'}</legend>
              <div className="flex items-start gap-3">
                <BusinessLinkIconView icon={link.icon} size="small" />
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-[#5A4740]">
                    Link title
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={link.title}
                      onChange={(event) => updateLink(link.id, { title: event.target.value })}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[#DDCBBB] bg-white px-3 text-sm text-[#2E1A16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#5A4740]">
                    Short description
                    <input
                      type="text"
                      maxLength={160}
                      value={link.subtitle}
                      onChange={(event) => updateLink(link.id, { subtitle: event.target.value })}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[#DDCBBB] bg-white px-3 text-sm text-[#2E1A16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#5A4740]">
                    Destination URL
                    <input
                      type={link.icon === 'phone' ? 'tel' : 'url'}
                      maxLength={2048}
                      value={link.destination}
                      onChange={(event) => updateLink(link.id, { destination: event.target.value })}
                      placeholder={link.icon === 'phone' ? 'tel:+919999101013' : 'https://...'}
                      aria-describedby={`link-destination-help-${link.id}`}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[#DDCBBB] bg-white px-3 text-sm text-[#2E1A16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52]"
                    />
                    <span id={`link-destination-help-${link.id}`} className="mt-1 block font-normal text-[#6E5A52]">
                      {link.destination && !safeDestination
                        ? link.icon === 'phone'
                          ? 'Enter a valid telephone destination, such as tel:+919999101013.'
                          : 'Enter a valid http or https URL.'
                        : 'Use the actual public destination; no example URLs are published.'}
                    </span>
                  </label>
                  <label className="text-xs font-semibold text-[#5A4740]">
                    Official logo / icon
                    <select
                      value={link.icon}
                      onChange={(event) => updateLink(link.id, { icon: event.target.value as BusinessLink['icon'] })}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[#DDCBBB] bg-white px-3 text-sm text-[#2E1A16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52]"
                    >
                      {BUSINESS_LINK_ICON_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[#5A4740]">
                    Display order
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step={1}
                      value={link.order}
                      onChange={(event) => updateLink(link.id, { order: Math.max(0, Math.trunc(Number(event.target.value) || 0)) })}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[#DDCBBB] bg-white px-3 text-sm text-[#2E1A16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52]"
                    />
                  </label>
                  <div className="flex min-h-11 items-center justify-between gap-3 self-end">
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-[#2E1A16]">
                      <input
                        type="checkbox"
                        checked={link.visible}
                        onChange={(event) => updateLink(link.id, { visible: event.target.checked })}
                        className="h-5 w-5 accent-[#b83a52]"
                      />
                      Show on public page
                    </label>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => removeLink(link.id)}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#8A3939] transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A3939] motion-reduce:transition-none"
                        aria-label={`Remove ${link.title || 'custom link'}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="grid gap-5 rounded-2xl border border-[#E7DACB] bg-[#F8F5ED] p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
        <div>
          <div className="flex items-center gap-2 font-serif text-lg text-[#2E1A16]">
            <QrCode className="h-5 w-5 text-[#b83a52]" aria-hidden="true" />
            Permanent links-page QR
          </div>
          <p className="mt-1 text-sm leading-6 text-[#6E5A52]">
            This code always opens <span className="break-all font-medium text-[#2E1A16]">{qrTarget}</span>. Reordering or editing link cards does not change it.
          </p>
          <a
            href={qrUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#b83a52] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#8E2840] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83a52] motion-reduce:transition-none"
          >
            Open printable QR
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <p className="mt-2 text-xs text-[#6E5A52]">QR preview is provided by QRServer and encodes only the public links-page URL.</p>
        </div>
        {!qrUnavailable && (
          <img
            src={qrUrl}
            alt={`QR code for ${qrTarget}`}
            width={180}
            height={180}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setQrUnavailable(true)}
            className="mx-auto aspect-square w-40 rounded-xl bg-white p-2 sm:w-44"
          />
        )}
        {qrUnavailable && <p role="status" className="text-sm text-[#6E5A52]">QR preview is unavailable. Use “Open printable QR” to try again.</p>}
      </div>
    </section>
  );
};
