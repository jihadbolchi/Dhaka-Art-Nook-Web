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
});
