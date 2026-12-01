import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Search, Users } from 'lucide-react';
import type { Order } from '../../types';
import {
  aggregateCustomersFromOrders,
  getOrderTimestampMs,
} from '../../utils/adminAnalytics';
import { formatBDT, normalizePhone } from '../../utils/commerce';

interface AdminCustomersPanelProps {
  orders: Order[];
  globalSearch: string;
  onDownloadReceipt: (order: Order) => void;
}

export function AdminCustomersPanel({
  orders,
  globalSearch,
  onDownloadReceipt,
}: AdminCustomersPanelProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [expandedPhone, setExpandedPhone] = useState<string | null>(null);

  const customers = useMemo(
    () => aggregateCustomersFromOrders(orders),
    [orders]
  );

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredCustomers = useMemo(() => {
    if (!effectiveQuery) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(effectiveQuery) ||
        c.phone.toLowerCase().includes(effectiveQuery) ||
        c.latestAddress.toLowerCase().includes(effectiveQuery)
    );
  }, [customers, effectiveQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#0F172A]">
            Customer Directory ({customers.length})
          </h2>
          <p className="text-xs text-[#64748B]">
            Auto-aggregated from storefront orders grouped by phone number.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search customer name, phone, area..."
            aria-label="Search customers"
            className="w-full h-10 pl-9 pr-3 bg-white/75 backdrop-blur-md border border-white/90 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:border-[#0B6E68]"
          />
        </div>
      </div>

      {filteredCustomers.length === 0 ? (
        <div className="bg-white/65 backdrop-blur-md border border-white/80 rounded-2xl p-10 text-center space-y-2">
          <Users className="w-7 h-7 text-[#0B6E68] mx-auto" />
          <p className="text-sm font-semibold text-[#0F172A]">
            {customers.length === 0
              ? 'No customers recorded yet'
              : 'No customers match your filter'}
          </p>
          <p className="text-xs text-[#64748B]">
            Customer profiles appear automatically as orders arrive.
          </p>
        </div>
      ) : (
        <div className="bg-white/65 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/70 border-b border-slate-200/80 text-xs text-[#64748B]">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Address &amp; Zone</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Orders</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Total Spent</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Last Order</th>
                  <th className="py-3.5 px-4 font-semibold text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {filteredCustomers.map((customer) => {
                  const isExpanded = expandedPhone === customer.phone;
                  const customerOrders = isExpanded
                    ? orders.filter(
                        (o) =>
                          (normalizePhone(o.customerPhone) || o.customerPhone) ===
                          customer.phone
                      )
                    : [];

                  return (
                    <Fragment key={customer.phone}>
                      <tr className="hover:bg-white/60">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#0F172A]">
                            {customer.name}
                          </p>
                          <p className="text-xs font-mono text-[#0B6E68] tabular-nums">
                            {customer.phone}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-xs text-[#0F172A] truncate">
                            {customer.latestAddress || '—'}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {customer.deliveryZone === 'inside_dhaka'
                              ? 'Inside Dhaka'
                              : 'Outside Dhaka'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                          {customer.orderCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums text-[#0B6E68]">
                          {formatBDT(customer.totalSpent)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                          {customer.lastOrderMs > 0
                            ? new Date(customer.lastOrderMs).toLocaleDateString(
                                'en-GB',
                                {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                }
                              )
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPhone(isExpanded ? null : customer.phone)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0B6E68] text-xs font-semibold text-[#0B6E68] whitespace-nowrap"
                          >
                            {isExpanded ? 'Hide' : 'Orders'}
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#FDFBF7]/90">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="space-y-2">
                              {customerOrders.map((ord) => {
                                const ts = getOrderTimestampMs(ord);
                                return (
                                  <div
                                    key={ord.id}
                                    className="flex flex-wrap items-center justify-between gap-2 bg-white/85 border border-slate-200/80 rounded-xl px-3.5 py-2 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-2.5">
                                      <span className="font-mono font-bold text-[#0B6E68]">
                                        {ord.trackingCode}
                                      </span>
                                      <span className="text-[#64748B] tabular-nums">
                                        {ts > 0
                                          ? new Date(ts).toLocaleDateString('en-GB')
                                          : '—'}
                                      </span>
                                      <span className="font-semibold text-[#0F172A]">
                                        {ord.status}
                                      </span>
                                      <span className="text-[#64748B]">
                                        {ord.paymentMethodName} ({ord.paymentStatus})
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="font-bold text-[#0B6E68] tabular-nums">
                                        {formatBDT(ord.total)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onDownloadReceipt(ord)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:border-[#0B6E68] text-[#0F172A] font-semibold"
                                      >
                                        <Download className="w-3 h-3" />
                                        Invoice
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
