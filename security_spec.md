# Security Specification — Dhaka Art Nook Firestore Rules

## 1. Data Invariants
1. **Product Catalog Integrity**: Only verified admins (`jihadbolchi@gmail.com` or allowlisted email in `admins`) can create, edit prices/titles/images, or delete products. Guest and authenticated checkout batches may only decrement `stock` and `variants` alongside `updatedAt == request.time`.
2. **Category, Coupon, Payment Method, Settings**: Public storefront reads only active categories, active payment methods, and `settings/storefront`. Coupons cannot be listed publicly (`allow list: if isAdmin()`); shoppers validate a specific coupon code via direct `get`.
3. **Order PII Isolation**: Full `orders` records (containing customer address, email, phone, and payment proof) can only be read or listed by the owning authenticated user (`resource.data.userId == request.auth.uid`) or an authorized admin.
4. **Public Tracking Privacy**: Guests can look up a single order only by exact composite document ID `tracking/{trackingCode}_{normalizedPhone}` (`allow list: if isAdmin()`). Tracking documents can only be created atomically alongside a matching `orders/{orderId}` via `existsAfter()`.
5. **Initial Order Status Lock**: All newly created orders must start with `status == 'Pending Approval'` and `paymentStatus in ['COD', 'Pending Verification']`. Only admins can advance order status or verify payments.
6. **Admin Role Authority**: Only Master Admin (`jihadbolchi@gmail.com` with `email_verified == true`) can add or remove entries in `admins/{adminEmail}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Order**: Creating an order with `status: "Delivered"` or `paymentStatus: "Verified"` -> Rejected (`status` & `paymentStatus` initial state check).
2. **Ghost Field Injection on Product**: Updating a product with an extra `isPromotedSecret: true` field -> Rejected (`hasOnly` check in `isValidProduct`).
3. **Price Tampering During Checkout**: A guest updating `products/{id}` during checkout to set `offerPrice: 1` -> Rejected (`affectedKeys().hasOnly(['stock', 'variants', 'updatedAt'])`).
4. **Stock Inflation**: A guest updating `products/{id}` to increase `stock` above `existing().stock` -> Rejected (`incoming().stock <= existing().stock`).
5. **Email Spoofing Admin**: An unverified account (`email_verified: false`) with email `jihadbolchi@gmail.com` trying to write to `settings/storefront` -> Rejected (`isVerifiedUser()` requires `email_verified == true`).
6. **Order PII Scraping**: Unauthenticated user or non-owner calling `list` on `/orders` -> Rejected (`allow list` requires `isAdmin()` or `resource.data.userId == request.auth.uid`).
7. **Coupon Scraping**: Shopper calling `list` on `/coupons` -> Rejected (`allow list: if isAdmin()`).
8. **Orphan Tracking Record**: Creating `/tracking/DAN-99999_01700000000` without creating `/orders/{orderId}` in the same batch -> Rejected (`existsAfter` check).
9. **Identity Spoofing on Review**: Authenticated user creating a review with `userId: "another_uid"` -> Rejected (`incoming().userId == request.auth.uid`).
10. **Self-Promotion to Admin**: Non-master user creating `/admins/attacker@example.com` -> Rejected (`isMasterAdmin()` check).
11. **Timestamp Forgery**: Client submitting `createdAt: "2020-01-01"` instead of server timestamp -> Rejected (`incoming().createdAt == request.time`).
12. **Resource Exhaustion / ID Poisoning**: Creating a document with a 500-character ID or invalid characters (`../etc/passwd`) -> Rejected (`isValidId()` regex and size limit).
