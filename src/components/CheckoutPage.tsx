import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Copy, Tag, Wallet } from 'lucide-react';
import type {
  CartItem,
  Coupon,
  DeliveryZone,
  PaymentMethod,
  StorefrontSettings,
} from '../types';
import {
  calculateOrderSummary,
  formatBDT,
  formatTrxIdInput,
  formatWalletAccountBadge,
  getWalletActionLabel,
  isValidBangladeshPhone,
  normalizePhone,
  validateCheckoutForm,
} from '../utils/commerce';
import { validatePromoCode } from '../services/dbService';
import { SafeImage } from './SafeImage';

interface CheckoutPageProps {
  items: CartItem[];
  settings: StorefrontSettings;
  paymentMethods: PaymentMethod[];
  onBackToShop: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    deliveryZone: DeliveryZone;
    deliveryAddress: string;
    orderNote: string;
    coupon: Coupon | null;
    paymentMethod: PaymentMethod;
    senderNumber: string;
    trxId: string;
  }) => Promise<void>;
}

export function CheckoutPage({
  items,
  settings,
  paymentMethods,
  onBackToShop,
  onSubmitOrder,
}: CheckoutPageProps) {
  const activePaymentMethods = paymentMethods.filter((pm) => pm.active);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryZone, setDeliveryZone] =
    useState<DeliveryZone>('inside_dhaka');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [promoStatus, setPromoStatus] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const [selectedMethodId, setSelectedMethodId] = useState<string>(
    activePaymentMethods[0]?.id || 'cod'
  );
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [senderTouched, setSenderTouched] = useState(false);
  const [trxTouched, setTrxTouched] = useState(false);
  const [copiedMethodId, setCopiedMethodId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyAccountNumber = async (methodId: string, accountNumber: string) => {
    const cleanNum = accountNumber.trim();
    if (!cleanNum) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(cleanNum);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = cleanNum;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    setCopiedMethodId(methodId);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedMethodId(null);
      copyTimerRef.current = null;
    }, 2000);
  };

  const selectedMethod =
    activePaymentMethods.find((m) => m.id === selectedMethodId) ||
    activePaymentMethods[0];

  const summary = calculateOrderSummary(
    items,
    deliveryZone,
    settings,
    appliedCoupon
  );

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setCheckingPromo(true);
    setPromoStatus(null);
    try {
      const found = await validatePromoCode(code);
      if (!found || !found.active) {
        setAppliedCoupon(null);
        setPromoStatus('Invalid or expired promo code.');
      } else {
        const testSummary = calculateOrderSummary(
          items,
          deliveryZone,
          settings,
          found
        );
        if (testSummary.couponError) {
          setAppliedCoupon(null);
          setPromoStatus(testSummary.couponError);
        } else {
          setAppliedCoupon(found);
          setPromoStatus(
            `Applied ${found.code}: saved ${formatBDT(testSummary.discountAmount)}!`
          );
        }
      }
    } finally {
      setCheckingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedCoupon(null);
    setPromoInput('');
    setPromoStatus(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMethod?.requiresTrxId) {
      setSenderTouched(true);
      setTrxTouched(true);
    }
    const cleanTrxId = formatTrxIdInput(trxId);
    const validationErr = validateCheckoutForm({
      customerName,
      customerPhone,
      deliveryAddress,
      paymentMethod: selectedMethod,
      senderNumber,
      trxId: cleanTrxId,
      itemsCount: items.length,
    });
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }
    if (!selectedMethod) {
      setErrorMsg('No active payment method available.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onSubmitOrder({
        customerName,
        customerPhone,
        customerEmail,
        deliveryZone,
        deliveryAddress,
        orderNote,
        coupon: appliedCoupon,
        paymentMethod: selectedMethod,
        senderNumber: normalizePhone(senderNumber) || senderNumber.trim(),
        trxId: cleanTrxId,
      });
    } catch (err) {
      if (err instanceof Error) {
        const trimmed = err.message.trim();
        if (trimmed.startsWith('{')) {
          try {
            const parsed = JSON.parse(trimmed) as { error?: unknown };
            const inner = typeof parsed.error === 'string' ? parsed.error : '';
            if (inner.toLowerCase().includes('permission') || inner.toLowerCase().includes('insufficient')) {
              setErrorMsg(
                'Unable to confirm your order right now due to a stock or validation mismatch. Please refresh the page and check your cart items.'
              );
            } else if (inner) {
              setErrorMsg(inner);
            } else {
              setErrorMsg('Could not place your order. Please try again.');
            }
          } catch {
            setErrorMsg(err.message);
          }
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg('Could not place your order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">
          Your cart is empty
        </h1>
        <p className="text-sm text-[#64748B]">
          Add art and craft supplies before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={onBackToShop}
          className="px-5 py-2.5 bg-[#0B6E68] text-white text-sm font-semibold rounded-xl hover:bg-[#085550]"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#475569] hover:text-[#0B6E68] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Continue Shopping
      </button>

      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Checkout
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left: Customer, Delivery & Payment */}
        <div className="lg:col-span-7 space-y-6">
          {/* Customer Details */}
          <section className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-[#0F172A]">
              1. Delivery Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tasnim Rahman"
                  className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                >
                  Phone Number *
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-email"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Email Address (Optional)
              </label>
              <input
                id="checkout-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            {/* Delivery Zone */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#0F172A]">
                Delivery Zone *
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    deliveryZone === 'inside_dhaka'
                      ? 'border-[#0B6E68] bg-[#0B6E68]/5'
                      : 'border-white/90 bg-white/75 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="deliveryZone"
                      checked={deliveryZone === 'inside_dhaka'}
                      onChange={() => setDeliveryZone('inside_dhaka')}
                      className="accent-[#0B6E68]"
                    />
                    <span className="text-sm font-semibold text-[#0F172A]">
                      Inside Dhaka
                    </span>
                  </div>
                  <span className="text-sm font-bold text-[#0B6E68] tabular-nums">
                    {formatBDT(settings.deliveryChargeInsideDhaka)}
                  </span>
                </label>

                <label
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    deliveryZone === 'outside_dhaka'
                      ? 'border-[#0B6E68] bg-[#0B6E68]/5'
                      : 'border-white/90 bg-white/75 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="deliveryZone"
                      checked={deliveryZone === 'outside_dhaka'}
                      onChange={() => setDeliveryZone('outside_dhaka')}
                      className="accent-[#0B6E68]"
                    />
                    <span className="text-sm font-semibold text-[#0F172A]">
                      Outside Dhaka
                    </span>
                  </div>
                  <span className="text-sm font-bold text-[#0B6E68] tabular-nums">
                    {formatBDT(settings.deliveryChargeOutsideDhaka)}
                  </span>
                </label>
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-address"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Full Delivery Address *
              </label>
              <textarea
                id="checkout-address"
                required
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House, Road, Area, Thana / District"
                className="w-full p-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-note"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Order Note (Optional)
              </label>
              <input
                id="checkout-note"
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Any delivery timing or color notes"
                className="w-full h-11 px-3.5 bg-white/85 border border-white/90 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
            </div>
          </section>

          {/* Payment Method */}
          <section className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#0B6E68]" />
              <h2 className="font-display font-bold text-lg text-[#0F172A]">
                2. Payment Method
              </h2>
            </div>

            <div className="space-y-3">
              {activePaymentMethods.map((method) => {
                const isSelected = selectedMethod?.id === method.id;
                const isBkash =
                  method.id.toLowerCase() === 'bkash' ||
                  method.name.toLowerCase().includes('bkash');
                const isWalletMethod =
                  method.type === 'mobile_wallet' && Boolean(method.accountNumber);
                const accountBadge = formatWalletAccountBadge(method);
                const actionLabel = getWalletActionLabel(method);
                const accountTypeLabel =
                  method.accountType && method.accountType !== 'None'
                    ? method.accountType
                    : 'Personal';
                const isCopied = copiedMethodId === method.id;
                const senderValid = isValidBangladeshPhone(senderNumber);
                const senderHasError =
                  senderTouched &&
                  (!senderNumber.trim() || !senderValid);
                const formattedTrx = formatTrxIdInput(trxId);
                const trxValid = formattedTrx.length >= 4;
                const trxHasError = trxTouched && !trxValid;

                return (
                  <div
                    key={method.id}
                    className={`rounded-xl border transition-colors ${
                      isSelected
                        ? isBkash
                          ? 'border-[#E2136E]/60 bg-[#FDF2F7]/45'
                          : 'border-[#0B6E68] bg-[#0B6E68]/[0.04]'
                        : 'border-white/90 bg-white/75'
                    }`}
                  >
                    <label className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4 cursor-pointer">
                      <div className="flex items-center gap-2.5 sm:gap-3">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={isSelected}
                          onChange={() => setSelectedMethodId(method.id)}
                          className={
                            isBkash
                              ? 'accent-[#E2136E] w-4 h-4 shrink-0'
                              : 'accent-[#0B6E68] w-4 h-4 shrink-0'
                          }
                        />
                        <span className="font-semibold text-sm text-[#0F172A] whitespace-nowrap">
                          {method.name}
                        </span>
                      </div>
                      {method.accountType !== 'None' && (
                        <span className="text-xs font-medium text-[#64748B] whitespace-nowrap">
                          {accountBadge}
                        </span>
                      )}
                    </label>

                    {isSelected && (
                      <div className="px-3 sm:px-4 pb-4 pt-2 border-t border-slate-200/70 space-y-4">
                        {isWalletMethod && method.accountNumber ? (
                          <div
                            className={`rounded-xl border-2 p-3 sm:p-4 space-y-3.5 shadow-xs ${
                              isBkash
                                ? 'border-[#E2136E]/35 bg-gradient-to-br from-[#FFF5F9] via-white to-[#FDFBF7]'
                                : 'border-[#0B6E68]/30 bg-gradient-to-br from-[#F0FAF8] via-white to-[#FDFBF7]'
                            }`}
                          >
                            {/* Top Row: Badge + Dynamic Total Payable Callout */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-[#475569] whitespace-nowrap">
                                  {method.name} Number
                                </span>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap ${
                                    isBkash
                                      ? 'bg-[#E2136E]/10 text-[#B80D58] border-[#E2136E]/20'
                                      : 'bg-[#0B6E68]/10 text-[#0B6E68] border-[#0B6E68]/20'
                                  }`}
                                >
                                  ({accountBadge})
                                </span>
                              </div>

                              <div
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B6E68]/10 border border-[#0B6E68]/25 whitespace-nowrap"
                                aria-live="polite"
                              >
                                <span className="text-xs font-semibold text-[#0F172A]">
                                  Total to Send:
                                </span>
                                <span className="font-display font-extrabold text-base text-[#0B6E68] tabular-nums">
                                  {formatBDT(summary.total)}
                                </span>
                              </div>
                            </div>

                            {/* High-Contrast Number Card + 1-Click Copy Button */}
                            <div
                              className={`flex items-center justify-between gap-2 bg-white rounded-xl border px-3 sm:px-3.5 py-2.5 sm:py-3 ${
                                isBkash
                                  ? 'border-[#E2136E]/25'
                                  : 'border-[#0B6E68]/25'
                              }`}
                            >
                              <span
                                data-testid="wallet-account-number"
                                className="font-mono font-bold text-[18px] sm:text-[20px] tracking-normal sm:tracking-wider text-[#0F172A] select-all truncate"
                              >
                                {method.accountNumber}
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyAccountNumber(
                                    method.id,
                                    method.accountNumber || ''
                                  )
                                }
                                aria-label={
                                  isCopied
                                    ? 'Copied!'
                                    : `Copy ${method.name} number ${method.accountNumber}`
                                }
                                className={`inline-flex items-center justify-center gap-1.5 min-w-[92px] sm:min-w-[104px] shrink-0 h-9 px-3 sm:px-3.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                  isCopied
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : isBkash
                                      ? 'bg-[#E2136E] hover:bg-[#C60F5E] text-white shadow-xs'
                                      : 'bg-[#0B6E68] hover:bg-[#085550] text-white shadow-xs'
                                }`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>

                            {/* Clean 3-Step Numbered Instructions */}
                            <ol className="space-y-2 pt-0.5 text-xs sm:text-[13px] text-[#334155]">
                              <li className="flex items-start gap-2.5">
                                <span
                                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 text-white ${
                                    isBkash ? 'bg-[#E2136E]' : 'bg-[#0B6E68]'
                                  }`}
                                >
                                  1
                                </span>
                                <span className="leading-relaxed">
                                  Copy the {method.name} {accountTypeLabel} number above &amp; open your {method.name} App.
                                </span>
                              </li>
                              <li className="flex items-start gap-2.5">
                                <span
                                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 text-white ${
                                    isBkash ? 'bg-[#E2136E]' : 'bg-[#0B6E68]'
                                  }`}
                                >
                                  2
                                </span>
                                <span className="leading-relaxed">
                                  Tap <strong className="text-[#0F172A]">{actionLabel}</strong> and send the exact{' '}
                                  <strong className="text-[#0B6E68]">Total Payable</strong> amount shown above ({formatBDT(summary.total)}).
                                </span>
                              </li>
                              <li className="flex items-start gap-2.5">
                                <span
                                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 text-white ${
                                    isBkash ? 'bg-[#E2136E]' : 'bg-[#0B6E68]'
                                  }`}
                                >
                                  3
                                </span>
                                <span className="leading-relaxed">
                                  Enter your <strong className="text-[#0F172A]">Sender {method.name} Number</strong> and{' '}
                                  <strong className="text-[#0F172A]">Transaction ID (TrxID)</strong> below to confirm.
                                </span>
                              </li>
                            </ol>
                          </div>
                        ) : method.accountNumber ? (
                          <div className="bg-white/80 border border-white rounded-lg p-3 text-sm space-y-1">
                            <p className="font-semibold text-[#0F172A]">
                              {method.name} Number:{' '}
                              <span className="font-mono text-[#0B6E68]">
                                {method.accountNumber}
                              </span>
                            </p>
                            <p className="text-xs text-[#64748B] leading-relaxed">
                              {method.instructions}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-[#64748B] leading-relaxed">
                            {method.instructions}
                          </p>
                        )}

                        {method.requiresTrxId && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                              <label
                                htmlFor="sender-number"
                                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                              >
                                Sender {method.name} Number *
                              </label>
                              <input
                                id="sender-number"
                                type="tel"
                                inputMode="numeric"
                                required
                                maxLength={15}
                                value={senderNumber}
                                onChange={(e) => setSenderNumber(e.target.value)}
                                onBlur={() => setSenderTouched(true)}
                                aria-invalid={senderHasError}
                                placeholder="01XXXXXXXXX"
                                className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-mono focus:outline-none transition-colors ${
                                  senderHasError
                                    ? 'border-red-400 focus:border-red-500'
                                    : senderValid
                                      ? 'border-emerald-500/70 focus:border-[#0B6E68]'
                                      : 'border-slate-200 focus:border-[#0B6E68]'
                                }`}
                              />
                              {senderHasError && (
                                <p className="mt-1 text-[11px] font-medium text-red-600">
                                  Enter a valid 11-digit BD number (e.g. 017XXXXXXXX).
                                </p>
                              )}
                            </div>
                            <div>
                              <label
                                htmlFor="trx-id"
                                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                              >
                                Transaction ID (TrxID) *
                              </label>
                              <input
                                id="trx-id"
                                type="text"
                                required
                                maxLength={32}
                                value={trxId}
                                onChange={(e) =>
                                  setTrxId(formatTrxIdInput(e.target.value))
                                }
                                onBlur={() => setTrxTouched(true)}
                                aria-invalid={trxHasError}
                                placeholder="e.g. BKS84A91X2"
                                className={`w-full h-11 px-3.5 bg-white border rounded-xl text-sm font-mono uppercase focus:outline-none transition-colors ${
                                  trxHasError
                                    ? 'border-red-400 focus:border-red-500'
                                    : trxValid
                                      ? 'border-emerald-500/70 focus:border-[#0B6E68]'
                                      : 'border-slate-200 focus:border-[#0B6E68]'
                                }`}
                              />
                              {trxHasError && (
                                <p className="mt-1 text-[11px] font-medium text-red-600">
                                  Enter the TrxID from your {method.name} confirmation SMS.
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Order Summary & Promo Code */}
        <aside className="lg:col-span-5 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display font-bold text-lg text-[#0F172A]">
            Order Summary
          </h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F8FAFC] border border-slate-200 shrink-0">
                    <SafeImage
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      fallbackLabel={item.title}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-[#0F172A] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {item.variantLabel ? `${item.variantLabel} · ` : ''}Qty{' '}
                      {item.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-[#0F172A] tabular-nums shrink-0">
                  {formatBDT(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Promo Code */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <label
              htmlFor="promo-code"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]"
            >
              <Tag className="w-3.5 h-3.5 text-[#E06D2B]" />
              Promo / Coupon Code
            </label>
            <div className="flex gap-2">
              <input
                id="promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Enter promo code"
                className="flex-1 h-10 px-3 bg-white/85 border border-white/90 rounded-xl text-sm uppercase focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  className="px-4 h-10 bg-slate-100 text-[#0F172A] text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingPromo}
                  onClick={handleApplyPromo}
                  className="px-4 h-10 bg-[#0F172A] text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {checkingPromo ? 'Checking...' : 'Apply'}
                </button>
              )}
            </div>
            {(promoStatus || summary.couponError) && (
              <p
                className={`text-xs font-medium ${
                  appliedCoupon && !summary.couponError
                    ? 'text-[#0B6E68]'
                    : 'text-red-600'
                }`}
              >
                {summary.couponError || promoStatus}
              </p>
            )}
          </div>

          {/* Totals */}
          <div className="pt-4 border-t border-slate-100 space-y-2 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatBDT(summary.subtotal)}</span>
            </div>
            {summary.discountAmount > 0 && (
              <div className="flex justify-between text-[#0B6E68] font-medium">
                <span>Promo Discount ({appliedCoupon?.code})</span>
                <span className="tabular-nums">
                  - {formatBDT(summary.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#64748B]">
              <span>
                Delivery (
                {deliveryZone === 'inside_dhaka'
                  ? 'Inside Dhaka'
                  : 'Outside Dhaka'}
                )
              </span>
              <span className="tabular-nums">
                {formatBDT(summary.deliveryCharge)}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-slate-200 font-display font-bold text-lg text-[#0F172A]">
              <span>Total Payable</span>
              <span className="text-[#0B6E68] tabular-nums">
                {formatBDT(summary.total)}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700 break-words"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 bg-[#E06D2B] hover:bg-[#C85B1E] text-white font-semibold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submitting ? 'Confirming Order...' : 'Place Order'}
            </span>
          </button>
        </aside>
      </form>
    </main>
  );
}
