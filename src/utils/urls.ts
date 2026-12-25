export const WHATSAPP_ORDER_MESSAGE =
  'Hi Bakes N Blooms! I visited your website and would like to place an order.';

export function safeExternalUrl(value: string | undefined): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

export function safeImageUrl(value: string | undefined): string {
  if (!value) return '';
  if (value.startsWith('data:image/')) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  return safeExternalUrl(value);
}

export function safeCtaUrl(value: string | undefined): string {
  if (!value) return '/shop';
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  return safeExternalUrl(value) || '/shop';
}

export function normalizeWhatsAppNumber(value: string | undefined): string {
  if (!value) return '919999101013';
  const clean = value.replace(/\D/g, '');
  if (clean.length === 10) return `91${clean}`;
  if (clean.length === 11 && clean.startsWith('0')) return `91${clean.slice(1)}`;
  return clean || '919999101013';
}

export function formatIndianMobileNumber(value: string | undefined): string {
  const digits = value?.replace(/\D/g, '') || '';
  const mobile = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (mobile.length !== 10) return value?.trim() || '';
  return `${digits.length === 12 ? '+91 ' : ''}${mobile.slice(0, 4)}-${mobile.slice(4, 6)}-${mobile.slice(6, 8)}-${mobile.slice(8)}`;
}

export function generateWhatsAppUrl(phone: string | undefined, message?: string): string {
  const clean = normalizeWhatsAppNumber(phone);
  return message
    ? `https://wa.me/${clean}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${clean}`;
}
