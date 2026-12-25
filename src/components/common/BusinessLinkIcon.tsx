import React from 'react';
import { Link as LinkIcon, MapPin, Phone, type LucideIcon } from 'lucide-react';
import type { BusinessLinkIcon as BusinessLinkIconName } from '../../types';

const brandAssets: Partial<Record<BusinessLinkIconName, { color: string; label: string }>> = {
  google: { color: '4285F4', label: 'Google' },
  googlemaps: { color: '4285F4', label: 'Google Maps' },
  zomato: { color: 'E23744', label: 'Zomato' },
  swiggy: { color: 'FC8019', label: 'Swiggy' },
  whatsapp: { color: '25D366', label: 'WhatsApp' },
  instagram: { color: 'E4405F', label: 'Instagram' },
};

const genericIcons = {
  phone: Phone,
  map: MapPin,
  // The icon service has no Magicpin logo.
  magicpin: MapPin,
  link: LinkIcon,
} satisfies Partial<Record<BusinessLinkIconName, LucideIcon>>;

interface BusinessLinkIconProps {
  icon: BusinessLinkIconName;
  size?: 'small' | 'large' | 'responsive';
}

export const BusinessLinkIconView: React.FC<BusinessLinkIconProps> = ({ icon, size = 'large' }) => {
  const dimension = size === 'large'
    ? 'h-11 w-11'
    : size === 'responsive'
      ? 'h-7 w-7 sm:h-11 sm:w-11'
      : 'h-8 w-8';
  const brandImageSize = size === 'large' ? 'h-[23px] w-[23px]' : size === 'responsive' ? 'h-[18px] w-[18px] sm:h-[23px] sm:w-[23px]' : 'h-[18px] w-[18px]';
  const brand = brandAssets[icon];

  if (icon === 'website') {
    const logoSize = size === 'large'
      ? 'h-6 w-10'
      : size === 'responsive'
        ? 'h-5 w-8 sm:h-6 sm:w-10'
        : 'h-5 w-9';
    return (
      <span className={`${dimension} grid shrink-0 place-items-center rounded-2xl bg-white ring-1 ring-[#E7DACB]`} aria-hidden="true">
        <img
          src="/logo-horizontal-320w.webp"
          alt=""
          width={40}
          height={24}
          loading="lazy"
          decoding="async"
          className={`block object-contain ${logoSize}`}
        />
      </span>
    );
  }

  if (brand) {
    return (
      <span className={`${dimension} grid shrink-0 place-items-center rounded-2xl bg-white ring-1 ring-[#E7DACB]`} aria-hidden="true">
        <img
          src={`https://cdn.simpleicons.org/${icon}/${brand.color}`}
          alt=""
          width={size === 'small' ? 18 : 23}
          height={size === 'small' ? 18 : 23}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`block ${brandImageSize}`}
        />
      </span>
    );
  }

  const Icon = genericIcons[icon as keyof typeof genericIcons] || LinkIcon;
  return (
    <span className={`${dimension} grid shrink-0 place-items-center rounded-2xl bg-[#F3E8DC] text-[#b83a52]`} aria-hidden="true">
      <Icon
        className={size === 'large' ? 'h-5 w-5' : size === 'responsive' ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-4 w-4'}
        strokeWidth={1.8}
      />
    </span>
  );
};
