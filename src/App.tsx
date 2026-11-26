import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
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
import { AdminDashboard } from './components/AdminDashboard';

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
  const [settings, setSettings] = useState<StorefrontSettings>(INITIAL_SETTINGS);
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

  // Boot Firestore & Load Storefront Data
  useEffect(() => {
    testFirestoreConnection();
    let mounted = true;
    Promise.all([
      fetchStorefrontSettings(),
      fetchCategories(false),
      fetchProducts(false),
      fetchPaymentMethods(false),
    ]).then(([s, c, p, pm]) => {
      if (!mounted) return;
      setSettings(s);
      setCategories(c);
      setProducts(p);
      setPaymentMethods(pm);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Auth Listener & Admin Role Resolution
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user?.email) {
        const adminStatus = await checkIsUserAdmin(user.email);
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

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
    const chosenVariantId = variantId ?? product.variants[0]?.id;
    const pricing = getProductPricing(product, chosenVariantId);
    if (pricing.stock <= 0) return;

    const key = `${product.id}:${chosenVariantId || 'default'}`;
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
          variantId: chosenVariantId,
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
            if (activeView === 'admin' || activeView === 'my-orders') {
              navigate('home');
            }
          }}
        />

        <div className="flex-1">
          {activeView === 'home' && (
            <HomePage
              settings={settings}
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
        />
      </div>
    </ErrorBoundary>
  );
}
