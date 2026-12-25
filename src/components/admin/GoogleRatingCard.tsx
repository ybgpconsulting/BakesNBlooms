import React, { useEffect, useState } from 'react';
import { RefreshCw, Star } from 'lucide-react';
import { type GoogleRatingStatus, fetchGoogleRatingStatus, syncGoogleRatingNow } from '../../services/storeApi';
import type { StoreSettings } from '../../types';
import { errorMessage } from '../../utils/errors';
import { formatReviewCount } from '../../utils/googleRating';

interface GoogleRatingCardProps {
  settings: StoreSettings;
  onChange: (values: Pick<StoreSettings, 'googleRating' | 'googleReviewCount'>) => void;
}

const inputClass = 'w-full px-3.5 py-2.5 bg-[#F8F1E9] border border-[#E7DACB] rounded-xl text-xs sm:text-sm text-[#2E1A16] focus:border-[#2E1A16] focus:bg-white focus:outline-none transition-colors';
const labelClass = 'block text-[11px] font-bold text-[#2E1A16] uppercase tracking-wider mb-1.5';
const toNumber = (value: string) => (value === '' ? undefined : Number(value));

export const GoogleRatingCard: React.FC<GoogleRatingCardProps> = ({ settings, onChange }) => {
  const [status, setStatus] = useState<GoogleRatingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchGoogleRatingStatus().then(
      (value) => { if (active) setStatus(value); },
      (err: unknown) => { if (active) setError(errorMessage(err, 'Could not check the Google rating.')); },
    );
    return () => { active = false; };
  }, []);

  const sync = async () => {
    setSyncing(true);
    setError(null);
    try {
      setStatus(await syncGoogleRatingNow());
    } catch (err) {
      setError(errorMessage(err, 'Could not sync the Google rating.'));
    } finally {
      setSyncing(false);
    }
  };

  const problem = error || status?.error;

  return (
    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E7DACB] shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#2E1A16] flex items-center gap-2">
            <Star className="w-5 h-5 text-[#B83A52]" aria-hidden="true" /> Google rating
          </h2>
          <p className="mt-1 text-xs text-[#6E5A52]" role="status">
            {!status && !problem && 'Checking…'}
            {status && `The site shows ${status.rating.toFixed(1)}★ from ${formatReviewCount(status.count)} reviews, ${
              status.source === 'google' && status.fetchedAt
                ? `synced from Google on ${new Date(status.fetchedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.`
                : 'using the figures below.'
            }`}
            {status && !status.connected && ' Google is not connected yet; HOSTINGER.md explains how.'}
          </p>
        </div>
        {status?.connected && (
          <button
            type="button"
            onClick={sync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E7DACB] bg-[#F8F1E9] px-4 py-2 text-xs font-bold text-[#2E1A16] hover:border-[#2E1A16] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {syncing ? 'Syncing…' : 'Sync now'}
          </button>
        )}
      </div>
      {problem && <p role="alert" className="rounded-xl bg-[#FBE9EC] px-4 py-3 text-xs text-[#8E2840]">{problem}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="admin-settings-google-rating" className={labelClass}>Rating (1.0 to 5.0)</label>
          <input id="admin-settings-google-rating" type="number" min={1} max={5} step={0.1} placeholder="4.7" className={inputClass}
            value={settings.googleRating ?? ''}
            onChange={(e) => onChange({ googleRating: toNumber(e.target.value), googleReviewCount: settings.googleReviewCount })} />
        </div>
        <div>
          <label htmlFor="admin-settings-google-review-count" className={labelClass}>Number of reviews</label>
          <input id="admin-settings-google-review-count" type="number" min={1} step={1} placeholder="484" className={inputClass}
            value={settings.googleReviewCount ?? ''}
            onChange={(e) => onChange({ googleRating: settings.googleRating, googleReviewCount: toNumber(e.target.value) })} />
        </div>
      </div>
      <p className="text-[11px] text-[#6E5A52]">
        These figures are used whenever Google has not supplied newer ones. The rating written in the meta description and the homepage points updates by itself.
      </p>
    </div>
  );
};
