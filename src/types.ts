export type AppView =
  | 'home'
  | 'shop'
  | 'product'
  | 'checkout'
  | 'order-confirmation'
  | 'track-order'
  | 'my-orders'
  | 'about'
  | 'contact'
  | 'admin';

export interface ProductVariant {
  id: string;
  label: string;
  regularPrice: number;
  offerPrice?: number | null;
  stock: number;
}

export interface Product {
  id: string;
  title: string;
  slug?: string;
  categoryId: string;
  categoryName: string;
  description: string;
  images: string[];
  regularPrice: number;
  offerPrice?: number | null;
  stock: number;
  featured: boolean;
  bestSeller: boolean;
  isDeal: boolean;
  active: boolean;
  variants: ProductVariant[];
  ratingAvg?: number;
  ratingCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export interface Coupon {
  code: string;
  discountType: 'fixed' | 'percent';
  value: number;
  minOrderAmount: number;
  active: boolean;
  description?: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: 'cod' | 'mobile_wallet';
  accountNumber?: string;
  accountType: 'None' | 'Personal' | 'Agent' | 'Merchant';
  instructions: string;
  requiresTrxId: boolean;
  active: boolean;
  sortOrder: number;
}

export interface StorefrontSettings {
  logoUrl: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaText: string;
  heroCtaCategory?: string;
  deliveryChargeInsideDhaka: number;
  deliveryChargeOutsideDhaka: number;
  storePhone: string;
  storeAddress: string;
  instagramUrl: string;
  aboutTitle: string;
  aboutBody: string;
  updatedAt?: unknown;
}

export type DeliveryZone = 'inside_dhaka' | 'outside_dhaka';

export type OrderStatus =
  | 'Pending Approval'
  | 'Confirmed'
  | 'Packaged'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'COD' | 'Pending Verification' | 'Verified' | 'Rejected';

export interface OrderItem {
  productId: string;
  title: string;
  variantId?: string;
  variantLabel?: string;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  trackingCode: string;
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryZone: DeliveryZone;
  deliveryAddress: string;
  orderNote?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  deliveryCharge: number;
  total: number;
  paymentMethodId: string;
  paymentMethodName: string;
  senderNumber?: string;
  trxId?: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: number;
}

export interface TrackingRecord {
  orderId: string;
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  deliveryZone: DeliveryZone;
  deliveryAddress?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  deliveryCharge: number;
  total: number;
  paymentMethodName: string;
  senderNumber?: string;
  trxId?: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: number;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email?: string;
  phone: string;
  subject?: string;
  message: string;
  status: 'Unread' | 'Resolved';
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface AdminUser {
  email: string;
  addedBy: string;
  createdAt?: unknown;
}

export interface CartItem {
  key: string;
  productId: string;
  title: string;
  image: string;
  variantId?: string;
  variantLabel?: string;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  maxStock: number;
}
