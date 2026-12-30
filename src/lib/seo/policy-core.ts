import type { PublicSiteData } from '@/lib/api/public';
import { richDocumentToText } from '@/lib/content/rich-document';
import { ALWAYS_NOINDEX_PATTERN, CONTENT_SECTIONS, PUBLIC_ROUTES } from '@/lib/routes';

type Dict = Record<string, unknown>;

function object(value: unknown): Dict {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Dict : {};
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isUnsafeHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost'
    || host === '127.0.0.1'
    || host === '::1'
    || host.endsWith('.localhost')
    || host.endsWith('.local')
    || host.endsWith('.internal')
    || host.endsWith('.test')
    || host.endsWith('.invalid')
    || host.endsWith('.vercel.app')
    || ['web', 'api', 'gateway', 'postgres', 'redis'].includes(host)
    || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

/** Accept only an HTTPS origin; paths, credentials, ports, queries and fragments are rejected. */
export function normalizeApprovedOrigin(value: unknown): string | null {
  if (!nonEmpty(value)) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return null;
    if (url.pathname !== '/' || isUnsafeHostname(url.hostname) || !url.hostname.includes('.')) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * The production domain. Canonical URLs, og:url and JSON-LD ids always point
 * here (even while indexing is locked), so previews and the www/http variants
 * never compete with it. It never opens indexing: that needs the locks below.
 */
export const DEFAULT_CANONICAL_ORIGIN = 'https://cucphuongtravel.com';

/** Admin `seo.defaults.canonicalBase` → deployment `SEO_APPROVED_CANONICAL_ORIGIN` → production domain. */
export function resolveCanonicalOrigin(site: Pick<PublicSiteData, 'seo'> | null | undefined): string {
  return normalizeApprovedOrigin(object(site?.seo).canonicalBase)
    ?? normalizeApprovedOrigin(process.env.SEO_APPROVED_CANONICAL_ORIGIN)
    ?? DEFAULT_CANONICAL_ORIGIN;
}

export interface SeoPolicy {
  /** Where canonical URLs point. Always set; it does not mean indexing is allowed. */
  canonicalOrigin: string;
  indexingAllowed: boolean;
  blockedReasons: string[];
}

/**
 * Database opt-in is necessary, but never sufficient: preview/local deployments
 * need an explicit server-side allow switch and the exact Owner-approved origin.
 */
export function getSeoPolicy(site: PublicSiteData): SeoPolicy {
  const seo = object(site.seo);
  const dataMode = object(site['ops.dataMode']);
  const configuredOrigin = normalizeApprovedOrigin(seo.canonicalBase);
  const approvedOrigin = normalizeApprovedOrigin(process.env.SEO_APPROVED_CANONICAL_ORIGIN);
  const deploymentAllows = process.env.SEO_INDEXING_ALLOWED === 'true';
  const blockedReasons: string[] = [];

  if (!deploymentAllows) blockedReasons.push('Môi trường triển khai chưa cho phép index');
  if (seo.robotsIndex !== true) blockedReasons.push('Cài đặt website đang tắt index');
  if (!configuredOrigin) blockedReasons.push('Chưa có origin HTTPS hợp lệ trong cài đặt SEO');
  if (!approvedOrigin || configuredOrigin !== approvedOrigin) blockedReasons.push('Origin chưa khớp domain được Owner duyệt ở môi trường');
  if (dataMode.usesDemoData === true) blockedReasons.push('Nội dung website đang chờ xác minh');
  // The brand description is a rich document (TipTap JSON) in the bootstrap and
  // Admin; read its text like the backend policy does instead of requiring a string.
  const brandName = richDocumentToText(site.identity?.name);
  const brandDescription = richDocumentToText(site.identity?.description);
  if (!brandName || !brandDescription) {
    blockedReasons.push('Thiếu tên hoặc mô tả thương hiệu đã xác nhận');
  }

  // Indexing needs all three locks: the deployment switch, the Admin switch and
  // an Admin domain that matches the Owner-approved domain of the deployment.
  const approvedMatch = configuredOrigin !== null && approvedOrigin === configuredOrigin;
  return {
    canonicalOrigin: resolveCanonicalOrigin(site),
    indexingAllowed: deploymentAllows
      && seo.robotsIndex === true
      && approvedMatch
      && dataMode.usesDemoData !== true
      && !!brandName
      && !!brandDescription,
    blockedReasons,
  };
}

const DETAIL_SECTIONS = [...Object.values(CONTENT_SECTIONS).filter(Boolean), PUBLIC_ROUTES.staticPages].map((section) => section.slice(1));
const DETAIL_PATH = new RegExp(`^/(?:${DETAIL_SECTIONS.join('|')})/[^/]+/?$`);
const FILTER_KEYS = new Set([
  'q', 'query', 'search', 'area', 'region', 'destination', 'guests', 'adults', 'children', 'rooms',
  'minprice', 'maxprice', 'sort', 'view', 'category', 'tag', 'checkin', 'checkout', 'check_in', 'check_out',
]);
const DETAIL_UI_KEYS = new Set(['date', 'dates', 'adults', 'children', 'rooms', 'checkin', 'checkout', 'check_in', 'check_out']);
/**
 * Pages whose query only pre-fills a form (`/lien-he?intent=combo&adults=2`):
 * the variant is noindex and canonical to the clean page; the form keeps the params.
 */
const PREFILL_PAGES = new Set(['/lien-he']);

export interface QuerySeoPolicy {
  noindex: boolean;
  canonicalPath?: string;
}

/** Keep tracking parameters out of canonical URLs; facet/search URLs are noindex without a canonical. */
export function classifySeoQuery(path: string, params: URLSearchParams): QuerySeoPolicy {
  if (ALWAYS_NOINDEX_PATTERN.test(path)) return { noindex: true };
  const keys = [...params.keys()];
  if (!keys.length) return { noindex: false, canonicalPath: path };
  if (keys.every((key) => /^utm_/i.test(key) || ['gclid', 'fbclid', 'msclkid'].includes(key.toLowerCase()))) {
    return { noindex: false, canonicalPath: path };
  }
  if (PREFILL_PAGES.has(path.replace(/\/+$/, ''))) return { noindex: true, canonicalPath: path.replace(/\/+$/, '') };
  if (keys.every((key) => DETAIL_UI_KEYS.has(key.toLowerCase())) && DETAIL_PATH.test(path)) {
    return { noindex: false, canonicalPath: path };
  }
  if (keys.some((key) => FILTER_KEYS.has(key.toLowerCase())) || keys.some((key) => !/^utm_/i.test(key))) {
    return { noindex: true };
  }
  return { noindex: false, canonicalPath: path };
}

export function canonicalUrl(origin: string, path: string): string | null {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('?') || path.includes('#')) return null;
  try {
    const url = new URL(path, `${origin}/`);
    if (url.origin !== origin) return null;
    // One canonical form: lowercase path, no trailing slash, approved HTTPS origin only.
    url.pathname = url.pathname.toLowerCase();
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
    return url.toString();
  } catch {
    return null;
  }
}

export function getSiteName(site: PublicSiteData): string {
  return richDocumentToText(site.identity.shortName) || richDocumentToText(site.identity.name) || '';
}

export function isSeoSchemaAllowed(
  site: PublicSiteData,
  path: string,
  options: {
    eligible: boolean;
    noindex?: boolean;
    searchParams?: Record<string, string | string[] | undefined>;
  },
): boolean {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(options.searchParams ?? {})) {
    for (const value of Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]) params.append(key, value);
  }
  // JSON-LD describes the page as it would be indexed; it is emitted while the
  // index lock is on too (noindex pages are not crawled into results anyway),
  // so templates can be validated before launch. Page/query noindex still wins.
  const structured = object((site as Record<string, unknown>)['seo.structuredData']);
  return structured.core !== false
    && options.eligible
    && options.noindex !== true
    && !classifySeoQuery(path, params).noindex;
}
