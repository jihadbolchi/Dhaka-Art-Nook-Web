# Security Specification — Dhaka Art Nook Firestore Rules

## 1. Data Invariants
1. **Product Catalog Integrity**: Only verified admins (`jihadbolchi@gmail.com` or allowlisted email in `admins`) can create, edit prices/titles/images, or delete products. Guest and authenticated checkout batches may only strictly decrement `stock` (`incoming().stock < existing().stock`) alongside `variants` (preserving `variants.size()` and `variants[0]` ID/label/prices while forbidding stock inflation), `updatedAt == request.time`, and a `lastOrderId` pointing to a brand-new order created in the exact same batch (`!exists` + `existsAfter`).
2. **Category, Coupon, Payment Method, Settings**: Public storefront reads only active categories, active payment methods, and `settings/storefront`. Coupons cannot be listed publicly (`allow list: if isAdmin()`); shoppers validate a specific coupon code via direct `get`.
3. **Order PII & Pricing Integrity**: Full `orders` records can only be read or listed by the owning authenticated user (`resource.data.userId == request.auth.uid`) or an authorized admin. On creation, rules enforce positive subtotal, `discountAmount <= subtotal`, exact `total == subtotal - discountAmount + deliveryCharge`, authoritative delivery charge matching `settings/storefront`, active payment method with required TrxID/sender fields, and mutual `existsAfter()` with `tracking/{trackingCode}_{customerPhone}`.
4. **Public Tracking Privacy**: Guests look up a single order only by exact composite document ID `tracking/{trackingCode}_{normalizedPhone}` (`allow list: if isAdmin()`). Newly created tracking documents forbid street address (`deliveryAddress`), `senderNumber`, and `trxId`, and enforce `trackingKey == trackingCode + '_' + customerPhone` plus `getAfter()` equality with the parent order.
5. **Initial Order Status Lock**: All newly created orders must start with `status == 'Pending Approval'` and `paymentStatus in ['COD', 'Pending Verification']`. Only admins can advance order status or verify payments.
6. **Admin Role Authority**: Only Master Admin (`jihadbolchi@gmail.com` with `email_verified == true`) can add or remove entries in `admins/{adminEmail}`.

## 2. Attack & Tampering Prevention Checks
1. **Shadow Field Injection on Order**: Creating an order with `status: "Delivered"` or `paymentStatus: "Verified"` -> Rejected (`status` & `paymentStatus` initial state check).
2. **Ghost Field Injection on Product**: Updating a product with an extra `isPromotedSecret: true` field -> Rejected (`hasOnly` check in `isValidProduct`).
3. **Price Tampering / Free-Order Forgery**: Creating an order with `total: 0` against positive subtotal or wrong delivery fee -> Rejected (`total == subtotal - discountAmount + deliveryCharge` and live `settings/storefront` check).
4. **Standalone Stock Wiping or Inflation**: Guest updating `products/{id}` outside an atomic order batch or setting `stock >= existing().stock` -> Rejected (`!exists` + `existsAfter` on `lastOrderId` and `incoming().stock < existing().stock`).
5. **Email Spoofing Admin**: An unverified account (`email_verified: false`) with email `jihadbolchi@gmail.com` trying to write to `settings/storefront` -> Rejected (`isVerifiedUser()` requires `email_verified == true`).
6. **Order PII Scraping**: Unauthenticated user or non-owner calling `list` on `/orders` -> Rejected (`allow list` requires `isAdmin()` or `resource.data.userId == request.auth.uid`).
7. **Coupon Scraping**: Shopper calling `list` on `/coupons` -> Rejected (`allow list: if isAdmin()`).
8. **Orphan or Spoofed Tracking Record**: Creating `/tracking/{key}` without an atomic matching order or with mismatched `trackingKey` or PII (`deliveryAddress`/`senderNumber`/`trxId`) -> Rejected (`getAfter` equality, key binding, and field exclusion).
9. **Identity Spoofing on Review**: Authenticated user creating a review with `userId: "another_uid"` -> Rejected (`incoming().userId == request.auth.uid`).
10. **Self-Promotion to Admin**: Non-master user creating `/admins/attacker@example.com` -> Rejected (`isMasterAdmin()` check).
11. **Timestamp Forgery**: Client submitting `createdAt: "2020-01-01"` instead of server timestamp -> Rejected (`incoming().createdAt == request.time`).
12. **Resource Exhaustion / ID Poisoning**: Creating a document with a 500-character ID or invalid characters (`../etc/passwd`) -> Rejected (`isValidId()` regex and size limit).
