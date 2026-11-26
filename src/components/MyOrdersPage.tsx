import { useEffect, useState } from 'react';
import { Download, Package, ShoppingBag } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Order } from '../types';
import { formatBDT } from '../utils/commerce';
import { fetchUserOrders } from '../services/storeService';

interface MyOrdersPageProps {
  currentUser: User | null;
  localOrders: Order[];
  onDownloadReceipt: (order: Order) => void;
  onBrowseShop: () => void;
  onOpenAuth: () => void;
}

export function MyOrdersPage({
  currentUser,
  localOrders,
  onDownloadReceipt,
  onBrowseShop,
  onOpenAuth,
}: MyOrdersPageProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchUserOrders(currentUser.uid)
      .then((remote) => {
        if (!active) return;
        const userLocal = localOrders.filter(
          (o) => o.userId === currentUser.uid
        );
        const merged = [...remote];
        userLocal.forEach((loc) => {
          if (!merged.some((m) => m.id === loc.id)) {
            merged.push(loc);
          }
        });
        setOrders(merged);
      })
      .catch(() => {
        if (active) {
          setOrders(localOrders.filter((o) => o.userId === currentUser.uid));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser, localOrders]);

  if (!currentUser) {
    return (
      <main className="max-w-xl mx-auto px-4 py-14 text-center space-y-4">
        <Package className="w-10 h-10 text-[#00685B] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">
          My Account &amp; Order History
        </h1>
        <p className="text-sm text-[#64748B]">
          Sign in to view all orders placed under your account.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 bg-[#00685B] text-white text-sm font-semibold rounded-lg"
        >
          Sign In / Sign Up
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          My Order History
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Account: {currentUser.displayName || currentUser.email}
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 bg-[#F8FAFC] border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <ShoppingBag className="w-8 h-8 text-[#64748B] mx-auto" />
          <p className="font-display font-semibold text-base text-[#0F172A]">
            No orders placed under this account yet
          </p>
          <button
            type="button"
            onClick={onBrowseShop}
            className="px-4 py-2 bg-[#00685B] text-white text-sm font-semibold rounded-lg"
          >
            Start Shopping
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article
              key={order.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono font-bold text-base text-[#00685B]">
                    {order.trackingCode}
                  </span>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    Status:{' '}
                    <span className="font-semibold text-[#0F172A]">
                      {order.status}
                    </span>{' '}
                    · Payment:{' '}
                    <span className="font-semibold text-[#0F172A]">
                      {order.paymentMethodName} ({order.paymentStatus})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-display font-bold text-base text-[#0F172A] tabular-nums">
                    {formatBDT(order.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDownloadReceipt(order)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FF7A00] hover:bg-[#E06B00] text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Receipt
                  </button>
                </div>
              </div>

              <div className="text-xs text-[#64748B] space-y-1">
                {order.items.map((it, idx) => (
                  <div key={`${it.productId}-${idx}`} className="flex justify-between">
                    <span>
                      {it.title}
                      {it.variantLabel ? ` (${it.variantLabel})` : ''} ×{' '}
                      {it.quantity}
                    </span>
                    <span className="tabular-nums font-medium text-[#0F172A]">
                      {formatBDT(it.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
