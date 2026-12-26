import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBuildTimeForViewer,
  formatRelativeBuildAge,
} from '../../src/lib/build-info';

test('formatBuildTimeForViewer converts UTC build timestamp to Asia/Ho_Chi_Minh (+07:00)', () => {
  const result = formatBuildTimeForViewer('2026-12-26T13:25:12.000Z', {
    timeZone: 'Asia/Ho_Chi_Minh',
    now: new Date('2026-12-26T13:30:12.000Z'),
  });

  assert.ok(result);
  assert.equal(result.dateText, '26/12/2026');
  assert.equal(result.timeText, '20:25:12');
  assert.equal(result.timeZone, 'Asia/Ho_Chi_Minh');
  assert.equal(result.timeZoneOffset, 'GMT+7');
  assert.equal(result.relativeTime, '5 phút trước');
  assert.match(result.fullDateTime, /26\/12\/2026 lúc 20:25:12$/);
});

test('formatBuildTimeForViewer handles date rollover across timezones (Tokyo vs New York)', () => {
  // 2026-12-26 23:30:00 UTC
  // Tokyo (+9): 2026-12-27 08:30:00
  // New York (-5, standard time in Dec): 2026-12-26 18:30:00
  const iso = '2026-12-26T23:30:00.000Z';
  const now = new Date('2026-12-27T01:30:00.000Z');

  const tokyo = formatBuildTimeForViewer(iso, { timeZone: 'Asia/Tokyo', now });
  const newYork = formatBuildTimeForViewer(iso, {
    timeZone: 'America/New_York',
    now,
  });

  assert.ok(tokyo);
  assert.equal(tokyo.dateText, '27/12/2026');
  assert.equal(tokyo.timeText, '08:30:00');
  assert.equal(tokyo.timeZoneOffset, 'GMT+9');
  assert.equal(tokyo.relativeTime, '2 giờ trước');

  assert.ok(newYork);
  assert.equal(newYork.dateText, '26/12/2026');
  assert.equal(newYork.timeText, '18:30:00');
  assert.equal(newYork.timeZoneOffset, 'GMT-5');
  assert.equal(newYork.relativeTime, '2 giờ trước');
});

test('formatBuildTimeForViewer formats midnight as 00:00:00 instead of 24:00:00', () => {
  const result = formatBuildTimeForViewer('2026-12-26T17:00:00.000Z', {
    timeZone: 'Asia/Ho_Chi_Minh',
    now: new Date('2026-12-26T17:00:10.000Z'),
  });

  assert.ok(result);
  assert.equal(result.dateText, '27/12/2026');
  assert.equal(result.timeText, '00:00:00');
  assert.equal(result.relativeTime, 'vừa xong');
});

test('formatBuildTimeForViewer returns null for invalid or empty input', () => {
  assert.equal(formatBuildTimeForViewer(null), null);
  assert.equal(formatBuildTimeForViewer(''), null);
  assert.equal(formatBuildTimeForViewer('not-a-date'), null);
});

test('formatRelativeBuildAge handles relative ranges accurately', () => {
  const base = new Date('2026-12-26T12:00:00.000Z');
  assert.equal(
    formatRelativeBuildAge(base, new Date('2026-12-26T12:00:30.000Z')),
    'vừa xong'
  );
  assert.equal(
    formatRelativeBuildAge(base, new Date('2026-12-26T12:15:00.000Z')),
    '15 phút trước'
  );
  assert.equal(
    formatRelativeBuildAge(base, new Date('2026-12-26T15:00:00.000Z')),
    '3 giờ trước'
  );
  assert.equal(
    formatRelativeBuildAge(base, new Date('2026-12-27T12:00:00.000Z')),
    'hôm qua'
  );
  assert.equal(
    formatRelativeBuildAge(base, new Date('2026-12-30T12:00:00.000Z')),
    '4 ngày trước'
  );
});
