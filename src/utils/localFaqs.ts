import type { DeliverySettings } from '../types';

/** Shared by the homepage FAQ section and the Worker's server-rendered homepage. */
export interface FaqItem {
  question: string;
  answer: string;
}

export const getLocalFaqs = (
  deliverySettings: Pick<DeliverySettings, 'enabled' | 'radiusKm'>
): FaqItem[] => [
  {
    question: 'What cake sizes and prices are available?',
    answer:
      'Product pages show the sizes and prices currently listed for each cake. Contact the store to confirm details before ordering.',
  },
  {
    question: 'How can I check delivery for my address?',
    answer: deliverySettings.enabled
      ? `Use the delivery checker to check your address against the configured service radius of ${deliverySettings.radiusKm} km. Contact the store to confirm serviceability, timing and any applicable charges.`
      : 'Delivery checking is currently disabled in the store settings. Contact the store to ask about availability.',
  },
  {
    question: 'Where can I ask about ingredients or product options?',
    answer:
      'Review the individual product information and contact the store to confirm ingredients or options for a specific item.',
  },
  {
    question: 'Can I request a product customization?',
    answer:
      'Some product pages show message or flavour options. Contact the store to confirm whether any other request is possible.',
  },
  {
    question: 'Are all flowers and bouquets always available?',
    answer:
      'Flower selection can vary. Browse the current catalogue and contact the store to confirm availability before placing an order.',
  },
];
