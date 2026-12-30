import 'server-only';

import type { Metadata } from 'next';
import { getPublicSite } from '@/lib/api/public';
import { getSiteName } from './policy';
import { metadataForSite, type MetadataOptions } from './metadata-core';

export { DEFAULT_OG_IMAGE, metadataForSite, type MetadataOptions } from './metadata-core';

export async function buildPageMetadata(options: MetadataOptions): Promise<Metadata> {
  const site = await getPublicSite();
  return metadataForSite(site, options);
}

/**
 * Private / transactional screens (admin, partner portal): noindex, nofollow,
 * no canonical. The brand comes from settings; an API outage keeps the label only.
 */
export async function buildPrivateMetadata(label: string): Promise<Metadata> {
  let siteName = '';
  try {
    siteName = getSiteName(await getPublicSite());
  } catch {
    // Keep the private screen usable when the public API is down.
  }
  return { title: siteName ? `${label} — ${siteName}` : label, robots: { index: false, follow: false } };
}
