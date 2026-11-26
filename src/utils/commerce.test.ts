import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrackingKey,
  calculateCouponDiscount,
  calculateOrderSummary,
  deductStockFromProduct,
  formatBDT,
  getEffectivePrice,
  getProductPricing,
  normalizePhone,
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

test('validateCheckoutForm enforces required bKash TrxID and sender number', () => {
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

  assert.equal(
    validateCheckoutForm({
      customerName: 'Nadia Islam',
      customerPhone: '01711223344',
      deliveryAddress: 'House 12, Dhanmondi, Dhaka',
      paymentMethod: bkash,
      senderNumber: '01711223344',
      trxId: 'BKS98A76C2',
      itemsCount: 1,
    }),
    null
  );
});
