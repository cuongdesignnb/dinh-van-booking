import type { Metadata } from 'next';
import type { ImageAsset } from '@/data/types';
import type { PublicSiteData } from '@/lib/api/public';
import { canonicalUrl, classifySeoQuery, getSeoPolicy, getSiteName } from './policy-core';
import { richDocumentToText } from '@/lib/content/rich-document';
import { applyTitleTemplate } from './title';

/* Pure metadata rules (no server-only imports) so both index states can be unit-tested. */

export type MetadataOptions = {
  path: string;
  title?: string | null;
  description?: string | null;
  /** Shorter Open Graph/Twitter description; falls back to `description`. */
  socialDescription?: string | null;
  image?: ImageAsset | null;
  noindex?: boolean;
  eligible?: boolean;
  follow?: boolean;
  type?: 'website' | 'article';
  publishedTime?: string | null;
  modifiedTime?: string | null;
  searchParams?: Record<string, string | string[] | undefined>;
  canonical?: boolean;
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function clean(value: unknown): string | undefined {
  const result = richDocumentToText(value);
  return result || undefined;
}

function queryString(searchParams: MetadataOptions['searchParams']): URLSearchParams {
  const result = new URLSearchParams();
  for (const [key, raw] of Object.entries(searchParams ?? {})) {
    for (const value of Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]) result.append(key, value);
  }
  return result;
}

function siteImage(site: PublicSiteData, kind: 'og' | 'logo' | 'favicon'): ImageAsset | null {
  const media = object(site.media);
  const asset = media[kind];
  if (!asset || typeof asset !== 'object') return null;
  const candidate = asset as Partial<ImageAsset>;
  return typeof candidate.src === 'string' && candidate.src.startsWith('/') ? candidate as ImageAsset : null;
}

/** Branded share image used when a page and the site settings have no OG image. */
export const DEFAULT_OG_IMAGE: ImageAsset = {
  src: '/og/cucphuongtravel-1200x630.jpg',
  alt: 'Cúc Phương Travel – tư vấn lưu trú và hành trình Cúc Phương, Ninh Bình',
  width: 1200,
  height: 630,
};

export function metadataForSite(site: PublicSiteData, options: MetadataOptions): Metadata {
  const policy = getSeoPolicy(site);
  const seo = object(site.seo);
  const pageSeoRoot = object(site['seo.pages']);
  const pageKey: Record<string, string> = {
    '/': 'home',
    '/phong-nghi': 'stays',
    '/diem-den': 'destinations',
    '/combo-du-lich': 'combos',
    '/lien-he': 'contact',
    '/dat-phong': 'booking',
    '/bai-viet': 'articles',
    '/chuyen-trang': 'staticPages',
  };
  const configuredPageKey = pageKey[options.path.replace(/\/$/, '') || '/'];
  const pageSeo = object(pageSeoRoot[configuredPageKey ?? '']);
  const verification = object(seo.verification);
  const queryPolicy = classifySeoQuery(options.path, queryString(options.searchParams));
  const rawTitle = clean(pageSeo.title) ?? (configuredPageKey ? undefined : clean(options.title)) ?? clean(seo.defaultTitle) ?? clean(site.identity.name);
  const siteName = getSiteName(site);
  const title = rawTitle ? applyTitleTemplate(rawTitle, clean(seo.titleTemplate) ?? null, siteName) : undefined;
  const description = clean(pageSeo.description) ?? (configuredPageKey ? undefined : clean(options.description)) ?? clean(seo.defaultDescription) ?? clean(site.identity.description);
  const socialDescription = (configuredPageKey ? undefined : clean(options.socialDescription)) ?? description;
  const index = policy.indexingAllowed && options.eligible === true && options.noindex !== true && !queryPolicy.noindex;
  const pathForCanonical = queryPolicy.canonicalPath;
  // Canonical/og:url are emitted in both index states; the robots directive above
  // is what keeps pages out of search while the index lock is on.
  const canonical = options.canonical !== false && pathForCanonical
    ? canonicalUrl(policy.canonicalOrigin, pathForCanonical)
    : null;
  const image = options.image?.src ? options.image : siteImage(site, 'og') ?? DEFAULT_OG_IMAGE;
  const imageUrl = image.src.startsWith('https://') ? image.src : canonicalUrl(policy.canonicalOrigin, image.src) ?? undefined;
  const openGraphImages = imageUrl ? [{ url: imageUrl, width: image?.width, height: image?.height, ...(image?.alt || title ? { alt: image?.alt || title } : {}) }] : undefined;

  const result: Metadata = {
    title,
    description,
    robots: { index, follow: options.follow ?? true },
    openGraph: {
      type: options.type ?? 'website',
      locale: 'vi_VN',
      ...(siteName ? { siteName } : {}),
      ...(title ? { title } : {}),
      ...(socialDescription ? { description: socialDescription } : {}),
      ...(canonical ? { url: canonical } : {}),
      ...(options.type === 'article' ? {
        ...(options.publishedTime ? { publishedTime: options.publishedTime } : {}),
        ...(options.modifiedTime ? { modifiedTime: options.modifiedTime } : {}),
      } : {}),
      ...(openGraphImages ? { images: openGraphImages } : {}),
    },
    twitter: {
      card: openGraphImages ? 'summary_large_image' : 'summary',
      ...(title ? { title } : {}),
      ...(socialDescription ? { description: socialDescription } : {}),
      ...(openGraphImages ? { images: openGraphImages.map((entry) => entry.url) } : {}),
    },
  };

  if (canonical) result.alternates = { canonical };
  result.metadataBase = new URL(`${policy.canonicalOrigin}/`);
  if (clean(verification.google) || clean(verification.bing)) {
    result.verification = {
      ...(clean(verification.google) ? { google: clean(verification.google) } : {}),
      ...(clean(verification.bing) ? { other: { 'msvalidate.01': clean(verification.bing)! } } : {}),
    };
  }

  // Static brand icons (src/app/favicon.ico, icon.png, apple-icon.png) never
  // depend on the API being up, unlike the old /api/v1/public/favicon.png.
  result.icons = {
    // /favicon.ico is linked by Next from src/app/favicon.ico.
    icon: [{ url: '/icon.png', type: 'image/png', sizes: '512x512' }],
    apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
  };
  return result;
}
