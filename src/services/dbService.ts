import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from '../seedData';
import type {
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
  ProductVariant,
  Review,
  StorefrontSettings,
  TrackingRecord,
} from '../types';
import {
  clearStoredAdminSession,
  constantTimeEqualHex,
  hashPasswordSha256,
  INITIAL_ADMIN_PASSWORD_HASH,
  isValidSha256Hex,
  writeStoredAdminSession,
} from '../utils/authCrypto';
import { isCouponExpired } from '../utils/adminAnalytics';
import {
  cleanProductImageUrlInput,
  deductStockFromProduct,
  normalizePhone,
  resolveAuthoritativeOrder,
  safeImageUrl,
} from '../utils/commerce';
import {
  parseFirestoreSettingsDoc,
  preloadImageUrl,
  readCachedStorefrontSettings,
  writeCachedStorefrontSettings,
} from '../utils/settingsCache';
import {
  type AdminAuthResult,
  auth,
  db,
  ensureAnonymousAdminAuth,
  handleFirestoreError,
  OperationType,
  signInWithGoogleAdminFallback,
  signOutAdminAuth,
} from './firebase';

function timestampToMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'seconds' in val &&
    typeof (val as { seconds?: unknown }).seconds === 'number'
  ) {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

function mapCategoryDoc(id: string, data: Record<string, unknown>): Category {
  return {
    id: String(data.id ?? id),
    name: String(data.name ?? ''),
    imageUrl: safeImageUrl(typeof data.imageUrl === 'string' ? data.imageUrl : ''),
    sortOrder: Number(data.sortOrder ?? 1),
    active: Boolean(data.active ?? true),
  };
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const rawImages = Array.isArray(data.images) ? data.images : [];
  const primaryImage =
    typeof data.imageUrl === 'string' ? safeImageUrl(data.imageUrl) : '';
  const images = rawImages
    .filter((u): u is string => typeof u === 'string')
    .map((u) => safeImageUrl(u))
    .filter(Boolean);
  if (images.length === 0 && primaryImage) {
    images.push(primaryImage);
  }

  const rawVariants = Array.isArray(data.variants) ? data.variants : [];
  const variants: ProductVariant[] = rawVariants
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    .map((v) => ({
      id: String(v.id ?? ''),
      label: String(v.label ?? ''),
      regularPrice: Number(v.regularPrice ?? 0),
      offerPrice:
        v.offerPrice !== null && v.offerPrice !== undefined && v.offerPrice !== ''
          ? Number(v.offerPrice)
          : null,
      stock: Number(v.stock ?? 0),
    }));

  const title = String(data.title ?? data.name ?? '');
  const isFeatured = Boolean(data.isFeatured ?? data.featured);
  const isActive = Boolean(data.isActive ?? data.active ?? true);

  return {
    id: String(data.id ?? id),
    title,
    name: title,
    slug: typeof data.slug === 'string' ? data.slug : undefined,
    categoryId: String(data.categoryId ?? ''),
    categoryName: String(data.categoryName ?? ''),
    description: String(data.description ?? ''),
    images,
    regularPrice: Number(data.regularPrice ?? variants[0]?.regularPrice ?? 0),
    offerPrice:
      data.offerPrice !== null && data.offerPrice !== undefined
        ? Number(data.offerPrice)
        : variants[0]?.offerPrice ?? null,
    stock: Number(
      data.stock ??
        (variants.length > 0
          ? variants.reduce((s, v) => s + v.stock, 0)
          : 0)
    ),
    featured: isFeatured,
    bestSeller: Boolean(data.bestSeller),
    isDeal: Boolean(data.isDeal),
    active: isActive,
    variants,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

function mapPaymentMethodDoc(id: string, data: Record<string, unknown>): PaymentMethod {
  const type = data.type === 'cod' ? 'cod' : 'mobile_wallet';
  const rawAction = data.paymentAction;
  const paymentAction: PaymentMethod['paymentAction'] =
    rawAction === 'None' ||
    rawAction === 'Send Money' ||
    rawAction === 'Payment' ||
    rawAction === 'Cash Out'
      ? rawAction
      : type === 'cod'
        ? 'None'
        : 'Send Money';

  return {
    id: String(data.id ?? id),
    name: String(data.name ?? ''),
    type,
    accountNumber:
      typeof data.accountNumber === 'string' ? data.accountNumber : '',
    accountType:
      data.accountType === 'None' ||
      data.accountType === 'Personal' ||
      data.accountType === 'Agent' ||
      data.accountType === 'Merchant'
        ? data.accountType
        : 'Personal',
    paymentAction,
    instructions: String(data.instructions ?? ''),
    requiresTrxId: Boolean(data.requiresTrxId),
    active: Boolean(data.active ?? true),
    sortOrder: Number(data.sortOrder ?? 1),
  };
}

function mapPromoCodeDoc(code: string, data: Record<string, unknown>): Coupon {
  return {
    code: String(data.code ?? code),
    discountType: data.discountType === 'percent' ? 'percent' : 'fixed',
    value: Number(data.value ?? 0),
    minOrderAmount: Number(data.minOrderAmount ?? 0),
    active: Boolean(data.active ?? true),
    description:
      typeof data.description === 'string' ? data.description : undefined,
    expiresAt:
      typeof data.expiresAt === 'string' && data.expiresAt.trim()
        ? data.expiresAt.trim()
        : null,
  };
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: OrderItem[] = rawItems
    .filter((it): it is Record<string, unknown> => typeof it === 'object' && it !== null)
    .map((it) => ({
      productId: String(it.productId ?? ''),
      title: String(it.title ?? ''),
      variantId: typeof it.variantId === 'string' ? it.variantId : undefined,
      variantLabel:
        typeof it.variantLabel === 'string' ? it.variantLabel : undefined,
      image: typeof it.image === 'string' ? safeImageUrl(it.image) : '',
      unitPrice: Number(it.unitPrice ?? 0),
      quantity: Number(it.quantity ?? 1),
      lineTotal: Number(it.lineTotal ?? 0),
    }));

  const orderNumber = String(data.orderNumber ?? data.trackingCode ?? '');
  const paymentVerified = Boolean(
    data.paymentVerified ?? data.paymentStatus === 'Verified'
  );
  const paymentStatus: PaymentStatus =
    (data.paymentStatus as PaymentStatus) ||
    (paymentVerified ? 'Verified' : 'Pending Verification');

  return {
    id: String(data.id ?? id),
    orderNumber,
    trackingCode: orderNumber,
    customerName: String(data.customerName ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    customerEmail:
      typeof data.customerEmail === 'string' && data.customerEmail
        ? data.customerEmail
        : null,
    deliveryZone:
      data.deliveryZone === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka',
    deliveryAddress: String(data.deliveryAddress ?? ''),
    orderNote: typeof data.orderNote === 'string' ? data.orderNote : '',
    items,
    subtotal: Number(data.subtotal ?? 0),
    discountAmount: Number(data.discountAmount ?? 0),
    couponCode:
      typeof data.couponCode === 'string' && data.couponCode
        ? data.couponCode
        : null,
    deliveryCharge: Number(data.deliveryCharge ?? 0),
    total: Number(data.total ?? 0),
    paymentMethodId: String(data.paymentMethodId ?? ''),
    paymentMethodName: String(data.paymentMethodName ?? ''),
    senderNumber:
      typeof data.senderNumber === 'string' ? data.senderNumber : '',
    trxId: typeof data.trxId === 'string' ? data.trxId : '',
    paymentVerified,
    paymentStatus,
    status: (data.status as OrderStatus) || 'Pending Approval',
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : '',
    customerNote: typeof data.customerNote === 'string' ? data.customerNote : '',
    courierName: typeof data.courierName === 'string' ? data.courierName : '',
    courierTrackingCode:
      typeof data.courierTrackingCode === 'string'
        ? data.courierTrackingCode
        : '',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    createdAtMs: Number(data.createdAtMs ?? timestampToMs(data.createdAt)),
  };
}

function mapReviewDoc(id: string, data: Record<string, unknown>): Review {
  return {
    id: String(data.id ?? id),
    productId: String(data.productId ?? ''),
    authorName: String(data.authorName ?? 'Customer'),
    rating: Number(data.rating ?? 5),
    comment: String(data.comment ?? ''),
    createdAt: data.createdAt,
    createdAtMs: Number(data.createdAtMs ?? timestampToMs(data.createdAt)),
  };
}

function mapContactMessageDoc(
  id: string,
  data: Record<string, unknown>
): ContactMessage {
  return {
    id: String(data.id ?? id),
    name: String(data.name ?? ''),
    email: typeof data.email === 'string' ? data.email : '',
    phone: String(data.phone ?? ''),
    subject: typeof data.subject === 'string' ? data.subject : '',
    message: String(data.message ?? ''),
    status: data.status === 'Resolved' ? 'Resolved' : 'Unread',
    createdAt: data.createdAt,
    createdAtMs: Number(data.createdAtMs ?? timestampToMs(data.createdAt)),
  };
}

function buildSiteSettingsPayload(settings: StorefrontSettings) {
  const heroTitle = settings.heroHeadline.trim().slice(0, 200);
  const storePhone = settings.storePhone.trim().slice(0, 32);
  const storeAddress = settings.storeAddress.trim().slice(0, 300);
  const insideCharge = Math.max(
    0,
    Math.round(Number(settings.deliveryChargeInsideDhaka) || 0)
  );
  const outsideCharge = Math.max(
    0,
    Math.round(Number(settings.deliveryChargeOutsideDhaka) || 0)
  );
  const freeMin = Math.max(
    0,
    Math.round(Number(settings.freeDeliveryMinOrder ?? 0) || 0)
  );

  return {
    storeName: (settings.storeName || 'Dhaka Art Nook').trim().slice(0, 120),
    announcementText: (settings.announcementText || '').trim().slice(0, 300),
    logoUrl: safeImageUrl(settings.logoUrl).slice(0, 1000),
    heroTitle,
    heroHeadline: heroTitle,
    heroSubtitle: settings.heroSubtitle.trim().slice(0, 600),
    heroImageUrl: safeImageUrl(settings.heroImageUrl).slice(0, 1000),
    heroCtaText: settings.heroCtaText.trim().slice(0, 60),
    heroCtaCategory: (settings.heroCtaCategory || 'all').trim().slice(0, 80),
    contactPhone: storePhone,
    storePhone,
    whatsappNumber: (settings.whatsappNumber || '8801626523338')
      .trim()
      .slice(0, 32),
    address: storeAddress,
    storeAddress,
    insideDhakaCharge: insideCharge,
    deliveryChargeInsideDhaka: insideCharge,
    outsideDhakaCharge: outsideCharge,
    deliveryChargeOutsideDhaka: outsideCharge,
    freeDeliveryMinOrder: freeMin,
    instagramUrl: safeImageUrl(settings.instagramUrl).slice(0, 400),
    aboutTitle: settings.aboutTitle.trim().slice(0, 240),
    aboutBody: settings.aboutBody.trim().slice(0, 4000),
    updatedAt: serverTimestamp(),
  };
}

function buildProductPayload(product: Product) {
  const cleanVariants = (product.variants || []).slice(0, 30).map((v) => ({
    id: v.id,
    label: v.label.trim().slice(0, 100),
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

  const cleanImages = (product.images || [])
    .map((u) => cleanProductImageUrlInput(u, { ensureHttps: true }))
    .map((u) => safeImageUrl(u).slice(0, 1000))
    .filter(Boolean)
    .slice(0, 10);
  const title = product.title.trim().slice(0, 180);

  return {
    id: product.id,
    name: title,
    title,
    slug: (product.slug || product.id).slice(0, 180),
    categoryId: product.categoryId,
    categoryName: product.categoryName.trim().slice(0, 100),
    description: product.description.trim().slice(0, 4000),
    imageUrl: (cleanImages[0] || '').slice(0, 1000),
    images: cleanImages,
    regularPrice: Math.max(0, Number(product.regularPrice) || 0),
    offerPrice:
      product.offerPrice !== null &&
      product.offerPrice !== undefined &&
      product.offerPrice !== 0
        ? Math.max(0, Number(product.offerPrice))
        : null,
    stock: syncedStock,
    isFeatured: Boolean(product.featured),
    featured: Boolean(product.featured),
    bestSeller: Boolean(product.bestSeller),
    isDeal: Boolean(product.isDeal),
    isActive: Boolean(product.active),
    active: Boolean(product.active),
    variants: cleanVariants,
    updatedAt: serverTimestamp(),
  };
}

let seedingPromise: Promise<void> | null = null;

export async function seedFirestoreIfEmpty(): Promise<void> {
  if (seedingPromise) return seedingPromise;
  seedingPromise = (async () => {
    try {
      await auth.authStateReady();
      if (!auth.currentUser) {
        return;
      }

      const [
        siteSnap,
        securitySnap,
        catSnap,
        prodSnap,
        pmSnap,
        promoSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'settings', 'site')),
        getDoc(doc(db, 'settings', 'security')),
        getDocs(query(collection(db, 'categories'), limit(1))),
        getDocs(query(collection(db, 'products'), limit(1))),
        getDocs(query(collection(db, 'payment_methods'), limit(1))),
        getDocs(query(collection(db, 'promo_codes'), limit(1))),
      ]);

      const tasks: Promise<unknown>[] = [];

      if (!siteSnap.exists()) {
        tasks.push(
          setDoc(doc(db, 'settings', 'site'), buildSiteSettingsPayload(INITIAL_SETTINGS))
        );
      }

      if (!securitySnap.exists()) {
        tasks.push(
          setDoc(doc(db, 'settings', 'security'), {
            passwordHash: INITIAL_ADMIN_PASSWORD_HASH,
            updatedAt: serverTimestamp(),
          })
        );
      }

      if (catSnap.empty) {
        INITIAL_CATEGORIES.forEach((cat) => {
          tasks.push(saveCategoryAdmin(cat));
        });
      }

      if (prodSnap.empty) {
        INITIAL_PRODUCTS.forEach((prod) => {
          tasks.push(saveProductAdmin(prod, true));
        });
      }

      if (pmSnap.empty) {
        INITIAL_PAYMENT_METHODS.forEach((pm) => {
          tasks.push(savePaymentMethodAdmin(pm));
        });
      }

      if (promoSnap.empty) {
        INITIAL_COUPONS.forEach((c) => {
          tasks.push(saveCouponAdmin(c));
        });
      }

      if (tasks.length > 0) {
        await Promise.all(tasks);
      }
    } catch (error) {
      console.warn('Firestore initial seed check skipped:', error);
    }
  })().finally(() => {
    seedingPromise = null;
  });

  return seedingPromise;
}

// --- Storefront Reads ---

export async function fetchStorefrontSettings(): Promise<StorefrontSettings> {
  try {
    await seedFirestoreIfEmpty();
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (snap.exists()) {
      const parsed = parseFirestoreSettingsDoc(snap.data(), INITIAL_SETTINGS);
      if (parsed) {
        writeCachedStorefrontSettings(parsed, INITIAL_SETTINGS);
        return parsed;
      }
    }
  } catch (error) {
    console.warn('Could not fetch Firestore settings/site:', error);
  }
  return readCachedStorefrontSettings(INITIAL_SETTINGS) ?? INITIAL_SETTINGS;
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  try {
    await seedFirestoreIfEmpty();
    const snap = await getDocs(query(collection(db, 'categories'), limit(100)));
    if (snap.empty) {
      return includeInactive
        ? INITIAL_CATEGORIES
        : INITIAL_CATEGORIES.filter((c) => c.active);
    }
    const list = snap.docs
      .map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return includeInactive ? list : list.filter((c) => c.active);
  } catch {
    return includeInactive
      ? INITIAL_CATEGORIES
      : INITIAL_CATEGORIES.filter((c) => c.active);
  }
}

export async function fetchProducts(includeInactive = false): Promise<Product[]> {
  try {
    await seedFirestoreIfEmpty();
    const snap = await getDocs(query(collection(db, 'products'), limit(200)));
    if (snap.empty) {
      return includeInactive
        ? INITIAL_PRODUCTS
        : INITIAL_PRODUCTS.filter((p) => p.active);
    }
    const list = snap.docs.map((d) =>
      mapProductDoc(d.id, d.data() as Record<string, unknown>)
    );
    return includeInactive ? list : list.filter((p) => p.active);
  } catch {
    return includeInactive
      ? INITIAL_PRODUCTS
      : INITIAL_PRODUCTS.filter((p) => p.active);
  }
}

export async function fetchPaymentMethods(
  includeInactive = false
): Promise<PaymentMethod[]> {
  const fallback = (includeInactive
    ? INITIAL_PAYMENT_METHODS
    : INITIAL_PAYMENT_METHODS.filter((m) => m.active)
  ).sort((a, b) => a.sortOrder - b.sortOrder);

  try {
    await seedFirestoreIfEmpty();
    const snap = await getDocs(query(collection(db, 'payment_methods'), limit(50)));
    if (snap.empty) return fallback;
    const list = snap.docs
      .map((d) => mapPaymentMethodDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return includeInactive ? list : list.filter((m) => m.active);
  } catch {
    return fallback;
  }
}

export async function validatePromoCode(codeInput: string): Promise<Coupon | null> {
  const code = codeInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) return null;
  try {
    const snap = await getDoc(doc(db, 'promo_codes', code));
    if (!snap.exists()) return null;
    const coupon = mapPromoCodeDoc(snap.id, snap.data() as Record<string, unknown>);
    return coupon.active && !isCouponExpired(coupon.expiresAt) ? coupon : null;
  } catch {
    const fallback = INITIAL_COUPONS.find((c) => c.code === code && c.active) ?? null;
    return fallback && !isCouponExpired(fallback.expiresAt) ? fallback : null;
  }
}

export async function fetchProductReviews(productId: string): Promise<Review[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('productId', '==', productId),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => mapReviewDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch {
    return [];
  }
}

export async function submitProductReview(input: {
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const nowMs = Date.now();
  const payload = {
    id,
    productId: input.productId,
    authorName: input.authorName.trim().slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    comment: input.comment.trim().slice(0, 1000),
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reviews', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }

  return {
    id,
    productId: payload.productId,
    authorName: payload.authorName,
    rating: payload.rating,
    comment: payload.comment,
    createdAtMs: nowMs,
  };
}

// --- Customer Order Creation & Tracking ---

export async function placeCustomerOrder(params: {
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
  const existingOrdersSnap = await getDocs(
    query(collection(db, 'orders'), limit(250))
  ).catch(() => null);
  const catalogProbe = await getDocs(
    query(collection(db, 'products'), limit(1))
  ).catch(() => null);
  const promoProbe = params.couponCode
    ? await getDocs(query(collection(db, 'promo_codes'), limit(1))).catch(() => null)
    : null;
  const catalogUnseeded = catalogProbe !== null && catalogProbe.empty;
  const promoUnseeded = promoProbe !== null && promoProbe.empty;

  const nextSeq = 1001 + (existingOrdersSnap ? existingOrdersSnap.size : 0);
  const orderNumber = `DAN-${nextSeq}`;
  const orderId = `ord-${nextSeq}-${Math.random().toString(36).slice(2, 6)}`;
  const nowMs = Date.now();

  const cleanPhone = normalizePhone(params.customerPhone);
  const cleanPromoCode = params.couponCode
    ? params.couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
    : null;

  let createdOrder: Order | null = null;
  let resolvedForLocalUpdate: { productId: string; variantId?: string; quantity: number }[] = [];
  let hadFirestoreProducts = false;

  try {
    await runTransaction(db, async (tx) => {
      const uniqueProductIds = Array.from(
        new Set(params.items.map((item) => item.productId))
      );

      const siteSnap = await tx.get(doc(db, 'settings', 'site'));
      const liveSettings = siteSnap.exists()
        ? parseFirestoreSettingsDoc(siteSnap.data(), INITIAL_SETTINGS) ??
          INITIAL_SETTINGS
        : INITIAL_SETTINGS;

      const productSnaps = await Promise.all(
        uniqueProductIds.map((pid) => tx.get(doc(db, 'products', pid)))
      );

      const existingProductIds = new Set<string>();
      const liveCatalog: Product[] = [];
      for (const snap of productSnaps) {
        if (snap.exists()) {
          existingProductIds.add(snap.id);
          liveCatalog.push(
            mapProductDoc(snap.id, snap.data() as Record<string, unknown>)
          );
        }
      }
      hadFirestoreProducts = existingProductIds.size > 0;

      const authoritativeCatalog =
        liveCatalog.length === 0 && catalogUnseeded
          ? INITIAL_PRODUCTS.filter((p) => uniqueProductIds.includes(p.id))
          : liveCatalog;

      let liveCoupon: Coupon | null = null;
      if (cleanPromoCode) {
        const promoSnap = await tx.get(doc(db, 'promo_codes', cleanPromoCode));
        if (promoSnap.exists()) {
          liveCoupon = mapPromoCodeDoc(
            promoSnap.id,
            promoSnap.data() as Record<string, unknown>
          );
        } else if (promoUnseeded) {
          liveCoupon =
            INITIAL_COUPONS.find((c) => c.code === cleanPromoCode && c.active) ??
            null;
        }
      }

      const authoritative = resolveAuthoritativeOrder({
        items: params.items,
        catalogProducts: authoritativeCatalog,
        deliveryZone: params.deliveryZone,
        settings: liveSettings,
        coupon: liveCoupon,
        paymentMethod: params.paymentMethod,
      });

      resolvedForLocalUpdate = authoritative.resolvedItems.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      }));

      const orderItemsPayload = authoritative.resolvedItems.map((it) => {
        const entry: Record<string, unknown> = {
          productId: it.productId,
          title: it.title,
          image: it.image || '',
          unitPrice: it.unitPrice,
          quantity: it.quantity,
          lineTotal: it.unitPrice * it.quantity,
        };
        if (it.variantId) entry.variantId = it.variantId;
        if (it.variantLabel) entry.variantLabel = it.variantLabel;
        return entry;
      });

      const initialPaymentStatus: PaymentStatus = params.paymentMethod.requiresTrxId
        ? 'Pending Verification'
        : 'COD';

      const firestoreOrderPayload = {
        id: orderId,
        orderNumber,
        trackingCode: orderNumber,
        customerName: params.customerName.trim().slice(0, 120),
        customerPhone: cleanPhone.slice(0, 24),
        customerEmail: params.customerEmail?.trim().slice(0, 160) || null,
        deliveryZone: params.deliveryZone,
        deliveryAddress: params.deliveryAddress.trim().slice(0, 500),
        orderNote: params.orderNote?.trim().slice(0, 500) || '',
        items: orderItemsPayload,
        subtotal: authoritative.subtotal,
        discountAmount: authoritative.discountAmount,
        couponCode: authoritative.couponCode,
        deliveryCharge: authoritative.deliveryCharge,
        total: authoritative.total,
        paymentMethodId: params.paymentMethod.id,
        paymentMethodName: params.paymentMethod.name.slice(0, 100),
        senderNumber: normalizePhone(params.senderNumber || '').slice(0, 32),
        trxId: (params.trxId || '').trim().slice(0, 64),
        paymentVerified: false,
        paymentStatus: initialPaymentStatus,
        status: 'Pending Approval' as OrderStatus,
        adminNote: '',
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(doc(db, 'orders', orderId), firestoreOrderPayload);

      for (const product of liveCatalog) {
        if (!existingProductIds.has(product.id)) continue;
        const orderedForProd = authoritative.resolvedItems
          .filter((i) => i.productId === product.id)
          .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
        if (orderedForProd.length === 0) continue;

        const deducted = deductStockFromProduct(product, orderedForProd);
        tx.update(doc(db, 'products', product.id), {
          stock: deducted.stock,
          variants: deducted.variants.map((v) => ({
            id: v.id,
            label: v.label,
            regularPrice: v.regularPrice,
            offerPrice: v.offerPrice ?? null,
            stock: v.stock,
          })),
          updatedAt: serverTimestamp(),
        });
      }

      createdOrder = {
        id: orderId,
        orderNumber,
        trackingCode: orderNumber,
        customerName: firestoreOrderPayload.customerName,
        customerPhone: firestoreOrderPayload.customerPhone,
        customerEmail: firestoreOrderPayload.customerEmail,
        deliveryZone: firestoreOrderPayload.deliveryZone,
        deliveryAddress: firestoreOrderPayload.deliveryAddress,
        orderNote: firestoreOrderPayload.orderNote,
        items: authoritative.resolvedItems.map((it) => ({
          productId: it.productId,
          title: it.title,
          variantId: it.variantId,
          variantLabel: it.variantLabel,
          image: it.image,
          unitPrice: it.unitPrice,
          quantity: it.quantity,
          lineTotal: it.unitPrice * it.quantity,
        })),
        subtotal: authoritative.subtotal,
        discountAmount: authoritative.discountAmount,
        couponCode: authoritative.couponCode,
        deliveryCharge: authoritative.deliveryCharge,
        total: authoritative.total,
        paymentMethodId: firestoreOrderPayload.paymentMethodId,
        paymentMethodName: firestoreOrderPayload.paymentMethodName,
        senderNumber: firestoreOrderPayload.senderNumber,
        trxId: firestoreOrderPayload.trxId,
        paymentVerified: false,
        paymentStatus: initialPaymentStatus,
        status: 'Pending Approval',
        adminNote: '',
        createdAtMs: nowMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  if (!createdOrder) {
    throw new Error('Could not complete your order.');
  }

  let updatedProducts = params.currentProducts;
  if (hadFirestoreProducts) {
    try {
      const fresh = await fetchProducts(false);
      if (fresh.length > 0) updatedProducts = fresh;
    } catch {
      // Keep previous list if refresh skipped
    }
  } else {
    updatedProducts = params.currentProducts.map((product) => {
      const orderedForProd = resolvedForLocalUpdate
        .filter((i) => i.productId === product.id)
        .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
      return orderedForProd.length > 0
        ? deductStockFromProduct(product, orderedForProd)
        : product;
    });
  }

  return { order: createdOrder, updatedProducts };
}

export async function lookupOrderTracking(
  trackingCode: string,
  phone: string
): Promise<TrackingRecord | null> {
  const cleanCode = trackingCode.trim().toUpperCase();
  const cleanPhone = normalizePhone(phone);
  if (!cleanCode || !cleanPhone) return null;

  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('orderNumber', '==', cleanCode),
        limit(10)
      )
    );
    const matchedOrders = snap.docs
      .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
      .filter((order) => normalizePhone(order.customerPhone) === cleanPhone)
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    const order = matchedOrders[0];
    if (order) {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        trackingCode: order.trackingCode,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryZone: order.deliveryZone,
        deliveryAddress: order.deliveryAddress,
        items: order.items,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        couponCode: order.couponCode,
        deliveryCharge: order.deliveryCharge,
        total: order.total,
        paymentMethodName: order.paymentMethodName,
        senderNumber: order.senderNumber,
        trxId: order.trxId,
        paymentStatus: order.paymentStatus,
        status: order.status,
        courierName: order.courierName,
        courierTrackingCode: order.courierTrackingCode,
        customerNote: order.customerNote,
        createdAtMs: order.createdAtMs,
      };
    }
    return null;
  } catch {
    return null;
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
    await setDoc(doc(db, 'contact_messages', id), {
      id,
      name: input.name.trim().slice(0, 100),
      email: input.email?.trim().slice(0, 160) || '',
      phone: normalizePhone(input.phone) || input.phone.trim().slice(0, 32),
      subject: input.subject?.trim().slice(0, 160) || 'General Inquiry',
      message: input.message.trim().slice(0, 2000),
      status: 'Unread',
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contact_messages/${id}`);
  }
}

// --- Password-Modal Admin Auth & Security ---

export async function ensureAdminFirebaseSession(): Promise<AdminAuthResult> {
  return ensureAnonymousAdminAuth();
}

export async function signInAdminWithGoogleFallback(): Promise<AdminAuthResult> {
  return signInWithGoogleAdminFallback();
}

export async function logoutAdminSession(): Promise<void> {
  clearStoredAdminSession();
  await signOutAdminAuth();
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  await seedFirestoreIfEmpty();
  const enteredHash = await hashPasswordSha256(password);

  let storedHash = INITIAL_ADMIN_PASSWORD_HASH;
  try {
    const snap = await getDoc(doc(db, 'settings', 'security'));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      if (isValidSha256Hex(data.passwordHash)) {
        storedHash = data.passwordHash;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/security');
  }

  const matched = constantTimeEqualHex(enteredHash, storedHash);
  if (matched) {
    writeStoredAdminSession(storedHash);
    await ensureAnonymousAdminAuth();
  }
  return matched;
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }

  const currentValid = await verifyAdminPassword(currentPassword);
  if (!currentValid) {
    throw new Error('Current admin password is incorrect.');
  }

  const nextHash = await hashPasswordSha256(newPassword);
  try {
    await setDoc(doc(db, 'settings', 'security'), {
      passwordHash: nextHash,
      updatedAt: serverTimestamp(),
    });
    writeStoredAdminSession(nextHash);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/security');
  }
}

// --- Admin CRUD Operations ---

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(200)));
    return snap.docs
      .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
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
    customerNote?: string;
    courierName?: string;
    courierTrackingCode?: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: updates.status,
      paymentStatus: updates.paymentStatus,
      paymentVerified: updates.paymentStatus === 'Verified',
      customerNote: (updates.customerNote ?? order.customerNote ?? '')
        .trim()
        .slice(0, 500),
      courierName: (updates.courierName ?? order.courierName ?? '')
        .trim()
        .slice(0, 80),
      courierTrackingCode: (
        updates.courierTrackingCode ??
        order.courierTrackingCode ??
        ''
      )
        .trim()
        .slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function saveProductAdmin(
  product: Product,
  isNew: boolean
): Promise<void> {
  const payload: Record<string, unknown> = buildProductPayload(product);
  if (isNew) {
    payload.createdAt = serverTimestamp();
  } else {
    payload.lastOrderId = deleteField();
  }
  try {
    await setDoc(doc(db, 'products', product.id), payload, { merge: !isNew });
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
      name: category.name.trim().slice(0, 100),
      imageUrl: safeImageUrl(category.imageUrl).slice(0, 1000),
      sortOrder: Number(category.sortOrder) || 1,
      active: Boolean(category.active),
      updatedAt: serverTimestamp(),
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
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `categories/${categoryId}`
    );
  }
}

export async function fetchCouponsAdmin(): Promise<Coupon[]> {
  try {
    const snap = await getDocs(query(collection(db, 'promo_codes'), limit(100)));
    if (snap.empty) return INITIAL_COUPONS;
    return snap.docs.map((d) =>
      mapPromoCodeDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'promo_codes');
  }
}

export async function saveCouponAdmin(coupon: Coupon): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  try {
    await setDoc(doc(db, 'promo_codes', code), {
      code,
      discountType: coupon.discountType,
      value: Number(coupon.value) || 0,
      minOrderAmount: Number(coupon.minOrderAmount) || 0,
      active: Boolean(coupon.active),
      description: coupon.description?.trim().slice(0, 240) || '',
      expiresAt: coupon.expiresAt?.trim() ? coupon.expiresAt.trim().slice(0, 32) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `promo_codes/${code}`);
  }
}

export async function deleteCouponAdmin(code: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'promo_codes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promo_codes/${code}`);
  }
}

export async function savePaymentMethodAdmin(pm: PaymentMethod): Promise<void> {
  try {
    await setDoc(doc(db, 'payment_methods', pm.id), {
      id: pm.id,
      name: pm.name.trim().slice(0, 100),
      type: pm.type,
      accountNumber: pm.accountNumber?.trim().slice(0, 40) || '',
      accountType: pm.accountType,
      paymentAction:
        pm.paymentAction || (pm.type === 'cod' ? 'None' : 'Send Money'),
      instructions: pm.instructions.trim().slice(0, 1000),
      requiresTrxId: Boolean(pm.requiresTrxId),
      active: Boolean(pm.active),
      sortOrder: Number(pm.sortOrder) || 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `payment_methods/${pm.id}`
    );
  }
}

export async function deletePaymentMethodAdmin(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'payment_methods', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `payment_methods/${id}`);
  }
}

export async function saveStorefrontSettingsAdmin(
  settings: StorefrontSettings
): Promise<void> {
  const payload = buildSiteSettingsPayload(settings);
  try {
    await setDoc(doc(db, 'settings', 'site'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }

  const cleanCached: StorefrontSettings = {
    storeName: payload.storeName,
    announcementText: payload.announcementText,
    logoUrl: payload.logoUrl,
    heroHeadline: payload.heroHeadline,
    heroSubtitle: payload.heroSubtitle,
    heroImageUrl: payload.heroImageUrl,
    heroCtaText: payload.heroCtaText,
    heroCtaCategory: payload.heroCtaCategory,
    deliveryChargeInsideDhaka: payload.deliveryChargeInsideDhaka,
    deliveryChargeOutsideDhaka: payload.deliveryChargeOutsideDhaka,
    freeDeliveryMinOrder: payload.freeDeliveryMinOrder,
    storePhone: payload.storePhone,
    whatsappNumber: payload.whatsappNumber,
    storeAddress: payload.storeAddress,
    instagramUrl: payload.instagramUrl,
    aboutTitle: payload.aboutTitle,
    aboutBody: payload.aboutBody,
  };
  writeCachedStorefrontSettings(cleanCached, INITIAL_SETTINGS);
  void preloadImageUrl(cleanCached.heroImageUrl);
}

export async function fetchContactMessagesAdmin(): Promise<ContactMessage[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'contact_messages'), limit(200))
    );
    return snap.docs
      .map((d) => mapContactMessageDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contact_messages');
  }
}

export async function updateContactMessageStatusAdmin(
  id: string,
  status: 'Unread' | 'Resolved'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contact_messages', id), { status });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `contact_messages/${id}`
    );
  }
}
