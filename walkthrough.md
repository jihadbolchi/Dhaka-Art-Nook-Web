# Security Summary

We audited the **Dhaka Art Nook** storefront, checkout pipeline, admin dashboard, and Cloud Firestore security rules to ensure the application behaves safely for a real online store on the Firebase Spark Free Plan.

### Key Fixes Applied
- **Checkout Stock Integrity:** Previously, an unauthenticated request could decrement any active product's `stock` to zero without placing an order. Now, non-admin `products` updates in `firestore.rules` require an atomic checkout batch that creates a brand-new order document (`!exists` + `existsAfter` on `lastOrderId`) and strictly decrements stock (`incoming().stock < existing().stock`).
- **Order Totals, Delivery Charges & Coupons:** `firestore.rules` now enforce numeric customer phone numbers, line-item math (`unitPrice * quantity`), full order arithmetic (`total == subtotal - discountAmount + deliveryCharge`), live `settings/storefront` delivery charges, active `paymentMethods` checks (including required TrxID and sender numbers for mobile wallets), and live active `coupons` checks (minimum order and discount cap). On the client, `resolveAuthoritativeOrder` re-fetches live product prices, stock counts, storefront delivery rates, and coupons immediately before writing the batch.
- **Public Tracking Privacy:** Public `tracking/{trackingKey}` records previously accepted customer delivery addresses, sender numbers, and TrxIDs. New tracking records are now blocked by `firestore.rules` from containing `deliveryAddress`, `senderNumber`, or `trxId`, and must match the newly created `orders/{orderId}` via `getAfter` and `existsAfter`.
- **Verified Admin Access:** Admin sign-in checks (`checkIsUserAdmin`) and Firestore rules (`isAdmin`, `isMasterAdmin`) require `emailVerified == true`. The Admin Roles tab is restricted exclusively to the Master Admin account.
- **Safe Image & External Links:** `safeImageUrl` blocks unsafe protocols (such as `javascript:` or `data:`), protocol-relative (`//`) URLs, and malformed prefixes across image rendering (`SafeImage`), product/category creation, storefront branding, and Instagram links.

> **Friendly Reminder:** Before sharing your app broadly or inviting additional administrators, double-check `firestore.rules` in the Firebase Console and ensure your **Email/Password** and **Google** authentication providers are enabled under Firebase Authentication -> Sign-in method.

## PoC Verification

| Finding | Attack / Failure Scenario Tested | Verification Method | Result |
| :--- | :--- | :--- | :--- |
| Standalone Product Stock Wipe | Unauthenticated script sends a standalone `update` on `products/{id}` setting `stock: 0` | `firestore.rules` check (`lastOrderId`, `!exists`, `existsAfter`, `stock < existing().stock`) + `firestore.rules.test.ts` + `npx eslint firestore.rules` | Blocked by rule; static rule test & lint pass |
| Free / Discounted Order Tampering | Client submits manipulated item `unitPrice: 1`, fake coupon code, or `deliveryCharge: 0` | `resolveAuthoritativeOrder` unit tests (`src/utils/commerce.test.ts`) + `firestore.rules` arithmetic/settings/coupon constraints | Client recalculates live totals; rules reject mismatched math/fees/coupons |
| Cumulative Cart Oversell | Cart contains two separate lines of the same variant whose combined quantity exceeds available stock | `resolveAuthoritativeOrder` unit test for cumulative SKU quantities (`src/utils/commerce.test.ts`) | Rejected with clear stock availability message |
| Public Tracking PII Leakage | Customer order batch attempts to copy `deliveryAddress`, `senderNumber`, or `trxId` onto `tracking/{key}` | `placeCustomerOrder` payload stripping + `firestore.rules` `!('deliveryAddress' in incoming())` assertions | Stripped in app & blocked by rules |
| Unsafe Image URL Injection | Entering `javascript:alert(1)` or `//evil.example/img` into admin logo, banner, category, or product image URLs | `safeImageUrl` unit tests (`src/utils/commerce.test.ts`) + input validation in `AdminProductsPanel` & `AdminCatalogConfigPanels` | Blocked and rejected before saving |
