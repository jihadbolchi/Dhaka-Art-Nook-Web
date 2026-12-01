import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Save,
  Search,
  Truck,
  X,
} from 'lucide-react';
import type { Order, OrderStatus, PaymentStatus } from '../../types';
import { getOrderTimestampMs } from '../../utils/adminAnalytics';
import { formatBDT } from '../../utils/commerce';

interface AdminOrdersPanelProps {
  orders: Order[];
  globalSearch: string;
  onUpdateOrder: (
    order: Order,
    updates: {
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      adminNote?: string;
      courierTrackingCode?: string;
    }
  ) => Promise<void>;
  onDownloadReceipt: (order: Order) => void;
}

type OrderFilterTab =
  | 'all'
  | 'pending_verification'
  | 'processing'
  | 'delivered'
  | 'cancelled';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending Approval',
  'Confirmed',
  'Packaged',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function AdminOrdersPanel({
  orders,
  globalSearch,
  onUpdateOrder,
  onDownloadReceipt,
}: AdminOrdersPanelProps) {
  const [filterTab, setFilterTab] = useState<OrderFilterTab>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [courierDrafts, setCourierDrafts] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const counts = useMemo(
    () => ({
      all: orders.length,
      pending_verification: orders.filter(
        (o) => o.paymentStatus === 'Pending Verification' && o.status !== 'Cancelled'
      ).length,
      processing: orders.filter(
        (o) =>
          o.status === 'Pending Approval' ||
          o.status === 'Confirmed' ||
          o.status === 'Packaged' ||
          o.status === 'Shipped'
      ).length,
      delivered: orders.filter((o) => o.status === 'Delivered').length,
      cancelled: orders.filter((o) => o.status === 'Cancelled').length,
    }),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filterTab === 'pending_verification') {
        if (o.paymentStatus !== 'Pending Verification' || o.status === 'Cancelled') {
          return false;
        }
      } else if (filterTab === 'processing') {
        if (
          o.status !== 'Pending Approval' &&
          o.status !== 'Confirmed' &&
          o.status !== 'Packaged' &&
          o.status !== 'Shipped'
        ) {
          return false;
        }
      } else if (filterTab === 'delivered') {
        if (o.status !== 'Delivered') return false;
      } else if (filterTab === 'cancelled') {
        if (o.status !== 'Cancelled') return false;
      }

      if (!effectiveQuery) return true;
      const haystack = [
        o.trackingCode,
        o.orderNumber || '',
        o.customerName,
        o.customerPhone,
        o.trxId || '',
        o.courierTrackingCode || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(effectiveQuery);
    });
  }, [orders, filterTab, effectiveQuery]);

  const filterTabs: { id: OrderFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    {
      id: 'pending_verification',
      label: 'Pending Verification',
      count: counts.pending_verification,
    },
    { id: 'processing', label: 'Processing', count: counts.processing },
    { id: 'delivered', label: 'Delivered', count: counts.delivered },
    { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
  ];

  const handleSaveLogistics = async (order: Order) => {
    setSavingOrderId(order.id);
    setSavedOrderId(null);
    const adminNote =
      noteDrafts[order.id] !== undefined
        ? noteDrafts[order.id]
        : order.adminNote || '';
    const courierTrackingCode =
      courierDrafts[order.id] !== undefined
        ? courierDrafts[order.id]
        : order.courierTrackingCode || '';
    try {
      await onUpdateOrder(order, {
        status: order.status,
        paymentStatus: order.paymentStatus,
        adminNote,
        courierTrackingCode,
      });
      setSavedOrderId(order.id);
    } finally {
      setSavingOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#0F172A]">
            Orders &amp; Courier Fulfillment
          </h2>
          <p className="text-xs text-[#64748B]">
            Verify mobile wallet TrxIDs, assign courier tracking codes, and update fulfillment status.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search Order ID, Phone, TrxID..."
            aria-label="Search orders"
            className="w-full h-10 pl-9 pr-3 bg-white/75 backdrop-blur-md border border-white/90 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Order filter tabs"
      >
        {filterTabs.map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilterTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#0B6E68] text-white shadow-xs'
                  : 'bg-white/65 backdrop-blur-md border border-white/80 text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-[#475569]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-white/65 backdrop-blur-md border border-white/80 rounded-2xl p-8 text-center text-sm text-[#64748B]">
          No matching orders found.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const ts = getOrderTimestampMs(order);
            const noteVal =
              noteDrafts[order.id] !== undefined
                ? noteDrafts[order.id]
                : order.adminNote || '';
            const courierVal =
              courierDrafts[order.id] !== undefined
                ? courierDrafts[order.id]
                : order.courierTrackingCode || '';
            const isSaving = savingOrderId === order.id;

            return (
              <article
                key={order.id}
                className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200/70 pb-3.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-base text-[#0B6E68]">
                        {order.trackingCode}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/80 border border-slate-200 text-[#475569]">
                        {order.deliveryZone === 'inside_dhaka'
                          ? 'Inside Dhaka'
                          : 'Outside Dhaka'}
                      </span>
                      {ts > 0 && (
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {new Date(ts).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {order.customerName} ·{' '}
                      <span className="tabular-nums text-[#0B6E68]">
                        {order.customerPhone}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {order.deliveryAddress}
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      {order.items
                        .map(
                          (it) =>
                            `${it.title}${it.variantLabel ? ` (${it.variantLabel})` : ''} × ${it.quantity}`
                        )
                        .join(' · ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={order.status}
                      onChange={(e) =>
                        void onUpdateOrder(order, {
                          status: e.target.value as OrderStatus,
                          paymentStatus: order.paymentStatus,
                        })
                      }
                      aria-label={`Order status for ${order.trackingCode}`}
                      className="h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0F172A]"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onDownloadReceipt(order)}
                      className="inline-flex items-center gap-1.5 px-3 h-9 bg-white border border-slate-200 hover:border-[#0B6E68] rounded-xl text-xs font-semibold text-[#0F172A] whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Invoice
                    </button>
                  </div>
                </div>

                {/* Payment Proof & Verification */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/75 border border-slate-200/80 rounded-xl p-3.5 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#0F172A]">
                      Payment: {order.paymentMethodName} · Status:{' '}
                      <span
                        className={
                          order.paymentStatus === 'Verified'
                            ? 'text-[#0B6E68]'
                            : order.paymentStatus === 'Rejected'
                              ? 'text-red-600'
                              : 'text-[#E06D2B]'
                        }
                      >
                        {order.paymentStatus}
                      </span>
                    </p>
                    {(order.senderNumber || order.trxId) && (
                      <p className="text-[#64748B] font-mono">
                        Sender: {order.senderNumber || '—'} · TrxID:{' '}
                        <span className="font-bold text-[#0F172A]">
                          {order.trxId || '—'}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.paymentStatus !== 'COD' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateOrder(order, {
                              status:
                                order.status === 'Pending Approval'
                                  ? 'Confirmed'
                                  : order.status,
                              paymentStatus: 'Verified',
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0B6E68] hover:bg-[#085550] text-white rounded-lg font-semibold whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Verify Payment
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateOrder(order, {
                              status: order.status,
                              paymentStatus: 'Rejected',
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-semibold whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                    <span className="font-display font-bold text-sm text-[#0B6E68] tabular-nums ml-1">
                      {formatBDT(order.total)}
                    </span>
                  </div>
                </div>

                {/* Inline Courier Tracking Code & Admin Note */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end pt-1">
                  <div className="md:col-span-4">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] mb-1">
                      <Truck className="w-3.5 h-3.5 text-[#0B6E68]" />
                      Courier Tracking Code
                    </label>
                    <input
                      type="text"
                      value={courierVal}
                      onChange={(e) =>
                        setCourierDrafts((prev) => ({
                          ...prev,
                          [order.id]: e.target.value,
                        }))
                      }
                      placeholder="e.g. STD-849201 or RedX ID"
                      className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#0B6E68]"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                      Internal Admin Note
                    </label>
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [order.id]: e.target.value,
                        }))
                      }
                      placeholder="Packing instructions, call status, or partial payment note..."
                      className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#0B6E68]"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleSaveLogistics(order)}
                      className="w-full h-9 px-3 bg-[#0F172A] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {isSaving
                        ? 'Saving...'
                        : savedOrderId === order.id
                          ? 'Saved'
                          : 'Save Note'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
