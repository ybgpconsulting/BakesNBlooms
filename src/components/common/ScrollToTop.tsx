import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant' as ScrollBehavior,
    });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- pathname is the trigger: scroll to top on every navigation.
  }, [pathname]);

  return null;
};
