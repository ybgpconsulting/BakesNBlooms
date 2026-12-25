import React, { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { HERO_IMAGE_SIZES, getHeroSlides } from '../../data/heroSlides';
import { getResponsiveSrcSet } from '../../utils/imageUrls';

const SLIDE_INTERVAL_MS = 5500;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Crossfading hero photos. The first photo loads at high priority (it is the page's LCP);
 * later photos are only mounted shortly before they are shown, so the first paint stays light.
 * A custom hero image set in the admin is shown first.
 */
export const HeroSlideshow: React.FC<{ customImage?: string }> = ({ customImage }) => {
  const slides = getHeroSlides(customImage);

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(prefersReducedMotion);
  const [hovered, setHovered] = useState(false);
  // Slides that have been (or are about to be) shown; the rest are not in the DOM yet.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0]));

  useEffect(() => {
    if (paused || hovered || slides.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setActive((current) => (current + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, hovered, slides.length]);

  useEffect(() => {
    const next = (active + 1) % slides.length;
    // Mounted halfway through the current photo: loaded before it fades in, without competing with the first paint.
    const timer = window.setTimeout(() => {
      setMounted((previous) => (previous.has(active) && previous.has(next) ? previous : new Set([...previous, active, next])));
    }, active === 0 ? SLIDE_INTERVAL_MS / 2 : 0);
    return () => window.clearTimeout(timer);
  }, [active, slides.length]);

  return (
    <div
      className="absolute inset-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {slides.map((slide, index) =>
        mounted.has(index) || index === active ? (
          <img
            key={slide.src}
            src={slide.src}
            srcSet={getResponsiveSrcSet(slide.src)}
            sizes={HERO_IMAGE_SIZES}
            alt={index === active ? slide.alt : ''}
            aria-hidden={index === active ? undefined : true}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-out motion-reduce:transition-none ${index === active ? 'opacity-100' : 'opacity-0'}`}
            fetchPriority={index === 0 ? 'high' : 'low'}
            decoding={index === 0 ? 'sync' : 'async'}
          />
        ) : null
      )}

      {slides.length > 1 && (
        <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-[#1F1310]/55 px-2.5 py-1.5 backdrop-blur-sm sm:bottom-6 sm:right-6">
          {slides.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show photo ${index + 1} of ${slides.length}`}
              aria-current={index === active ? 'true' : undefined}
              className="grid h-6 w-6 place-items-center"
            >
              <span className={`block h-1.5 rounded-full transition-all ${index === active ? 'w-5 bg-[#FDF9F4]' : 'w-1.5 bg-[#FDF9F4]/55'}`} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? 'Play hero photos' : 'Pause hero photos'}
            className="ml-0.5 grid h-6 w-6 place-items-center text-[#FDF9F4]"
          >
            {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </div>
      )}
    </div>
  );
};
