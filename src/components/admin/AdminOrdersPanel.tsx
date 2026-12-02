import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  MapPin,
  MessageSquareText,
  Save,
  Search,
  Truck,
  X,
} from 'lucide-react';
import type { Order, OrderStatus, PaymentStatus } from '../../types';
import { getOrderTimestampMs } from '../../utils/adminAnalytics';
import { formatBDT } from '../../utils/commerce';
import {
  BANGLADESHI_COURIERS,
  COURIER_OTHER_OPTION,
  getOrderStatusBadgeClasses,
  resolveCourierNameForSave,
  resolveCourierSelection,
} from '../../utils/courier';

interface AdminOrdersPanelProps {
  orders: Order[];
  globalSearch: string;
  onUpdateOrder: (
    order: Order,
    updates: {
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      customerNote?: string;
      courierName?: string;
      courierTrackingCode?: string;
    }
  ) => Promise<boolean | void>;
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
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [courierCompanyDrafts, setCourierCompanyDrafts] = useState<
    Record<string, string>
  >({});
  const [customCourierDrafts, setCustomCourierDrafts] = useState<
    Record<string, string>
  >({});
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
        o.courierName || '',
        o.courierTrackingCode || '',
        o.customerNote || '',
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

  const handleToggleExpand = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const handleSaveLogistics = async (order: Order) => {
    setSavingOrderId(order.id);
    setSavedOrderId(null);

    const savedSelection = resolveCourierSelection(order.courierName);
    const selectedCourier =
      courierCompanyDrafts[order.id] !== undefined
        ? courierCompanyDrafts[order.id]
        : savedSelection.selectedCourier;
    const customCourier =
      customCourierDrafts[order.id] !== undefined
        ? customCourierDrafts[order.id]
        : savedSelection.customCourier;
    const courierName = resolveCourierNameForSave(selectedCourier, customCourier);

    const courierTrackingCode = (
      courierDrafts[order.id] !== undefined
        ? courierDrafts[order.id]
        : order.courierTrackingCode || ''
    ).trim();

    const customerNote = (
      noteDrafts[order.id] !== undefined
        ? noteDrafts[order.id]
        : order.customerNote || ''
    ).trim();

    try {
      const result = await onUpdateOrder(order, {
        status: order.status,
        paymentStatus: order.paymentStatus,
        courierName,
        courierTrackingCode,
        customerNote,
      });
      if (result !== false) {
        setSavedOrderId(order.id);
      }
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
            Click any order row to verify payments, assign couriers, and update status.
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
        <div className="space-y-2.5">
          {filteredOrders.map((order) => {
            const ts = getOrderTimestampMs(order);
            const isExpanded = expandedOrderId === order.id;
            const detailsRegionId = `order-details-${order.id}`;

            const savedSelection = resolveCourierSelection(order.courierName);
            const selectedCourierVal =
              courierCompanyDrafts[order.id] !== undefined
                ? courierCompanyDrafts[order.id]
                : savedSelection.selectedCourier;
            const customCourierVal =
              customCourierDrafts[order.id] !== undefined
                ? customCourierDrafts[order.id]
                : savedSelection.customCourier;
            const courierTrackingVal =
              courierDrafts[order.id] !== undefined
                ? courierDrafts[order.id]
                : order.courierTrackingCode || '';
            const noteVal =
              noteDrafts[order.id] !== undefined
                ? noteDrafts[order.id]
                : order.customerNote || '';
            const isSaving = savingOrderId === order.id;

            const courierSelectId = `courier-company-${order.id}`;
            const customCourierInputId = `custom-courier-${order.id}`;
            const courierCodeInputId = `courier-code-${order.id}`;
            const customerNoteInputId = `customer-note-${order.id}`;

            const compactDate =
              ts > 0
                ? new Date(ts).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

            return (
              <article
                key={order.id}
                className={`bg-white/75 backdrop-blur-md border rounded-2xl overflow-hidden transition-all duration-200 ${
                  isExpanded
                    ? 'border-[#0B6E68]/35 shadow-[0_10px_30px_rgb(11,110,104,0.08)]'
                    : 'border-white/85 shadow-[0_4px_18px_rgb(0,0,0,0.03)] hover:border-[#0B6E68]/25'
                }`}
              >
                {/* Slim Compact Accordion Header (Default 2-Line Summary) */}
                <button
                  type="button"
                  onClick={() => handleToggleExpand(order.id)}
                  aria-expanded={isExpanded}
                  aria-controls={detailsRegionId}
                  className="w-full px-4 py-3 sm:px-5 sm:py-3.5 min-h-[56px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-left hover:bg-white/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E68]/50 focus-visible:ring-inset"
                >
                  <span className="min-w-0 flex-1 space-y-0.5 block">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span className="font-mono font-bold text-sm sm:text-base text-[#0B6E68]">
                        {order.trackingCode}
                      </span>
                      {compactDate && (
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {compactDate}
                        </span>
                      )}
                    </span>
                    <span className="block text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
                      {order.customerName}{' '}
                      <span className="text-[#94A3B8] font-normal">·</span>{' '}
                      <span className="tabular-nums text-[#0B6E68]">
                        {order.customerPhone}
                      </span>
                    </span>
                  </span>

                  <span className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${getOrderStatusBadgeClasses(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>

                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span className="font-display font-bold text-sm sm:text-base text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatBDT(order.total)}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#0B6E68]' : ''
                        }`}
                      />
                    </span>
                  </span>
                </button>

                {/* Smooth Expandable Details Drawer */}
                <div
                  id={detailsRegionId}
                  aria-hidden={!isExpanded}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isExpanded
                      ? 'grid-rows-[1fr] opacity-100 visible'
                      : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-slate-200/75 px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5 sm:pt-4 space-y-4 bg-white/40">
                      {/* Shipping Address, Zone, Items & Status Controls */}
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3.5">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-slate-200 text-[#475569]">
                              {order.deliveryZone === 'inside_dhaka'
                                ? 'Inside Dhaka'
                                : 'Outside Dhaka'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-[#475569]">
                              <MapPin className="w-3.5 h-3.5 text-[#0B6E68] shrink-0" />
                              <span>{order.deliveryAddress}</span>
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] leading-relaxed">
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
                            className="h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#0B6E68]"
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
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/85 border border-slate-200/80 rounded-xl p-3.5 text-xs">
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
                                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] bg-[#0B6E68] hover:bg-[#085550] text-white rounded-lg font-semibold whitespace-nowrap"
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
                                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-semibold whitespace-nowrap"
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

                      {/* Courier Fulfillment & Customer Note / Message */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start bg-white/80 border border-slate-200/75 rounded-xl p-3.5">
                        <div className="md:col-span-5 space-y-2.5">
                          <div>
                            <label
                              htmlFor={courierSelectId}
                              className="flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] mb-1"
                            >
                              <Truck className="w-3.5 h-3.5 text-[#0B6E68]" />
                              Courier Service / Company
                            </label>
                            <select
                              id={courierSelectId}
                              value={selectedCourierVal}
                              onChange={(e) => {
                                const next = e.target.value;
                                setCourierCompanyDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: next,
                                }));
                                if (
                                  next === COURIER_OTHER_OPTION &&
                                  customCourierDrafts[order.id] === undefined
                                ) {
                                  setCustomCourierDrafts((prev) => ({
                                    ...prev,
                                    [order.id]: savedSelection.customCourier,
                                  }));
                                }
                                if (savedOrderId === order.id) setSavedOrderId(null);
                              }}
                              className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#0B6E68]"
                            >
                              <option value="">Select courier service...</option>
                              {BANGLADESHI_COURIERS.map((courier) => (
                                <option key={courier} value={courier}>
                                  {courier}
                                </option>
                              ))}
                              <option value={COURIER_OTHER_OPTION}>Other</option>
                            </select>
                          </div>

                          {selectedCourierVal === COURIER_OTHER_OPTION && (
                            <div>
                              <label
                                htmlFor={customCourierInputId}
                                className="block text-[11px] font-semibold text-[#475569] mb-1"
                              >
                                Custom Courier Name
                              </label>
                              <input
                                id={customCourierInputId}
                                type="text"
                                value={customCourierVal}
                                onChange={(e) => {
                                  setCustomCourierDrafts((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }));
                                  if (savedOrderId === order.id) setSavedOrderId(null);
                                }}
                                placeholder="Type custom courier name (e.g. SA Paribahan)"
                                className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#0B6E68]"
                              />
                            </div>
                          )}

                          <div>
                            <label
                              htmlFor={courierCodeInputId}
                              className="block text-[11px] font-semibold text-[#475569] mb-1"
                            >
                              Courier Tracking Code
                            </label>
                            <input
                              id={courierCodeInputId}
                              type="text"
                              value={courierTrackingVal}
                              onChange={(e) => {
                                setCourierDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }));
                                if (savedOrderId === order.id) setSavedOrderId(null);
                              }}
                              placeholder="e.g. STD-849201 or RedX ID"
                              className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#0B6E68]"
                            />
                          </div>
                        </div>

                        <div className="md:col-span-7 flex flex-col justify-between gap-2.5 h-full">
                          <div>
                            <label
                              htmlFor={customerNoteInputId}
                              className="flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] mb-1"
                            >
                              <MessageSquareText className="w-3.5 h-3.5 text-[#E06D2B]" />
                              Customer Note / Message
                            </label>
                            <textarea
                              id={customerNoteInputId}
                              rows={selectedCourierVal === COURIER_OTHER_OPTION ? 4 : 3}
                              value={noteVal}
                              onChange={(e) => {
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }));
                                if (savedOrderId === order.id) setSavedOrderId(null);
                              }}
                              placeholder="Message visible to the customer on Track Order page..."
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs leading-relaxed focus:outline-none focus:border-[#0B6E68] resize-y"
                            />
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleSaveLogistics(order)}
                              className="w-full sm:w-auto h-9 px-4 bg-[#0F172A] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap transition-colors"
                            >
                              {savedOrderId === order.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              {isSaving
                                ? 'Saving...'
                                : savedOrderId === order.id
                                  ? 'Saved'
                                  : 'Save Tracking & Note'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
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
