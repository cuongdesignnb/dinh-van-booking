/**
 * GA4 event helpers for the public site.
 *
 * - Nothing is sent until `SiteAnalytics` has loaded gtag, which happens only on
 *   the production host, outside admin/partner screens, after the visitor has
 *   accepted analytics in the consent banner.
 * - Only allow-listed, non-personal parameters ever leave the browser: never a
 *   name, phone, email, message or any other form content.
 * - Conversions are reported from what the server confirmed, never from clicks:
 *   `generate_lead` after the API stored the request, `booking_confirmed` only
 *   for a booking whose status is confirmed.
 */

export const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,15}$/;

export const CONSENT_STORAGE_KEY = 'dvb-analytics-consent';

export type AnalyticsEvent =
  | 'page_view'
  | 'click_phone'
  | 'click_zalo'
  | 'search_availability'
  | 'view_item'
  | 'request_quote'
  | 'generate_lead'
  | 'booking_confirmed';

type Param = string | number | boolean;

/** Keys allowed in any event; values are trimmed and capped, everything else is dropped. */
const ALLOWED_PARAMS = new Set([
  'page_path', 'page_location', 'page_title', 'link_location', 'method',
  'item_id', 'item_name', 'item_category', 'content_type',
  'lead_type', 'lead_id', 'booking_id', 'currency', 'value',
  'check_in', 'check_out', 'nights', 'adults', 'children', 'rooms', 'area', 'result_count',
]);

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __dvbAnalyticsReady?: boolean;
  }
}

/** Drops every key that is not allow-listed and trims/caps values (exported for tests). */
export function sanitizeAnalyticsParams(params: Record<string, unknown>): Record<string, Param> {
  const result: Record<string, Param> = {};
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED_PARAMS.has(key) || value === undefined || value === null || value === '') continue;
    if (typeof value === 'number' && Number.isFinite(value)) result[key] = value;
    else if (typeof value === 'boolean') result[key] = value;
    else if (typeof value === 'string') result[key] = value.trim().slice(0, 100);
  }
  return result;
}

export function trackEvent(name: AnalyticsEvent, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined' || !window.__dvbAnalyticsReady || typeof window.gtag !== 'function') return;
  window.gtag('event', name, sanitizeAnalyticsParams(params));
}

/**
 * Report a conversion at most once per id in this browser (retries, reloads and
 * idempotent re-submits return the same id from the API).
 */
export function trackOnce(name: AnalyticsEvent, id: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined' || !id) return;
  const key = `dvb-ga-${name}`;
  try {
    const seen = new Set<string>(JSON.parse(window.localStorage.getItem(key) ?? '[]'));
    if (seen.has(id)) return;
    seen.add(id);
    window.localStorage.setItem(key, JSON.stringify([...seen].slice(-50)));
  } catch {
    // Storage blocked: still report, the API id keeps GA reports deduplicable.
  }
  trackEvent(name, params);
}

/** Whole nights between two ISO dates (yyyy-mm-dd), or undefined. */
export function nightsBetween(checkIn?: string | null, checkOut?: string | null): number | undefined {
  if (!checkIn || !checkOut) return undefined;
  const days = (Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000;
  return Number.isInteger(days) && days > 0 ? days : undefined;
}
