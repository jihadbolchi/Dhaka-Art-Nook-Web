import type { StorefrontSettings } from '../types';
import { safeImageUrl } from './commerce';

export const SETTINGS_STORAGE_KEY = 'dan_storefront_settings_v2';

function pickString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

const LEGACY_LOGO_PATHS = new Set([
  '/assets/aistudio/file_00000000c8a482118ed9f12bba7c7749_5b002f99.png',
]);

const LEGACY_HERO_PATHS = new Set([
  '/src/assets/images/hero_craft_studio_1795693489737.jpg',
]);

function pickUrl(
  value: unknown,
  fallback: string,
  legacyPaths?: Set<string>
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (legacyPaths?.has(trimmed)) return fallback;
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
    typeof obj.heroTitle === 'string' ||
    typeof obj.heroImageUrl === 'string' ||
    typeof obj.logoUrl === 'string' ||
    typeof obj.storeName === 'string';
  if (!hasCoreField) {
    return null;
  }

  return {
    storeName: pickString(obj.storeName, fallback.storeName ?? 'Dhaka Art Nook').trim(),
    announcementText: pickString(
      obj.announcementText,
      fallback.announcementText ?? ''
    ).trim(),
    logoUrl: pickUrl(obj.logoUrl, fallback.logoUrl, LEGACY_LOGO_PATHS),
    heroHeadline: pickString(
      obj.heroHeadline ?? obj.heroTitle,
      fallback.heroHeadline
    ).trim(),
    heroSubtitle: pickString(obj.heroSubtitle, fallback.heroSubtitle).trim(),
    heroImageUrl: pickUrl(
      obj.heroImageUrl,
      fallback.heroImageUrl,
      LEGACY_HERO_PATHS
    ),
    heroCtaText: pickString(obj.heroCtaText, fallback.heroCtaText).trim(),
    heroCtaCategory:
      pickString(obj.heroCtaCategory, fallback.heroCtaCategory ?? 'all').trim() ||
      'all',
    deliveryChargeInsideDhaka: pickNumber(
      obj.deliveryChargeInsideDhaka ?? obj.insideDhakaCharge,
      fallback.deliveryChargeInsideDhaka
    ),
    deliveryChargeOutsideDhaka: pickNumber(
      obj.deliveryChargeOutsideDhaka ?? obj.outsideDhakaCharge,
      fallback.deliveryChargeOutsideDhaka
    ),
    freeDeliveryMinOrder: pickNumber(
      obj.freeDeliveryMinOrder,
      fallback.freeDeliveryMinOrder ?? 0
    ),
    storePhone: pickString(
      obj.storePhone ?? obj.contactPhone,
      fallback.storePhone
    ).trim(),
    whatsappNumber: pickString(
      obj.whatsappNumber,
      fallback.whatsappNumber ?? '8801626523338'
    ).trim(),
    storeAddress: pickString(
      obj.storeAddress ?? obj.address,
      fallback.storeAddress
    ).trim(),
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

export function parseFirestoreSettingsDoc(
  docData: unknown,
  fallback: StorefrontSettings
): StorefrontSettings | null {
  if (!docData || typeof docData !== 'object' || Array.isArray(docData)) {
    return null;
  }
  const r = docData as Record<string, unknown>;
  const normalized: Record<string, unknown> = {
    storeName: r.storeName,
    announcementText: r.announcementText,
    logoUrl: r.logoUrl,
    heroHeadline: r.heroHeadline ?? r.heroTitle,
    heroSubtitle: r.heroSubtitle,
    heroImageUrl: r.heroImageUrl,
    heroCtaText: r.heroCtaText,
    heroCtaCategory: r.heroCtaCategory,
    deliveryChargeInsideDhaka: r.deliveryChargeInsideDhaka ?? r.insideDhakaCharge,
    deliveryChargeOutsideDhaka: r.deliveryChargeOutsideDhaka ?? r.outsideDhakaCharge,
    freeDeliveryMinOrder: r.freeDeliveryMinOrder,
    storePhone: r.storePhone ?? r.contactPhone,
    whatsappNumber: r.whatsappNumber,
    storeAddress: r.storeAddress ?? r.address,
    instagramUrl: r.instagramUrl,
    aboutTitle: r.aboutTitle,
    aboutBody: r.aboutBody,
  };
  return sanitizeStorefrontSettings(normalized, fallback);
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
