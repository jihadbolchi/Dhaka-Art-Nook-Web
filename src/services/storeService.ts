import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from '../seedData';
import type {
  AdminUser,
  CartItem,
  Category,
  ContactMessage,
  Coupon,
  DeliveryZone,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  Review,
  StorefrontSettings,
  TrackingRecord,
} from '../types';
import {
  buildTrackingKey,
  deductStockFromProduct,
  generateTrackingCode,
  isMasterAdminEmail,
  normalizePhone,
  resolveAuthoritativeOrder,
  safeImageUrl,
} from '../utils/commerce';
import {
  parseFirestoreRestSettings,
  preloadImageUrl,
  readCachedStorefrontSettings,
  sanitizeStorefrontSettings,
  writeCachedStorefrontSettings,
} from '../utils/settingsCache';

function timestampToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

let inFlightSettingsPromise: Promise<StorefrontSettings> | null = null;

async function fetchStorefrontSettingsFromRest(): Promise<StorefrontSettings | null> {
  const projectId = appletFirebaseConfig.projectId;
  const databaseId = appletFirebaseConfig.firestoreDatabaseId || '(default)';
  if (
    !projectId ||
    projectId.startsWith('YOUR_') ||
    typeof fetch === 'undefined'
  ) {
    return null;
  }
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof globalThis.setTimeout === 'function'
      ? globalThis.setTimeout(() => controller.abort(), 3500)
      : null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/settings/storefront`;
    const response = await fetch(url, {
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!response.ok) return null;
    const json: unknown = await response.json();
    return parseFirestoreRestSettings(json, INITIAL_SETTINGS);
  } catch {
    return null;
  } finally {
    if (timer !== null && typeof globalThis.clearTimeout === 'function') {
      globalThis.clearTimeout(timer);
    }
  }
}

function firstNonNullSettings(
  promises: Promise<StorefrontSettings | null>[]
): Promise<StorefrontSettings | null> {
  return new Promise((resolve) => {
    let remaining = promises.length;
    if (remaining === 0) {
      resolve(null);
      return;
    }
    let settled = false;
    promises.forEach((p) => {
      p.then((val) => {
        if (!settled && val) {
          settled = true;
          resolve(val);
          return;
        }
        remaining -= 1;
        if (!settled && remaining === 0) {
          resolve(null);
        }
      }).catch(() => {
        remaining -= 1;
        if (!settled && remaining === 0) {
          resolve(null);
        }
      });
    });
  });
}

export function prefetchStorefrontSettings(
  forceRefresh = false
): Promise<StorefrontSettings> {
  if (!forceRefresh && inFlightSettingsPromise) {
    return inFlightSettingsPromise;
  }

  const task = (async () => {
    const restPromise = fetchStorefrontSettingsFromRest();
    const sdkPromise = getDoc(doc(db, 'settings', 'storefront'))
      .then((snap) => {
        if (!snap.exists()) return null;
        return sanitizeStorefrontSettings(snap.data(), INITIAL_SETTINGS);
      })
      .catch(() => null);

    try {
      const liveSettings = await firstNonNullSettings([restPromise, sdkPromise]);
      if (liveSettings) {
        writeCachedStorefrontSettings(liveSettings, INITIAL_SETTINGS);
        return liveSettings;
      }
      return readCachedStorefrontSettings(INITIAL_SETTINGS) ?? INITIAL_SETTINGS;
    } catch (error) {
      console.warn('Using storefront settings cache/fallback:', error);
      return readCachedStorefrontSettings(INITIAL_SETTINGS) ?? INITIAL_SETTINGS;
    }
  })();

  const tracked = task.finally(() => {
    if (inFlightSettingsPromise === tracked) {
      inFlightSettingsPromise = null;
    }
  });
  inFlightSettingsPromise = tracked;
  return tracked;
}

export async function fetchStorefrontSettings(): Promise<StorefrontSettings> {
  return prefetchStorefrontSettings(false);
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'categories'))
      : query(collection(db, 'categories'), where('active', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return includeInactive
        ? INITIAL_CATEGORIES
        : INITIAL_CATEGORIES.filter((c) => c.active);
    }
    const list = snap.docs.map((d) => d.data() as Category);
    return list.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    console.warn('Using initial categories fallback:', error);
    return INITIAL_CATEGORIES;
  }
}

export async function fetchProducts(includeInactive = false): Promise<Product[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'products'))
      : query(collection(db, 'products'), where('active', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return includeInactive
        ? INITIAL_PRODUCTS
        : INITIAL_PRODUCTS.filter((p) => p.active);
    }
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    console.warn('Using initial products fallback:', error);
    return INITIAL_PRODUCTS;
  }
}

export async function fetchPaymentMethods(
  includeInactive = false
): Promise<PaymentMethod[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'paymentMethods'))
      : query(collection(db, 'paymentMethods'), where('active', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      const base = INITIAL_PAYMENT_METHODS;
      return (includeInactive ? base : base.filter((m) => m.active)).sort(
        (a, b) => a.sortOrder - b.sortOrder
      );
    }
    return snap.docs
      .map((d) => d.data() as PaymentMethod)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    console.warn('Using initial payment methods fallback:', error);
    return INITIAL_PAYMENT_METHODS.filter((m) => includeInactive || m.active);
  }
}

export async function validatePromoCode(codeInput: string): Promise<Coupon | null> {
  const code = codeInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) return null;
  try {
    const snap = await getDoc(doc(db, 'coupons', code));
    if (snap.exists()) {
      return snap.data() as Coupon;
    }
    const settingsSnap = await getDoc(doc(db, 'settings', 'storefront')).catch(() => null);
    if (settingsSnap && settingsSnap.exists()) {
      return null;
    }
  } catch (err) {
    const codeStr =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (codeStr.includes('permission-denied')) {
      return null;
    }
    const settingsSnap = await getDoc(doc(db, 'settings', 'storefront')).catch(() => null);
    if (settingsSnap && settingsSnap.exists()) {
      return null;
    }
  }
  return INITIAL_COUPONS.find((c) => c.code === code && c.active) ?? null;
}

export async function fetchProductReviews(productId: string): Promise<Review[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data() as Review;
      return {
        ...data,
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
    return list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    console.warn('Failed to load reviews from Firestore:', error);
    return [];
  }
}

export async function submitProductReview(input: {
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    id,
    productId: input.productId,
    userId: input.userId,
    authorName: input.authorName.trim().slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    comment: input.comment.trim().slice(0, 1000),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reviews', id), payload);
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function placeCustomerOrder(params: {
  userId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryZone: DeliveryZone;
  deliveryAddress: string;
  orderNote?: string;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  deliveryCharge: number;
  total: number;
  paymentMethod: PaymentMethod;
  senderNumber?: string;
  trxId?: string;
  currentProducts: Product[];
}): Promise<{ order: Order; updatedProducts: Product[] }> {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const trackingCode = generateTrackingCode();
  const normalizedPhone = normalizePhone(params.customerPhone);
  const trackingKey = buildTrackingKey(trackingCode, normalizedPhone);

  const affectedProductIds = Array.from(
    new Set(params.items.map((i) => i.productId))
  );

  // Fetch authoritative storefront settings, payment method, live coupon, and live product docs before committing
  let paymentMethodDenied = false;
  const [liveSettings, livePaymentSnap, liveCoupon, existingSnaps] = await Promise.all([
    fetchStorefrontSettings(),
    getDoc(doc(db, 'paymentMethods', params.paymentMethod.id)).catch((err) => {
      const codeStr =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (codeStr.includes('permission-denied')) {
        paymentMethodDenied = true;
      }
      return null;
    }),
    params.couponCode ? validatePromoCode(params.couponCode) : Promise.resolve(null),
    Promise.all(affectedProductIds.map((pid) => getDoc(doc(db, 'products', pid)))),
  ]);

  if (paymentMethodDenied) {
    throw new Error(`Payment method "${params.paymentMethod.name}" is currently unavailable.`);
  }

  const authoritativePaymentMethod =
    livePaymentSnap && livePaymentSnap.exists()
      ? (livePaymentSnap.data() as PaymentMethod)
      : params.paymentMethod;

  if (authoritativePaymentMethod.requiresTrxId) {
    const senderDigits = normalizePhone(params.senderNumber || '');
    const cleanTrx = (params.trxId || '').trim();
    if (senderDigits.length < 10 || cleanTrx.length < 4) {
      throw new Error(
        `Please enter your ${authoritativePaymentMethod.name} sender number and Transaction ID (TrxID).`
      );
    }
  }

  const liveFirestoreProducts = new Map<string, Product>();
  existingSnaps.forEach((snap) => {
    if (snap.exists()) {
      liveFirestoreProducts.set(snap.id, snap.data() as Product);
    }
  });

  const mergedCatalog = params.currentProducts.map(
    (p) => liveFirestoreProducts.get(p.id) ?? p
  );
  liveFirestoreProducts.forEach((p, id) => {
    if (!mergedCatalog.some((c) => c.id === id)) {
      mergedCatalog.push(p);
    }
  });

  const authoritative = resolveAuthoritativeOrder({
    items: params.items,
    catalogProducts: mergedCatalog,
    deliveryZone: params.deliveryZone,
    settings: liveSettings,
    coupon: liveCoupon,
    paymentMethod: authoritativePaymentMethod,
  });

  // Guard against legacy product documents whose top-level stock is 0 despite variant stock
  liveFirestoreProducts.forEach((liveProduct) => {
    if (liveProduct.stock <= 0) {
      throw new Error(`"${liveProduct.title}" is currently out of stock.`);
    }
  });

  const orderItems: OrderItem[] = authoritative.resolvedItems.map((item) => ({
    productId: item.productId,
    title: item.title,
    ...(item.variantId ? { variantId: item.variantId } : {}),
    ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
    image: item.image,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    lineTotal: item.unitPrice * item.quantity,
  }));

  const paymentStatus: PaymentStatus = authoritativePaymentMethod.requiresTrxId
    ? 'Pending Verification'
    : 'COD';

  const cleanEmail = params.customerEmail?.trim().slice(0, 128) || null;
  const cleanSender = authoritativePaymentMethod.requiresTrxId
    ? normalizePhone(params.senderNumber || '').slice(0, 40)
    : '';
  const cleanTrxId = authoritativePaymentMethod.requiresTrxId
    ? (params.trxId || '').trim().slice(0, 64)
    : '';

  const orderPayload: Record<string, unknown> = {
    id: orderId,
    trackingCode,
    userId: params.userId ?? null,
    customerName: params.customerName.trim().slice(0, 100),
    customerPhone: normalizedPhone,
    customerEmail: cleanEmail,
    deliveryZone: params.deliveryZone,
    deliveryAddress: params.deliveryAddress.trim().slice(0, 400),
    orderNote: params.orderNote?.trim().slice(0, 400) || '',
    items: orderItems,
    subtotal: authoritative.subtotal,
    discountAmount: authoritative.discountAmount,
    couponCode: authoritative.couponCode,
    deliveryCharge: authoritative.deliveryCharge,
    total: authoritative.total,
    paymentMethodId: authoritativePaymentMethod.id.slice(0, 64),
    paymentMethodName: authoritativePaymentMethod.name.slice(0, 64),
    senderNumber: cleanSender,
    trxId: cleanTrxId,
    paymentStatus,
    status: 'Pending Approval' as OrderStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Public tracking collection omits residential address, senderNumber, and trxId PII
  const trackingPayload: Record<string, unknown> = {
    orderId,
    trackingCode,
    customerName: orderPayload.customerName,
    customerPhone: normalizedPhone,
    deliveryZone: params.deliveryZone,
    items: orderItems,
    subtotal: authoritative.subtotal,
    discountAmount: authoritative.discountAmount,
    couponCode: authoritative.couponCode,
    deliveryCharge: authoritative.deliveryCharge,
    total: authoritative.total,
    paymentMethodName: orderPayload.paymentMethodName,
    paymentStatus,
    status: 'Pending Approval' as OrderStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const updatedProducts = mergedCatalog.map((product) => {
    if (!affectedProductIds.includes(product.id)) return product;
    const orderedForProd = authoritative.resolvedItems
      .filter((i) => i.productId === product.id)
      .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
    return deductStockFromProduct(product, orderedForProd);
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderPayload);
    batch.set(doc(db, 'tracking', trackingKey), trackingPayload);

    liveFirestoreProducts.forEach((liveProduct) => {
      const orderedForProd = authoritative.resolvedItems
        .filter((i) => i.productId === liveProduct.id)
        .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
      const nextProd = deductStockFromProduct(liveProduct, orderedForProd);
      batch.update(doc(db, 'products', liveProduct.id), {
        stock: nextProd.stock,
        variants: nextProd.variants,
        lastOrderId: orderId,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  const finalOrder: Order = {
    id: orderId,
    trackingCode,
    userId: params.userId ?? null,
    customerName: String(orderPayload.customerName),
    customerPhone: normalizedPhone,
    customerEmail: (orderPayload.customerEmail as string | null) ?? null,
    deliveryZone: params.deliveryZone,
    deliveryAddress: String(orderPayload.deliveryAddress),
    orderNote: String(orderPayload.orderNote),
    items: orderItems,
    subtotal: authoritative.subtotal,
    discountAmount: authoritative.discountAmount,
    couponCode: authoritative.couponCode,
    deliveryCharge: authoritative.deliveryCharge,
    total: authoritative.total,
    paymentMethodId: params.paymentMethod.id,
    paymentMethodName: params.paymentMethod.name,
    senderNumber: String(orderPayload.senderNumber),
    trxId: String(orderPayload.trxId),
    paymentStatus,
    status: 'Pending Approval',
    createdAtMs: Date.now(),
  };

  return { order: finalOrder, updatedProducts };
}

export async function lookupOrderTracking(
  trackingCode: string,
  phone: string
): Promise<TrackingRecord | null> {
  const key = buildTrackingKey(trackingCode, phone);
  try {
    const snap = await getDoc(doc(db, 'tracking', key));
    if (snap.exists()) {
      const data = snap.data() as TrackingRecord;
      return {
        ...data,
        createdAtMs: timestampToMs(data.createdAt),
      };
    }
    return null;
  } catch (error) {
    console.warn('Firestore tracking lookup failed:', error);
    return null;
  }
}

export async function fetchUserOrders(userId: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Order;
      return {
        ...data,
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
  } catch (error) {
    // If composite index isn't ready yet, retry without orderBy and sort in memory
    try {
      const fallbackQ = query(
        collection(db, 'orders'),
        where('userId', '==', userId)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => {
          const data = d.data() as Order;
          return {
            ...data,
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
    } catch (innerErr) {
      handleFirestoreError(innerErr ?? error, OperationType.LIST, 'orders');
    }
  }
}

export async function submitContactMessage(input: {
  name: string;
  email?: string;
  phone: string;
  subject?: string;
  message: string;
}): Promise<void> {
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'contactMessages', id), {
      id,
      name: input.name.trim().slice(0, 100),
      email: input.email?.trim().slice(0, 128) || '',
      phone: normalizePhone(input.phone) || input.phone.trim().slice(0, 24),
      subject: input.subject?.trim().slice(0, 160) || 'General Inquiry',
      message: input.message.trim().slice(0, 2000),
      status: 'Unread',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactMessages/${id}`);
  }
}

// --- Admin Role & Seed Helpers ---

export async function checkIsUserAdmin(
  email?: string | null,
  emailVerified = false
): Promise<boolean> {
  if (!email || !emailVerified) return false;
  const normalized = email.trim().toLowerCase();
  if (isMasterAdminEmail(normalized)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', normalized));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedFirestoreIfEmpty(): Promise<void> {
  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'storefront'));
    const prodSnap = await getDocs(collection(db, 'products'));
    if (settingsSnap.exists() && !prodSnap.empty) {
      return;
    }

    const batch = writeBatch(db);
    if (!settingsSnap.exists()) {
      batch.set(doc(db, 'settings', 'storefront'), {
        ...INITIAL_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }

    const catSnap = await getDocs(collection(db, 'categories'));
    if (catSnap.empty) {
      INITIAL_CATEGORIES.forEach((cat) => {
        batch.set(doc(db, 'categories', cat.id), cat);
      });
    }

    if (prodSnap.empty) {
      INITIAL_PRODUCTS.forEach((prod) => {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          offerPrice: prod.offerPrice ?? null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    const couponSnap = await getDocs(collection(db, 'coupons'));
    if (couponSnap.empty) {
      INITIAL_COUPONS.forEach((c) => {
        batch.set(doc(db, 'coupons', c.code), c);
      });
    }

    const pmSnap = await getDocs(collection(db, 'paymentMethods'));
    if (pmSnap.empty) {
      INITIAL_PAYMENT_METHODS.forEach((pm) => {
        batch.set(doc(db, 'paymentMethods', pm.id), pm);
      });
    }

    await batch.commit();
  } catch (error) {
    console.warn('Firestore seed check skipped:', error);
  }
}

// --- Admin CRUD Services ---

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const snap = await getDocs(collection(db, 'orders'));
    return snap.docs
      .map((d) => {
        const data = d.data() as Order;
        return {
          ...data,
          createdAtMs: timestampToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function updateOrderAdmin(
  order: Order,
  updates: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    adminNote?: string;
  }
): Promise<void> {
  const trackingKey = buildTrackingKey(order.trackingCode, order.customerPhone);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: updates.status,
      paymentStatus: updates.paymentStatus,
      adminNote: updates.adminNote ?? order.adminNote ?? '',
      updatedAt: serverTimestamp(),
    });
    const trackingRef = doc(db, 'tracking', trackingKey);
    const trackingSnap = await getDoc(trackingRef);
    if (trackingSnap.exists()) {
      batch.update(trackingRef, {
        status: updates.status,
        paymentStatus: updates.paymentStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function saveProductAdmin(
  product: Product,
  isNew: boolean
): Promise<void> {
  const cleanVariants = (product.variants || []).map((v) => ({
    id: v.id,
    label: v.label.trim(),
    regularPrice: Math.max(0, Number(v.regularPrice) || 0),
    offerPrice:
      v.offerPrice !== null && v.offerPrice !== undefined && v.offerPrice !== 0
        ? Math.max(0, Number(v.offerPrice))
        : null,
    stock: Math.max(0, Math.round(Number(v.stock) || 0)),
  }));

  const syncedStock =
    cleanVariants.length > 0
      ? cleanVariants.reduce((sum, v) => sum + v.stock, 0)
      : Math.max(0, Math.round(Number(product.stock) || 0));

  const cleanProduct = {
    id: product.id,
    title: product.title.trim(),
    slug: product.slug || product.id,
    categoryId: product.categoryId,
    categoryName: product.categoryName,
    description: product.description.trim(),
    images: product.images.map((u) => safeImageUrl(u)).filter(Boolean),
    regularPrice: Math.max(0, Number(product.regularPrice) || 0),
    offerPrice:
      product.offerPrice !== null &&
      product.offerPrice !== undefined &&
      product.offerPrice !== 0
        ? Math.max(0, Number(product.offerPrice))
        : null,
    stock: syncedStock,
    featured: Boolean(product.featured),
    bestSeller: Boolean(product.bestSeller),
    isDeal: Boolean(product.isDeal),
    active: Boolean(product.active),
    variants: cleanVariants,
  };

  try {
    const ref = doc(db, 'products', product.id);
    if (isNew) {
      await setDoc(ref, {
        ...cleanProduct,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, {
          ...cleanProduct,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...cleanProduct,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveCategoryAdmin(category: Category): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', category.id), {
      id: category.id,
      name: category.name.trim(),
      imageUrl: safeImageUrl(category.imageUrl),
      sortOrder: Number(category.sortOrder) || 1,
      active: Boolean(category.active),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `categories/${category.id}`
    );
  }
}

export async function deleteCategoryAdmin(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function fetchCouponsAdmin(): Promise<Coupon[]> {
  try {
    const snap = await getDocs(collection(db, 'coupons'));
    if (snap.empty) return INITIAL_COUPONS;
    return snap.docs.map((d) => d.data() as Coupon);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coupons');
  }
}

export async function saveCouponAdmin(coupon: Coupon): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  try {
    await setDoc(doc(db, 'coupons', code), {
      code,
      discountType: coupon.discountType,
      value: Number(coupon.value) || 0,
      minOrderAmount: Number(coupon.minOrderAmount) || 0,
      active: Boolean(coupon.active),
      description: coupon.description?.trim() || '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `coupons/${code}`);
  }
}

export async function deleteCouponAdmin(code: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupons/${code}`);
  }
}

export async function savePaymentMethodAdmin(pm: PaymentMethod): Promise<void> {
  try {
    await setDoc(doc(db, 'paymentMethods', pm.id), {
      id: pm.id,
      name: pm.name.trim(),
      type: pm.type,
      accountNumber: pm.accountNumber?.trim() || '',
      accountType: pm.accountType,
      instructions: pm.instructions.trim(),
      requiresTrxId: Boolean(pm.requiresTrxId),
      active: Boolean(pm.active),
      sortOrder: Number(pm.sortOrder) || 1,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `paymentMethods/${pm.id}`);
  }
}

export async function deletePaymentMethodAdmin(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'paymentMethods', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `paymentMethods/${id}`);
  }
}

export async function saveStorefrontSettingsAdmin(
  settings: StorefrontSettings
): Promise<void> {
  const cleanSettings: StorefrontSettings = {
    logoUrl: safeImageUrl(settings.logoUrl),
    heroHeadline: settings.heroHeadline.trim(),
    heroSubtitle: settings.heroSubtitle.trim(),
    heroImageUrl: safeImageUrl(settings.heroImageUrl),
    heroCtaText: settings.heroCtaText.trim(),
    heroCtaCategory: settings.heroCtaCategory || 'all',
    deliveryChargeInsideDhaka: Number(settings.deliveryChargeInsideDhaka) || 0,
    deliveryChargeOutsideDhaka:
      Number(settings.deliveryChargeOutsideDhaka) || 0,
    storePhone: settings.storePhone.trim(),
    storeAddress: settings.storeAddress.trim(),
    instagramUrl: safeImageUrl(settings.instagramUrl),
    aboutTitle: settings.aboutTitle.trim(),
    aboutBody: settings.aboutBody.trim(),
  };
  try {
    await setDoc(doc(db, 'settings', 'storefront'), {
      ...cleanSettings,
      updatedAt: serverTimestamp(),
    });
    inFlightSettingsPromise = null;
    writeCachedStorefrontSettings(cleanSettings, INITIAL_SETTINGS);
    void preloadImageUrl(cleanSettings.heroImageUrl);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/storefront');
  }
}

export async function fetchContactMessagesAdmin(): Promise<ContactMessage[]> {
  try {
    const snap = await getDocs(collection(db, 'contactMessages'));
    return snap.docs
      .map((d) => {
        const data = d.data() as ContactMessage;
        return {
          ...data,
          createdAtMs: timestampToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contactMessages');
  }
}

export async function updateContactMessageStatusAdmin(
  id: string,
  status: 'Unread' | 'Resolved'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contactMessages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contactMessages/${id}`);
  }
}

export async function fetchAdminUsersMaster(): Promise<AdminUser[]> {
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs.map((d) => d.data() as AdminUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function addAdminUserMaster(
  email: string,
  addedByEmail: string
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  try {
    await setDoc(doc(db, 'admins', normalized), {
      email: normalized,
      addedBy: addedByEmail.toLowerCase(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${normalized}`);
  }
}

export async function removeAdminUserMaster(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'admins', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${normalized}`);
  }
}
