import type { StorefrontSettings } from '../types';
import { safeImageUrl } from './commerce';

export const SETTINGS_STORAGE_KEY = 'dan_storefront_settings_v1';

function pickString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function pickUrl(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return '';
  return safeImageUrl(trimmed);
}

function pickNumber(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

export function sanitizeStorefrontSettings(
  raw: unknown,
  fallback: StorefrontSettings
): StorefrontSettings | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const hasCoreField =
    typeof obj.heroHeadline === 'string' ||
    typeof obj.heroImageUrl === 'string' ||
    typeof obj.logoUrl === 'string';
  if (!hasCoreField) {
    return null;
  }

  return {
    logoUrl: pickUrl(obj.logoUrl, fallback.logoUrl),
    heroHeadline: pickString(obj.heroHeadline, fallback.heroHeadline).trim(),
    heroSubtitle: pickString(obj.heroSubtitle, fallback.heroSubtitle).trim(),
    heroImageUrl: pickUrl(obj.heroImageUrl, fallback.heroImageUrl),
    heroCtaText: pickString(obj.heroCtaText, fallback.heroCtaText).trim(),
    heroCtaCategory:
      pickString(obj.heroCtaCategory, fallback.heroCtaCategory ?? 'all').trim() ||
      'all',
    deliveryChargeInsideDhaka: pickNumber(
      obj.deliveryChargeInsideDhaka,
      fallback.deliveryChargeInsideDhaka
    ),
    deliveryChargeOutsideDhaka: pickNumber(
      obj.deliveryChargeOutsideDhaka,
      fallback.deliveryChargeOutsideDhaka
    ),
    storePhone: pickString(obj.storePhone, fallback.storePhone).trim(),
    storeAddress: pickString(obj.storeAddress, fallback.storeAddress).trim(),
    instagramUrl: pickUrl(obj.instagramUrl, fallback.instagramUrl),
    aboutTitle: pickString(obj.aboutTitle, fallback.aboutTitle).trim(),
    aboutBody: pickString(obj.aboutBody, fallback.aboutBody).trim(),
  };
}

export function readCachedStorefrontSettings(
  fallback: StorefrontSettings,
  storage?: Pick<Storage, 'getItem'> | null
): StorefrontSettings | null {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return null;
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return sanitizeStorefrontSettings(parsed, fallback);
  } catch {
    return null;
  }
}

export function writeCachedStorefrontSettings(
  settings: StorefrontSettings,
  fallback: StorefrontSettings,
  storage?: Pick<Storage, 'setItem'> | null
): StorefrontSettings | null {
  const clean = sanitizeStorefrontSettings(settings, fallback);
  if (!clean) return null;
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (store) {
      store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
  return clean;
}

export function resolveInitialHeroState(
  cached: StorefrontSettings | null,
  fallback: StorefrontSettings
): {
  initialSettings: StorefrontSettings;
  isHeroReady: boolean;
} {
  if (cached) {
    return {
      initialSettings: cached,
      isHeroReady: true,
    };
  }
  return {
    initialSettings: fallback,
    isHeroReady: false,
  };
}

export function shouldPreloadHeroImageSwap(
  prevUrl?: string | null,
  nextUrl?: string | null
): boolean {
  const nextClean = safeImageUrl(nextUrl);
  if (!nextClean) return false;
  const prevClean = safeImageUrl(prevUrl);
  return nextClean !== prevClean;
}

function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if (typeof v.stringValue === 'string') return v.stringValue;
  if (typeof v.integerValue === 'string' || typeof v.integerValue === 'number') {
    return Number(v.integerValue);
  }
  if (typeof v.doubleValue === 'number' || typeof v.doubleValue === 'string') {
    return Number(v.doubleValue);
  }
  if (typeof v.booleanValue === 'boolean') return v.booleanValue;
  return undefined;
}

export function parseFirestoreRestSettings(
  docJson: unknown,
  fallback: StorefrontSettings
): StorefrontSettings | null {
  if (!docJson || typeof docJson !== 'object') return null;
  const record = docJson as Record<string, unknown>;
  if (!record.fields || typeof record.fields !== 'object') return null;

  const fields = record.fields as Record<string, unknown>;
  const decoded: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    const val = decodeFirestoreValue(value);
    if (val !== undefined) {
      decoded[key] = val;
    }
  }
  return sanitizeStorefrontSettings(decoded, fallback);
}

export function preloadImageUrl(
  url?: string | null,
  timeoutMs = 1500
): Promise<void> {
  const clean = safeImageUrl(url);
  if (!clean || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = finish;
    img.onerror = finish;
    img.src = clean;
    if (img.complete) {
      finish();
    }
  });
}
