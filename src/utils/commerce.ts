import type {
  CartItem,
  Coupon,
  DeliveryZone,
  PaymentMethod,
  Product,
  StorefrontSettings,
} from '../types';

export const MASTER_ADMIN_EMAIL = 'jihadbolchi@gmail.com';

export function isMasterAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === MASTER_ADMIN_EMAIL);
}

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

export function safeImageUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('//') || /[\s"'<>]/.test(trimmed.slice(0, 12))) {
    return '';
  }
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return trimmed;
  }
  return '';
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

export function calculateOrderSummary(
  items: CartItem[],
  deliveryZone: DeliveryZone,
  settings: Pick<
    StorefrontSettings,
    'deliveryChargeInsideDhaka' | 'deliveryChargeOutsideDhaka'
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
  const deliveryCharge =
    items.length === 0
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
    const senderDigits = normalizePhone(input.senderNumber);
    if (senderDigits.length < 10) {
      return `Please enter your ${input.paymentMethod.name} sender number.`;
    }
    if (input.trxId.trim().length < 4) {
      return `Please enter your ${input.paymentMethod.name} Transaction ID (TrxID).`;
    }
  }
  return null;
}

export function slugifyId(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `item-${Date.now()}`;
}
