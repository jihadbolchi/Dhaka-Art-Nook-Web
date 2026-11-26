import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces global default deny and required collections', () => {
  assert.ok(fs.existsSync(rulesPath), 'firestore.rules must exist');
  const content = fs.readFileSync(rulesPath, 'utf8');

  assert.match(content, /rules_version\s*=\s*'2'/);
  assert.match(content, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);

  const requiredCollections = [
    'products',
    'categories',
    'coupons',
    'paymentMethods',
    'settings',
    'orders',
    'tracking',
    'reviews',
    'contactMessages',
    'admins',
  ];

  for (const col of requiredCollections) {
    assert.ok(content.includes(`match /${col}/`), `Missing match block for ${col}`);
  }

  // Ensure Master Admin and verified email checks exist
  assert.ok(content.includes("jihadbolchi@gmail.com"), 'Master admin email must be present');
  assert.ok(content.includes('email_verified == true'), 'Email verification gate must be enforced');
  assert.ok(content.includes('existsAfter'), 'Tracking creation must use existsAfter atomicity check');

  // Product checkout batch lock-in (prevents standalone stock-wiping scripts)
  assert.ok(
    content.includes("affectedKeys().hasOnly(['stock', 'variants', 'lastOrderId', 'updatedAt'])"),
    'Non-admin product update must only touch stock/variants/lastOrderId/updatedAt'
  );
  assert.ok(content.includes('incoming().stock < existing().stock'), 'Product stock update must strictly decrement');
  assert.ok(
    content.includes('!exists(/databases/$(database)/documents/orders/$(incoming().lastOrderId))') &&
      content.includes('existsAfter(/databases/$(database)/documents/orders/$(incoming().lastOrderId))'),
    'Product stock update must be coupled with a newly created order in the same batch'
  );

  // Order invariants & validation
  assert.ok(
    content.includes("data.customerPhone.matches('^[0-9]{6,20}$')"),
    'Order phone format must be numeric 6..20 digits'
  );
  assert.ok(
    content.includes('data.items[0].lineTotal == data.items[0].unitPrice * data.items[0].quantity'),
    'Order first line-item math must be validated'
  );
  assert.ok(
    content.includes('data.total == data.subtotal - data.discountAmount + data.deliveryCharge'),
    'Order arithmetic total must be validated in rules'
  );
  assert.ok(
    content.includes('get(/databases/$(database)/documents/settings/storefront).data.deliveryChargeInsideDhaka'),
    'Order delivery charge must match storefront settings when seeded'
  );
  assert.ok(
    content.includes('get(/databases/$(database)/documents/coupons/$(incoming().couponCode)).data.active == true'),
    'Order coupon must be verified active when seeded'
  );

  // Tracking privacy & anti-spoofing invariants
  assert.ok(
    content.includes("trackingKey == incoming().trackingCode + '_' + incoming().customerPhone"),
    'Tracking key must match trackingCode and normalized phone'
  );
  assert.ok(
    content.includes("!('deliveryAddress' in incoming())") &&
      content.includes("!('senderNumber' in incoming())") &&
      content.includes("!('trxId' in incoming())"),
    'Public tracking documents must not store PII or payment TrxIDs on create'
  );
  assert.ok(
    content.includes('getAfter(/databases/$(database)/documents/orders/$(incoming().orderId)).data.total == incoming().total'),
    'Tracking document must mirror order total via getAfter'
  );
  assert.ok(
    content.includes("affectedKeys().hasOnly(['status', 'paymentStatus', 'adminNote', 'updatedAt'])"),
    'Admin order updates must be restricted to status/payment/note/updatedAt'
  );

  // Guest & Authenticated order creation checks
  assert.ok(
    content.includes("((!('userId' in incoming()) || incoming().userId == null) || (isSignedIn() && incoming().userId == request.auth.uid))"),
    'Orders must allow guest (userId == null) and authenticated owner checkouts while blocking userId spoofing'
  );
  assert.ok(
    content.includes('incoming().variants.size() == existing().variants.size()') &&
      content.includes('incoming().variants[0].regularPrice == existing().variants[0].regularPrice') &&
      content.includes('incoming().variants[0].stock <= existing().variants[0].stock'),
    'Non-admin product checkout update must preserve variant array length, prices, and prevent variant stock inflation'
  );
  assert.ok(
    content.includes("data.couponCode.matches('^[A-Z0-9_\\\\-]+$')") &&
      content.includes('isValidId(data.paymentMethodId)'),
    'Coupon codes and paymentMethodId in orders must be regex/path validated'
  );
});

