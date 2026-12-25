import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

/** Raspberry pill label used above section headlines. */
export const PillTag: React.FC<{ children: React.ReactNode; tilt?: boolean; light?: boolean; className?: string }> = ({
  children,
  tilt,
  light,
  className = '',
}) => (
  <span className={`bnb-pill ${tilt ? 'bnb-pill--tilt' : ''} ${light ? 'bnb-pill--light' : ''} ${className}`}>{children}</span>
);

interface SectionHeadingProps {
  eyebrow: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  link?: { to: string; label: string };
  dark?: boolean;
  as?: 'h1' | 'h2';
  className?: string;
}

/** Pill + tall condensed headline + optional intro and underlined link. */
export const SectionHeading: React.FC<SectionHeadingProps> = ({ eyebrow, title, intro, link, dark, as = 'h2', className = '' }) => {
  const Heading = as;
  return (
    <div className={`max-w-3xl ${className}`}>
      <PillTag>{eyebrow}</PillTag>
      <Heading
        className={`mt-4 text-[2.9rem] leading-[0.92] sm:text-[4.2rem] lg:text-[5.25rem] ${dark ? '!text-[#FDF9F4]' : 'text-[#2E1A16]'}`}
      >
        {title}
      </Heading>
      {intro && (
        <p className={`mt-4 max-w-xl text-[15px] leading-relaxed sm:text-base ${dark ? 'text-[#D9C9BE]' : 'text-[#6E5A52]'}`}>{intro}</p>
      )}
      {link && (
        <Link to={link.to} className={`bnb-link mt-6 ${dark ? 'text-[#FDF9F4]' : 'text-[#2E1A16]'}`}>
          {link.label}
          <ArrowUpRight className="h-3.5 w-3.5 text-[#B83A52]" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
};

/** Circular stamp with text running round the edge; the ring turns slowly. */
export const RotatingStamp: React.FC<{ text?: string; size?: number; className?: string; tone?: 'raspberry' | 'cream' }> = ({
  text = 'FRESH BLOOMS · BAKED DAILY · GREATER NOIDA · ',
  size,
  className = '',
  tone = 'raspberry',
}) => {
  const id = React.useId().replace(/:/g, '');
  const bg = tone === 'raspberry' ? '#B83A52' : '#FDF9F4';
  const fg = tone === 'raspberry' ? '#FDF9F4' : '#B83A52';
  return (
    <div className={`select-none ${className}`} style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <svg viewBox="0 0 200 200" className="h-full w-full drop-shadow-[0_10px_24px_rgba(46,26,22,0.25)]">
        <circle cx="100" cy="100" r="98" fill={bg} />
        <circle cx="100" cy="100" r="56" fill="none" stroke={fg} strokeOpacity="0.45" strokeDasharray="3 5" />
        <g className="bnb-stamp-ring">
          <defs>
            <path id={`ring-${id}`} d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0" />
          </defs>
          <text fill={fg} style={{ fontFamily: 'var(--font-display)', fontSize: 21, letterSpacing: 3.2 }}>
            <textPath href={`#ring-${id}`}>{text}</textPath>
          </text>
        </g>
        <text
          x="100"
          y="100"
          textAnchor="middle"
          dominantBaseline="central"
          fill={fg}
          style={{ fontFamily: 'var(--font-bagel)', fontSize: 58 }}
        >
          b
        </text>
      </svg>
    </div>
  );
};

/** Endless horizontal ticker of short phrases separated by a flower glyph. */
export const Ticker: React.FC<{ items: string[]; className?: string }> = ({ items, className = '' }) => {
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className="flex items-center">
          <span className="px-6 font-display text-[1.9rem] uppercase leading-none tracking-[0.02em] sm:text-[2.4rem]">{item}</span>
          <span className="text-xl text-[#F2B8BF]">✿</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className={`bnb-ticker overflow-hidden py-3.5 ${className}`}>
      <div className="bnb-ticker-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
};

/** The Bakes N Blooms wordmark in the round display face. */
export const Wordmark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`font-bagel leading-none tracking-[-0.02em] ${className}`}>
    bakes<span className="text-[#B83A52]">n</span>blooms
  </span>
);
