import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { getPublicPages, getPublicSite } from '@/lib/api/public';
import { GA_MEASUREMENT_ID_PATTERN } from '@/lib/analytics';
import { resolveCanonicalOrigin } from '@/lib/seo/policy-core';
import { SiteAnalytics } from '@/components/seo/SiteAnalytics';
import { metadataForSite } from '@/lib/seo/metadata';
import { richDocumentToText } from '@/lib/content/rich-document';
import { FocusSource } from '@/components/ui/FocusSource';
import '@/styles/design-system/tokens.css';
import './globals.css';
import '@/styles/design-system/components.css';
import '@/styles/site/base.css';
import '@/styles/site/shell.css';
import '@/styles/site/stay-card.css';
import '@/styles/pages.css';
import '@/styles/rich-content.css';
import '@/styles/chat-widget.css';
import '@/styles/site/mobile-nav.css';

// SEO settings are editable at runtime. Keep metadata request-time so toggling
// robotsIndex in admin takes effect without rebuilding or redeploying the site.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  const metadata = metadataForSite(site, {
    path: '/',
    title: typeof site.seo.defaultTitle === 'string' ? site.seo.defaultTitle : site.identity.name,
    description: typeof site.seo.defaultDescription === 'string' ? site.seo.defaultDescription : richDocumentToText(site.identity.description),
    eligible: true,
    canonical: false,
  });
  // Root metadata supplies site-wide defaults only. Route-level metadata owns
  // robots and canonical URLs; inheriting these from `/` makes 404s and child
  // pages advertise duplicate or incorrect directives/URLs.
  delete metadata.robots;
  return metadata;
}

export const viewport: Viewport = {
  themeColor: '#1f4d3a',
};

/** GA4 settings from Admin › Cài đặt › Thống kê; null when off, invalid or the API is down. */
async function analyticsConfig(): Promise<{ measurementId: string; productionHost: string; privacyHref: string | null } | null> {
  try {
    const site = await getPublicSite();
    const providers = (site['analytics.providers'] ?? {}) as { enabled?: unknown; googleAnalyticsId?: unknown };
    const id = typeof providers.googleAnalyticsId === 'string' ? providers.googleAnalyticsId.trim().toUpperCase() : '';
    if (providers.enabled !== true || !GA_MEASUREMENT_ID_PATTERN.test(id)) return null;
    const pages = await getPublicPages().catch(() => []);
    const privacy = pages.find((page) => page.slug === 'chinh-sach-bao-mat' && page.path);
    return { measurementId: id, productionHost: new URL(resolveCanonicalOrigin(site)).hostname, privacyHref: privacy?.path ?? null };
  } catch {
    return null;
  }
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const analytics = await analyticsConfig();
  return (
    <html lang="vi">
      <body>
        {children}
        {analytics && <Suspense fallback={null}><SiteAnalytics {...analytics} /></Suspense>}
        <FocusSource />
      </body>
    </html>
  );
}
