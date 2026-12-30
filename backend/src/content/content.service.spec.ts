import assert from 'node:assert/strict';
import test from 'node:test';
import { ContentService, destinationRowData } from './content.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SettingsService } from '../settings/settings.service';

const service = new ContentService(undefined as unknown as PrismaService, undefined as unknown as SettingsService);
const longBody = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Thông tin lưu trú đã được xác minh và sẵn sàng xuất bản.' }] }],
};

const validCover = {
  mediaId: 'media-id',
  role: 'cover',
  media: { storageKey: 'cover.webp', isDemo: false, visibility: 'public', processingStatus: 'ready' },
};

function node(property: Parameters<ContentService['publishChecklist']>[0]['property']) {
  return {
    kind: 'stay',
    title: 'Cơ sở Cúc Phương',
    slugSource: 'co-so-cuc-phuong',
    metaTitle: 'Cơ sở Cúc Phương',
    metaDescription: 'Mô tả cơ sở lưu trú Cúc Phương đã được xác minh.',
    bodyDocument: longBody,
    media: [validCover],
    property,
  };
}

test('stay publish checklist rejects an imported incomplete property', () => {
  const problems = service.publishChecklist(
    node({ operatingStatus: 'pending_verification', roomTypes: [] }),
  );
  assert.ok(problems.includes('Nơi lưu trú chưa được kích hoạt'));
  assert.ok(problems.includes('Chưa có hạng phòng hoạt động'));
  assert.ok(problems.includes('Chưa có đơn vị phòng hoạt động'));
  assert.ok(problems.includes('Chưa có bảng giá phòng'));
});

test('stay publish checklist accepts a complete verified fixture', () => {
  const problems = service.publishChecklist(
    node({
      operatingStatus: 'active',
      roomTypes: [
        {
          status: 'active',
          capacityVerified: true,
          units: [{ id: 'unit-id' }],
          ratePlans: [{ baseRateVnd: 650000n }],
        },
      ],
    }),
  );
  assert.deepEqual(problems, []);
});

test('stay publish checklist accepts a zero-priced contact-only room', () => {
  const problems = service.publishChecklist(node({ operatingStatus: 'active', roomTypes: [{ status: 'active', capacityVerified: true, units: [{ id: 'unit-id' }], ratePlans: [{ baseRateVnd: 0n }] }] }));
  assert.deepEqual(problems, []);
});

test('stay publish checklist rejects units and rates that exist only on separate room types', () => {
  const problems = service.publishChecklist(
    node({
      operatingStatus: 'active',
      roomTypes: [
        { status: 'active', capacityVerified: true, units: [{ id: 'unit-id' }], ratePlans: [] },
        { status: 'active', capacityVerified: true, units: [], ratePlans: [{ baseRateVnd: 650000n }] },
      ],
    }),
  );
  assert.ok(problems.includes('Cần ít nhất một hạng phòng đã xác minh sức chứa, có đơn vị và bảng giá (0đ sẽ hiển thị liên hệ)'));
});

test('stay publish checklist blocks room with technical placeholder capacity even if units and rate exist', () => {
  const problems = service.publishChecklist(node({ operatingStatus: 'active', roomTypes: [{ status: 'active', capacityVerified: false, units: [{ id: 'unit-id' }], ratePlans: [{ baseRateVnd: 650000n }] }] }));
  assert.ok(problems.includes('Chưa xác minh sức chứa hạng phòng'));
  assert.ok(problems.includes('Cần ít nhất một hạng phòng đã xác minh sức chứa, có đơn vị và bảng giá (0đ sẽ hiển thị liên hệ)'));
});

test('article content always gets a public projection row when optional details are omitted', async () => {
  const calls: unknown[] = [];
  const syncDetails = (service as unknown as {
    syncDetails: (tx: unknown, contentId: string, kind: string, details?: unknown) => Promise<void>;
  }).syncDetails.bind(service);

  await syncDetails({ article: { upsert: async (input: unknown) => calls.push(input) } }, 'content-id', 'article');

  assert.deepEqual(calls, [{
    where: { contentId: 'content-id' },
    create: { contentId: 'content-id', authorName: null, readMinutes: null },
    update: { authorName: null, readMinutes: null },
  }]);
});

test('destination facts: blanks become null and only exact, complete GPS keeps the exact flag', () => {
  const data = destinationRowData({
    category: ' Thiên nhiên ', location: '', seasonNotes: '   ', safetyNotes: ' Mang giày bám ',
    latitude: 20.31, longitude: 105.6, coordinatesExact: true,
  });
  assert.equal(data.category, 'Thiên nhiên');
  assert.equal(data.location, null);
  assert.equal(data.seasonNotes, null);
  assert.equal(data.safetyNotes, 'Mang giày bám');
  assert.equal(data.openingHours, null);
  assert.equal(data.verifiedAt, null);
  assert.equal(data.coordinatesExact, true);
  assert.equal(destinationRowData({ category: 'x', coordinatesExact: true }).coordinatesExact, false);
});

test('destination facts: opening hours or tickets require a verification date', () => {
  assert.throws(() => destinationRowData({ category: 'x', openingHours: '7:00 – 17:00' }), /ngày xác minh/);
  assert.throws(() => destinationRowData({ category: 'x', ticketInfo: 'Theo bảng giá' }), /ngày xác minh/);
  const ok = destinationRowData({ category: 'x', ticketInfo: 'Theo bảng giá', verifiedAt: '2026-12-01', sourceNote: 'Thông báo của Vườn' });
  assert.equal(ok.verifiedAt?.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.throws(() => destinationRowData({ category: 'x', verifiedAt: '2026-02-30' }), /không hợp lệ/);
  assert.throws(() => destinationRowData({ category: 'x', verifiedAt: '01/12/2026' }), /YYYY-MM-DD/);
  assert.throws(() => destinationRowData({ category: 'x', verifiedAt: '2999-01-01' }), /tương lai/);
});

test('destination facts: coordinates need both halves and valid ranges', () => {
  assert.throws(() => destinationRowData({ category: 'x', latitude: 20 }), /vĩ độ và kinh độ/);
  assert.throws(() => destinationRowData({ category: 'x', latitude: 91, longitude: 105 }), /Vĩ độ/);
  assert.throws(() => destinationRowData({ category: 'x', latitude: 20, longitude: 181 }), /Kinh độ/);
});
