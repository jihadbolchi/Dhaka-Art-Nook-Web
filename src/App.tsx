import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  INITIAL_CATEGORIES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PRODUCTS,
  INITIAL_SAMPLE_TRACKING,
  INITIAL_SETTINGS,
} from './seedData';
import type {
  AppView,
  CartItem,
  Category,
  Coupon,
  DeliveryZone,
  Order,
  PaymentMethod,
  Product,
  StorefrontSettings,
  TrackingRecord,
} from './types';
import {
  clearStoredAdminSession,
  readStoredAdminSession,
} from './utils/authCrypto';
import {
  calculateOrderSummary,
  getProductPricing,
} from './utils/commerce';
import {
  preloadImageUrl,
  readCachedStorefrontSettings,
  resolveInitialHeroState,
  shouldPreloadHeroImageSwap,
} from './utils/settingsCache';
import {
  ensureAdminFirebaseSession,
  fetchCategories,
  fetchPaymentMethods,
  fetchProducts,
  fetchStorefrontSettings,
  logoutAdminSession,
  placeCustomerOrder,
} from './services/dbService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { ShopPage } from './components/ShopPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutPage } from './components/CheckoutPage';
import { OrderConfirmationPage } from './components/OrderConfirmationPage';
import { ReceiptModal } from './components/ReceiptModal';
import { TrackOrderPage } from './components/TrackOrderPage';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';
import { AdminAuthModal } from './components/AdminAuthModal';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);

const CART_STORAGE_KEY = 'dan_cart_v1';
const ORDERS_STORAGE_KEY = 'dan_guest_orders_v1';

function readInitialPathView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin') return 'admin';
  if (path === '/shop') return 'shop';
  if (path === '/track-order') return 'track-order';
  if (path === '/about') return 'about';
  if (path === '/contact') return 'contact';
  return 'home';
}

export default function App() {
  const [adminAuthenticated, setAdminAuthenticated] = useState<boolean>(
    () => readStoredAdminSession() !== null
  );
  const [adminAuthWarning, setAdminAuthWarning] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const [activeView, setActiveView] = useState<AppView>(() => {
    const requested = readInitialPathView();
    if (requested === 'admin' && readStoredAdminSession() === null) {
      return 'home';
    }
    return requested;
  });

  const [heroBoot] = useState(() =>
    resolveInitialHeroState(
      readCachedStorefrontSettings(INITIAL_SETTINGS),
      INITIAL_SETTINGS
    )
  );
  const [settings, setSettings] = useState<StorefrontSettings>(
    heroBoot.initialSettings
  );
  const [settingsReady, setSettingsReady] = useState<boolean>(
    heroBoot.isHeroReady
  );
  const latestHeroImageRef = useRef<string>(
    heroBoot.isHeroReady ? heroBoot.initialSettings.heroImageUrl : ''
  );

  useEffect(() => {
    if (settingsReady) {
      latestHeroImageRef.current = settings.heroImageUrl;
    }
  }, [settings.heroImageUrl, settingsReady]);

  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(
    INITIAL_PAYMENT_METHODS
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>(
    INITIAL_PRODUCTS[0].id
  );

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  const [localOrders, setLocalOrders] = useState<Order[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Order[]) : [];
    } catch {
      return [];
    }
  });
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<
    Order | TrackingRecord | null
  >(null);

  // Sync cart & guest orders to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(localOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [localOrders]);

  // Load Storefront Data from Firebase Firestore
  useEffect(() => {
    let mounted = true;

    fetchStorefrontSettings()
      .then(async (liveSettings) => {
        if (!mounted) return;
        if (
          shouldPreloadHeroImageSwap(
            latestHeroImageRef.current,
            liveSettings.heroImageUrl
          )
        ) {
          await preloadImageUrl(liveSettings.heroImageUrl, 1500);
        }
        if (!mounted) return;
        latestHeroImageRef.current = liveSettings.heroImageUrl;
        setSettings(liveSettings);
        setSettingsReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setSettingsReady(true);
      });

    Promise.all([
      fetchCategories(false),
      fetchProducts(false),
      fetchPaymentMethods(false),
    ]).then(([c, p, pm]) => {
      if (!mounted) return;
      setCategories(c);
      setProducts(p);
      setPaymentMethods(pm);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Restore Firebase Anonymous Auth session if admin unlocked in localStorage
  useEffect(() => {
    let active = true;
    if (!adminAuthenticated) {
      setAdminAuthWarning(null);
      return () => {
        active = false;
      };
    }
    ensureAdminFirebaseSession().then((res) => {
      if (!active) return;
      setAdminAuthWarning(
        res.ok
          ? null
          : res.message ||
              'Firebase Anonymous Authentication must be enabled in Firebase Console to save admin edits.'
      );
    });
    return () => {
      active = false;
    };
  }, [adminAuthenticated]);

  // Strict /admin route guard
  useEffect(() => {
    if (activeView === 'admin' && !adminAuthenticated) {
      setActiveView('home');
      window.history.replaceState(null, '', '/');
    }
  }, [activeView, adminAuthenticated]);

  // Browser back/forward navigation sync
  useEffect(() => {
    const onPop = () => {
      const target = readInitialPathView();
      if (target === 'admin' && !adminAuthenticated) {
        setActiveView('home');
        setAdminModalOpen(true);
      } else {
        setActiveView(target);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [adminAuthenticated]);

  const navigate = (view: AppView) => {
    if (view === 'admin' && !adminAuthenticated) {
      setAdminModalOpen(true);
      return;
    }
    setActiveView(view);
    const pathMap: Partial<Record<AppView, string>> = {
      home: '/',
      shop: '/shop',
      'track-order': '/track-order',
      about: '/about',
      contact: '/contact',
      admin: '/admin',
    };
    const nextPath = pathMap[view];
    if (nextPath && window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminTrigger = () => {
    if (adminAuthenticated) {
      navigate('admin');
    } else {
      setAdminModalOpen(true);
    }
  };

  const handleAdminUnlocked = () => {
    setAdminAuthenticated(true);
    setAdminModalOpen(false);
    setActiveView('admin');
    if (window.location.pathname !== '/admin') {
      window.history.pushState(null, '', '/admin');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminLogout = () => {
    clearStoredAdminSession();
    void logoutAdminSession();
    setAdminAuthenticated(false);
    setAdminAuthWarning(null);
    setActiveView('home');
    window.history.pushState(null, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addItemToCart = (
    product: Product,
    variantId?: string,
    qty = 1,
    openDrawer = true
  ) => {
    const defaultVariant =
      product.variants.find((v) => v.stock > 0) ?? product.variants[0];
    const chosenVariantId = variantId ?? defaultVariant?.id;
    const pricing = getProductPricing(product, chosenVariantId);
    if (pricing.stock <= 0) return;

    const resolvedVariantId = pricing.variantId;
    const key = `${product.id}:${resolvedVariantId || 'default'}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(pricing.stock, existing.quantity + qty);
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: nextQty } : i
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          title: product.title,
          image: product.images[0] || '',
          variantId: resolvedVariantId,
          variantLabel: pricing.variantLabel,
          unitPrice: pricing.effectivePrice,
          regularPrice: pricing.regularPrice,
          quantity: Math.min(pricing.stock, qty),
          maxStock: pricing.stock,
        },
      ];
    });
    if (openDrawer) {
      setCartOpen(true);
    }
  };

  const updateCartQty = (key: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.key === key ? { ...i, quantity: Math.min(i.maxStock, nextQty) } : i
      )
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const handleCheckoutSubmit = async (payload: {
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
  }) => {
    const summary = calculateOrderSummary(
      cart,
      payload.deliveryZone,
      settings,
      payload.coupon
    );

    const { order, updatedProducts } = await placeCustomerOrder({
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      customerEmail: payload.customerEmail || null,
      deliveryZone: payload.deliveryZone,
      deliveryAddress: payload.deliveryAddress,
      orderNote: payload.orderNote,
      items: cart,
      subtotal: summary.subtotal,
      discountAmount: summary.discountAmount,
      couponCode: payload.coupon?.code ?? null,
      deliveryCharge: summary.deliveryCharge,
      total: summary.total,
      paymentMethod: payload.paymentMethod,
      senderNumber: payload.senderNumber,
      trxId: payload.trxId,
      currentProducts: products,
    });

    setProducts(updatedProducts);
    setLocalOrders((prev) => [order, ...prev]);
    setLastPlacedOrder(order);
    setCart([]);
    navigate('order-confirmation');
  };

  const activeProduct =
    products.find((p) => p.id === selectedProductId) || products[0];
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Sync dynamic page title, meta description, canonical URL, and Product JSON-LD
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const viewTitles: Record<AppView, string> = {
      home: 'Dhaka Art Nook — Art & Craft Supplies Store BD',
      shop: 'Shop All Art & Craft Supplies — Dhaka Art Nook',
      product: activeProduct
        ? `${activeProduct.title} — Dhaka Art Nook`
        : 'Product Details — Dhaka Art Nook',
      checkout: 'Checkout — Dhaka Art Nook',
      'order-confirmation': 'Order Confirmed — Dhaka Art Nook',
      'track-order': 'Track Your Order — Dhaka Art Nook',
      about: 'About Us — Dhaka Art Nook',
      contact: 'Contact Us — Dhaka Art Nook',
      admin: 'Admin Dashboard — Dhaka Art Nook',
    };
    const nextTitle = viewTitles[activeView] || viewTitles.home;
    document.title = nextTitle;

    const nextDesc =
      activeView === 'product' && activeProduct
        ? activeProduct.description.slice(0, 158)
        : 'Shop epoxy resin, gypsum, soy wax, acrylic paints, brushes, canvas & block print supplies across Bangladesh at Dhaka Art Nook.';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', nextDesc);

    const canonicalUrl = window.location.origin + window.location.pathname;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const existingProductLd = document.getElementById('dan-product-ld');
    if (activeView === 'product' && activeProduct) {
      const pricing = getProductPricing(activeProduct);
      const ldJson = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: activeProduct.title,
        description: activeProduct.description,
        category: activeProduct.categoryName,
        image: activeProduct.images,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'BDT',
          price: pricing.effectivePrice,
          availability:
            pricing.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
      };
      const script = existingProductLd || document.createElement('script');
      script.id = 'dan-product-ld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(ldJson);
      if (!existingProductLd) {
        document.head.appendChild(script);
      }
    } else if (existingProductLd) {
      existingProductLd.remove();
    }
  }, [activeView, activeProduct]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col relative bg-[#FDFBF7] text-[#0F172A]">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div
            className="absolute -top-28 -left-24 w-[62vw] max-w-[780px] h-[52vh] max-h-[560px] rounded-full blur-3xl opacity-90"
            style={{
              background:
                'radial-gradient(circle at 38% 42%, #EFE0CA 0%, #F5E8D7 48%, rgba(253, 251, 247, 0) 76%)',
            }}
          />
          <div
            className="absolute top-[22%] -right-24 w-[58vw] max-w-[740px] h-[56vh] max-h-[600px] rounded-full blur-3xl opacity-90"
            style={{
              background:
                'radial-gradient(circle at 60% 45%, #EBD8BE 0%, #EFE0CA 44%, rgba(253, 251, 247, 0) 75%)',
            }}
          />
          <div
            className="absolute -bottom-32 left-[12%] w-[72vw] max-w-[920px] h-[52vh] max-h-[540px] rounded-full blur-3xl opacity-85"
            style={{
              background:
                'radial-gradient(circle at 48% 55%, #EFE0CA 0%, #F5E8D7 46%, rgba(253, 251, 247, 0) 76%)',
            }}
          />
          <div
            className="absolute bottom-[8%] -right-16 w-[46vw] max-w-[560px] h-[44vh] max-h-[460px] rounded-full blur-3xl opacity-75"
            style={{
              background:
                'radial-gradient(circle at 55% 55%, #EBD8BE 0%, #F5E8D7 50%, rgba(253, 251, 247, 0) 78%)',
            }}
          />
        </div>

        {settings.announcementText?.trim() && (
          <div className="relative z-10 bg-[#0B6E68] text-white text-center text-xs sm:text-sm font-medium px-4 py-1.5 no-print">
            {settings.announcementText}
          </div>
        )}

        <Header
          settings={settings}
          activeView={activeView}
          onNavigate={navigate}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          searchQuery={searchQuery}
          onSearchSubmit={(q) => {
            setSearchQuery(q);
            navigate('shop');
          }}
        />

        <div className="relative z-10 flex-1">
          {activeView === 'home' && (
            <HomePage
              settings={settings}
              heroReady={settingsReady}
              categories={categories}
              products={products}
              onShopNow={(catId) => {
                setSelectedCategoryId(catId || 'all');
                navigate('shop');
              }}
              onSelectProduct={(prod) => {
                setSelectedProductId(prod.id);
                navigate('product');
              }}
              onQuickAdd={(prod) => addItemToCart(prod, undefined, 1, true)}
            />
          )}

          {activeView === 'shop' && (
            <ShopPage
              categories={categories}
              products={products}
              selectedCategoryId={selectedCategoryId}
              onCategoryChange={setSelectedCategoryId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectProduct={(prod) => {
                setSelectedProductId(prod.id);
                navigate('product');
              }}
              onQuickAdd={(prod) => addItemToCart(prod, undefined, 1, true)}
            />
          )}

          {activeView === 'product' && activeProduct && (
            <ProductDetailPage
              product={activeProduct}
              settings={settings}
              onBack={() => navigate('shop')}
              onAddToCart={(prod, vId, qty) =>
                addItemToCart(prod, vId, qty, true)
              }
              onBuyNow={(prod, vId, qty) => {
                addItemToCart(prod, vId, qty, false);
                navigate('checkout');
              }}
            />
          )}

          {activeView === 'checkout' && (
            <CheckoutPage
              items={cart}
              settings={settings}
              paymentMethods={paymentMethods}
              onBackToShop={() => navigate('shop')}
              onSubmitOrder={handleCheckoutSubmit}
            />
          )}

          {activeView === 'order-confirmation' && lastPlacedOrder && (
            <OrderConfirmationPage
              order={lastPlacedOrder}
              onDownloadReceipt={() => setReceiptTarget(lastPlacedOrder)}
              onTrackOrder={() => navigate('track-order')}
              onContinueShopping={() => navigate('shop')}
            />
          )}

          {activeView === 'track-order' && (
            <TrackOrderPage
              localOrders={localOrders}
              sampleOrder={INITIAL_SAMPLE_TRACKING}
              initialTrackingCode={lastPlacedOrder?.trackingCode || ''}
              initialPhone={lastPlacedOrder?.customerPhone || ''}
              onDownloadReceipt={(rec) => setReceiptTarget(rec)}
            />
          )}

          {activeView === 'about' && (
            <AboutPage
              settings={settings}
              onBrowseShop={() => navigate('shop')}
              onContactUs={() => navigate('contact')}
            />
          )}

          {activeView === 'contact' && <ContactPage settings={settings} />}

          {activeView === 'admin' && adminAuthenticated && (
            <Suspense
              fallback={
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                  <div className="h-40 rounded-2xl bg-[#F8FAFC] border border-slate-200 animate-pulse" />
                </div>
              }
            >
              <AdminDashboard
                products={products}
                categories={categories}
                paymentMethods={paymentMethods}
                settings={settings}
                authWarning={adminAuthWarning}
                onAuthWarningChange={setAdminAuthWarning}
                onProductsChanged={setProducts}
                onCategoriesChanged={setCategories}
                onPaymentsChanged={setPaymentMethods}
                onSettingsChanged={setSettings}
                onDownloadReceipt={(ord) => setReceiptTarget(ord)}
                onViewLiveSite={() => navigate('home')}
                onLogout={handleAdminLogout}
              />
            </Suspense>
          )}
        </div>

        <Footer
          settings={settings}
          onNavigate={navigate}
          onOpenAdminModal={handleOpenAdminTrigger}
        />

        {adminAuthenticated && activeView !== 'admin' && (
          <button
            type="button"
            onClick={() => navigate('admin')}
            className="fixed bottom-5 left-4 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0B6E68]/95 hover:bg-[#085550] text-white text-xs font-semibold shadow-lg backdrop-blur-md border border-white/25 transition-all hover:-translate-y-0.5 no-print"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Back to Admin</span>
          </button>
        )}

        <CartDrawer
          open={cartOpen}
          items={cart}
          freeDeliveryThreshold={settings.freeDeliveryMinOrder ?? 0}
          insideDhakaCharge={settings.deliveryChargeInsideDhaka}
          outsideDhakaCharge={settings.deliveryChargeOutsideDhaka}
          onClose={() => setCartOpen(false)}
          onUpdateQty={updateCartQty}
          onRemoveItem={removeCartItem}
          onProceedToCheckout={() => {
            setCartOpen(false);
            navigate('checkout');
          }}
        />

        <ReceiptModal
          open={Boolean(receiptTarget)}
          order={receiptTarget}
          settings={settings}
          onClose={() => setReceiptTarget(null)}
        />

        <AdminAuthModal
          open={adminModalOpen}
          onClose={() => setAdminModalOpen(false)}
          onSuccess={handleAdminUnlocked}
        />
      </div>
    </ErrorBoundary>
  );
}
