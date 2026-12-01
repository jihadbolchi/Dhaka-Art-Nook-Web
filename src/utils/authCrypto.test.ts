import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_SESSION_STORAGE_KEY,
  clearStoredAdminSession,
  constantTimeEqualHex,
  hashPasswordSha256,
  INITIAL_ADMIN_PASSWORD_HASH,
  isValidSha256Hex,
  readStoredAdminSession,
  writeStoredAdminSession,
} from './authCrypto';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('hashPasswordSha256 computes valid 64-char SHA-256 hex digest cleanly', async () => {
  const digest = await hashPasswordSha256('example-pass-123');
  assert.equal(isValidSha256Hex(digest), true);
  assert.equal(digest.length, 64);

  const sameAgain = await hashPasswordSha256('example-pass-123');
  assert.equal(constantTimeEqualHex(digest, sameAgain), true);
  assert.equal(
    constantTimeEqualHex(digest, await hashPasswordSha256('wrong-pass')),
    false
  );
  assert.equal(isValidSha256Hex(INITIAL_ADMIN_PASSWORD_HASH), true);
});

test('admin session storage persists and clears verified session state cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(readStoredAdminSession(storage), null);

  const written = writeStoredAdminSession(INITIAL_ADMIN_PASSWORD_HASH, storage);
  assert.equal(written.authenticated, true);
  assert.equal(written.hashPrefix, INITIAL_ADMIN_PASSWORD_HASH.slice(0, 12));

  const restored = readStoredAdminSession(storage);
  assert.deepEqual(restored, written);

  clearStoredAdminSession(storage);
  assert.equal(readStoredAdminSession(storage), null);

  storage.setItem(ADMIN_SESSION_STORAGE_KEY, '{corrupt');
  assert.equal(readStoredAdminSession(storage), null);
});
