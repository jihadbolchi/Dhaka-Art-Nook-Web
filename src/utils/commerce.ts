import type {
  CartItem,
  Coupon,
  DeliveryZone,
  PaymentMethod,
  Product,
  StorefrontSettings,
} from '../types';

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `৳ ${safe.toLocaleString('en-US')}`;
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length >= 13) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

export function buildTrackingKey(trackingCode: string, phone: string): string {
  const cleanCode = trackingCode.trim().toUpperCase();
  const cleanPhone = normalizePhone(phone);
  return `${cleanCode}_${cleanPhone}`;
}

export function generateTrackingCode(randomFn: () => number = Math.random): string {
  const num = Math.floor(10000 + randomFn() * 89999);
  return `DAN-${num}`;
}

const LEGACY_ASSET_REMAP: Record<string, string> = {
  '/src/assets/images/product_canvas_blockprint_1795693489747.jpg':
    '/src/assets/images/product_stretched_canvas_1795693491756.jpg',
};

export function safeImageUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('//') || /[\s"'<>]/.test(trimmed.slice(0, 12))) {
    return '';
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://')) {
    return `https://${trimmed.slice(8)}`;
  }
  if (lower.startsWith('http://')) {
    return `http://${trimmed.slice(7)}`;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return LEGACY_ASSET_REMAP[trimmed] ?? trimmed;
  }
  return '';
}

function extractImageSrcFromEmbed(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Match HTML embed snippets such as <img src="..."> or <a ...><img src='...' /></a>
  const imgSrcMatch = trimmed.match(
    /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'<>`]+))/i
  );
  if (imgSrcMatch) {
    return (imgSrcMatch[1] ?? imgSrcMatch[2] ?? imgSrcMatch[3] ?? '').trim();
  }

  // Match BBCode embed snippets such as [img]https://...[/img]
  const bbCodeMatch = trimmed.match(/\[img\]([\s\S]*?)\[\/img\]/i);
  if (bbCodeMatch && bbCodeMatch[1]) {
    return bbCodeMatch[1].trim();
  }

  // Match Markdown image syntax ![alt](https://...)
  const mdMatch = trimmed.match(/!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/);
  if (mdMatch && mdMatch[1]) {
    return mdMatch[1].trim();
  }

  return trimmed;
}

function isLocalHttpHost(urlAfterHttp: string): boolean {
  const host = urlAfterHttp.split('/')[0]?.toLowerCase() ?? '';
  return (
    host === 'localhost' ||
    host.startsWith('localhost:') ||
    host === '127.0.0.1' ||
    host.startsWith('127.0.0.1:')
  );
}

export function cleanProductImageUrlInput(
  raw: string,
  options?: { ensureHttps?: boolean }
): string {
  const extracted = extractImageSrcFromEmbed(raw);
  if (!extracted) return '';

  const lower = extracted.toLowerCase();
  if (lower.startsWith('https://')) {
    return `https://${extracted.slice(8)}`;
  }
  if (lower.startsWith('http://')) {
    const rest = extracted.slice(7);
    return isLocalHttpHost(rest) ? `http://${rest}` : `https://${rest}`;
  }

  if (!options?.ensureHttps) {
    return extracted;
  }

  if (extracted.startsWith('//')) {
    return `https://${extracted.slice(2)}`;
  }
  if (extracted.startsWith('/')) {
    return extracted;
  }
  // Keep explicit non-HTTP schemes untouched so safeImageUrl rejects unsafe URLs
  if (/^[a-z][a-z0-9+.-]*:/i.test(extracted)) {
    return extracted;
  }
  return `https://${extracted}`;
}

export function resolvePreviewImageUrl(raw: string): string {
  const cleaned = cleanProductImageUrlInput(raw);
  if (!cleaned) return '';
  if (
    cleaned.startsWith('https://') ||
    cleaned.startsWith('http://') ||
    cleaned.startsWith('/')
  ) {
    return safeImageUrl(cleaned);
  }
  // Preview bare domain URLs like i.ibb.co/abc/photo.jpg immediately while typing
  if (/^[a-z0-9.-]+\.[a-z]{2,}(?:\/|\?|#|$)/i.test(cleaned)) {
    return safeImageUrl(cleanProductImageUrlInput(cleaned, { ensureHttps: true }));
  }
  return '';
}

export function getImageHostViewerWarning(rawUrl: string): string | null {
  const normalized = cleanProductImageUrlInput(rawUrl, { ensureHttps: true });
  if (!normalized || normalized.startsWith('/')) return null;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (host === 'ibb.co' || host === 'www.ibb.co') {
    return 'This looks like an ImgBB webpage viewer link (ibb.co), not a direct image file. Paste the "Direct link" starting with https://i.ibb.co/... instead.';
  }
  if (host === 'freeimage.host' || host === 'www.freeimage.host') {
    return 'This looks like a Freeimage webpage link (freeimage.host), not a direct image file. Paste the "Direct link" starting with https://iili.io/... instead.';
  }
  if (
    host === 'postimg.cc' ||
    host === 'www.postimg.cc' ||
    host === 'postimages.org' ||
    host === 'www.postimages.org'
  ) {
    return 'This looks like a Postimages webpage link, not a direct image file. Paste the "Direct link" starting with https://i.postimg.cc/... instead.';
  }
  if (host === 'imgur.com' || host === 'www.imgur.com' || host === 'm.imgur.com') {
    return 'This looks like an Imgur webpage link, not a direct image file. Paste the direct image URL starting with https://i.imgur.com/... instead.';
  }
  if (host === 'prnt.sc' || host === 'prntscr.com' || host === 'www.prntscr.com') {
    return 'This looks like a Lightshot webpage link (prnt.sc), not a direct image file URL.';
  }
  if (host === 'drive.google.com' && path.includes('/file/')) {
    return 'Google Drive /file/ links are webpage viewers and will not render inside <img> tags. Use a direct image host like ImgBB (i.ibb.co) or Freeimage (iili.io).';
  }

  return null;
}

export function getEffectivePrice(
  regularPrice: number,
  offerPrice?: number | null
): number {
  if (
    typeof offerPrice === 'number' &&
    Number.isFinite(offerPrice) &&
    offerPrice >= 0 &&
    offerPrice < regularPrice
  ) {
    return offerPrice;
  }
  return regularPrice;
}

export function getDiscountPercent(
  regularPrice: number,
  offerPrice?: number | null
): number {
  const effective = getEffectivePrice(regularPrice, offerPrice);
  if (regularPrice <= 0 || effective >= regularPrice) return 0;
  return Math.round(((regularPrice - effective) / regularPrice) * 100);
}

export function getProductPricing(
  product: Product,
  variantId?: string
): {
  regularPrice: number;
  offerPrice: number | null;
  effectivePrice: number;
  stock: number;
  variantId?: string;
  variantLabel?: string;
  variantFound: boolean;
} {
  if (product.variants && product.variants.length > 0) {
    const matched = variantId
      ? product.variants.find((v) => v.id === variantId)
      : undefined;
    const defaultVariant =
      product.variants.find((v) => v.stock > 0) ?? product.variants[0];
    const selected = matched ?? defaultVariant;
    const effective = getEffectivePrice(selected.regularPrice, selected.offerPrice);
    return {
      regularPrice: selected.regularPrice,
      offerPrice: selected.offerPrice ?? null,
      effectivePrice: effective,
      stock: Math.max(0, selected.stock),
      variantId: selected.id,
      variantLabel: selected.label,
      variantFound: Boolean(matched),
    };
  }
  const effective = getEffectivePrice(product.regularPrice, product.offerPrice);
  return {
    regularPrice: product.regularPrice,
    offerPrice: product.offerPrice ?? null,
    effectivePrice: effective,
    stock: Math.max(0, product.stock),
    variantId: undefined,
    variantFound: true,
  };
}

export function getTotalProductStock(product: Product): number {
  if (product.variants && product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  }
  return Math.max(0, product.stock);
}

export function calculateCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function calculateCouponDiscount(
  subtotal: number,
  coupon: Coupon | null
): { discountAmount: number; error?: string } {
  if (!coupon) {
    return { discountAmount: 0 };
  }
  if (!coupon.active) {
    return { discountAmount: 0, error: 'This promo code is currently inactive.' };
  }
  if (coupon.expiresAt && coupon.expiresAt.trim()) {
    const expiryMs = Date.parse(`${coupon.expiresAt.trim()}T23:59:59.999Z`);
    if (!Number.isNaN(expiryMs) && Date.now() > expiryMs) {
      return { discountAmount: 0, error: 'This promo code has expired.' };
    }
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      discountAmount: 0,
      error: `Minimum order of ${formatBDT(coupon.minOrderAmount)} required for ${coupon.code}.`,
    };
  }
  const raw =
    coupon.discountType === 'percent'
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.value;
  return {
    discountAmount: Math.min(subtotal, Math.max(0, raw)),
  };
}

export const FREE_DELIVERY_THRESHOLD = 2000;

export function getFreeDeliveryProgress(
  subtotal: number,
  threshold = FREE_DELIVERY_THRESHOLD
): {
  threshold: number;
  remaining: number;
  progressPercent: number;
  unlocked: boolean;
} {
  const safeSubtotal = Number.isFinite(subtotal) ? Math.max(0, subtotal) : 0;
  const safeThreshold = Math.max(1, threshold);
  const remaining = Math.max(0, safeThreshold - safeSubtotal);
  const progressPercent = Math.min(
    100,
    Math.round((safeSubtotal / safeThreshold) * 100)
  );
  return {
    threshold: safeThreshold,
    remaining,
    progressPercent,
    unlocked: safeSubtotal >= safeThreshold,
  };
}

export function calculateOrderSummary(
  items: CartItem[],
  deliveryZone: DeliveryZone,
  settings: Pick<
    StorefrontSettings,
    'deliveryChargeInsideDhaka' | 'deliveryChargeOutsideDhaka' | 'freeDeliveryMinOrder'
  >,
  coupon: Coupon | null
): {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  total: number;
  couponError?: string;
} {
  const subtotal = calculateCartSubtotal(items);
  const { discountAmount, error } = calculateCouponDiscount(subtotal, coupon);
  const threshold =
    settings.freeDeliveryMinOrder !== undefined
      ? settings.freeDeliveryMinOrder
      : FREE_DELIVERY_THRESHOLD;
  const qualifiesForFreeDelivery = threshold > 0 && subtotal >= threshold;
  const deliveryCharge =
    items.length === 0 || qualifiesForFreeDelivery
      ? 0
      : deliveryZone === 'inside_dhaka'
        ? settings.deliveryChargeInsideDhaka
        : settings.deliveryChargeOutsideDhaka;
  const total = Math.max(0, subtotal - discountAmount + deliveryCharge);
  return {
    subtotal,
    discountAmount,
    deliveryCharge,
    total,
    couponError: error,
  };
}

export function deductStockFromProduct(
  product: Product,
  orderedItemsForProduct: { variantId?: string; quantity: number }[]
): Product {
  if (product.variants && product.variants.length > 0) {
    const fallbackVariantId =
      (product.variants.find((v) => v.stock > 0) ?? product.variants[0]).id;
    let totalDeducted = 0;

    const nextVariants = product.variants.map((variant) => {
      const matchQty = orderedItemsForProduct
        .filter((i) => (i.variantId || fallbackVariantId) === variant.id)
        .reduce((acc, i) => acc + Math.max(0, i.quantity), 0);
      if (matchQty <= 0) return variant;
      const currentStock = Math.max(0, variant.stock);
      const nextVariantStock = Math.max(0, currentStock - matchQty);
      totalDeducted += currentStock - nextVariantStock;
      return {
        ...variant,
        stock: nextVariantStock,
      };
    });

    const variantTotal = nextVariants.reduce(
      (sum, v) => sum + Math.max(0, v.stock),
      0
    );
    const nextTotalStock =
      totalDeducted > 0 && product.stock > 0
        ? Math.min(variantTotal, Math.max(0, product.stock - totalDeducted))
        : variantTotal;

    return {
      ...product,
      variants: nextVariants,
      stock: nextTotalStock,
    };
  }
  const orderedQty = orderedItemsForProduct.reduce(
    (acc, i) => acc + Math.max(0, i.quantity),
    0
  );
  return {
    ...product,
    stock: Math.max(0, product.stock - orderedQty),
  };
}

export function resolveAuthoritativeOrder(params: {
  items: CartItem[];
  catalogProducts: Product[];
  deliveryZone: DeliveryZone;
  settings: Pick<
    StorefrontSettings,
    'deliveryChargeInsideDhaka' | 'deliveryChargeOutsideDhaka'
  >;
  coupon: Coupon | null;
  paymentMethod: PaymentMethod;
}): {
  resolvedItems: CartItem[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  deliveryCharge: number;
  total: number;
} {
  if (params.items.length === 0 || params.items.length > 50) {
    throw new Error('Your cart must contain between 1 and 50 items.');
  }
  if (!params.paymentMethod.active) {
    throw new Error(`Payment method "${params.paymentMethod.name}" is currently unavailable.`);
  }

  const productMap = new Map(params.catalogProducts.map((p) => [p.id, p]));
  const requestedTotals = new Map<string, number>();

  const resolvedItems: CartItem[] = params.items.map((item) => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error(`Invalid quantity for "${item.title}".`);
    }
    const product = productMap.get(item.productId);
    if (!product || !product.active) {
      throw new Error(`"${item.title}" is no longer available.`);
    }

    const pricing = getProductPricing(product, item.variantId);
    if (item.variantId && product.variants.length > 0 && !pricing.variantFound) {
      throw new Error(
        `The selected option for "${product.title}" is no longer available. Please remove it from your cart and select an available option.`
      );
    }

    const resolvedVariantId = pricing.variantId;
    const skuKey = `${product.id}:${resolvedVariantId || 'default'}`;
    const cumulativeQty = (requestedTotals.get(skuKey) ?? 0) + item.quantity;
    requestedTotals.set(skuKey, cumulativeQty);

    if (pricing.stock < cumulativeQty) {
      const label = pricing.variantLabel ? ` (${pricing.variantLabel})` : '';
      throw new Error(
        pricing.stock === 0
          ? `"${product.title}"${label} is currently out of stock.`
          : `Only ${pricing.stock} left in stock for "${product.title}"${label}.`
      );
    }

    return {
      ...item,
      key: skuKey,
      title: product.title,
      image: product.images[0] || item.image,
      variantId: resolvedVariantId,
      variantLabel: resolvedVariantId ? pricing.variantLabel : undefined,
      unitPrice: pricing.effectivePrice,
      regularPrice: pricing.regularPrice,
      maxStock: pricing.stock,
    };
  });

  const summary = calculateOrderSummary(
    resolvedItems,
    params.deliveryZone,
    params.settings,
    params.coupon
  );

  const couponCode =
    params.coupon && !summary.couponError && summary.discountAmount > 0
      ? params.coupon.code
      : null;

  return {
    resolvedItems,
    subtotal: summary.subtotal,
    discountAmount: summary.discountAmount,
    couponCode,
    deliveryCharge: summary.deliveryCharge,
    total: summary.total,
  };
}

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod?: PaymentMethod | null;
  senderNumber: string;
  trxId: string;
  itemsCount: number;
}

export function isValidBangladeshPhone(phone: string): boolean {
  const normalized = normalizePhone(phone);
  return /^01[3-9]\d{8}$/.test(normalized);
}

export function formatTrxIdInput(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32);
}

export function getWalletActionLabel(
  method: Pick<PaymentMethod, 'accountType' | 'paymentAction'>
): string {
  if (method.paymentAction && method.paymentAction !== 'None') {
    return method.paymentAction;
  }
  if (method.accountType === 'Personal') {
    return 'Send Money';
  }
  if (method.accountType === 'Merchant') {
    return 'Payment';
  }
  if (method.accountType === 'Agent') {
    return 'Cash Out';
  }
  return 'Send Money';
}

export function formatWalletAccountBadge(
  method: Pick<PaymentMethod, 'accountType' | 'paymentAction'>
): string {
  const action = getWalletActionLabel(method);
  if (method.accountType && method.accountType !== 'None') {
    return `${method.accountType} - ${action}`;
  }
  return action;
}

export function validateCheckoutForm(input: CheckoutFormInput): string | null {
  if (input.itemsCount <= 0) {
    return 'Your cart is empty.';
  }
  if (input.customerName.trim().length < 2) {
    return 'Please enter your full name (at least 2 characters).';
  }
  const normalized = normalizePhone(input.customerPhone);
  if (normalized.length < 10 || normalized.length > 15) {
    return 'Please enter a valid Bangladeshi phone number (e.g. 01626523338).';
  }
  if (input.deliveryAddress.trim().length < 5) {
    return 'Please enter your full delivery address.';
  }
  if (!input.paymentMethod) {
    return 'Please select a payment method.';
  }
  if (input.paymentMethod.requiresTrxId) {
    if (!input.senderNumber.trim()) {
      return `Please enter your ${input.paymentMethod.name} sender number.`;
    }
    if (!isValidBangladeshPhone(input.senderNumber)) {
      return `Please enter a valid 11-digit Bangladeshi ${input.paymentMethod.name} number (e.g. 017XXXXXXXX).`;
    }
    if (formatTrxIdInput(input.trxId).length < 4) {
      return `Please enter a valid ${input.paymentMethod.name} Transaction ID (TrxID).`;
    }
  }
  return null;
}

export type CatalogSortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export interface CatalogFilterOptions {
  categoryId: string;
  searchQuery: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  inStockOnly: boolean;
  sortBy: CatalogSortOption;
}

function getCreatedTimestampMs(val: unknown): number {
  if (!val) return 0;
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
  return 0;
}

export function getCatalogMaxPrice(products: Product[]): number {
  let max = 2500;
  for (const p of products) {
    if (!p.active) continue;
    const price = getProductPricing(p).effectivePrice;
    if (price > max) {
      max = Math.ceil(price / 100) * 100;
    }
  }
  return max;
}

export function filterAndSortProducts(
  products: Product[],
  options: CatalogFilterOptions
): Product[] {
  const q = options.searchQuery.trim().toLowerCase();
  const minPrice =
    typeof options.minPrice === 'number' && Number.isFinite(options.minPrice)
      ? Math.max(0, options.minPrice)
      : null;
  const maxPrice =
    typeof options.maxPrice === 'number' && Number.isFinite(options.maxPrice)
      ? Math.max(0, options.maxPrice)
      : null;

  const indexed = products
    .map((product, idx) => ({ product, idx }))
    .filter(({ product: p }) => {
      if (!p.active) return false;
      if (options.categoryId !== 'all' && p.categoryId !== options.categoryId) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.categoryName} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (options.inStockOnly && getTotalProductStock(p) <= 0) {
        return false;
      }
      const price = getProductPricing(p).effectivePrice;
      if (minPrice !== null && price < minPrice) return false;
      if (maxPrice !== null && price > maxPrice) return false;
      return true;
    });

  indexed.sort((a, b) => {
    if (options.sortBy === 'price-asc') {
      return (
        getProductPricing(a.product).effectivePrice -
        getProductPricing(b.product).effectivePrice
      );
    }
    if (options.sortBy === 'price-desc') {
      return (
        getProductPricing(b.product).effectivePrice -
        getProductPricing(a.product).effectivePrice
      );
    }
    if (options.sortBy === 'newest') {
      const timeDiff =
        getCreatedTimestampMs(b.product.createdAt) -
        getCreatedTimestampMs(a.product.createdAt);
      if (timeDiff !== 0) return timeDiff;
      return b.idx - a.idx;
    }
    const featDiff = Number(b.product.featured) - Number(a.product.featured);
    if (featDiff !== 0) return featDiff;
    return Number(b.product.bestSeller) - Number(a.product.bestSeller);
  });

  return indexed.map((entry) => entry.product);
}

export function getSearchSuggestions(
  products: Product[],
  queryInput: string,
  limit = 6
): Product[] {
  const q = queryInput.trim().toLowerCase();
  if (!q) return [];
  return products
    .filter((p) => {
      if (!p.active) return false;
      const hay = `${p.title} ${p.categoryName} ${p.description}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => {
      const aTitle = a.title.toLowerCase().includes(q) ? 1 : 0;
      const bTitle = b.title.toLowerCase().includes(q) ? 1 : 0;
      if (bTitle !== aTitle) return bTitle - aTitle;
      return Number(b.featured) - Number(a.featured);
    })
    .slice(0, limit);
}

export function slugifyId(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `item-${Date.now()}`;
}

export function formatFirestoreUiError(
  err: unknown,
  fallback = 'Unable to complete this action right now.'
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: unknown;
        authInfo?: { userId?: string | null };
      };
      const inner = typeof parsed.error === 'string' ? parsed.error : '';
      if (
        inner.toLowerCase().includes('permission') ||
        inner.toLowerCase().includes('insufficient')
      ) {
        if (!parsed.authInfo?.userId) {
          return 'Firebase admin session required. Click "Connect with Google" at the top of the dashboard (or enable Anonymous Auth in Firebase Console) to save changes.';
        }
        return 'Missing or insufficient Firestore permissions for this operation.';
      }
      if (inner) return inner;
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

