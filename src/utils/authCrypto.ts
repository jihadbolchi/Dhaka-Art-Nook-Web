export const ADMIN_SESSION_STORAGE_KEY = 'dan_admin_session_v1';

// Precomputed SHA-256 hex digest for initial seeding (never store plaintext password in source)
export const INITIAL_ADMIN_PASSWORD_HASH =
  'ce47a06eeb91cebe942dcd0d18d946cdd391bbae80911c6c5bf772c1b5468818';

export interface AdminSessionRecord {
  authenticated: true;
  hashPrefix: string;
  verifiedAt: number;
}

export function isValidSha256Hex(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export async function hashPasswordSha256(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(password);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is required to hash passwords securely.');
  }
  const digest = await subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length !== normB.length || normA.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < normA.length; i += 1) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

export function readStoredAdminSession(
  storage?: Pick<Storage, 'getItem'> | null
): AdminSessionRecord | null {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return null;
    const raw = store.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rec = parsed as Record<string, unknown>;
    if (
      rec.authenticated === true &&
      typeof rec.hashPrefix === 'string' &&
      rec.hashPrefix.length === 12 &&
      typeof rec.verifiedAt === 'number' &&
      Number.isFinite(rec.verifiedAt)
    ) {
      return {
        authenticated: true,
        hashPrefix: rec.hashPrefix,
        verifiedAt: rec.verifiedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeStoredAdminSession(
  passwordHash: string,
  storage?: Pick<Storage, 'setItem'> | null
): AdminSessionRecord {
  const record: AdminSessionRecord = {
    authenticated: true,
    hashPrefix: passwordHash.slice(0, 12),
    verifiedAt: Date.now(),
  };
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    store?.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
  return record;
}

export function clearStoredAdminSession(
  storage?: Pick<Storage, 'removeItem'> | null
): void {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    store?.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
