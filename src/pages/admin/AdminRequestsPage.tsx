import React, { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { SEO } from '../../components/common/SEO';
import {
  ADMIN_PAGE_SIZE,
  type AdminPrivacyRequest,
  type AdminUnsubscribe,
  fetchPrivacyRequests,
  fetchUnsubscribes,
  markUnsubscribeHandled,
  updatePrivacyRequestStatus,
} from '../../services/storeApi';
import { errorMessage } from '../../utils/errors';

const PRIVACY_STATUSES: { value: AdminPrivacyRequest['status']; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_review', label: 'In review' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

const REQUEST_TYPE_LABELS: Record<string, string> = {
  access: 'Copy of data',
  deletion: 'Delete data',
  rectification: 'Correct data',
};

const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const formatDate = (value: string) => dateFormatter.format(new Date(value));

type Tab = 'privacy' | 'unsubscribes';

export const AdminRequestsPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('privacy');
  const [privacyRequests, setPrivacyRequests] = useState<AdminPrivacyRequest[]>([]);
  const [unsubscribes, setUnsubscribes] = useState<AdminUnsubscribe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [reloadToken, setReloadToken] = useState(0);
  const [hasMore, setHasMore] = useState<Record<Tab, boolean>>({ privacy: false, unsubscribes: false });
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let current = true;
    Promise.all([fetchPrivacyRequests(), fetchUnsubscribes()])
      .then(([privacy, optOuts]) => {
        if (!current) return;
        setPrivacyRequests(privacy);
        setUnsubscribes(optOuts);
        setHasMore({ privacy: privacy.length === ADMIN_PAGE_SIZE, unsubscribes: optOuts.length === ADMIN_PAGE_SIZE });
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (current) setLoadError(errorMessage(err, 'Could not load requests.'));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- reloadToken is the Refresh trigger.
  }, [reloadToken]);

  const refresh = () => {
    setLoading(true);
    setReloadToken((token) => token + 1);
  };

  const loadMore = async () => {
    const target = tab;
    // New requests shift the pages, so skip rows already on screen.
    const append = <T extends { id: string }>(current: T[], next: T[]) => {
      const seen = new Set(current.map((item) => item.id));
      return [...current, ...next.filter((item) => !seen.has(item.id))];
    };
    setLoadingMore(true);
    try {
      let count: number;
      if (target === 'privacy') {
        const next = await fetchPrivacyRequests(privacyRequests.length);
        setPrivacyRequests((current) => append(current, next));
        count = next.length;
      } else {
        const next = await fetchUnsubscribes(unsubscribes.length);
        setUnsubscribes((current) => append(current, next));
        count = next.length;
      }
      setHasMore((current) => ({ ...current, [target]: count === ADMIN_PAGE_SIZE }));
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load more requests.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const changePrivacyStatus = async (item: AdminPrivacyRequest, status: AdminPrivacyRequest['status']) => {
    setSavingId(item.id);
    try {
      const result = await updatePrivacyRequestStatus(item.id, status);
      setPrivacyRequests((current) => current.map((row) => (row.id === item.id ? { ...row, status, resolvedAt: result.resolvedAt } : row)));
    } catch (err) {
      window.alert(errorMessage(err, 'Could not update the request.'));
    } finally {
      setSavingId(null);
    }
  };

  const toggleHandled = async (item: AdminUnsubscribe) => {
    setSavingId(item.id);
    try {
      const result = await markUnsubscribeHandled(item.id, !item.handledAt);
      setUnsubscribes((current) => current.map((row) => (row.id === item.id ? { ...row, handledAt: result.handledAt } : row)));
    } catch (err) {
      window.alert(errorMessage(err, 'Could not update the opt-out.'));
    } finally {
      setSavingId(null);
    }
  };

  const openPrivacy = privacyRequests.filter((item) => item.status === 'pending' || item.status === 'in_review').length;
  const openOptOuts = unsubscribes.filter((item) => !item.handledAt).length;

  const tabButton = (value: Tab, label: string, count: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === value}
      aria-controls={`requests-panel-${value}`}
      id={`requests-tab-${value}`}
      onClick={() => setTab(value)}
      className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
        tab === value ? 'bg-[#2E1A16] text-white border-[#2E1A16]' : 'bg-[#F8F1E9] text-[#2E1A16] border-[#E7DACB] hover:border-[#6E5A52]'
      }`}
    >
      {label}
      {count > 0 && <span className="ml-2 inline-flex min-w-5 justify-center rounded-full bg-[#B83A52] px-1.5 text-white">{count}</span>}
    </button>
  );

  return (
    <div className="space-y-6">
      <SEO title="Customer Requests | Bakes N Blooms Admin" noindex={true} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 sm:p-8 rounded-3xl border border-[#E7DACB] shadow-sm">
        <div>
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#B83A52]">Privacy & consent</span>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2E1A16] mt-1">Customer Requests</h1>
          <p className="text-xs text-[#6E5A52] mt-1 max-w-xl">
            Data requests and marketing opt-outs sent from the website. Recording an outcome here does not change any
            other system: apply deletions and opt-outs in WhatsApp and your other lists too.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#F8F1E9] hover:bg-[#E7DACB] border border-[#E7DACB] text-[#2E1A16] font-bold text-xs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Request type">
        {tabButton('privacy', 'Data requests', openPrivacy)}
        {tabButton('unsubscribes', 'Marketing opt-outs', openOptOuts)}
      </div>

      {loadError && (
        <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {loadError}
        </div>
      )}

      <div
        role="tabpanel"
        id={`requests-panel-${tab}`}
        aria-labelledby={`requests-tab-${tab}`}
        className="bg-white rounded-3xl border border-[#E7DACB] shadow-sm overflow-x-auto"
      >
        {loading && privacyRequests.length === 0 && unsubscribes.length === 0 ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-[#6E5A52]">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Loading requests…</span>
          </div>
        ) : tab === 'privacy' ? (
          privacyRequests.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#6E5A52]">No data requests.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8F1E9] border-b border-[#E7DACB] text-[#6E5A52] uppercase tracking-wider text-[10px]">
                  <th scope="col" className="py-3 px-5">Request</th>
                  <th scope="col" className="py-3 px-5">Received</th>
                  <th scope="col" className="py-3 px-5">Customer</th>
                  <th scope="col" className="py-3 px-5">Details</th>
                  <th scope="col" className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DACB]">
                {privacyRequests.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-4 px-5">
                      <p className="font-mono font-bold text-[#2E1A16]">{item.id}</p>
                      <p className="text-[#6E5A52] mt-0.5">{REQUEST_TYPE_LABELS[item.requestType] ?? item.requestType}</p>
                    </td>
                    <td className="py-4 px-5 text-[#6E5A52] whitespace-nowrap">{formatDate(item.createdAt)}</td>
                    <td className="py-4 px-5 text-[#2E1A16]">
                      <p className="font-semibold">{item.customerName}</p>
                      <p className="text-[#6E5A52] break-all">{item.contactInfo}</p>
                    </td>
                    <td className="py-4 px-5 text-[#2E1A16] max-w-xs whitespace-pre-wrap break-words">{item.details || '—'}</td>
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Status for request ${item.id}`}
                          value={item.status}
                          disabled={savingId === item.id}
                          onChange={(e) => void changePrivacyStatus(item, e.target.value as AdminPrivacyRequest['status'])}
                          className="rounded-full border border-[#E7DACB] bg-[#F8F1E9] px-3 py-1.5 text-xs font-bold text-[#2E1A16]"
                        >
                          {PRIVACY_STATUSES.map((status) => (
                            <option key={status.value} value={status.value}>{status.label}</option>
                          ))}
                        </select>
                        {savingId === item.id && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6E5A52]" aria-label="Saving" />}
                      </div>
                      {item.resolvedAt && <p className="text-[10px] text-[#6E5A52] mt-1">Closed {formatDate(item.resolvedAt)}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : unsubscribes.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#6E5A52]">No marketing opt-outs.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8F1E9] border-b border-[#E7DACB] text-[#6E5A52] uppercase tracking-wider text-[10px]">
                <th scope="col" className="py-3 px-5">Contact</th>
                <th scope="col" className="py-3 px-5">Channel</th>
                <th scope="col" className="py-3 px-5">Received</th>
                <th scope="col" className="py-3 px-5">Reason</th>
                <th scope="col" className="py-3 px-5">Applied to lists</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DACB]">
              {unsubscribes.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="py-4 px-5 font-semibold text-[#2E1A16] break-all">{item.contactValue}</td>
                  <td className="py-4 px-5 text-[#2E1A16] capitalize">{item.channel}</td>
                  <td className="py-4 px-5 text-[#6E5A52] whitespace-nowrap">{formatDate(item.createdAt)}</td>
                  <td className="py-4 px-5 text-[#2E1A16] max-w-xs whitespace-pre-wrap break-words">{item.reason || '—'}</td>
                  <td className="py-4 px-5">
                    <label className="inline-flex items-center gap-2 text-[#2E1A16] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(item.handledAt)}
                        disabled={savingId === item.id}
                        onChange={() => void toggleHandled(item)}
                        className="h-4 w-4 accent-[#b83a52]"
                      />
                      <span>{item.handledAt ? `Done ${formatDate(item.handledAt)}` : 'Not yet'}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {hasMore[tab] && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore || loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#F8F1E9] hover:bg-[#E7DACB] border border-[#E7DACB] text-[#2E1A16] font-bold text-xs disabled:opacity-60"
          >
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>Load older requests</span>
          </button>
        </div>
      )}
    </div>
  );
};
