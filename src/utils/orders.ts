/** Shared by the storefront and the Worker so both derive the same order reference from an order key. */

export const ORDER_STATUSES = ['whatsapp_started', 'confirmed', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  whatsapp_started: 'WhatsApp opened',
  confirmed: 'Confirmed',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const MAX_ORDER_LINES = 30;
export const MAX_LINE_QUANTITY = 99; // matches the cart limit

/** A random UUID v4. Falls back to getRandomValues where randomUUID is unavailable (non-secure contexts). */
export function newOrderKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Short, human-friendly reference shown in the WhatsApp message and the admin Orders page. */
export function orderReference(orderKey: string): string {
  return `BNB-${orderKey.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}
