import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Clock3,
  Mail,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import type { ContactMessage, Order, Product } from '../../types';
import {
  buildRevenueSeries,
  collectLowStockAlerts,
  computeAdminKpis,
  getOrderTimestampMs,
  type LowStockAlertItem,
} from '../../utils/adminAnalytics';
import { formatBDT } from '../../utils/commerce';

interface AdminOverviewPanelProps {
  orders: Order[];
  products: Product[];
  messages: ContactMessage[];
  onOpenOrdersTab: () => void;
  onOpenProductsTab: () => void;
  onQuickAdjustStock: (alert: LowStockAlertItem, delta: number) => Promise<void>;
  onToggleMessageStatus: (msg: ContactMessage) => Promise<void>;
}

function TrendBadge({ pct }: { pct: number | null }) {
  if (pct === null) {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-[#64748B] whitespace-nowrap">
        7d baseline
      </span>
    );
  }
  const positive = pct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap ${
        positive
          ? 'bg-[#0B6E68]/12 text-[#0B6E68]'
          : 'bg-[#E06D2B]/15 text-[#E06D2B]'
      }`}
    >
      {positive ? (
        <ArrowUpRight className="w-3 h-3" />
      ) : (
        <ArrowDownRight className="w-3 h-3" />
      )}
      {positive ? '+' : ''}
      {pct}%
    </span>
  );
}

export function AdminOverviewPanel({
  orders,
  products,
  messages,
  onOpenOrdersTab,
  onOpenProductsTab,
  onQuickAdjustStock,
  onToggleMessageStatus,
}: AdminOverviewPanelProps) {
  const [chartDays, setChartDays] = useState<7 | 30>(7);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [adjustingKey, setAdjustingKey] = useState<string | null>(null);

  const kpis = useMemo(() => computeAdminKpis(orders), [orders]);
  const series = useMemo(
    () => buildRevenueSeries(orders, chartDays),
    [orders, chartDays]
  );
  const lowStockAlerts = useMemo(
    () => collectLowStockAlerts(products, 5),
    [products]
  );

  // SVG Chart geometry
  const svgW = 680;
  const svgH = 220;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxRev = Math.max(
    1000,
    ...series.map((d) => d.revenue)
  );
  const maxOrders = Math.max(2, ...series.map((d) => d.orders));

  const points = series.map((bucket, idx) => {
    const x =
      series.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (series.length - 1)) * plotW;
    const yRev = padT + plotH - (bucket.revenue / maxRev) * plotH;
    const yOrd = padT + plotH - (bucket.orders / maxOrders) * (plotH * 0.72);
    return { ...bucket, x, yRev, yOrd, idx };
  });

  const revLinePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yRev.toFixed(1)}`)
    .join(' ');
  const revAreaPath =
    points.length > 0
      ? `${revLinePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const ordersLinePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yOrd.toFixed(1)}`)
    .join(' ');

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points[points.length - 1] ?? null;

  const yTicks = [0, 0.5, 1].map((ratio) => ({
    y: padT + plotH - ratio * plotH,
    label:
      ratio === 0
        ? '৳0'
        : maxRev >= 1000
          ? `৳${Math.round((maxRev * ratio) / 100) / 10}k`
          : `৳${Math.round(maxRev * ratio)}`,
  }));

  return (
    <div className="space-y-6">
      {/* 4 KPI Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#64748B]">
              Total Revenue
            </span>
            <TrendBadge pct={kpis.revenueTrendPct} />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B6E68] tabular-nums">
            {formatBDT(kpis.totalRevenue)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Excludes cancelled orders · 7d vs prior 7d
          </p>
        </div>

        <div className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#64748B]">
              Total Orders
            </span>
            <TrendBadge pct={kpis.ordersTrendPct} />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums">
            {kpis.totalOrders}
          </p>
          <p className="text-[11px] text-[#64748B]">
            All submitted customer orders
          </p>
        </div>

        <div className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#64748B]">
              Pending TrxID Verifications
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                kpis.pendingVerifications > 0
                  ? 'bg-[#E06D2B]/15 text-[#E06D2B]'
                  : 'bg-[#0B6E68]/12 text-[#0B6E68]'
              }`}
            >
              <Clock3 className="w-3 h-3" />
              {kpis.pendingVerifications > 0 ? 'Needs Review' : 'All Clear'}
            </span>
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#E06D2B] tabular-nums">
            {kpis.pendingVerifications}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Mobile wallet payments awaiting approval
          </p>
        </div>

        <div className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#64748B]">
              Average Order Value
            </span>
            <TrendBadge pct={kpis.aovTrendPct} />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums">
            {formatBDT(kpis.avgOrderValue)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Mean basket size across active orders
          </p>
        </div>
      </div>

      {/* Main Analytics Row: Revenue & Orders SVG Chart + Low Stock Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Interactive Revenue & Orders Curve */}
        <section className="lg:col-span-8 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0B6E68]" />
                <h2 className="font-display font-bold text-base text-[#0F172A]">
                  Revenue &amp; Orders Trend
                </h2>
              </div>
              {activePoint && (
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  <span className="font-semibold text-[#0F172A]">
                    {activePoint.label}:
                  </span>{' '}
                  <span className="font-bold text-[#0B6E68]">
                    {formatBDT(activePoint.revenue)}
                  </span>{' '}
                  · {activePoint.orders}{' '}
                  {activePoint.orders === 1 ? 'order' : 'orders'}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0B6E68]" />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E06D2B]" />
                  Orders
                </span>
              </div>

              <div
                className="inline-flex rounded-xl bg-white/80 border border-slate-200/80 p-0.5"
                role="group"
                aria-label="Chart range"
              >
                <button
                  type="button"
                  onClick={() => {
                    setChartDays(7);
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    chartDays === 7
                      ? 'bg-[#0B6E68] text-white'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  7D
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChartDays(30);
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    chartDays === 30
                      ? 'bg-[#0B6E68] text-white'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  30D
                </button>
              </div>
            </div>
          </div>

          <div className="w-full overflow-x-auto no-scrollbar">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full min-w-[460px] h-52 select-none"
              role="img"
              aria-label={`Revenue and orders chart for last ${chartDays} days`}
            >
              <defs>
                <linearGradient id="danRevGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0B6E68" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#0B6E68" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {yTicks.map((t, idx) => (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={t.y}
                    x2={svgW - padR}
                    y2={t.y}
                    stroke="#CBD5E1"
                    strokeDasharray="3 4"
                    strokeOpacity="0.7"
                  />
                  <text
                    x={padL - 8}
                    y={t.y + 4}
                    textAnchor="end"
                    className="fill-[#64748B] text-[10px] font-medium"
                  >
                    {t.label}
                  </text>
                </g>
              ))}

              {revAreaPath && (
                <path d={revAreaPath} fill="url(#danRevGradient)" />
              )}

              {revLinePath && (
                <path
                  d={revLinePath}
                  fill="none"
                  stroke="#0B6E68"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {ordersLinePath && (
                <path
                  d={ordersLinePath}
                  fill="none"
                  stroke="#E06D2B"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Hover guide line */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={padT}
                  x2={activePoint.x}
                  y2={padT + plotH}
                  stroke="#0B6E68"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  strokeOpacity="0.55"
                />
              )}

              {/* Data points + hit targets */}
              {points.map((pt) => {
                const isSelected = activePoint?.idx === pt.idx;
                const showXLabel =
                  chartDays === 7 ||
                  pt.idx === 0 ||
                  pt.idx === points.length - 1 ||
                  pt.idx % 6 === 0;
                return (
                  <g key={pt.dateKey}>
                    {showXLabel && (
                      <text
                        x={pt.x}
                        y={svgH - 6}
                        textAnchor="middle"
                        className="fill-[#64748B] text-[10px]"
                      >
                        {pt.label}
                      </text>
                    )}

                    <circle
                      cx={pt.x}
                      cy={pt.yRev}
                      r={isSelected ? 4.8 : chartDays === 7 ? 3.2 : 0}
                      fill="#0B6E68"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                    {isSelected && (
                      <circle
                        cx={pt.x}
                        cy={pt.yOrd}
                        r={3.8}
                        fill="#E06D2B"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                    <rect
                      x={pt.x - Math.max(8, plotW / (points.length * 2))}
                      y={padT}
                      width={Math.max(16, plotW / points.length)}
                      height={plotH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onClick={() => setHoveredIdx(pt.idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Low Stock Alert Widget (stock <= 5) */}
        <section className="lg:col-span-4 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#E06D2B]" />
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Low Stock Alerts
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E06D2B]/15 text-[#E06D2B] tabular-nums">
              {lowStockAlerts.length} SKUs
            </span>
          </div>

          {lowStockAlerts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-2">
              <ShoppingBag className="w-6 h-6 text-[#0B6E68]" />
              <p className="text-xs font-medium text-[#64748B]">
                All active products &amp; variants have more than 5 units in stock.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {lowStockAlerts.slice(0, 8).map((item) => {
                const busy = adjustingKey === item.key;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/75 border border-slate-200/70"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F172A] truncate">
                        {item.productTitle}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {item.variantLabel ? `${item.variantLabel} · ` : ''}
                        <span
                          className={`font-semibold tabular-nums ${
                            item.stock === 0 ? 'text-red-600' : 'text-[#E06D2B]'
                          }`}
                        >
                          {item.stock === 0 ? 'Out of stock' : `${item.stock} left`}
                        </span>
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busy || item.stock <= 0}
                        aria-label={`Decrease stock for ${item.productTitle}`}
                        onClick={async () => {
                          setAdjustingKey(item.key);
                          try {
                            await onQuickAdjustStock(item, -1);
                          } finally {
                            setAdjustingKey(null);
                          }
                        }}
                        className="w-6 h-6 rounded-md bg-white border border-slate-200 hover:border-slate-300 inline-flex items-center justify-center text-[#0F172A] disabled:opacity-40"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Restock +5 for ${item.productTitle}`}
                        onClick={async () => {
                          setAdjustingKey(item.key);
                          try {
                            await onQuickAdjustStock(item, 5);
                          } finally {
                            setAdjustingKey(null);
                          }
                        }}
                        className="px-2 h-6 rounded-md bg-[#0B6E68]/10 hover:bg-[#0B6E68]/20 text-[#0B6E68] text-[11px] font-semibold inline-flex items-center gap-0.5 disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" />5
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenProductsTab}
            className="mt-auto text-xs font-semibold text-[#0B6E68] hover:underline text-left"
          >
            Open Products &amp; Variant Matrix →
          </button>
        </section>
      </div>

      {/* Recent Orders + Contact Inquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-[#0B6E68]" />
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Recent Orders
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenOrdersTab}
              className="text-xs font-semibold text-[#0B6E68] hover:underline whitespace-nowrap"
            >
              Manage All Orders
            </button>
          </div>
          {orders.length === 0 ? (
            <p className="p-6 text-sm text-[#64748B]">
              No customer orders placed yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-white/60 text-xs text-[#64748B] border-b border-slate-200/70">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Order</th>
                    <th className="py-3 px-4 font-semibold">Customer</th>
                    <th className="py-3 px-4 font-semibold">Payment</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {orders.slice(0, 6).map((o) => {
                    const ts = getOrderTimestampMs(o);
                    return (
                      <tr key={o.id} className="hover:bg-white/50">
                        <td className="py-3 px-4">
                          <p className="font-mono font-semibold text-[#0B6E68] text-xs">
                            {o.trackingCode}
                          </p>
                          {ts > 0 && (
                            <p className="text-[11px] text-[#64748B] tabular-nums">
                              {new Date(ts).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                              })}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0F172A] text-xs">
                            {o.customerName}
                          </p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {o.customerPhone}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#475569]">
                          {o.paymentMethodName} ·{' '}
                          <span
                            className={
                              o.paymentStatus === 'Verified'
                                ? 'text-[#0B6E68] font-semibold'
                                : o.paymentStatus === 'Pending Verification'
                                  ? 'text-[#E06D2B] font-semibold'
                                  : 'text-[#64748B]'
                            }
                          >
                            {o.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-[#0F172A]">
                          {o.status}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-xs text-[#0B6E68] tabular-nums">
                          {formatBDT(o.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Contact Inquiries */}
        <div className="lg:col-span-5 bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/70 flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0B6E68]" />
            <h2 className="font-display font-bold text-base text-[#0F172A]">
              Contact Messages ({messages.length})
            </h2>
          </div>
          {messages.length === 0 ? (
            <p className="p-6 text-sm text-[#64748B]">
              No contact messages received yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/60 max-h-96 overflow-y-auto">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-xs text-[#0F172A]">
                      {msg.name} ·{' '}
                      <span className="text-[#0B6E68] tabular-nums">
                        {msg.phone}
                      </span>
                      {msg.subject ? ` · ${msg.subject}` : ''}
                    </p>
                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {msg.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onToggleMessageStatus(msg)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 whitespace-nowrap ${
                      msg.status === 'Resolved'
                        ? 'bg-[#0B6E68]/12 text-[#0B6E68]'
                        : 'bg-[#E06D2B]/15 text-[#E06D2B]'
                    }`}
                  >
                    {msg.status}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
