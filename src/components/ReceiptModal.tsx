import { useEffect } from 'react';
import { Download, Printer, X } from 'lucide-react';
import type { Order, StorefrontSettings, TrackingRecord } from '../types';
import { formatBDT } from '../utils/commerce';
import { SafeImage } from './SafeImage';

interface ReceiptModalProps {
  open: boolean;
  order: Order | TrackingRecord | null;
  settings: StorefrontSettings;
  onClose: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function ReceiptModal({
  open,
  order,
  settings,
  onClose,
}: ReceiptModalProps) {
  useEffect(() => {
    if (!open || !order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, order, onClose]);

  if (!open || !order) return null;

  const dateStr = order.createdAtMs
    ? new Date(order.createdAtMs).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    const itemsRows = order.items
      .map(
        (it) =>
          `<tr>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;">
              <strong>${escapeHtml(it.title)}</strong>
              ${it.variantLabel ? `<div style="font-size:12px;color:#64748b;">${escapeHtml(it.variantLabel)}</div>` : ''}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.quantity}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${escapeHtml(formatBDT(it.unitPrice))}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${escapeHtml(formatBDT(it.lineTotal))}</td>
          </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Receipt ${escapeHtml(order.trackingCode)} - Dhaka Art Nook</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #f8fafc; }
  .sheet { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0B6E68; padding-bottom: 16px; margin-bottom: 20px; }
  .brand { font-size: 22px; font-weight: 800; color: #0B6E68; }
  .brand span { color: #E06D2B; }
  .meta { font-size: 13px; color: #64748b; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
  th { text-align: left; padding: 10px 8px; background: #f8fafc; border-bottom: 1px solid #cbd5e1; color: #475569; font-size: 12px; text-transform: uppercase; }
  .totals { margin-top: 20px; margin-left: auto; width: 280px; font-size: 14px; }
  .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
  .grand { border-top: 2px solid #0f172a; font-size: 17px; font-weight: 700; color: #0B6E68; padding-top: 8px !important; margin-top: 6px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">DHAKA ART <span>NOOK</span></div>
        <div class="meta">Art &amp; Craft Supplies</div>
        <div class="meta">${escapeHtml(settings.storeAddress)}</div>
        <div class="meta">Phone / WhatsApp: ${escapeHtml(settings.storePhone)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:700;">ORDER RECEIPT</div>
        <div class="meta">Tracking Code: <strong>${escapeHtml(order.trackingCode)}</strong></div>
        <div class="meta">Date: ${escapeHtml(dateStr)}</div>
        <div class="meta">Status: ${escapeHtml(order.status)}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:24px;font-size:14px;margin-bottom:20px;">
      <div>
        <div style="font-weight:700;margin-bottom:4px;">Billed / Shipped To</div>
        <div>${escapeHtml(order.customerName)}</div>
        <div>${escapeHtml(order.customerPhone)}</div>
        <div>${escapeHtml(order.deliveryAddress || '')}</div>
        <div style="color:#64748b;font-size:12px;">Zone: ${order.deliveryZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;margin-bottom:4px;">Payment Details</div>
        <div>Method: ${escapeHtml(order.paymentMethodName)}</div>
        <div>Status: ${escapeHtml(order.paymentStatus)}</div>
        ${order.trxId ? `<div>TrxID: ${escapeHtml(order.trxId)}</div>` : ''}
        ${order.senderNumber ? `<div>Sender: ${escapeHtml(order.senderNumber)}</div>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Unit Price</th>
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${itemsRows}</tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${escapeHtml(formatBDT(order.subtotal))}</span></div>
      ${order.discountAmount > 0 ? `<div><span>Promo Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</span><span>- ${escapeHtml(formatBDT(order.discountAmount))}</span></div>` : ''}
      <div><span>Delivery Charge</span><span>${escapeHtml(formatBDT(order.deliveryCharge))}</span></div>
      <div class="grand"><span>Total Payable</span><span>${escapeHtml(formatBDT(order.total))}</span></div>
    </div>
    <p style="margin-top:28px;font-size:12px;color:#64748b;text-align:center;">Thank you for creating with Dhaka Art Nook!</p>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Dhaka-Art-Nook-Receipt-${order.trackingCode}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Order Receipt ${order.trackingCode}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#0F172A]">
            Order Receipt · {order.trackingCode}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B6E68] text-white text-xs font-semibold rounded-lg hover:bg-[#085550] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E06D2B] text-white text-xs font-semibold rounded-lg hover:bg-[#C85B1E] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-slate-200/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-receipt" className="p-6 sm:p-8 space-y-6 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#0B6E68] pb-5">
            <div className="space-y-1.5">
              {settings.logoUrl ? (
                <div className="w-[148px] h-[52px] overflow-hidden bg-white">
                  <SafeImage
                    src={settings.logoUrl}
                    alt="Dhaka Art Nook"
                    className="w-full h-full object-cover object-center mix-blend-multiply"
                    fallbackLabel="DAN"
                  />
                </div>
              ) : (
                <div className="font-display font-extrabold text-lg">
                  <span className="text-[#0B6E68]">DHAKA ART </span>
                  <span className="text-[#E06D2B]">NOOK</span>
                </div>
              )}
              <div>
                <p className="text-xs text-[#64748B]">{settings.storeAddress}</p>
                <p className="text-xs text-[#64748B]">
                  Phone / WhatsApp: {settings.storePhone}
                </p>
              </div>
            </div>

            <div className="sm:text-right space-y-0.5">
              <p className="font-display font-bold text-sm text-[#0F172A]">
                INVOICE / RECEIPT
              </p>
              <p className="text-sm font-mono font-semibold text-[#0B6E68]">
                {order.trackingCode}
              </p>
              <p className="text-xs text-[#64748B]">Date: {dateStr}</p>
              <p className="text-xs font-semibold text-[#0F172A]">
                Order Status: {order.status}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#64748B]">Customer Details</p>
              <p className="font-semibold text-[#0F172A]">{order.customerName}</p>
              <p className="text-[#0F172A] tabular-nums">{order.customerPhone}</p>
              {order.deliveryAddress && (
                <p className="text-[#64748B] text-xs">{order.deliveryAddress}</p>
              )}
              <p className="text-xs text-[#64748B]">
                Zone:{' '}
                {order.deliveryZone === 'inside_dhaka'
                  ? 'Inside Dhaka'
                  : 'Outside Dhaka'}
              </p>
            </div>

            <div className="sm:text-right space-y-1">
              <p className="text-xs font-semibold text-[#64748B]">Payment Info</p>
              <p className="font-semibold text-[#0F172A]">
                {order.paymentMethodName}
              </p>
              <p className="text-xs text-[#0B6E68] font-semibold">
                Payment: {order.paymentStatus}
              </p>
              {order.senderNumber && (
                <p className="text-xs text-[#64748B] tabular-nums">
                  Sender: {order.senderNumber}
                </p>
              )}
              {order.trxId && (
                <p className="text-xs font-mono text-[#0F172A]">
                  TrxID: {order.trxId}
                </p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-y border-slate-200 text-xs text-[#64748B]">
                  <th className="py-2.5 px-3 text-left font-semibold">Item</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Qty</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Price</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#0F172A]">{item.title}</p>
                      {item.variantLabel && (
                        <p className="text-xs text-[#64748B]">
                          {item.variantLabel}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatBDT(item.unitPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-[#0F172A] tabular-nums">
                      {formatBDT(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full sm:w-64 space-y-2 text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBDT(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#0B6E68]">
                  <span>
                    Promo{order.couponCode ? ` (${order.couponCode})` : ''}
                  </span>
                  <span className="tabular-nums">
                    - {formatBDT(order.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#64748B]">
                <span>Delivery Charge</span>
                <span className="tabular-nums">
                  {formatBDT(order.deliveryCharge)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 font-display font-bold text-base text-[#0F172A]">
                <span>Total</span>
                <span className="text-[#0B6E68] tabular-nums">
                  {formatBDT(order.total)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-[#64748B] pt-2 border-t border-slate-100">
            Track anytime at Dhaka Art Nook using code {order.trackingCode} &amp;
            your phone number.
          </p>
        </div>
      </div>
    </div>
  );
}
