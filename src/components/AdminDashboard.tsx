import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CreditCard,
  Download,
  FolderTree,
  Mail,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AdminUser,
  Category,
  ContactMessage,
  Coupon,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  StorefrontSettings,
} from '../types';
import {
  formatBDT,
  getTotalProductStock,
  isMasterAdminEmail,
} from '../utils/commerce';
import {
  fetchAdminUsersMaster,
  fetchAllOrdersAdmin,
  fetchContactMessagesAdmin,
  fetchCouponsAdmin,
  fetchPaymentMethods,
  seedFirestoreIfEmpty,
  updateContactMessageStatusAdmin,
  updateOrderAdmin,
} from '../services/storeService';
import { AdminProductsPanel } from './admin/AdminProductsPanel';
import {
  AdminCategoriesPanel,
  AdminCouponsPanel,
  AdminPaymentsPanel,
  AdminRolesPanel,
  AdminSettingsPanel,
} from './admin/AdminCatalogConfigPanels';

interface AdminDashboardProps {
  currentUser: User;
  products: Product[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  settings: StorefrontSettings;
  onProductsChanged: (next: Product[]) => void;
  onCategoriesChanged: (next: Category[]) => void;
  onPaymentsChanged: (next: PaymentMethod[]) => void;
  onSettingsChanged: (next: StorefrontSettings) => void;
  onDownloadReceipt: (order: Order) => void;
}

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'coupons'
  | 'payments'
  | 'settings'
  | 'roles';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending Approval',
  'Confirmed',
  'Packaged',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function AdminDashboard({
  currentUser,
  products,
  categories,
  paymentMethods,
  settings,
  onProductsChanged,
  onCategoriesChanged,
  onPaymentsChanged,
  onSettingsChanged,
  onDownloadReceipt,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [actionError, setActionError] = useState<string | null>(null);
  const isMaster = isMasterAdminEmail(currentUser.email);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setActionError(null);
      try {
        await seedFirestoreIfEmpty();
        const [ordList, couponList, msgList, allPmList] = await Promise.all([
          fetchAllOrdersAdmin(),
          fetchCouponsAdmin(),
          fetchContactMessagesAdmin(),
          fetchPaymentMethods(true),
        ]);
        if (!active) return;
        setOrders(ordList);
        setCoupons(couponList);
        setMessages(msgList);
        onPaymentsChanged(allPmList);

        if (isMasterAdminEmail(currentUser.email)) {
          const adminsList = await fetchAdminUsersMaster();
          if (active) setAdminUsers(adminsList);
        }
      } catch (err) {
        if (active) {
          setActionError(
            err instanceof Error
              ? err.message
              : 'Some admin records could not be loaded from Firestore.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [currentUser.email]);

  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending Approval'
  ).length;
  const outOfStockProducts = products.filter(
    (p) => getTotalProductStock(p) === 0
  );

  const handleOrderUpdate = async (
    order: Order,
    status: OrderStatus,
    paymentStatus: PaymentStatus
  ) => {
    setActionError(null);
    try {
      await updateOrderAdmin(order, { status, paymentStatus });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, status, paymentStatus } : o
        )
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to update order status in Firestore.'
      );
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <Package className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" /> },
    { id: 'coupons', label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    ...(isMaster
      ? [{ id: 'roles' as const, label: 'Admins', icon: <Shield className="w-4 h-4" /> }]
      : []),
  ];

  const filteredOrders =
    orderFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderFilter);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
            Dhaka Art Nook Admin
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
            Signed in as {currentUser.email}
            {isMasterAdminEmail(currentUser.email) ? ' · Master Admin' : ''}
          </p>
        </div>
      </div>

      {/* Horizontal Scrollable Admin Tabs */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Admin dashboard modules"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#00685B] text-white'
                  : 'bg-[#F8FAFC] text-[#64748B] border border-slate-200 hover:text-[#0F172A]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-xs font-medium text-red-700"
        >
          <span className="break-words">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="p-1 hover:bg-red-100 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 bg-[#F8FAFC] border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {/* 1. Overview & Analytics */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <span className="text-xs font-medium text-[#64748B]">
                    Total Revenue
                  </span>
                  <p className="font-display text-2xl font-extrabold text-[#00685B] tabular-nums">
                    {formatBDT(totalRevenue)}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <span className="text-xs font-medium text-[#64748B]">
                    Total Orders
                  </span>
                  <p className="font-display text-2xl font-extrabold text-[#0F172A] tabular-nums">
                    {orders.length}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <span className="text-xs font-medium text-[#64748B]">
                    Pending Orders
                  </span>
                  <p className="font-display text-2xl font-extrabold text-[#FF7A00] tabular-nums">
                    {pendingOrdersCount}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                  <span className="text-xs font-medium text-[#64748B]">
                    Out-of-Stock Alerts
                  </span>
                  <p className="font-display text-2xl font-extrabold text-red-600 tabular-nums">
                    {outOfStockProducts.length}
                  </p>
                </div>
              </div>

              {outOfStockProducts.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-red-700">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Out of Stock Products</span>
                  </div>
                  <p className="text-xs text-red-700">
                    {outOfStockProducts.map((p) => p.title).join(', ')}
                  </p>
                </div>
              )}

              {/* Recent Orders */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display font-bold text-base text-[#0F172A]">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-[#00685B] hover:underline"
                  >
                    Manage All Orders
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="p-6 text-sm text-[#64748B]">
                    No customer orders placed yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#F8FAFC] text-xs text-[#64748B] border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Tracking</th>
                          <th className="py-3 px-4 font-semibold">Customer</th>
                          <th className="py-3 px-4 font-semibold">Payment</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold text-right">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.slice(0, 6).map((o) => (
                          <tr key={o.id}>
                            <td className="py-3 px-4 font-mono font-semibold text-[#00685B]">
                              {o.trackingCode}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0F172A]">
                                {o.customerName}
                              </p>
                              <p className="text-xs text-[#64748B] tabular-nums">
                                {o.customerPhone}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs">
                              {o.paymentMethodName} ({o.paymentStatus})
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold">
                              {o.status}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold tabular-nums">
                              {formatBDT(o.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Contact Inquiries */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#00685B]" />
                  <h2 className="font-display font-bold text-base text-[#0F172A]">
                    Customer Contact Messages ({messages.length})
                  </h2>
                </div>
                {messages.length === 0 ? (
                  <p className="p-6 text-sm text-[#64748B]">
                    No contact messages received yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <p className="font-semibold text-sm text-[#0F172A]">
                            {msg.name} ·{' '}
                            <span className="text-[#00685B] tabular-nums">
                              {msg.phone}
                            </span>
                            {msg.subject ? ` · ${msg.subject}` : ''}
                          </p>
                          <p className="text-xs text-[#64748B]">{msg.message}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus =
                              msg.status === 'Unread' ? 'Resolved' : 'Unread';
                            setActionError(null);
                            try {
                              await updateContactMessageStatusAdmin(
                                msg.id,
                                nextStatus
                              );
                              setMessages((prev) =>
                                prev.map((m) =>
                                  m.id === msg.id
                                    ? { ...m, status: nextStatus }
                                    : m
                                )
                              );
                            } catch (err) {
                              setActionError(
                                err instanceof Error
                                  ? err.message
                                  : 'Failed to update contact message status.'
                              );
                            }
                          }}
                          className={`px-3 py-1 rounded-md text-xs font-semibold shrink-0 ${
                            msg.status === 'Resolved'
                              ? 'bg-[#00685B]/10 text-[#00685B]'
                              : 'bg-[#FF7A00]/15 text-[#FF7A00]'
                          }`}
                        >
                          {msg.status}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. Order & Payment Management */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-xl text-[#0F172A]">
                  Orders &amp; Payment Verification
                </h2>
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  aria-label="Filter orders by status"
                  className="h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm"
                >
                  <option value="all">All Statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-8 text-center text-sm text-[#64748B]">
                  No orders in this status.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => (
                    <article
                      key={order.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-base text-[#00685B]">
                              {order.trackingCode}
                            </span>
                            <span className="text-xs font-semibold text-[#64748B]">
                              {order.deliveryZone === 'inside_dhaka'
                                ? 'Inside Dhaka'
                                : 'Outside Dhaka'}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {order.customerName} ·{' '}
                            <span className="tabular-nums">
                              {order.customerPhone}
                            </span>
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {order.deliveryAddress}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={order.status}
                            onChange={(e) =>
                              handleOrderUpdate(
                                order,
                                e.target.value as OrderStatus,
                                order.paymentStatus
                              )
                            }
                            aria-label={`Order status for ${order.trackingCode}`}
                            className="h-9 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs font-semibold"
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
                            className="inline-flex items-center gap-1.5 px-3 h-9 bg-[#F8FAFC] border border-slate-200 hover:border-[#00685B] rounded-lg text-xs font-semibold text-[#0F172A]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Invoice
                          </button>
                        </div>
                      </div>

                      {/* Payment Proof & Verification */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5 text-xs">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#0F172A]">
                            Payment: {order.paymentMethodName} · Status:{' '}
                            <span
                              className={
                                order.paymentStatus === 'Verified'
                                  ? 'text-[#00685B]'
                                  : order.paymentStatus === 'Rejected'
                                    ? 'text-red-600'
                                    : 'text-[#FF7A00]'
                              }
                            >
                              {order.paymentStatus}
                            </span>
                          </p>
                          {(order.senderNumber || order.trxId) && (
                            <p className="text-[#64748B] font-mono">
                              Sender: {order.senderNumber} · TrxID:{' '}
                              <span className="font-bold text-[#0F172A]">
                                {order.trxId}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {order.paymentStatus !== 'COD' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleOrderUpdate(
                                    order,
                                    order.status === 'Pending Approval'
                                      ? 'Confirmed'
                                      : order.status,
                                    'Verified'
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#00685B] text-white rounded-md font-semibold"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Verify Payment
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleOrderUpdate(
                                    order,
                                    order.status,
                                    'Rejected'
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-md font-semibold"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                          <span className="font-display font-bold text-sm text-[#00685B] tabular-nums ml-2">
                            {formatBDT(order.total)}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. Products CRUD */}
          {activeTab === 'products' && (
            <AdminProductsPanel
              products={products}
              categories={categories}
              onProductsChanged={onProductsChanged}
            />
          )}

          {/* 4. Categories CRUD */}
          {activeTab === 'categories' && (
            <AdminCategoriesPanel
              categories={categories}
              onCategoriesChanged={onCategoriesChanged}
            />
          )}

          {/* 5. Coupons Manager */}
          {activeTab === 'coupons' && (
            <AdminCouponsPanel
              coupons={coupons}
              onCouponsChanged={setCoupons}
            />
          )}

          {/* 6. Payment Methods Manager */}
          {activeTab === 'payments' && (
            <AdminPaymentsPanel
              paymentMethods={paymentMethods}
              onPaymentsChanged={onPaymentsChanged}
            />
          )}

          {/* 7. Site & Storefront Settings */}
          {activeTab === 'settings' && (
            <AdminSettingsPanel
              settings={settings}
              onSettingsSaved={onSettingsChanged}
            />
          )}

          {/* 8. Admin Role Manager */}
          {activeTab === 'roles' && (
            <AdminRolesPanel
              currentEmail={currentUser.email || ''}
              adminUsers={adminUsers}
              onAdminsChanged={setAdminUsers}
            />
          )}
        </>
      )}
    </main>
  );
}
