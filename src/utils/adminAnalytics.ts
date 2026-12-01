import type { CustomerSummary, Order, Product } from '../types';
import { getTotalProductStock, normalizePhone } from './commerce';

export interface AdminKpiMetrics {
  totalRevenue: number;
  totalOrders: number;
  pendingVerifications: number;
  avgOrderValue: number;
  revenueTrendPct: number | null;
  ordersTrendPct: number | null;
  aovTrendPct: number | null;
}

export interface RevenueDayBucket {
  dateKey: string;
  label: string;
  revenue: number;
  orders: number;
}

export interface LowStockAlertItem {
  key: string;
  productId: string;
  productTitle: string;
  variantId?: string;
  variantLabel?: string;
  stock: number;
}

export function getOrderTimestampMs(order: Pick<Order, 'createdAtMs' | 'createdAt'>): number {
  if (typeof order.createdAtMs === 'number' && Number.isFinite(order.createdAtMs) && order.createdAtMs > 0) {
    return order.createdAtMs;
  }
  const ca = order.createdAt;
  if (
    typeof ca === 'object' &&
    ca !== null &&
    'toMillis' in ca &&
    typeof (ca as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (ca as { toMillis: () => number }).toMillis();
  }
  if (
    typeof ca === 'object' &&
    ca !== null &&
    'seconds' in ca &&
    typeof (ca as { seconds?: unknown }).seconds === 'number'
  ) {
    return (ca as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function calcTrendPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function computeAdminKpis(
  orders: Order[],
  nowMs: number = Date.now()
): AdminKpiMetrics {
  const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
  const totalRevenue = nonCancelled.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
  const totalOrders = orders.length;
  const pendingVerifications = orders.filter(
    (o) => o.paymentStatus === 'Pending Verification' && o.status !== 'Cancelled'
  ).length;
  const avgOrderValue =
    nonCancelled.length > 0 ? Math.round(totalRevenue / nonCancelled.length) : 0;

  const dayMs = 86_400_000;
  const recentCutoff = nowMs - 7 * dayMs;
  const priorCutoff = nowMs - 14 * dayMs;

  const recentOrders = orders.filter((o) => {
    const ts = getOrderTimestampMs(o);
    return ts >= recentCutoff && ts <= nowMs;
  });
  const priorOrders = orders.filter((o) => {
    const ts = getOrderTimestampMs(o);
    return ts >= priorCutoff && ts < recentCutoff;
  });

  const recentNonCancelled = recentOrders.filter((o) => o.status !== 'Cancelled');
  const priorNonCancelled = priorOrders.filter((o) => o.status !== 'Cancelled');

  const recentRev = recentNonCancelled.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const priorRev = priorNonCancelled.reduce((s, o) => s + (Number(o.total) || 0), 0);

  const recentAov =
    recentNonCancelled.length > 0 ? recentRev / recentNonCancelled.length : 0;
  const priorAov =
    priorNonCancelled.length > 0 ? priorRev / priorNonCancelled.length : 0;

  return {
    totalRevenue,
    totalOrders,
    pendingVerifications,
    avgOrderValue,
    revenueTrendPct: calcTrendPct(recentRev, priorRev),
    ordersTrendPct: calcTrendPct(recentOrders.length, priorOrders.length),
    aovTrendPct: calcTrendPct(recentAov, priorAov),
  };
}

function toUtcDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildRevenueSeries(
  orders: Order[],
  days: 7 | 30,
  nowMs: number = Date.now()
): RevenueDayBucket[] {
  const dayMs = 86_400_000;
  const buckets = new Map<string, RevenueDayBucket>();

  for (let i = days - 1; i >= 0; i -= 1) {
    const ts = nowMs - i * dayMs;
    const key = toUtcDayKey(ts);
    const d = new Date(ts);
    const label = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    buckets.set(key, {
      dateKey: key,
      label,
      revenue: 0,
      orders: 0,
    });
  }

  for (const order of orders) {
    if (order.status === 'Cancelled') continue;
    const ts = getOrderTimestampMs(order);
    if (!ts) continue;
    const key = toUtcDayKey(ts);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.revenue += Number(order.total) || 0;
      bucket.orders += 1;
    }
  }

  return Array.from(buckets.values());
}

export function collectLowStockAlerts(
  products: Product[],
  threshold = 5
): LowStockAlertItem[] {
  const alerts: LowStockAlertItem[] = [];

  for (const prod of products) {
    if (!prod.active) continue;
    if (prod.variants && prod.variants.length > 0) {
      for (const variant of prod.variants) {
        const stock = Math.max(0, Number(variant.stock) || 0);
        if (stock <= threshold) {
          alerts.push({
            key: `${prod.id}::${variant.id}`,
            productId: prod.id,
            productTitle: prod.title,
            variantId: variant.id,
            variantLabel: variant.label || 'Default',
            stock,
          });
        }
      }
    } else {
      const stock = getTotalProductStock(prod);
      if (stock <= threshold) {
        alerts.push({
          key: prod.id,
          productId: prod.id,
          productTitle: prod.title,
          stock,
        });
      }
    }
  }

  return alerts.sort((a, b) => a.stock - b.stock || a.productTitle.localeCompare(b.productTitle));
}

export function aggregateCustomersFromOrders(orders: Order[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  const sorted = [...orders].sort(
    (a, b) => getOrderTimestampMs(b) - getOrderTimestampMs(a)
  );

  for (const order of sorted) {
    const phone = normalizePhone(order.customerPhone || '') || order.customerPhone?.trim();
    if (!phone) continue;

    const ts = getOrderTimestampMs(order);
    const spent = order.status === 'Cancelled' ? 0 : Number(order.total) || 0;

    const existing = map.get(phone);
    if (!existing) {
      map.set(phone, {
        phone,
        name: order.customerName || 'Customer',
        latestAddress: order.deliveryAddress || '',
        deliveryZone: order.deliveryZone,
        orderCount: 1,
        totalSpent: spent,
        lastOrderMs: ts,
      });
    } else {
      existing.orderCount += 1;
      existing.totalSpent += spent;
      if (ts > existing.lastOrderMs) {
        existing.lastOrderMs = ts;
        existing.name = order.customerName || existing.name;
        existing.latestAddress = order.deliveryAddress || existing.latestAddress;
        existing.deliveryZone = order.deliveryZone;
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.totalSpent - a.totalSpent || b.orderCount - a.orderCount
  );
}

export function isCouponExpired(expiresAt?: string | null, nowMs: number = Date.now()): boolean {
  if (!expiresAt || !expiresAt.trim()) return false;
  const parsed = Date.parse(`${expiresAt.trim()}T23:59:59.999Z`);
  if (Number.isNaN(parsed)) return false;
  return nowMs > parsed;
}
