'use client';

import { useEffect } from 'react';
import { trackEvent } from '@/lib/analytics';

/** Sends GA4 `view_item` once per detail page view (no-op without analytics consent). */
export function TrackViewItem({ id, name, category }: { id: string; name: string; category: 'stay' | 'combo' | 'destination' | 'article' }) {
  useEffect(() => {
    // gtag may load a moment after hydration; wait briefly so the first view is not lost.
    const timer = window.setTimeout(() => trackEvent('view_item', { item_id: id, item_name: name, item_category: category, content_type: category }), 1500);
    return () => window.clearTimeout(timer);
  }, [id, name, category]);
  return null;
}
