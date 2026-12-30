'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CONSENT_STORAGE_KEY, trackEvent } from '@/lib/analytics';

type Consent = 'granted' | 'denied' | null;

/** Screens that are never measured: staff and partner tools. */
const EXCLUDED_PATH = /^\/(?:admin|doi-tac)(?:\/|$)/;

function readConsent(): Consent {
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function loadGtag(measurementId: string) {
  if (window.__dvbAnalyticsReady) return;
  window.dataLayer = window.dataLayer ?? [];
  // gtag.js reads the `arguments` object pushed into dataLayer.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  window.gtag('js', new Date());
  // Page views are sent by the router listener below (client-side navigation);
  // Google Signals and ad personalisation stay off.
  window.gtag('config', measurementId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
  window.__dvbAnalyticsReady = true;
}

/**
 * GA4 for the public site, read from Admin › Cài đặt › Thống kê at request time
 * (no rebuild needed). Loads only on the production host, outside admin/partner
 * screens, and only after the visitor accepts the banner.
 */
export function SiteAnalytics({ measurementId, productionHost, privacyHref }: { measurementId: string | null; productionHost: string; privacyHref?: string | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [consent, setConsent] = useState<Consent>('denied');
  const [ready, setReady] = useState(false);
  const lastPath = useRef<string | null>(null);
  const excluded = EXCLUDED_PATH.test(pathname);

  // Decide after mount: storage and host are browser-only.
  useEffect(() => {
    const active = !!measurementId && window.location.hostname === productionHost;
    setReady(active);
    if (active) setConsent(readConsent());
  }, [measurementId, productionHost]);

  useEffect(() => {
    if (ready && consent === 'granted' && !excluded && measurementId) loadGtag(measurementId);
  }, [ready, consent, excluded, measurementId]);

  // One page_view per route; the query string is not sent (it can carry form pre-fill).
  useEffect(() => {
    if (!ready || consent !== 'granted' || excluded) return;
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    trackEvent('page_view', { page_path: pathname, page_location: `${window.location.origin}${pathname}`, page_title: document.title });
  }, [ready, consent, excluded, pathname, searchParams]);

  // Phone and Zalo taps anywhere on the page (header, footer, cards, chat).
  useEffect(() => {
    if (!ready || consent !== 'granted' || excluded) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute('href') ?? '';
      const where = link.closest('header, footer, nav, [data-analytics-area]')?.getAttribute('data-analytics-area')
        ?? link.closest('header, footer, nav')?.tagName.toLowerCase() ?? 'content';
      if (href.startsWith('tel:')) trackEvent('click_phone', { link_location: where, page_path: pathname });
      else if (/^https?:\/\/(?:[a-z]+\.)?zalo\.me\//i.test(href)) trackEvent('click_zalo', { link_location: where, page_path: pathname });
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, [ready, consent, excluded, pathname]);

  if (!ready || excluded || consent !== null) return null;

  const choose = (value: 'granted' | 'denied') => {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
    } catch {
      // Without storage the choice lasts for this page only.
    }
    setConsent(value);
  };

  return (
    <div className="consent-banner" role="region" aria-label="Lựa chọn thống kê truy cập">
      <p>
        Cúc Phương Travel muốn dùng Google Analytics để đếm lượt xem trang ẩn danh và cải thiện website.
        Không gửi tên, số điện thoại hay nội dung bạn nhập.
        {privacyHref && <> <Link href={privacyHref}>Chính sách bảo mật</Link>.</>}
      </p>
      <div className="consent-banner__actions">
        <button type="button" className="consent-banner__btn" onClick={() => choose('denied')}>Từ chối</button>
        <button type="button" className="consent-banner__btn consent-banner__btn--primary" onClick={() => choose('granted')}>Đồng ý</button>
      </div>
    </div>
  );
}
