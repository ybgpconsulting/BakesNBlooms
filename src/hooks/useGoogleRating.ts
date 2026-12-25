import { useStore } from '../context/StoreContext';
import { serverData } from '../services/serverData';
import { type GoogleRating, savedRating } from '../utils/googleRating';

/** The rating the server put in the page: synced from Google when connected, otherwise the admin's figures. */
export function useGoogleRating(): GoogleRating {
  const { settings } = useStore();
  return serverData.rating ?? savedRating(settings);
}
