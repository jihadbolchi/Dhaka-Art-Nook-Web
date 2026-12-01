import test from 'node:test';
import assert from 'node:assert/strict';
import type { Order, Product } from '../types';
import {
  aggregateCustomersFromOrders,
  buildRevenueSeries,
  collectLowStockAlerts,
  computeAdminKpis,
  isCouponExpired,
} from './adminAnalytics';

const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
const DAY = 86_400_000;

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: 'ord-1',
    trackingCode: 'DAN-1001',
    customerName: 'Nusrat Jahan',
    customerPhone: '01711000001',
    deliveryZone: 'inside_dhaka',
    deliveryAddress: 'Dhanmondi, Dhaka',
    items: [],
    subtotal: 500,
    discountAmount: 0,
    deliveryCharge: 80,
    total: 580,
    paymentMethodId: 'bkash',
    paymentMethodName: 'bKash',
    paymentStatus: 'Verified',
    status: 'Confirmed',
    createdAtMs: NOW - DAY,
    ...overrides,
  };
}

test('computeAdminKpis computes revenue, pending verifications, AOV, and period trends', () => {
  const orders: Order[] = [
    makeOrder({ id: 'o1', total: 1000, status: 'Delivered', paymentStatus: 'Verified', createdAtMs: NOW - 1 * DAY }),
    makeOrder({ id: 'o2', total: 500, status: 'Pending Approval', paymentStatus: 'Pending Verification', createdAtMs: NOW - 2 * DAY }),
    makeOrder({ id: 'o3', total: 900, status: 'Cancelled', paymentStatus: 'Rejected', createdAtMs: NOW - 2 * DAY }),
    makeOrder({ id: 'o4', total: 1000, status: 'Delivered', paymentStatus: 'Verified', createdAtMs: NOW - 10 * DAY }),
  ];

  const kpis = computeAdminKpis(orders, NOW);
  assert.equal(kpis.totalRevenue, 2500);
  assert.equal(kpis.totalOrders, 4);
  assert.equal(kpis.pendingVerifications, 1);
  assert.equal(kpis.avgOrderValue, 833);
  assert.equal(kpis.revenueTrendPct, 50);
  assert.equal(kpis.ordersTrendPct, 200);
});

test('buildRevenueSeries builds continuous 7-day and 30-day buckets ignoring cancelled orders', () => {
  const orders: Order[] = [
    makeOrder({ id: 'o1', total: 600, status: 'Confirmed', createdAtMs: NOW }),
    makeOrder({ id: 'o2', total: 400, status: 'Delivered', createdAtMs: NOW - 2 * DAY }),
    makeOrder({ id: 'o3', total: 999, status: 'Cancelled', createdAtMs: NOW }),
  ];

  const series7 = buildRevenueSeries(orders, 7, NOW);
  assert.equal(series7.length, 7);
  assert.equal(series7[6].revenue, 600);
  assert.equal(series7[6].orders, 1);
  assert.equal(series7[4].revenue, 400);

  const series30 = buildRevenueSeries(orders, 30, NOW);
  assert.equal(series30.length, 30);
});

test('collectLowStockAlerts highlights variants and single-SKU products with stock <= threshold', () => {
  const products: Product[] = [
    {
      id: 'p1',
      title: 'Epoxy Resin',
      categoryId: 'c1',
      categoryName: 'Resin Art',
      description: '',
      images: [],
      regularPrice: 500,
      stock: 22,
      featured: false,
      bestSeller: false,
      isDeal: false,
      active: true,
      variants: [
        { id: 'v1', label: '250g', regularPrice: 400, offerPrice: null, stock: 2 },
        { id: 'v2', label: '1kg', regularPrice: 1400, offerPrice: null, stock: 20 },
      ],
    },
    {
      id: 'p2',
      title: 'Soy Wax',
      categoryId: 'c2',
      categoryName: 'Candle Making',
      description: '',
      images: [],
      regularPrice: 300,
      stock: 0,
      featured: false,
      bestSeller: false,
      isDeal: false,
      active: true,
      variants: [],
    },
    {
      id: 'p3',
      title: 'Hidden Product',
      categoryId: 'c2',
      categoryName: 'Candle Making',
      description: '',
      images: [],
      regularPrice: 300,
      stock: 1,
      featured: false,
      bestSeller: false,
      isDeal: false,
      active: false,
      variants: [],
    },
  ];

  const alerts = collectLowStockAlerts(products, 5);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].productId, 'p2');
  assert.equal(alerts[0].stock, 0);
  assert.equal(alerts[1].variantLabel, '250g');
  assert.equal(alerts[1].stock, 2);
});

test('aggregateCustomersFromOrders groups by normalized phone and sums non-cancelled spend', () => {
  const orders: Order[] = [
    makeOrder({ id: 'o1', customerName: 'Nusrat', customerPhone: '+8801711000001', total: 800, createdAtMs: NOW - 3 * DAY }),
    makeOrder({ id: 'o2', customerName: 'Nusrat J.', customerPhone: '01711000001', deliveryAddress: 'Banani', total: 1200, createdAtMs: NOW - DAY }),
    makeOrder({ id: 'o3', customerName: 'Nusrat J.', customerPhone: '01711000001', status: 'Cancelled', total: 500, createdAtMs: NOW }),
    makeOrder({ id: 'o4', customerName: 'Arif', customerPhone: '01811000002', total: 950, createdAtMs: NOW - 2 * DAY }),
  ];

  const customers = aggregateCustomersFromOrders(orders);
  assert.equal(customers.length, 2);
  assert.equal(customers[0].phone, '01711000001');
  assert.equal(customers[0].name, 'Nusrat J.');
  assert.equal(customers[0].orderCount, 3);
  assert.equal(customers[0].totalSpent, 2000);
  assert.equal(customers[1].phone, '01811000002');
});

test('isCouponExpired validates optional YYYY-MM-DD expiry cleanly', () => {
  assert.equal(isCouponExpired(null, NOW), false);
  assert.equal(isCouponExpired('', NOW), false);
  assert.equal(isCouponExpired('2026-11-29', NOW), true);
  assert.equal(isCouponExpired('2026-11-30', NOW), false);
  assert.equal(isCouponExpired('2026-12-15', NOW), false);
});
