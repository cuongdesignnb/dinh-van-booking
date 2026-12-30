import assert from 'node:assert/strict';
import test from 'node:test';
import { missingRenditions, renditionKey } from './backfill-media-renditions';

const RULES = [{ name: 'thumb', width: 320 }, { name: 'card', width: 720 }, { name: 'wide', width: 1440 }];

test('renditions are added only below the stored width and only when missing', () => {
  assert.deepEqual(missingRenditions(2172, {}, RULES).map((rule) => rule.name), ['thumb', 'card', 'wide']);
  assert.deepEqual(missingRenditions(1000, { thumb: { url: '/media/x-thumb.webp', width: 320 } }, RULES).map((rule) => rule.name), ['card']);
  assert.deepEqual(missingRenditions(300, {}, RULES), []);
  assert.deepEqual(missingRenditions(null, {}, RULES), []);
  assert.equal(renditionKey('2026/10/abc.webp', 'card'), '2026/10/abc-card.webp');
});
