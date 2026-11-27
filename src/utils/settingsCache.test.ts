import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SETTINGS } from '../seedData';
import {
  parseFirestoreRestSettings,
  readCachedStorefrontSettings,
  resolveInitialHeroState,
  sanitizeStorefrontSettings,
  SETTINGS_STORAGE_KEY,
  shouldPreloadHeroImageSwap,
  writeCachedStorefrontSettings,
} from './settingsCache';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('readCachedStorefrontSettings returns null on empty, malformed, or unrelated storage', () => {
  assert.equal(
    readCachedStorefrontSettings(INITIAL_SETTINGS, createMemoryStorage()),
    null
  );
  assert.equal(
    readCachedStorefrontSettings(
      INITIAL_SETTINGS,
      createMemoryStorage({ [SETTINGS_STORAGE_KEY]: '{invalid-json' })
    ),
    null
  );
  assert.equal(
    readCachedStorefrontSettings(
      INITIAL_SETTINGS,
      createMemoryStorage({ [SETTINGS_STORAGE_KEY]: JSON.stringify({ foo: 'bar' }) })
    ),
    null
  );
  assert.equal(readCachedStorefrontSettings(INITIAL_SETTINGS, null), null);
});

test('writeCachedStorefrontSettings and readCachedStorefrontSettings roundtrip admin banner fields safely', () => {
  const storage = createMemoryStorage();
  const updated = {
    ...INITIAL_SETTINGS,
    heroHeadline: 'Eid Craft Studio Collection',
    heroSubtitle: 'Up to 25% off resin kits and soy wax.',
    heroImageUrl: 'https://imgh.in/host/32g111',
    heroCtaText: 'Explore Collection',
    deliveryChargeInsideDhaka: 70,
  };

  const written = writeCachedStorefrontSettings(updated, INITIAL_SETTINGS, storage);
  assert.ok(written);
  assert.equal(written.heroImageUrl, 'https://imgh.in/host/32g111');

  const readBack = readCachedStorefrontSettings(INITIAL_SETTINGS, storage);
  assert.deepEqual(readBack, written);
});

test('sanitizeStorefrontSettings strips unsafe URLs and preserves valid blank URLs', () => {
  const sanitized = sanitizeStorefrontSettings(
    {
      ...INITIAL_SETTINGS,
      heroImageUrl: 'javascript:alert(1)',
      logoUrl: '',
      instagramUrl: 'https://instagram.com/dhaka_art_nook',
    },
    INITIAL_SETTINGS
  );

  assert.ok(sanitized);
  assert.equal(sanitized.heroImageUrl, '');
  assert.equal(sanitized.logoUrl, '');
  assert.equal(sanitized.instagramUrl, 'https://instagram.com/dhaka_art_nook');
});

test('resolveInitialHeroState suppresses default banner flash on cache miss and renders immediately on cache hit', () => {
  const coldState = resolveInitialHeroState(null, INITIAL_SETTINGS);
  assert.equal(coldState.isHeroReady, false);

  const cachedAdminBanner = {
    ...INITIAL_SETTINGS,
    heroHeadline: 'Admin Live Headline',
    heroImageUrl: 'https://imgh.in/host/32g111',
  };
  const warmState = resolveInitialHeroState(cachedAdminBanner, INITIAL_SETTINGS);
  assert.equal(warmState.isHeroReady, true);
  assert.equal(warmState.initialSettings.heroHeadline, 'Admin Live Headline');
  assert.equal(warmState.initialSettings.heroImageUrl, 'https://imgh.in/host/32g111');
});

test('shouldPreloadHeroImageSwap only requests preload when next safe URL differs from current', () => {
  assert.equal(
    shouldPreloadHeroImageSwap(
      'https://imgh.in/host/32g111',
      'https://imgh.in/host/32g111'
    ),
    false
  );
  assert.equal(
    shouldPreloadHeroImageSwap('', 'https://imgh.in/host/32g111'),
    true
  );
  assert.equal(
    shouldPreloadHeroImageSwap(
      '/src/assets/images/old.jpg',
      'https://imgh.in/host/32g111'
    ),
    true
  );
  assert.equal(shouldPreloadHeroImageSwap('https://imgh.in/host/32g111', ''), false);
});

test('parseFirestoreRestSettings decodes Firestore REST document fields cleanly', () => {
  const restDoc = {
    fields: {
      heroHeadline: { stringValue: 'Custom Studio Banner' },
      heroSubtitle: { stringValue: 'Fresh resin & pigments.' },
      heroImageUrl: { stringValue: 'https://imgh.in/host/32g111' },
      heroCtaText: { stringValue: 'Shop Resin' },
      heroCtaCategory: { stringValue: 'cat-resin' },
      deliveryChargeInsideDhaka: { integerValue: '80' },
      deliveryChargeOutsideDhaka: { integerValue: '130' },
    },
  };

  const parsed = parseFirestoreRestSettings(restDoc, INITIAL_SETTINGS);
  assert.ok(parsed);
  assert.equal(parsed.heroHeadline, 'Custom Studio Banner');
  assert.equal(parsed.heroImageUrl, 'https://imgh.in/host/32g111');
  assert.equal(parsed.heroCtaCategory, 'cat-resin');
  assert.equal(parsed.deliveryChargeInsideDhaka, 80);

  assert.equal(parseFirestoreRestSettings({ error: { code: 404 } }, INITIAL_SETTINGS), null);
});
