import React from 'react';
import { Link as LinkIcon, MapPin, Phone, type LucideIcon } from 'lucide-react';
import type { BusinessLinkIcon as BusinessLinkIconName } from '../../types';

const brandAssets: Partial<Record<BusinessLinkIconName, string>> = {
  google: '/brand-icons/google.png',
  googlemaps: '/brand-icons/googlemaps-pin-256.png',
  zomato: '/brand-icons/zomato-official.png',
  swiggy: '/brand-icons/swiggy-app-256.png',
  whatsapp: '/brand-icons/whatsapp-official.svg',
  instagram: '/brand-icons/instagram-official-256.png',
  magicpin: '/brand-icons/magicpin-brand-256.png',
};

const brandTints: Partial<Record<BusinessLinkIconName, string>> = {
  google: 'bg-[#F7F9FF]',
  googlemaps: 'bg-[#F7F9FF]',
  zomato: 'bg-[#FFF7F7]',
  swiggy: 'bg-[#FFF8F0]',
  whatsapp: 'bg-[#F4FBF6]',
  instagram: 'bg-[#FFF7FA]',
  magicpin: 'bg-[#F7F4FF]',
};

const genericIcons = {
  phone: Phone,
  map: MapPin,
  link: LinkIcon,
} satisfies Partial<Record<BusinessLinkIconName, LucideIcon>>;

interface BusinessLinkIconProps {
  icon: BusinessLinkIconName;
  size?: 'small' | 'large' | 'responsive';
}

export const BusinessLinkIconView: React.FC<BusinessLinkIconProps> = ({ icon, size = 'large' }) => {
  const dimension = size === 'large'
    ? 'h-12 w-12'
    : size === 'responsive'
      ? 'h-10 w-10 sm:h-12 sm:w-12'
      : 'h-8 w-8';
  const brandImageSize = size === 'large'
    ? 'h-7 w-7'
    : size === 'responsive'
      ? ['swiggy', 'magicpin', 'googlemaps', 'whatsapp'].includes(icon)
        ? 'h-9 w-9 sm:h-10 sm:w-10'
        : 'h-7 w-7 sm:h-8 sm:w-8'
      : ['swiggy', 'magicpin', 'googlemaps', 'whatsapp'].includes(icon)
        ? 'h-7 w-7'
        : 'h-5 w-5';
  const brand = brandAssets[icon];
  const brandTint = brandTints[icon] || 'bg-white';

  if (icon === 'website') {
    const logoSize = size === 'large'
      ? 'h-9 w-9'
      : size === 'responsive'
        ? 'h-9 w-9 sm:h-10 sm:w-10'
        : 'h-7 w-7';
    return (
      <span className={`${dimension} grid shrink-0 place-items-center rounded-2xl ${brandTint} ring-1 ring-[#E7DACB] shadow-[0_4px_10px_rgba(48,37,31,0.05)]`} aria-hidden="true">
        <img
          src="/website-logo.webp"
          alt=""
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          className={`block object-contain ${logoSize}`}
        />
      </span>
    );
  }

  if (brand) {
    return (
      <span
        className={`${dimension} grid shrink-0 place-items-center rounded-2xl ${['zomato', 'swiggy', 'magicpin', 'googlemaps', 'whatsapp'].includes(icon) ? 'bg-transparent' : 'bg-white ring-1 ring-[#E7DACB]'}`}
        aria-hidden="true"
      >
        <img
          src={brand}
          alt=""
          width={32}
          height={32}
          loading="eager"
          decoding="async"
          className={`block ${brandImageSize}`}
        />
      </span>
    );
  }

  const Icon = genericIcons[icon as keyof typeof genericIcons] || LinkIcon;
  return (
    <span className={`${dimension} grid shrink-0 place-items-center rounded-2xl bg-[#F3E8DC] text-[#b83a52]`} aria-hidden="true">
      <Icon
        className={size === 'large' ? 'h-6 w-6' : size === 'responsive' ? 'h-6 w-6 sm:h-6 sm:w-6' : 'h-5 w-5'}
        strokeWidth={1.8}
      />
    </span>
  );
};
