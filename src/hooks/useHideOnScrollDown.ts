import { useEffect, useState } from 'react';

/**
 * True while the visitor is scrolling down past `offset` px; false as soon as they scroll up.
 * Used to slide the sticky header away on phones so the products get the screen.
 */
export function useHideOnScrollDown(offset = 160, tolerance = 6): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      if (Math.abs(delta) < tolerance) return;
      setHidden(delta > 0 && y > offset);
      lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [offset, tolerance]);

  return hidden;
}
