import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeWithDefault, normalizeAnalytics } from './settings.service';

test('settings merge allows null-default fields to become rich documents and preserves explicit nulls', () => {
  const richDocument = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mô tả thương hiệu' }] }],
  };
  const defaults = {
    name: null,
    description: null,
    logoMediaId: null,
    nested: { existing: 'default', optional: null },
  };

  assert.deepEqual(mergeWithDefault(defaults, {
    name: 'Đinh Vân Booking',
    description: richDocument,
    logoMediaId: null,
    nested: { existing: 'custom' },
  }), {
    name: 'Đinh Vân Booking',
    description: richDocument,
    logoMediaId: null,
    nested: { existing: 'custom', optional: null },
  });
  assert.equal(mergeWithDefault(null, richDocument), richDocument);
  assert.deepEqual(mergeWithDefault({ description: richDocument }, { description: null }), { description: null });
});

test('GA4 settings accept only a Measurement ID and cannot be enabled without one', () => {
  assert.deepEqual(normalizeAnalytics({ googleAnalyticsId: ' g-abc123xyz9 ', metaPixelId: null, enabled: true }), { googleAnalyticsId: 'G-ABC123XYZ9', metaPixelId: null, enabled: true });
  assert.deepEqual(normalizeAnalytics({ googleAnalyticsId: '', enabled: false }), { googleAnalyticsId: null, enabled: false });
  assert.throws(() => normalizeAnalytics({ googleAnalyticsId: 'UA-12345-1', enabled: false }), /G-XXXXXXXXXX/);
  assert.throws(() => normalizeAnalytics({ googleAnalyticsId: 'G-1<script>', enabled: false }), /G-XXXXXXXXXX/);
  assert.throws(() => normalizeAnalytics({ googleAnalyticsId: null, enabled: true }), /Measurement ID/);
});
