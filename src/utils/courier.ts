import type { Order, OrderStatus, TrackingRecord } from '../types';

export const BANGLADESHI_COURIERS = [
  'Steadfast',
  'Pathao',
  'RedX',
  'Sundarban',
  'Paperfly',
  'eCourier',
] as const;

export const COURIER_OTHER_OPTION = 'Other' as const;

export interface CourierSelectionState {
  selectedCourier: string;
  customCourier: string;
}

export function resolveCourierSelection(
  savedCourierName?: string | null
): CourierSelectionState {
  const trimmed = (savedCourierName || '').trim();
  if (!trimmed) {
    return { selectedCourier: '', customCourier: '' };
  }

  const matched = BANGLADESHI_COURIERS.find(
    (c) => c.toLowerCase() === trimmed.toLowerCase()
  );
  if (matched) {
    return { selectedCourier: matched, customCourier: '' };
  }

  return {
    selectedCourier: COURIER_OTHER_OPTION,
    customCourier: trimmed,
  };
}

export function resolveCourierNameForSave(
  selectedCourier: string,
  customCourier: string
): string {
  const chosen = selectedCourier.trim();
  if (!chosen) return '';
  if (chosen === COURIER_OTHER_OPTION) {
    return customCourier.trim().slice(0, 80);
  }
  return chosen.slice(0, 80);
}

export interface TrackOrderLogisticsView {
  courierName: string;
  courierTrackingCode: string;
  customerNote: string;
  hasCourierInfo: boolean;
  hasCustomerNote: boolean;
}

export function getTrackOrderLogistics(
  record: Pick<
    Order | TrackingRecord,
    'courierName' | 'courierTrackingCode' | 'customerNote'
  >
): TrackOrderLogisticsView {
  const courierName = (record.courierName || '').trim();
  const courierTrackingCode = (record.courierTrackingCode || '').trim();
  const customerNote = (record.customerNote || '').trim();

  return {
    courierName,
    courierTrackingCode,
    customerNote,
    hasCourierInfo: Boolean(courierName || courierTrackingCode),
    hasCustomerNote: Boolean(customerNote),
  };
}

export function getOrderStatusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case 'Pending Approval':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Confirmed':
    case 'Packaged':
    case 'Shipped':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Delivered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Cancelled':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
