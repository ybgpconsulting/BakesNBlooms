import type { BusinessLink, BusinessLinkIcon, StoreSettings } from '../types';
import { getProductionUrl, PRODUCTION_ORIGIN } from './seo';
import { generateWhatsAppUrl } from './urls';

export const GOOGLE_REVIEWS_URL = 'https://maps.app.goo.gl/bao4pPkAYnGTcpzg6';
export const INSTAGRAM_PROFILE_URL = '';

export const BUSINESS_LINK_ICON_OPTIONS: Array<{ value: BusinessLinkIcon; label: string }> = [
  { value: 'google', label: 'Google' },
  { value: 'googlemaps', label: 'Google Maps' },
  { value: 'zomato', label: 'Zomato' },
  { value: 'swiggy', label: 'Swiggy' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'magicpin', label: 'Magicpin' },
  { value: 'phone', label: 'Phone' },
  { value: 'map', label: 'Map pin' },
  { value: 'website', label: 'Website' },
  { value: 'link', label: 'Link' },
];

function safeWebDestination(value: string | undefined): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

export function normalizeBusinessLinkDestination(
  icon: BusinessLinkIcon,
  destination: string | undefined
): string {
  const value = destination?.trim() || '';
  if (icon === 'phone') {
    return /^tel:\+?\d{10,15}$/.test(value) ? value : '';
  }
  return safeWebDestination(value);
}

export function createDefaultBusinessLinks(
  settings: StoreSettings,
  websiteDestination = getProductionUrl('/')
): BusinessLink[] {
  const mapsUrl = safeWebDestination(settings.mapsUrl);
  const instagramUrl = safeWebDestination(settings.instagramUrl) || INSTAGRAM_PROFILE_URL;
  const zomatoUrl = safeWebDestination(settings.zomatoUrl);
  const swiggyUrl = safeWebDestination(settings.swiggyUrl);
  const magicpinUrl = safeWebDestination(settings.magicpinUrl);
  const whatsappNumber = settings.whatsappNumber?.replace(/\D/g, '') || '';
  const phoneNumber = settings.phone?.replace(/[^\d+]/g, '') || '';
  const whatsappUrl = /^\d{10,15}$/.test(whatsappNumber)
    ? generateWhatsAppUrl(whatsappNumber, 'Hi Bakes N Blooms! I would like to place an order.')
    : '';
  const phoneUrl = /^\+?\d{10,15}$/.test(phoneNumber) ? `tel:${phoneNumber}` : '';

  return [
    { id: 'google-reviews', title: 'Google Reviews', subtitle: 'Share a little love on Google', destination: GOOGLE_REVIEWS_URL, icon: 'google', visible: true, order: 10 },
    { id: 'directions', title: 'Get Directions', subtitle: 'Find us on Google Maps', destination: mapsUrl, icon: 'googlemaps', visible: Boolean(mapsUrl), order: 20 },
    { id: 'zomato', title: 'Order on Zomato', subtitle: 'Find us on Zomato', destination: zomatoUrl, icon: 'zomato', visible: Boolean(zomatoUrl), order: 30 },
    { id: 'swiggy', title: 'Order on Swiggy', subtitle: 'Find us on Swiggy', destination: swiggyUrl, icon: 'swiggy', visible: Boolean(swiggyUrl), order: 40 },
    { id: 'whatsapp', title: 'WhatsApp', subtitle: 'Chat with our team about an order', destination: whatsappUrl, icon: 'whatsapp', visible: Boolean(whatsappUrl), order: 50 },
    { id: 'call', title: 'Call Us', subtitle: 'Speak with our store team', destination: phoneUrl, icon: 'phone', visible: Boolean(phoneUrl), order: 60 },
    { id: 'instagram', title: 'Instagram', subtitle: 'See our latest cakes and celebrations', destination: instagramUrl, icon: 'instagram', visible: Boolean(instagramUrl), order: 70 },
    { id: 'magicpin', title: 'Magicpin', subtitle: 'Order from our Magicpin storefront', destination: magicpinUrl, icon: 'magicpin', visible: Boolean(magicpinUrl), order: 90 },
    { id: 'website', title: 'Official Website', subtitle: 'Browse our catalogue and store details', destination: websiteDestination, icon: 'website', visible: true, order: 100 },
  ];
}

export function prepareBusinessLinks(
  links: BusinessLink[],
  settings: StoreSettings,
  websiteDestination = getProductionUrl('/')
): BusinessLink[] {
  const result = links.filter((link) => link.id !== 'facebook' && link.icon !== 'facebook');
  const defaults = createDefaultBusinessLinks(settings, websiteDestination);
  for (const id of ['google-reviews', 'instagram']) {
    const defaultLink = defaults.find((link) => link.id === id);
    if (!defaultLink) continue;
    const index = result.findIndex((link) => link.id === id);
    if (index === -1) {
      result.push(defaultLink);
    } else if (!normalizeBusinessLinkDestination(result[index].icon, result[index].destination)) {
      result[index] = {
        ...result[index],
        destination: defaultLink.destination,
        icon: defaultLink.icon,
        visible: defaultLink.visible,
      };
    }
  }
  return result;
}

export function getBusinessLinks(
  settings: StoreSettings,
  websiteDestination = getProductionUrl('/')
): BusinessLink[] {
  const links = prepareBusinessLinks(
    settings.linkCards ?? createDefaultBusinessLinks(settings, websiteDestination),
    settings,
    websiteDestination
  );
  const publicOrigin = new URL(websiteDestination).origin;
  return links
    .map((link) => {
      const destination = normalizeBusinessLinkDestination(link.icon, link.destination);
      if (!destination) return { ...link, destination: '' };
      const url = new URL(destination);
      if (url.origin === PRODUCTION_ORIGIN) {
        const publicUrl = new URL(publicOrigin);
        url.protocol = publicUrl.protocol;
        url.host = publicUrl.host;
      }
      return { ...link, destination: url.href };
    })
    .filter((link) => link.visible && link.title.trim() && link.destination)
    .sort((left, right) => left.order - right.order || left.title.localeCompare(right.title));
}

function escapeVCard(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildBusinessVCard(settings: StoreSettings, pageUrl: string): string {
  const name = settings.businessName.trim();
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCard(name)}`,
    `ORG:${escapeVCard(name)}`,
  ];
  const phone = settings.phone.trim();
  const email = settings.email.trim();
  const address = settings.address.trim();
  const notes = settings.openingHours.trim() ? [settings.openingHours.trim()] : [];
  if (phone) lines.push(`TEL;TYPE=WORK,VOICE:${escapeVCard(phone)}`);
  if (email) lines.push(`EMAIL;TYPE=WORK:${escapeVCard(email)}`);
  if (address) lines.push(`ADR;TYPE=WORK:;;${escapeVCard(address)};;;;`);
  lines.push(`URL:${escapeVCard(pageUrl)}`);
  const businessLinks = getBusinessLinks(settings);
  for (const link of businessLinks) {
    if (link.destination !== pageUrl) notes.push(`${link.title}: ${link.destination}`);
  }
  const instagramUrl = businessLinks.find((link) => link.id === 'instagram')?.destination;
  if (instagramUrl) lines.push(`X-SOCIALPROFILE;TYPE=instagram:${escapeVCard(instagramUrl)}`);
  if (notes.length) lines.push(`NOTE:${escapeVCard(notes.join('\n'))}`);
  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}
