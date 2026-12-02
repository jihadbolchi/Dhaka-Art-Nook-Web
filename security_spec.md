# Security Specification — Dhaka Art Nook Firestore Rules

## 1. Data Invariants
1. **Strict Blueprint Schema & Field Allowlisting**: Every collection document (`categories`, `products`, `payment_methods`, `promo_codes`, `orders`, `settings/site`, `settings/security`, `reviews`, `contact_messages`) validates required keys via `.hasAll(...)` and rejects unknown shadow fields via `.hasOnly(...)`.
2. **Path Variable & Length Enforcement**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string and array enforces explicit `.size()` boundaries plus element type checks (`items[0] is map`, `images[0] is string`).
3. **Order Integrity & Initial Status Lock**: Newly created orders must enforce positive `subtotal`, `discountAmount <= subtotal`, `total == subtotal - discountAmount + deliveryCharge`, bounded delivery charges, valid `DAN-...` order numbering, and initial state `status == 'Pending Approval'` with `paymentStatus in ['COD', 'Pending Verification']`. Order updates may only mutate `status`, `paymentStatus`, `paymentVerified`, `adminNote`, `customerNote`, `courierName`, `courierTrackingCode`, and `updatedAt` while preserving immutable creation fields (`createdAt`).
4. **Password Hash Protection**: `settings/security` only accepts a lowercase 64-character SHA-256 hex digest (`^[a-f0-9]{64}$`) and cannot store plaintext credentials or extra keys.
5. **Immutable Audit Records & Relational Review Binding**: Orders and contact messages cannot be deleted via client SDKs. Customer reviews must reference an existing product via `exists(/databases/$(database)/documents/products/$(incoming().productId))`.

## 2. Adversarial Payload Checks
1. **Shadow Field Injection on Product**: Injecting `isAdminSecret: true` into `/products/{id}` -> Rejected by `.hasOnly(...)` in `isValidProduct`.
2. **Initial Order Status Bypass**: Creating `/orders/{id}` with `status: 'Delivered'` or `paymentStatus: 'Verified'` -> Rejected by initial status lock.
3. **Free-Order / Price Tampering**: Creating `/orders/{id}` with `total: 0` when `subtotal: 950` and `discountAmount: 0` -> Rejected by arithmetic invariant `total == subtotal - discountAmount + deliveryCharge`.
4. **Oversized Array / String Poisoning**: Sending 51 cart items or 5KB string into `customerName` -> Rejected by `.size()` bounds.
5. **Malformed Document ID**: Writing `/products/..evil` -> Rejected by `isValidId()`.
6. **Plaintext Password Storage in `settings/security`**: Writing `passwordHash: "secret"` (<64 hex chars) -> Rejected by regex `^[a-f0-9]{64}$`.
7. **Orphan Review**: Creating a review for non-existent `productId: "missing"` -> Rejected by `exists(...)`.
8. **Order Item Mutation Post-Checkout**: Updating `items` or `total` on an existing `/orders/{id}` -> Rejected by `affectedKeys().hasOnly(['status', 'paymentStatus', 'paymentVerified', 'adminNote', 'customerNote', 'courierName', 'courierTrackingCode', 'updatedAt'])`.
9. **Unauthorized Collection Delete**: Attempting to delete `/orders/{id}` or `/settings/security` -> Rejected (`allow delete: if false`).
10. **Blanket Unfiltered Listing of `settings`**: Calling `list` on `/settings` -> Rejected (`allow list: if false`).
11. **Invalid Payment Method Type**: Writing `type: "crypto"` -> Rejected by enum allowlist.
12. **Out-of-Range Review Rating**: Submitting `rating: 99` -> Rejected (`rating >= 1 && rating <= 5`).

> Note: Admin access in this storefront uses client-verified SHA-256 password hashing against `settings/security` without Firebase Auth login per project requirements. Before large-scale public deployment, move privileged administrative mutations and `settings/security` access behind Firebase Authentication custom claims or server-side Cloud Functions.
