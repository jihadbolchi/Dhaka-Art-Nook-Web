import { useState } from 'react';
import { Check, CheckCircle2, Copy, Download, PackageSearch } from 'lucide-react';
import type { Order } from '../types';
import { formatBDT } from '../utils/commerce';

interface OrderConfirmationPageProps {
  order: Order;
  onDownloadReceipt: () => void;
  onTrackOrder: () => void;
  onContinueShopping: () => void;
}

export function OrderConfirmationPage({
  order,
  onDownloadReceipt,
  onTrackOrder,
  onContinueShopping,
}: OrderConfirmationPageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(order.trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="max-w-2xl mx-auto px-4 py-10 sm:py-14">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-[#00685B]/10 text-[#00685B] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Order Placed Successfully
          </h1>
          <p className="text-sm text-[#64748B]">
            Thank you, <span className="font-semibold text-[#0F172A]">{order.customerName}</span>!
            Save your tracking code below to check your delivery progress anytime.
          </p>
        </div>

        {/* Copyable Tracking Code Box */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-left">
            <span className="block text-xs text-[#64748B]">Order Tracking Code</span>
            <span className="font-mono text-xl font-bold text-[#00685B]">
              {order.trackingCode}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:border-[#00685B] rounded-lg text-xs font-semibold text-[#0F172A] transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#00685B]" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Code
              </>
            )}
          </button>
        </div>

        <div className="text-left bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-[#64748B]">Phone Number</span>
            <span className="font-medium text-[#0F172A] tabular-nums">
              {order.customerPhone}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Payment Method</span>
            <span className="font-medium text-[#0F172A]">
              {order.paymentMethodName} ({order.paymentStatus})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Order Status</span>
            <span className="font-semibold text-[#FF7A00]">{order.status}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-200 font-bold">
            <span className="text-[#0F172A]">Total Amount</span>
            <span className="text-[#00685B] tabular-nums">
              {formatBDT(order.total)}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={onDownloadReceipt}
            className="flex-1 h-12 px-5 bg-[#00685B] hover:bg-[#005248] text-white font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Receipt / Invoice
          </button>

          <button
            type="button"
            onClick={onTrackOrder}
            className="flex-1 h-12 px-5 bg-[#FF7A00] hover:bg-[#E06B00] text-white font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
          >
            <PackageSearch className="w-4 h-4" />
            Track Order
          </button>
        </div>

        <button
          type="button"
          onClick={onContinueShopping}
          className="text-sm font-semibold text-[#64748B] hover:text-[#00685B] transition-colors"
        >
          Continue Shopping
        </button>
      </div>
    </main>
  );
}
