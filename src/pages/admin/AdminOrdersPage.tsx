import React, { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { SEO } from '../../components/common/SEO';
import { ADMIN_PAGE_SIZE, fetchAdminOrders, updateOrderStatus } from '../../services/storeApi';
import type { AdminOrder } from '../../types';
import { errorMessage } from '../../utils/errors';
import { ORDER_STATUS_LABELS, ORDER_STATUSES, type OrderStatus } from '../../utils/orders';

type StatusFilter = OrderStatus | 'all';

const STATUS_STYLES: Record<OrderStatus, string> = {
  whatsapp_started: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
};

const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

function formatRupees(value: number): string {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export const AdminOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    // Ignore a slow response once the filter has changed or the page has closed.
    let current = true;
    fetchAdminOrders(filter === 'all' ? undefined : filter)
      .then((result) => {
        if (!current) return;
        setOrders(result);
        setHasMore(result.length === ADMIN_PAGE_SIZE);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (current) setLoadError(errorMessage(err, 'Could not load orders.'));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- reloadToken is the Refresh trigger.
  }, [filter, reloadToken]);

  const refresh = () => {
    setLoading(true);
    setReloadToken((token) => token + 1);
  };

  const changeFilter = (next: StatusFilter) => {
    setLoading(true);
    setFilter(next);
  };

  const loadMore = async () => {
    const requestedFilter = filter;
    setLoadingMore(true);
    try {
      const next = await fetchAdminOrders(requestedFilter === 'all' ? undefined : requestedFilter, orders.length);
      // New orders shift the pages, so skip rows already on screen.
      setOrders((current) => {
        const seen = new Set(current.map((order) => order.id));
        return [...current, ...next.filter((order) => !seen.has(order.id))];
      });
      setHasMore(next.length === ADMIN_PAGE_SIZE);
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load more orders.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const changeStatus = async (order: AdminOrder, status: OrderStatus) => {
    setSavingId(order.id);
    try {
      const updated = await updateOrderStatus(order.id, status);
      setOrders((current) =>
        filter !== 'all' && updated.status !== filter
          ? current.filter((item) => item.id !== order.id)
          : current.map((item) => (item.id === order.id ? updated : item)),
      );
    } catch (err) {
      window.alert(errorMessage(err, 'Could not update the order status.'));
    } finally {
      setSavingId(null);
    }
  };

  const openCount = orders.filter((order) => order.status === 'whatsapp_started').length;

  return (
    <div className="space-y-6">
      <SEO title="Orders | Bakes N Blooms Admin" noindex={true} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 sm:p-8 rounded-3xl border border-[#E7DACB] shadow-sm">
        <div>
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#B83A52]">Checkout records</span>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2E1A16] mt-1">Orders</h1>
          <p className="text-xs text-[#6E5A52] mt-1 max-w-xl">
            Each row is a cart a customer opened in WhatsApp. Match the reference to the WhatsApp chat; customer
            names, phone numbers and addresses stay in WhatsApp and are not stored here.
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

      <div className="bg-white p-4 rounded-2xl border border-[#E7DACB] shadow-sm flex flex-wrap items-center gap-2" role="group" aria-label="Filter orders by status">
        {(['all', ...ORDER_STATUSES] as StatusFilter[]).map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={filter === status}
            onClick={() => changeFilter(status)}
            className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
              filter === status ? 'bg-[#2E1A16] text-white border-[#2E1A16]' : 'bg-[#F8F1E9] text-[#2E1A16] border-[#E7DACB] hover:border-[#6E5A52]'
            }`}
          >
            {status === 'all' ? 'All' : ORDER_STATUS_LABELS[status]}
          </button>
        ))}
        {filter === 'all' && !loading && (
          <span className="ml-auto text-xs text-[#6E5A52]">{openCount} awaiting confirmation</span>
        )}
      </div>

      {loadError && (
        <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {loadError}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-[#E7DACB] shadow-sm overflow-x-auto">
        {loading && orders.length === 0 ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-[#6E5A52]">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Loading orders…</span>
          </div>
        ) : orders.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#6E5A52]">No orders yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8F1E9] border-b border-[#E7DACB] text-[#6E5A52] uppercase tracking-wider text-[10px]">
                <th scope="col" className="py-3 px-5">Reference</th>
                <th scope="col" className="py-3 px-5">Placed</th>
                <th scope="col" className="py-3 px-5">Items</th>
                <th scope="col" className="py-3 px-5 text-right">Subtotal</th>
                <th scope="col" className="py-3 px-5">Pincode</th>
                <th scope="col" className="py-3 px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DACB]">
              {orders.map((order) => (
                <tr key={order.id} className="align-top">
                  <td className="py-4 px-5 font-mono font-bold text-[#2E1A16] whitespace-nowrap">{order.reference}</td>
                  <td className="py-4 px-5 text-[#6E5A52] whitespace-nowrap">{dateFormatter.format(new Date(order.createdAt))}</td>
                  <td className="py-4 px-5">
                    <ul className="space-y-1">
                      {order.items.map((item, index) => (
                        <li key={`${item.productId}-${index}`} className="text-[#2E1A16]">
                          <span className="font-semibold">{item.quantity} × {item.name}</span>
                          {(item.weight || item.flavour) && (
                            <span className="text-[#6E5A52]"> ({[item.weight, item.flavour].filter(Boolean).join(', ')})</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="py-4 px-5 text-right font-bold text-[#2E1A16] whitespace-nowrap">{formatRupees(order.subtotal)}</td>
                  <td className="py-4 px-5 text-[#6E5A52]">{order.deliveryPincode ?? '—'}</td>
                  <td className="py-4 px-5">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Status for order ${order.reference}`}
                        value={order.status}
                        disabled={savingId === order.id}
                        onChange={(e) => void changeStatus(order, e.target.value as OrderStatus)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold ${STATUS_STYLES[order.status]}`}
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>{ORDER_STATUS_LABELS[status]}</option>
                        ))}
                      </select>
                      {savingId === order.id && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6E5A52]" aria-label="Saving" />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {hasMore && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore || loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#F8F1E9] hover:bg-[#E7DACB] border border-[#E7DACB] text-[#2E1A16] font-bold text-xs disabled:opacity-60"
          >
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>Load older orders</span>
          </button>
        </div>
      )}
    </div>
  );
};
