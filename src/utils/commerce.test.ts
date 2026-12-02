import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrackingKey,
  calculateCouponDiscount,
  calculateOrderSummary,
  cleanProductImageUrlInput,
  deductStockFromProduct,
  filterAndSortProducts,
  formatBDT,
  formatFirestoreUiError,
  formatTrxIdInput,
  formatWalletAccountBadge,
  FREE_DELIVERY_THRESHOLD,
  getCatalogMaxPrice,
  getEffectivePrice,
  getFreeDeliveryProgress,
  getImageHostViewerWarning,
  getProductPricing,
  getSearchSuggestions,
  getTotalProductStock,
  getWalletActionLabel,
  isValidBangladeshPhone,
  normalizePhone,
  resolveAuthoritativeOrder,
  resolvePreviewImageUrl,
  safeImageUrl,
  slugifyId,
  validateCheckoutForm,
} from './commerce';
import type { CartItem, Coupon, PaymentMethod, Product } from '../types';

const sampleProduct: Product = {
  id: 'resin-1',
  title: 'Crystal Clear Epoxy Resin',
  categoryId: 'cat-resin',
  categoryName: 'Resin & Molds',
  description: 'High gloss 2:1 epoxy resin',
  images: ['/img.jpg'],
  regularPrice: 950,
  offerPrice: 820,
  stock: 15,
  featured: true,
  bestSeller: true,
  isDeal: true,
  active: true,
  variants: [
    { id: 'v1', label: '300g Kit', regularPrice: 550, offerPrice: 480, stock: 5 },
    { id: 'v2', label: '750g Kit', regularPrice: 1200, offerPrice: 990, stock: 10 },
  ],
};

test('formatBDT formats Bangladeshi Taka cleanly', () => {
  assert.equal(formatBDT(450), '৳ 450');
  assert.equal(formatBDT(1250), '৳ 1,250');
  assert.equal(formatBDT(-50), '৳ 0');
});

test('normalizePhone and buildTrackingKey normalize +880 numbers consistently', () => {
  assert.equal(normalizePhone('+880 1626-523338'), '01626523338');
  assert.equal(normalizePhone('01626523338'), '01626523338');
  assert.equal(
    buildTrackingKey(' dan-10482 ', '+8801626523338'),
    'DAN-10482_01626523338'
  );
});

test('getEffectivePrice and getProductPricing respect variant pricing and stock', () => {
  assert.equal(getEffectivePrice(500, 420), 420);
  assert.equal(getEffectivePrice(500, null), 500);
  assert.equal(getEffectivePrice(500, 600), 500);

  const p2 = getProductPricing(sampleProduct, 'v2');
  assert.equal(p2.effectivePrice, 990);
  assert.equal(p2.stock, 10);
  assert.equal(p2.variantLabel, '750g Kit');
});

test('calculateCouponDiscount and calculateOrderSummary compute delivery & discounts accurately', () => {
  const items: CartItem[] = [
    {
      key: 'resin-1:v2',
      productId: 'resin-1',
      title: 'Crystal Clear Epoxy Resin',
      image: '/img.jpg',
      variantId: 'v2',
      variantLabel: '750g Kit',
      unitPrice: 990,
      regularPrice: 1200,
      quantity: 2,
      maxStock: 10,
    },
  ];
  const percentCoupon: Coupon = {
    code: 'ART10',
    discountType: 'percent',
    value: 10,
    minOrderAmount: 500,
    active: true,
  };
  const fixedCouponTooHighMin: Coupon = {
    code: 'BIG200',
    discountType: 'fixed',
    value: 200,
    minOrderAmount: 5000,
    active: true,
  };

  const summaryInside = calculateOrderSummary(
    items,
    'inside_dhaka',
    { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
    percentCoupon
  );
  assert.equal(summaryInside.subtotal, 1980);
  assert.equal(summaryInside.discountAmount, 198);
  assert.equal(summaryInside.deliveryCharge, 80);
  assert.equal(summaryInside.total, 1862);

  const minFail = calculateCouponDiscount(1980, fixedCouponTooHighMin);
  assert.equal(minFail.discountAmount, 0);
  assert.ok(minFail.error);
});

test('deductStockFromProduct deducts variant and total stock safely without going negative', () => {
  const updated = deductStockFromProduct(sampleProduct, [
    { variantId: 'v1', quantity: 3 },
    { variantId: 'v2', quantity: 12 },
  ]);
  assert.equal(updated.variants[0].stock, 2);
  assert.equal(updated.variants[1].stock, 0);
  assert.equal(updated.stock, 2);
});

test('validateCheckoutForm enforces required 11-digit BD sender number and formatted TrxID', () => {
  const bkash: PaymentMethod = {
    id: 'bkash',
    name: 'bKash',
    type: 'mobile_wallet',
    accountNumber: '01626523338',
    accountType: 'Personal',
    instructions: 'Send money',
    requiresTrxId: true,
    active: true,
    sortOrder: 2,
  };

  assert.ok(
    validateCheckoutForm({
      customerName: 'Nadia Islam',
      customerPhone: '01711223344',
      deliveryAddress: 'House 12, Dhanmondi, Dhaka',
      paymentMethod: bkash,
      senderNumber: '',
      trxId: '',
      itemsCount: 1,
    })
  );

  // Reject non-BD or wrong-length sender numbers
  assert.match(
    validateCheckoutForm({
      customerName: 'Nadia Islam',
      customerPhone: '01711223344',
      deliveryAddress: 'House 12, Dhanmondi, Dhaka',
      paymentMethod: bkash,
      senderNumber: '01211223344',
      trxId: 'BKS98A76C2',
      itemsCount: 1,
    }) || '',
    /11-digit Bangladeshi/
  );

  assert.equal(
    validateCheckoutForm({
      customerName: 'Nadia Islam',
      customerPhone: '01711223344',
      deliveryAddress: 'House 12, Dhanmondi, Dhaka',
      paymentMethod: bkash,
      senderNumber: '+880 1711-223344',
      trxId: 'bks98a76c2',
      itemsCount: 1,
    }),
    null
  );
});

test('BD phone validator, TrxID formatter, and wallet badge helpers behave consistently', () => {
  assert.equal(isValidBangladeshPhone('01626523338'), true);
  assert.equal(isValidBangladeshPhone('+880 1712-345678'), true);
  assert.equal(isValidBangladeshPhone('01234567890'), false);
  assert.equal(isValidBangladeshPhone('017123456'), false);
  assert.equal(isValidBangladeshPhone('017123456789'), false);

  assert.equal(formatTrxIdInput('  bks-84a9 1x2  '), 'BKS84A91X2');
  assert.equal(
    formatWalletAccountBadge({ accountType: 'Personal', paymentAction: undefined }),
    'Personal - Send Money'
  );
  assert.equal(
    formatWalletAccountBadge({ accountType: 'Merchant', paymentAction: 'Payment' }),
    'Merchant - Payment'
  );
  assert.equal(
    getWalletActionLabel({ accountType: 'Personal', paymentAction: 'None' }),
    'Send Money'
  );
});

test('safeImageUrl blocks unsafe protocols, protocol-relative URLs, and malformed prefixes', () => {
  assert.equal(safeImageUrl('javascript:alert(1)'), '');
  assert.equal(safeImageUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(safeImageUrl('//evil.example/payload.png'), '');
  assert.equal(safeImageUrl('https:// "onclick=alert(1)'), '');
  assert.equal(safeImageUrl('http://<script>'), '');
  assert.equal(safeImageUrl('  HTTPS://cdn.example.com/resin.jpg  '), 'https://cdn.example.com/resin.jpg');
  assert.equal(safeImageUrl('http://localhost:3000/img.png'), 'http://localhost:3000/img.png');
  assert.equal(safeImageUrl('/src/assets/hero.png'), '/src/assets/hero.png');
  assert.equal(
    safeImageUrl('/src/assets/images/product_canvas_blockprint_1795693489747.jpg'),
    '/src/assets/images/product_stretched_canvas_1795693491756.jpg'
  );
});

test('cleanProductImageUrlInput extracts HTML/BBCode/Markdown image src, trims whitespace, and ensures https', () => {
  assert.equal(
    cleanProductImageUrlInput('  <img src="https://i.ibb.co/abc123/resin.jpg" alt="Resin" border="0">  '),
    'https://i.ibb.co/abc123/resin.jpg'
  );
  assert.equal(
    cleanProductImageUrlInput('<a href="https://ibb.co/abc123"><img src=\'http://i.ibb.co/abc123/resin.jpg\' /></a>'),
    'https://i.ibb.co/abc123/resin.jpg'
  );
  assert.equal(
    cleanProductImageUrlInput('[url=https://ibb.co/abc][img]https://iili.io/xyz.png[/img][/url]'),
    'https://iili.io/xyz.png'
  );
  assert.equal(
    cleanProductImageUrlInput('![craft](https://i.postimg.cc/test/clay.webp)'),
    'https://i.postimg.cc/test/clay.webp'
  );
  assert.equal(
    cleanProductImageUrlInput('  i.ibb.co/abc123/resin.jpg  ', { ensureHttps: true }),
    'https://i.ibb.co/abc123/resin.jpg'
  );
  assert.equal(
    cleanProductImageUrlInput('http://localhost:3000/assets/demo.png', { ensureHttps: true }),
    'http://localhost:3000/assets/demo.png'
  );
  assert.equal(
    cleanProductImageUrlInput('/src/assets/images/product_epoxy_resin_1795693489728.jpg', {
      ensureHttps: true,
    }),
    '/src/assets/images/product_epoxy_resin_1795693489728.jpg'
  );
  assert.equal(
    resolvePreviewImageUrl('i.ibb.co/abc123/resin.jpg'),
    'https://i.ibb.co/abc123/resin.jpg'
  );
  assert.equal(
    cleanProductImageUrlInput('javascript:alert(1)', { ensureHttps: true }),
    'javascript:alert(1)'
  );
});

test('getImageHostViewerWarning flags webpage viewer links without flagging direct CDN image URLs', () => {
  assert.ok(getImageHostViewerWarning('https://ibb.co/xyz123'));
  assert.ok(getImageHostViewerWarning('ibb.co/xyz123'));
  assert.ok(getImageHostViewerWarning('https://freeimage.host/i/AbCdEf'));
  assert.ok(getImageHostViewerWarning('https://postimg.cc/AbC123'));
  assert.ok(getImageHostViewerWarning('https://imgur.com/a/xyz'));
  assert.ok(getImageHostViewerWarning('https://drive.google.com/file/d/12345/view'));

  assert.equal(getImageHostViewerWarning('https://i.ibb.co/xyz123/craft.jpg'), null);
  assert.equal(getImageHostViewerWarning('https://iili.io/AbCdEf.jpg'), null);
  assert.equal(getImageHostViewerWarning('https://i.postimg.cc/AbC123/canvas.png'), null);
  assert.equal(getImageHostViewerWarning('https://i.imgur.com/xyz.webp'), null);
  assert.equal(getImageHostViewerWarning('/src/assets/images/product_epoxy_resin_1795693489728.jpg'), null);
  assert.equal(getImageHostViewerWarning(''), null);
});

test('slugifyId and getTotalProductStock handle edge cases cleanly', () => {
  assert.equal(slugifyId('  Crystal Epoxy Resin 2:1!  '), 'crystal-epoxy-resin-2-1');
  assert.match(slugifyId('!!!'), /^item-\d+$/);
  assert.equal(getTotalProductStock(sampleProduct), 15);
  assert.equal(
    getTotalProductStock({ ...sampleProduct, variants: [], stock: -4 }),
    0
  );
});

test('resolveAuthoritativeOrder recomputes tampered prices and strips ineligible coupons', () => {
  const cod: PaymentMethod = {
    id: 'cod',
    name: 'Cash on Delivery',
    type: 'cod',
    accountType: 'None',
    instructions: 'Pay courier',
    requiresTrxId: false,
    active: true,
    sortOrder: 1,
  };
  const tamperedCart: CartItem[] = [
    {
      key: 'resin-1:v1',
      productId: 'resin-1',
      title: 'Tampered Title',
      image: '/fake.jpg',
      variantId: 'v1',
      unitPrice: 1,
      regularPrice: 1,
      quantity: 2,
      maxStock: 99,
    },
  ];
  const highMinCoupon: Coupon = {
    code: 'VIP500',
    discountType: 'fixed',
    value: 500,
    minOrderAmount: 3000,
    active: true,
  };

  const resolved = resolveAuthoritativeOrder({
    items: tamperedCart,
    catalogProducts: [sampleProduct],
    deliveryZone: 'inside_dhaka',
    settings: { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
    coupon: highMinCoupon,
    paymentMethod: cod,
  });

  assert.equal(resolved.resolvedItems[0].unitPrice, 480);
  assert.equal(resolved.resolvedItems[0].title, 'Crystal Clear Epoxy Resin');
  assert.equal(resolved.subtotal, 960);
  assert.equal(resolved.discountAmount, 0);
  assert.equal(resolved.couponCode, null);
  assert.equal(resolved.deliveryCharge, 80);
  assert.equal(resolved.total, 1040);
});

test('resolveAuthoritativeOrder rejects inactive products, inactive payment methods, and cumulative oversell', () => {
  const cod: PaymentMethod = {
    id: 'cod',
    name: 'Cash on Delivery',
    type: 'cod',
    accountType: 'None',
    instructions: 'Pay courier',
    requiresTrxId: false,
    active: true,
    sortOrder: 1,
  };

  // Inactive payment method
  assert.throws(() =>
    resolveAuthoritativeOrder({
      items: [
        {
          key: 'resin-1:v1',
          productId: 'resin-1',
          title: 'Resin',
          image: '/img.jpg',
          variantId: 'v1',
          unitPrice: 480,
          regularPrice: 550,
          quantity: 1,
          maxStock: 5,
        },
      ],
      catalogProducts: [sampleProduct],
      deliveryZone: 'inside_dhaka',
      settings: { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
      coupon: null,
      paymentMethod: { ...cod, active: false },
    })
  );

  // Inactive product
  assert.throws(() =>
    resolveAuthoritativeOrder({
      items: [
        {
          key: 'resin-1:v1',
          productId: 'resin-1',
          title: 'Resin',
          image: '/img.jpg',
          variantId: 'v1',
          unitPrice: 480,
          regularPrice: 550,
          quantity: 1,
          maxStock: 5,
        },
      ],
      catalogProducts: [{ ...sampleProduct, active: false }],
      deliveryZone: 'inside_dhaka',
      settings: { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
      coupon: null,
      paymentMethod: cod,
    })
  );

  // Cumulative duplicate lines for v1 (stock 5, requested 3 + 3 = 6)
  assert.throws(() =>
    resolveAuthoritativeOrder({
      items: [
        {
          key: 'resin-1:v1-a',
          productId: 'resin-1',
          title: 'Resin',
          image: '/img.jpg',
          variantId: 'v1',
          unitPrice: 480,
          regularPrice: 550,
          quantity: 3,
          maxStock: 5,
        },
        {
          key: 'resin-1:v1-b',
          productId: 'resin-1',
          title: 'Resin',
          image: '/img.jpg',
          variantId: 'v1',
          unitPrice: 480,
          regularPrice: 550,
          quantity: 3,
          maxStock: 5,
        },
      ],
      catalogProducts: [sampleProduct],
      deliveryZone: 'outside_dhaka',
      settings: { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
      coupon: null,
      paymentMethod: cod,
    })
  );
});

test('guest checkout resolves missing variantId to canonical variant so stock deduction decrements product.stock', () => {
  const cod: PaymentMethod = {
    id: 'cod',
    name: 'Cash on Delivery',
    type: 'cod',
    accountType: 'None',
    instructions: 'Pay courier',
    requiresTrxId: false,
    active: true,
    sortOrder: 1,
  };

  // Simulates a stale cart item missing variantId on a variant-enabled product
  const staleGuestCart: CartItem[] = [
    {
      key: 'resin-1:default',
      productId: 'resin-1',
      title: 'Crystal Clear Epoxy Resin',
      image: '/img.jpg',
      variantId: undefined,
      unitPrice: 820,
      regularPrice: 950,
      quantity: 2,
      maxStock: 15,
    },
  ];

  const resolved = resolveAuthoritativeOrder({
    items: staleGuestCart,
    catalogProducts: [sampleProduct],
    deliveryZone: 'inside_dhaka',
    settings: { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
    coupon: null,
    paymentMethod: cod,
  });

  assert.equal(resolved.resolvedItems[0].variantId, 'v1');
  assert.equal(resolved.resolvedItems[0].variantLabel, '300g Kit');
  assert.equal(resolved.resolvedItems[0].unitPrice, 480);
  assert.equal(resolved.resolvedItems[0].key, 'resin-1:v1');

  const deducted = deductStockFromProduct(
    sampleProduct,
    resolved.resolvedItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
  );
  assert.equal(deducted.variants[0].stock, 3);
  assert.equal(deducted.stock, 13);
  assert.ok(deducted.stock < sampleProduct.stock);
});

test('resolveAuthoritativeOrder rejects explicit removed variantId and deductStockFromProduct handles drifted legacy stock', () => {
  const cod: PaymentMethod = {
    id: 'cod',
    name: 'Cash on Delivery',
    type: 'cod',
    accountType: 'None',
    instructions: 'Pay courier',
    requiresTrxId: false,
    active: true,
    sortOrder: 1,
  };

  assert.throws(
    () =>
      resolveAuthoritativeOrder({
        items: [
          {
            key: 'resin-1:deleted-var',
            productId: 'resin-1',
            title: 'Crystal Clear Epoxy Resin',
            image: '/img.jpg',
            variantId: 'deleted-var',
            unitPrice: 480,
            regularPrice: 550,
            quantity: 1,
            maxStock: 5,
          },
        ],
        catalogProducts: [sampleProduct],
        deliveryZone: 'inside_dhaka',
        settings: { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
        coupon: null,
        paymentMethod: cod,
      }),
    /no longer available/
  );

  // Legacy drifted product where top-level stock (10) < sum(variants.stock) (15)
  const driftedProduct: Product = {
    ...sampleProduct,
    stock: 10,
  };
  const updated = deductStockFromProduct(driftedProduct, [{ variantId: 'v1', quantity: 1 }]);
  assert.equal(updated.variants[0].stock, 4);
  assert.equal(updated.stock, 9);
  assert.ok(updated.stock < driftedProduct.stock);
});

test('free delivery threshold unlocks free delivery at or above BDT 2000', () => {
  const below = getFreeDeliveryProgress(1450);
  assert.equal(below.threshold, FREE_DELIVERY_THRESHOLD);
  assert.equal(below.remaining, 550);
  assert.equal(below.unlocked, false);
  assert.equal(below.progressPercent, 73);

  const unlocked = getFreeDeliveryProgress(2100);
  assert.equal(unlocked.remaining, 0);
  assert.equal(unlocked.unlocked, true);
  assert.equal(unlocked.progressPercent, 100);

  const freeOrder = calculateOrderSummary(
    [
      {
        key: 'resin-1:v2',
        productId: 'resin-1',
        title: 'Resin',
        image: '/img.jpg',
        variantId: 'v2',
        unitPrice: 1050,
        regularPrice: 1200,
        quantity: 2,
        maxStock: 10,
      },
    ],
    'outside_dhaka',
    { deliveryChargeInsideDhaka: 80, deliveryChargeOutsideDhaka: 130 },
    null
  );
  assert.equal(freeOrder.subtotal, 2100);
  assert.equal(freeOrder.deliveryCharge, 0);
  assert.equal(freeOrder.total, 2100);
});

test('filterAndSortProducts and getSearchSuggestions support category, BDT range, stock, and newest sort', () => {
  const catalog: Product[] = [
    {
      ...sampleProduct,
      id: 'p-1',
      title: 'Acrylic Paint Set',
      categoryId: 'cat-paints',
      categoryName: 'Paints & Brushes',
      description: 'Rich pigment acrylic paint set',
      regularPrice: 650,
      offerPrice: 600,
      stock: 5,
      featured: false,
      variants: [],
      createdAt: 1000,
    },
    {
      ...sampleProduct,
      id: 'p-2',
      title: 'Epoxy Resin Pro',
      categoryId: 'cat-resin',
      categoryName: 'Resin & Molds',
      regularPrice: 1200,
      offerPrice: 950,
      stock: 0,
      featured: true,
      variants: [],
      createdAt: 2000,
    },
    {
      ...sampleProduct,
      id: 'p-3',
      title: 'Resin Coaster Mold',
      categoryId: 'cat-resin',
      categoryName: 'Resin & Molds',
      regularPrice: 450,
      offerPrice: null,
      stock: 8,
      featured: false,
      variants: [],
      createdAt: 3000,
    },
  ];

  assert.equal(getCatalogMaxPrice(catalog), 2500);

  const inStockResin = filterAndSortProducts(catalog, {
    categoryId: 'cat-resin',
    searchQuery: '',
    minPrice: 400,
    maxPrice: 700,
    inStockOnly: true,
    sortBy: 'newest',
  });
  assert.deepEqual(
    inStockResin.map((p) => p.id),
    ['p-3']
  );

  const sortedByPriceDesc = filterAndSortProducts(catalog, {
    categoryId: 'all',
    searchQuery: '',
    inStockOnly: false,
    sortBy: 'price-desc',
  });
  assert.deepEqual(
    sortedByPriceDesc.map((p) => p.id),
    ['p-2', 'p-1', 'p-3']
  );

  const suggestions = getSearchSuggestions(catalog, 'resin');
  assert.deepEqual(
    suggestions.map((p) => p.id),
    ['p-2', 'p-3']
  );
});

test('formatFirestoreUiError unwraps JSON FirestoreErrorInfo cleanly', () => {
  const unauthErr = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      authInfo: { userId: null },
      operationType: 'write',
      path: 'products/prod-soy-wax',
    })
  );
  assert.match(formatFirestoreUiError(unauthErr), /Connect with Google/);

  const authedErr = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      authInfo: { userId: 'uid-123' },
      operationType: 'update',
      path: 'orders/ord-1',
    })
  );
  assert.equal(
    formatFirestoreUiError(authedErr),
    'Missing or insufficient Firestore permissions for this operation.'
  );

  assert.equal(
    formatFirestoreUiError(new Error('Network timeout')),
    'Network timeout'
  );
});


