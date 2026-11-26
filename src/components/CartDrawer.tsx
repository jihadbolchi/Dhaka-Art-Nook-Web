import { useEffect } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem } from '../types';
import { calculateCartSubtotal, formatBDT } from '../utils/commerce';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, nextQty: number) => void;
  onRemoveItem: (key: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = calculateCartSubtotal(items);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#00685B]" />
            <h2 className="font-display font-bold text-lg text-[#0F172A]">
              Your Cart ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-14 h-14 rounded-full bg-[#F8FAFC] border border-slate-200 flex items-center justify-center text-[#64748B]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-display font-semibold text-base text-[#0F172A]">
                Your cart is empty
              </p>
              <p className="text-sm text-[#64748B] max-w-xs">
                Add epoxy resin, gypsum powder, soy wax, acrylics, or craft tools to get started.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[#00685B] text-white text-sm font-semibold rounded-lg hover:bg-[#005248] transition-colors"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 pb-4 border-b border-slate-100 last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F8FAFC] border border-slate-200 shrink-0">
                  <SafeImage
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    fallbackLabel={item.title}
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0F172A] line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.title} from cart`}
                        className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {item.variantLabel && (
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {item.variantLabel}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <div className="inline-flex items-center border border-slate-200 rounded-md bg-[#F8FAFC]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                        aria-label={`Decrease quantity for ${item.title}`}
                        className="w-7 h-7 flex items-center justify-center text-[#0F172A]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                        aria-label={`Increase quantity for ${item.title}`}
                        className="w-7 h-7 flex items-center justify-center text-[#0F172A] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="font-display font-bold text-sm text-[#00685B] tabular-nums">
                      {formatBDT(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-[#F8FAFC] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#64748B]">Subtotal</span>
              <span className="font-display font-bold text-xl text-[#0F172A] tabular-nums">
                {formatBDT(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full h-12 bg-[#FF7A00] hover:bg-[#E06B00] text-white font-semibold text-sm rounded-lg transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
