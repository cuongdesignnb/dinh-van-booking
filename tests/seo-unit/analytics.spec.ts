import { expect, test } from '@playwright/test';
import { GA_MEASUREMENT_ID_PATTERN, nightsBetween, sanitizeAnalyticsParams } from '@/lib/analytics';

test('GA4 parameters never carry personal or form data', () => {
  const sent = sanitizeAnalyticsParams({
    name: 'Nguyễn Văn A', phone: '0974045828', email: 'a@example.com', message: 'Cần phòng gia đình',
    lead_type: 'stay', item_id: 'nha-san', adults: 2, nights: 1, value: Number.NaN, area: '',
  });
  expect(sent).toEqual({ lead_type: 'stay', item_id: 'nha-san', adults: 2, nights: 1 });
  expect(JSON.stringify(sent)).not.toMatch(/0974|@|Nguyễn/);
});

test('Measurement ID format and nights helper', () => {
  for (const id of ['G-ABC123XYZ9', 'G-1234']) expect(GA_MEASUREMENT_ID_PATTERN.test(id), id).toBe(true);
  for (const id of ['UA-123-1', 'G-', 'g-abc123', 'G-ABC 123', 'AW-123456']) expect(GA_MEASUREMENT_ID_PATTERN.test(id), id).toBe(false);
  expect(nightsBetween('2027-01-01', '2027-01-03')).toBe(2);
  expect(nightsBetween('2027-01-03', '2027-01-01')).toBeUndefined();
  expect(nightsBetween(null, '2027-01-01')).toBeUndefined();
});
