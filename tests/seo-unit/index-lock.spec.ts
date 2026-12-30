import { expect, test } from '@playwright/test';
import type { PublicSiteData } from '@/lib/api/public';
import { metadataForSite } from '@/lib/seo/metadata-core';
import { classifySeoQuery, DEFAULT_CANONICAL_ORIGIN, getSeoPolicy, isSeoSchemaAllowed, resolveCanonicalOrigin } from '@/lib/seo/policy-core';

/*
 * The index lock (Admin › Cài đặt › SEO): indexing opens only when the deployment
 * switch SEO_INDEXING_ALLOWED=true, the Admin switch seo.defaults.robotsIndex
 * and an Admin domain equal to SEO_APPROVED_CANONICAL_ORIGIN are all set.
 * Both states are simulated here; production is never switched on to test.
 */

const ORIGIN = 'https://cucphuongtravel.com';
const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

function site(seo: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): PublicSiteData {
  return {
    identity: { name: 'Cúc Phương Travel', shortName: 'Cúc Phương Travel', description: doc('Tư vấn lưu trú quanh Cúc Phương.') as never },
    contact: {}, social: {}, businessHours: {},
    seo: { canonicalBase: ORIGIN, robotsIndex: true, defaultTitle: 'Cúc Phương Travel', ...seo },
    media: {},
    ...extra,
  } as unknown as PublicSiteData;
}

function withEnv<T>(env: { allowed?: string; origin?: string }, fn: () => T): T {
  const saved = { allowed: process.env.SEO_INDEXING_ALLOWED, origin: process.env.SEO_APPROVED_CANONICAL_ORIGIN };
  const set = (key: string, value: string | undefined) => { if (value === undefined) delete process.env[key]; else process.env[key] = value; };
  set('SEO_INDEXING_ALLOWED', env.allowed);
  set('SEO_APPROVED_CANONICAL_ORIGIN', env.origin);
  try { return fn(); } finally {
    set('SEO_INDEXING_ALLOWED', saved.allowed);
    set('SEO_APPROVED_CANONICAL_ORIGIN', saved.origin);
  }
}

const LOCKED = { allowed: undefined, origin: undefined };
const OPEN = { allowed: 'true', origin: ORIGIN };
const robots = (meta: ReturnType<typeof metadataForSite>) => meta.robots as { index: boolean; follow: boolean };

test.describe('index lock OFF (current production state)', () => {
  test('default deployment: noindex,follow but full canonical / og:url / og:image', () => {
    withEnv(LOCKED, () => {
      const meta = metadataForSite(site({ canonicalBase: null, robotsIndex: false }), { path: '/phong-nghi', title: 'Phòng nghỉ', description: 'Mô tả', eligible: true });
      expect(robots(meta)).toEqual({ index: false, follow: true });
      expect(meta.alternates?.canonical).toBe(`${ORIGIN}/phong-nghi`);
      expect((meta.openGraph as { url?: string }).url).toBe(`${ORIGIN}/phong-nghi`);
      const images = (meta.openGraph as { images?: Array<{ url: string; width: number; height: number }> }).images;
      expect(images?.[0]).toMatchObject({ url: `${ORIGIN}/og/cucphuongtravel-1200x630.jpg`, width: 1200, height: 630 });
      expect((meta.twitter as { card?: string }).card).toBe('summary_large_image');
      expect(meta.icons).toMatchObject({ icon: [{ url: '/icon.png' }], apple: [{ url: '/apple-icon.png' }] });
    });
  });

  test('any single lock missing keeps noindex', () => {
    const cases: Array<[string, { allowed?: string; origin?: string }, Record<string, unknown>]> = [
      ['deployment switch off', { allowed: 'false', origin: ORIGIN }, {}],
      ['Admin switch off', OPEN, { robotsIndex: false }],
      ['no Admin domain', OPEN, { canonicalBase: null }],
      ['Admin domain ≠ approved domain', OPEN, { canonicalBase: 'https://www.cucphuongtravel.com' }],
      ['approved domain missing', { allowed: 'true', origin: undefined }, {}],
    ];
    for (const [label, env, seo] of cases) {
      withEnv(env, () => {
        expect(getSeoPolicy(site(seo)).indexingAllowed, label).toBe(false);
        expect(robots(metadataForSite(site(seo), { path: '/', eligible: true })).index, label).toBe(false);
      });
    }
    withEnv(OPEN, () => expect(getSeoPolicy(site({}, { 'ops.dataMode': { usesDemoData: true } })).indexingAllowed).toBe(false));
  });
});

test.describe('index lock ON (simulated; never on production for testing)', () => {
  test('eligible public page is index,follow with self-canonical', () => {
    withEnv(OPEN, () => {
      const meta = metadataForSite(site(), { path: '/ve-minh', title: 'Về mình', eligible: true });
      expect(robots(meta)).toEqual({ index: true, follow: true });
      expect(meta.alternates?.canonical).toBe(`${ORIGIN}/ve-minh`);
    });
  });

  test('drafts, thin pages, private routes and query variants stay noindex', () => {
    withEnv(OPEN, () => {
      const meta = (path: string, options: Record<string, unknown> = {}) => robots(metadataForSite(site(), { path, eligible: true, ...options })).index;
      expect(meta('/phong-nghi', { eligible: false })).toBe(false);
      expect(meta('/bai-viet/nhap', { noindex: true })).toBe(false);
      for (const path of ['/doi-tac', '/lich-phong', '/dat-phong', '/admin', '/tra-cuu']) expect(meta(path), path).toBe(false);
      expect(meta('/phong-nghi', { searchParams: { adults: '2', rooms: '1' } })).toBe(false);
      expect(meta('/phong-nghi', { searchParams: { utm_source: 'zalo' } })).toBe(true);
    });
  });
});

test.describe('canonical rules shared by both states', () => {
  test('/lien-he form pre-fill variants are noindex and canonical to /lien-he', () => {
    for (const query of ['intent=combo', 'intent=stay&adults=2&rooms=1', 'intent=stay&stay=nha-san']) {
      expect(classifySeoQuery('/lien-he', new URLSearchParams(query)), query).toEqual({ noindex: true, canonicalPath: '/lien-he' });
    }
    withEnv(OPEN, () => {
      const meta = metadataForSite(site(), { path: '/lien-he', eligible: true, searchParams: { intent: 'combo' } });
      expect(robots(meta).index).toBe(false);
      expect(meta.alternates?.canonical).toBe(`${ORIGIN}/lien-he`);
    });
  });

  test('canonical origin: Admin domain → approved deployment domain → production domain', () => {
    withEnv(LOCKED, () => expect(resolveCanonicalOrigin(site({ canonicalBase: null }))).toBe(DEFAULT_CANONICAL_ORIGIN));
    withEnv({ origin: 'https://staging.cucphuongtravel.com' }, () => expect(resolveCanonicalOrigin(site({ canonicalBase: null }))).toBe('https://staging.cucphuongtravel.com'));
    expect(resolveCanonicalOrigin(site({ canonicalBase: 'https://cucphuongtravel.com' }))).toBe(ORIGIN);
    // Unsafe values are ignored rather than used.
    expect(resolveCanonicalOrigin(site({ canonicalBase: 'http://cucphuongtravel.com' }))).toBe(DEFAULT_CANONICAL_ORIGIN);
  });

  test('JSON-LD follows content and page noindex, not the index lock', () => {
    withEnv(LOCKED, () => {
      expect(isSeoSchemaAllowed(site({ robotsIndex: false }), '/ve-minh', { eligible: true })).toBe(true);
      expect(isSeoSchemaAllowed(site(), '/ve-minh', { eligible: false })).toBe(false);
      expect(isSeoSchemaAllowed(site(), '/bai-viet/x', { eligible: true, noindex: true })).toBe(false);
      expect(isSeoSchemaAllowed(site(), '/phong-nghi', { eligible: true, searchParams: { sort: 'price' } })).toBe(false);
      expect(isSeoSchemaAllowed(site({}, { 'seo.structuredData': { core: false } }), '/', { eligible: true })).toBe(false);
    });
  });
});
