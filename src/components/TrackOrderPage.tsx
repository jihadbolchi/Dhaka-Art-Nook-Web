import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Package,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import type { Order, OrderStatus, TrackingRecord } from '../types';
import { formatBDT, normalizePhone } from '../utils/commerce';
import { lookupOrderTracking } from '../services/dbService';

interface TrackOrderPageProps {
  localOrders: Order[];
  sampleOrder: TrackingRecord;
  initialTrackingCode?: string;
  initialPhone?: string;
  onDownloadReceipt: (record: TrackingRecord | Order) => void;
}

const STEPS: OrderStatus[] = [
  'Pending Approval',
  'Confirmed',
  'Packaged',
  'Shipped',
  'Delivered',
];

export function TrackOrderPage({
  localOrders,
  sampleOrder,
  initialTrackingCode = '',
  initialPhone = '',
  onDownloadReceipt,
}: TrackOrderPageProps) {
  const [trackingCode, setTrackingCode] = useState(initialTrackingCode);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [foundRecords, setFoundRecords] = useState<(TrackingRecord | Order)[]>(
    () => {
      if (initialTrackingCode && initialPhone) {
        const match = localOrders.find(
          (o) =>
            o.trackingCode.toUpperCase() ===
              initialTrackingCode.trim().toUpperCase() &&
            normalizePhone(o.customerPhone) === normalizePhone(initialPhone)
        );
        return match ? [match] : [];
      }
      return [];
    }
  );
  const [searched, setSearched] = useState(
    Boolean(initialTrackingCode && initialPhone)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = trackingCode.trim().toUpperCase();
    const cleanPhone = normalizePhone(phone);

    if (!cleanPhone && !cleanCode) {
      setErrorMsg('Please enter your Tracking Code and Phone Number.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    setSearched(true);

    try {
      // 1. Exact Tracking Code + Phone Number lookup in Firestore
      if (cleanCode && cleanPhone) {
        const remote = await lookupOrderTracking(cleanCode, cleanPhone);
        if (remote) {
          setFoundRecords([remote]);
          return;
        }
      }

      // 2. Check recent local / session orders + sample seed order
      const allKnown: (Order | TrackingRecord)[] = [...localOrders, sampleOrder];
      const matches = allKnown.filter((rec) => {
        const phoneMatch = cleanPhone
          ? normalizePhone(rec.customerPhone) === cleanPhone
          : true;
        const codeMatch = cleanCode
          ? rec.trackingCode.toUpperCase() === cleanCode
          : true;
        return phoneMatch && codeMatch;
      });

      setFoundRecords(matches);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Track Your Order
        </h1>
        <p className="text-sm text-[#64748B]">
          Enter your Tracking Code (e.g. DAN-1001) and Phone Number to see live
          delivery and payment verification status.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="track-code"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Tracking Code
            </label>
            <input
              id="track-code"
              type="text"
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              placeholder="DAN-10482"
              className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm font-mono uppercase focus:bg-white focus:outline-none focus:border-[#0B6E68]"
            />
          </div>

          <div>
            <label
              htmlFor="track-phone"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Phone Number *
            </label>
            <input
              id="track-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01626523338"
              className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
            />
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-red-600">{errorMsg}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-11 bg-[#0B6E68] hover:bg-[#085550] text-white text-sm font-semibold rounded-xl transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Searching...' : 'Track Order'}</span>
          </button>
        </div>
      </form>

      {searched && !loading && foundRecords.length === 0 && (
        <div className="bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-8 text-center space-y-2">
          <Package className="w-8 h-8 text-[#64748B] mx-auto" />
          <p className="font-display font-semibold text-base text-[#0F172A]">
            No matching order found
          </p>
          <p className="text-sm text-[#64748B]">
            Double-check your Tracking Code and Phone Number, or contact us on WhatsApp at 01626523338.
          </p>
        </div>
      )}

      {foundRecords.map((record) => {
        const currentStepIdx = STEPS.indexOf(record.status);
        const isCancelled = record.status === 'Cancelled';

        return (
          <article
            key={record.trackingCode}
            className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/70 pb-4">
              <div>
                <p className="text-xs text-[#64748B]">Tracking Code</p>
                <h2 className="font-mono text-xl font-bold text-[#0B6E68]">
                  {record.trackingCode}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Customer: {record.customerName} · {record.customerPhone}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDownloadReceipt(record)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E06D2B] hover:bg-[#C85B1E] text-white text-xs font-semibold rounded-xl transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Receipt / Invoice
                </button>
              </div>
            </div>

            {/* Live Order Status Stepper */}
            {isCancelled ? (
              <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-semibold">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>Order Status: Cancelled</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#0F172A]">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#0B6E68]" />
                    Order Status: {record.status}
                  </span>
                  <span className="text-[#64748B]">
                    Payment: {record.paymentMethodName} ({record.paymentStatus})
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {STEPS.map((step, idx) => {
                    const completed = idx <= currentStepIdx;
                    return (
                      <div key={step} className="space-y-1.5 min-w-0">
                        <div
                          className={`h-2 rounded-full transition-colors ${
                            completed ? 'bg-[#0B6E68]' : 'bg-slate-200'
                          }`}
                        />
                        <p
                          className={`text-[10px] sm:text-[11px] leading-tight break-words ${
                            completed
                              ? 'font-semibold text-[#0B6E68]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {step}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Summary Items */}
            <div className="bg-white/75 border border-white/90 rounded-xl p-4 space-y-2.5 text-sm">
              {record.items.map((it, idx) => (
                <div
                  key={`${it.productId}-${idx}`}
                  className="flex justify-between gap-3"
                >
                  <span className="text-[#0F172A]">
                    {it.title}
                    {it.variantLabel ? ` (${it.variantLabel})` : ''} ×{' '}
                    <span className="tabular-nums">{it.quantity}</span>
                  </span>
                  <span className="font-semibold text-[#0F172A] tabular-nums shrink-0">
                    {formatBDT(it.lineTotal)}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0B6E68]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Total Paid / Payable
                </span>
                <span className="tabular-nums">{formatBDT(record.total)}</span>
              </div>
            </div>
          </article>
        );
      })}
    </main>
  );
}
