import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BarChart3,
  CreditCard,
  ExternalLink,
  FolderTree,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { INITIAL_COUPONS } from '../seedData';
import type {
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
  collectLowStockAlerts,
  type LowStockAlertItem,
} from '../utils/adminAnalytics';
import {
  ensureAdminFirebaseSession,
  fetchAllOrdersAdmin,
  fetchContactMessagesAdmin,
  fetchCouponsAdmin,
  fetchPaymentMethods,
  saveProductAdmin,
  seedFirestoreIfEmpty,
  signInAdminWithGoogleFallback,
  updateContactMessageStatusAdmin,
  updateOrderAdmin,
} from '../services/dbService';
import { AdminOverviewPanel } from './admin/AdminOverviewPanel';
import { AdminOrdersPanel } from './admin/AdminOrdersPanel';
import { AdminProductsPanel } from './admin/AdminProductsPanel';
import { AdminCustomersPanel } from './admin/AdminCustomersPanel';
import {
  AdminCategoriesPanel,
  AdminCouponsPanel,
  AdminPaymentsPanel,
  AdminSettingsPanel,
} from './admin/AdminCatalogConfigPanels';

interface AdminDashboardProps {
  products: Product[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  settings: StorefrontSettings;
  authWarning?: string | null;
  onAuthWarningChange?: (warning: string | null) => void;
  onProductsChanged: (next: Product[]) => void;
  onCategoriesChanged: (next: Category[]) => void;
  onPaymentsChanged: (next: PaymentMethod[]) => void;
  onSettingsChanged: (next: StorefrontSettings) => void;
  onDownloadReceipt: (order: Order) => void;
  onViewLiveSite: () => void;
  onLogout: () => void;
}

type AdminSection =
  | 'overview'
  | 'orders'
  | 'products'
  | 'customers'
  | 'categories'
  | 'coupons'
  | 'payments'
  | 'settings';

interface SidebarGroup {
  heading: string;
  items: {
    id: AdminSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeTone?: 'amber' | 'teal';
  }[];
}

export function AdminDashboard({
  products,
  categories,
  paymentMethods,
  settings,
  authWarning,
  onAuthWarningChange,
  onProductsChanged,
  onCategoriesChanged,
  onPaymentsChanged,
  onSettingsChanged,
  onDownloadReceipt,
  onViewLiveSite,
  onLogout,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const onPaymentsChangedRef = useRef(onPaymentsChanged);
  const onAuthWarningChangeRef = useRef(onAuthWarningChange);

  useEffect(() => {
    onPaymentsChangedRef.current = onPaymentsChanged;
  }, [onPaymentsChanged]);

  useEffect(() => {
    onAuthWarningChangeRef.current = onAuthWarningChange;
  }, [onAuthWarningChange]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      const authSession = await ensureAdminFirebaseSession();
      if (!mountedRef.current) return;

      if (!authSession.ok) {
        onAuthWarningChangeRef.current?.(
          authSession.message ||
            'Firebase Anonymous Authentication must be enabled in Firebase Console (or sign in with Google) to load coupons, contact messages, and save admin edits.'
        );
        const [ordRes, pmRes] = await Promise.allSettled([
          fetchAllOrdersAdmin(),
          fetchPaymentMethods(true),
        ]);
        if (!mountedRef.current) return;
        if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
        if (pmRes.status === 'fulfilled') onPaymentsChangedRef.current(pmRes.value);
        setCoupons((prev) => (prev.length > 0 ? prev : INITIAL_COUPONS));
        setMessages([]);
        return;
      }

      onAuthWarningChangeRef.current?.(null);
      await seedFirestoreIfEmpty();
      const results = await Promise.allSettled([
        fetchAllOrdersAdmin(),
        fetchCouponsAdmin(),
        fetchContactMessagesAdmin(),
        fetchPaymentMethods(true),
      ]);
      if (!mountedRef.current) return;

      const [ordRes, couponRes, msgRes, pmRes] = results;
      if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
      if (couponRes.status === 'fulfilled') setCoupons(couponRes.value);
      if (msgRes.status === 'fulfilled') setMessages(msgRes.value);
      if (pmRes.status === 'fulfilled') onPaymentsChangedRef.current(pmRes.value);

      const firstRejection = results.find(
        (r): r is PromiseRejectedResult => r.status === 'rejected'
      );
      if (firstRejection) {
        const raw =
          firstRejection.reason instanceof Error
            ? firstRejection.reason.message
            : String(firstRejection.reason);
        let clean = raw;
        if (raw.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(raw) as { error?: string };
            if (parsed.error) clean = parsed.error;
          } catch {
            // Keep raw string
          }
        }
        setActionError(clean || 'Some admin records could not be loaded.');
      }
    } catch (err) {
      if (mountedRef.current) {
        setActionError(
          err instanceof Error
            ? err.message
            : 'Some admin records could not be loaded.'
        );
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadAdminData();
    return () => {
      mountedRef.current = false;
    };
  }, [loadAdminData]);

  const handleRetryFirebaseAuth = async () => {
    setAuthBusy(true);
    setActionError(null);
    try {
      await loadAdminData();
    } finally {
      if (mountedRef.current) setAuthBusy(false);
    }
  };

  const handleGoogleFallbackSignIn = async () => {
    setAuthBusy(true);
    setActionError(null);
    try {
      const res = await signInAdminWithGoogleFallback();
      if (!mountedRef.current) return;
      if (res.ok) {
        onAuthWarningChangeRef.current?.(null);
        await loadAdminData();
      } else {
        setActionError(res.message || 'Google sign-in could not be completed.');
      }
    } finally {
      if (mountedRef.current) setAuthBusy(false);
    }
  };

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'Pending Approval' ||
          (o.paymentStatus === 'Pending Verification' && o.status !== 'Cancelled')
      ).length,
    [orders]
  );

  const lowStockCount = useMemo(
    () => collectLowStockAlerts(products, 5).length,
    [products]
  );

  const sidebarGroups: SidebarGroup[] = [
    {
      heading: 'Store',
      items: [
        {
          id: 'overview',
          label: 'Overview & Analytics',
          icon: <BarChart3 className="w-4 h-4" />,
        },
        {
          id: 'orders',
          label: 'Orders & Courier',
          icon: <Package className="w-4 h-4" />,
          badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
          badgeTone: 'amber',
        },
        {
          id: 'products',
          label: 'Products & Matrix',
          icon: <ShoppingBag className="w-4 h-4" />,
          badge: lowStockCount > 0 ? lowStockCount : undefined,
          badgeTone: 'amber',
        },
        {
          id: 'customers',
          label: 'Customers',
          icon: <Users className="w-4 h-4" />,
        },
      ],
    },
    {
      heading: 'Catalog & Checkout',
      items: [
        {
          id: 'categories',
          label: 'Categories',
          icon: <FolderTree className="w-4 h-4" />,
        },
        {
          id: 'coupons',
          label: 'Coupons & Discounts',
          icon: <Tag className="w-4 h-4" />,
        },
        {
          id: 'payments',
          label: 'Payment Methods',
          icon: <CreditCard className="w-4 h-4" />,
        },
      ],
    },
    {
      heading: 'System',
      items: [
        {
          id: 'settings',
          label: 'Storefront CMS & Security',
          icon: <Settings className="w-4 h-4" />,
        },
      ],
    },
  ];

  const handleOrderUpdate = async (
    order: Order,
    updates: {
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      adminNote?: string;
      courierTrackingCode?: string;
    }
  ) => {
    setActionError(null);
    try {
      await updateOrderAdmin(order, updates);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: updates.status,
                paymentStatus: updates.paymentStatus,
                paymentVerified: updates.paymentStatus === 'Verified',
                adminNote: updates.adminNote ?? o.adminNote,
                courierTrackingCode:
                  updates.courierTrackingCode ?? o.courierTrackingCode,
              }
            : o
        )
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Failed to update order.';
      let clean = raw;
      if (raw.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(raw) as { error?: string };
          if (parsed.error) clean = parsed.error;
        } catch {
          // keep raw
        }
      }
      setActionError(clean);
    }
  };

  const handleQuickAdjustStock = async (
    alertItem: LowStockAlertItem,
    delta: number
  ) => {
    const target = products.find((p) => p.id === alertItem.productId);
    if (!target) return;
    setActionError(null);

    let updatedProduct: Product;
    if (alertItem.variantId && target.variants.length > 0) {
      const nextVariants = target.variants.map((v) =>
        v.id === alertItem.variantId
          ? { ...v, stock: Math.max(0, (Number(v.stock) || 0) + delta) }
          : v
      );
      updatedProduct = {
        ...target,
        variants: nextVariants,
        stock: nextVariants.reduce((sum, v) => sum + v.stock, 0),
      };
    } else {
      updatedProduct = {
        ...target,
        stock: Math.max(0, (Number(target.stock) || 0) + delta),
      };
    }

    try {
      await saveProductAdmin(updatedProduct, false);
      onProductsChanged(
        products.map((p) => (p.id === target.id ? updatedProduct : p))
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to adjust stock.'
      );
    }
  };

  const handleToggleMessageStatus = async (msg: ContactMessage) => {
    const nextStatus = msg.status === 'Unread' ? 'Resolved' : 'Unread';
    setActionError(null);
    try {
      await updateContactMessageStatusAdmin(msg.id, nextStatus);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: nextStatus } : m))
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to update contact message status.'
      );
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between gap-6">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B6E68] text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-extrabold text-sm text-[#0F172A] truncate">
                Dhaka Art Nook
              </p>
              <p className="text-[11px] font-medium text-[#64748B]">
                Master Admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close admin sidebar"
            className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-white/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-4" aria-label="Admin sidebar navigation">
          {sidebarGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        active
                          ? 'bg-[#0B6E68] text-white shadow-xs'
                          : 'text-[#475569] hover:bg-white/75 hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-[#E06D2B]/15 text-[#E06D2B]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="bg-white/60 border border-white/80 rounded-xl p-3 space-y-1.5">
        <p className="text-[11px] font-semibold text-[#0F172A]">
          Catalog Footprint
        </p>
        <p className="text-[11px] text-[#64748B] tabular-nums">
          {products.length} products · {categories.length} categories
        </p>
      </div>
    </div>
  );

  return (
    <main className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Desktop Sticky Frosted Glass Left Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-24 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-4">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Collapsible Drawer */}
        {mobileNavOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div className="fixed inset-0 z-[60] lg:hidden flex">
              <div
                className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-xs"
                onClick={() => setMobileNavOpen(false)}
              />
              <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#FDFBF7]/95 backdrop-blur-xl border-r border-white/80 p-4 overflow-y-auto shadow-2xl">
                {renderSidebarContent()}
              </aside>
            </div>,
            document.body
          )}

        {/* Right Workspace: Sticky Top Header + Active Section */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Sticky Top Bar */}
          <header className="sticky top-20 z-20 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open admin menu"
                className="lg:hidden p-2 rounded-xl bg-white/80 border border-slate-200 text-[#0F172A] shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search orders, products, customers..."
                  aria-label="Global admin search"
                  className="w-full h-10 pl-9 pr-3 bg-white/90 border border-slate-200/80 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onViewLiveSite}
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-white/85 border border-slate-200 hover:border-[#0B6E68] text-xs font-semibold text-[#0B6E68] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>View Live Site</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-semibold text-red-700 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </header>

          {/* Optional Firebase Auth Setup Notice */}
          {authWarning && (
            <div
              role="status"
              className="bg-[#E06D2B]/10 border border-[#E06D2B]/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#0F172A]"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-[#E06D2B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-[#0F172A]">
                    Firebase Session Required for Coupons, Inbox & Persistent Writes
                  </p>
                  <p className="text-[#475569] leading-relaxed">
                    {authWarning} Open Firebase Console → Authentication → Sign-in method → enable <strong>Anonymous</strong>, or connect instantly with Google.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleRetryFirebaseAuth}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/85 hover:bg-white border border-slate-200 text-xs font-semibold text-[#0F172A] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${authBusy ? 'animate-spin' : ''}`} />
                  <span>Retry Connection</span>
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleFallbackSignIn}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-[#0B6E68] hover:bg-[#085550] text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  <span>Connect with Google</span>
                </button>
              </div>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-between gap-3 text-xs font-medium text-red-700"
            >
              <span className="break-words">{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error"
                className="p-1 hover:bg-red-100 rounded shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-32 bg-white/65 backdrop-blur-md border border-white/80 rounded-2xl animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <AdminOverviewPanel
                  orders={orders}
                  products={products}
                  messages={messages}
                  onOpenOrdersTab={() => setActiveSection('orders')}
                  onOpenProductsTab={() => setActiveSection('products')}
                  onQuickAdjustStock={handleQuickAdjustStock}
                  onToggleMessageStatus={handleToggleMessageStatus}
                />
              )}

              {activeSection === 'orders' && (
                <AdminOrdersPanel
                  orders={orders}
                  globalSearch={globalSearch}
                  onUpdateOrder={handleOrderUpdate}
                  onDownloadReceipt={onDownloadReceipt}
                />
              )}

              {activeSection === 'products' && (
                <AdminProductsPanel
                  products={products}
                  categories={categories}
                  globalSearch={globalSearch}
                  onProductsChanged={onProductsChanged}
                />
              )}

              {activeSection === 'customers' && (
                <AdminCustomersPanel
                  orders={orders}
                  globalSearch={globalSearch}
                  onDownloadReceipt={onDownloadReceipt}
                />
              )}

              {activeSection === 'categories' && (
                <AdminCategoriesPanel
                  categories={categories}
                  onCategoriesChanged={onCategoriesChanged}
                />
              )}

              {activeSection === 'coupons' && (
                <AdminCouponsPanel
                  coupons={coupons}
                  onCouponsChanged={setCoupons}
                />
              )}

              {activeSection === 'payments' && (
                <AdminPaymentsPanel
                  paymentMethods={paymentMethods}
                  onPaymentsChanged={onPaymentsChanged}
                />
              )}

              {activeSection === 'settings' && (
                <AdminSettingsPanel
                  settings={settings}
                  onSettingsSaved={onSettingsChanged}
                />
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
