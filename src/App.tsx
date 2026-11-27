import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  completeRedirectSignIn,
  ensureAuthPersistence,
  signOutUser,
  testFirestoreConnection,
} from './firebase';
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
  checkIsUserAdmin,
  fetchCategories,
  fetchPaymentMethods,
  fetchProducts,
  fetchStorefrontSettings,
  placeCustomerOrder,
} from './services/storeService';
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
import { AuthModal } from './components/AuthModal';
import { MyOrdersPage } from './components/MyOrdersPage';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';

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
  const [activeView, setActiveView] = useState<AppView>(readInitialPathView);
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

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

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

  // Boot Firestore & Load Storefront Data (Settings decoupled for fastest hero display)
  useEffect(() => {
    void testFirestoreConnection();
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

  // Auth Listener, Redirect Completion & Admin Role Resolution
  useEffect(() => {
    void ensureAuthPersistence();
    void completeRedirectSignIn().then((redirectUser) => {
      if (redirectUser) {
        const label = redirectUser.displayName || redirectUser.email || 'Account';
        setAuthNotice(`Signed in with Google as ${label}.`);
      }
    });
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user?.email) {
        const adminStatus = await checkIsUserAdmin(
          user.email,
          user.emailVerified
        );
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authNotice) return;
    const timer = window.setTimeout(() => setAuthNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [authNotice]);

  // Strict /admin route guard: redirect unauthorized users away from /admin
  useEffect(() => {
    if (authReady && activeView === 'admin' && !isAdmin) {
      setActiveView('home');
      window.history.replaceState(null, '', '/');
    }
  }, [authReady, activeView, isAdmin]);

  // Browser back/forward navigation sync
  useEffect(() => {
    const onPop = () => {
      setActiveView(readInitialPathView());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (view: AppView) => {
    if (view === 'admin' && !isAdmin) {
      setActiveView('home');
      window.history.pushState(null, '', '/');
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
      userId: currentUser?.uid ?? null,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      customerEmail: payload.customerEmail || currentUser?.email || null,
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
      'my-orders': 'My Order History — Dhaka Art Nook',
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
      <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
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
          currentUser={currentUser}
          isAdmin={isAdmin}
          onOpenAuth={() => setAuthModalOpen(true)}
          onSignOut={() => {
            signOutUser();
            setAuthNotice('You have signed out.');
            if (activeView === 'admin' || activeView === 'my-orders') {
              navigate('home');
            }
          }}
        />

        {authNotice && (
          <div className="bg-[#00685B]/10 border-b border-[#00685B]/20 px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-[#00685B] flex items-center justify-center gap-3 no-print">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-[#00685B] hover:underline text-xs font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1">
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
              currentUser={currentUser}
              onBack={() => navigate('shop')}
              onAddToCart={(prod, vId, qty) =>
                addItemToCart(prod, vId, qty, true)
              }
              onBuyNow={(prod, vId, qty) => {
                addItemToCart(prod, vId, qty, false);
                navigate('checkout');
              }}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {activeView === 'checkout' && (
            <CheckoutPage
              items={cart}
              settings={settings}
              paymentMethods={paymentMethods}
              currentUser={currentUser}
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

          {activeView === 'my-orders' && (
            <MyOrdersPage
              currentUser={currentUser}
              localOrders={localOrders}
              onDownloadReceipt={(ord) => setReceiptTarget(ord)}
              onBrowseShop={() => navigate('shop')}
              onOpenAuth={() => setAuthModalOpen(true)}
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

          {activeView === 'admin' && isAdmin && currentUser && (
            <Suspense
              fallback={
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                  <div className="h-40 rounded-2xl bg-[#F8FAFC] border border-slate-200 animate-pulse" />
                </div>
              }
            >
              <AdminDashboard
                currentUser={currentUser}
                products={products}
                categories={categories}
                paymentMethods={paymentMethods}
                settings={settings}
                onProductsChanged={setProducts}
                onCategoriesChanged={setCategories}
                onPaymentsChanged={setPaymentMethods}
                onSettingsChanged={setSettings}
                onDownloadReceipt={(ord) => setReceiptTarget(ord)}
              />
            </Suspense>
          )}
        </div>

        <Footer settings={settings} onNavigate={navigate} />

        <CartDrawer
          open={cartOpen}
          items={cart}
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

        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={(user, isNewAccount) => {
            setCurrentUser(user);
            if (user.email) {
              void checkIsUserAdmin(user.email, user.emailVerified).then(
                setIsAdmin
              );
            }
            const displayLabel = user.displayName || user.email || 'Account';
            setAuthNotice(
              isNewAccount
                ? `Welcome, ${displayLabel}! Your account is ready.`
                : `Signed in as ${displayLabel}.`
            );
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
