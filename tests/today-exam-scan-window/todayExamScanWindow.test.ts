import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TODAY_EXAMS_END_TIME,
  DEFAULT_TODAY_EXAMS_START_TIME,
  evaluateTodayExamsSyncGuard,
  formatTodayExamsJobSummaryText,
  formatTodayExamsWindowRange,
  getVietnamTimeParts,
  isDateWithinTodayExamsWindowVN,
  isWithinTodayExamsWindow,
  normalizeTodayExamsJobConfig,
  parseTimeToMinutes,
  validateTodayExamsWindow,
} from '@/src/features/external-portal/utils/todayExamScanWindow';
import { getNormalizedGlobalSyncConfig } from '@/src/features/external-portal/server/global-sync-queue-server-service/config';
import { checkAndQueueTodayExamsSync } from '@/src/features/external-portal/server/global-sync-queue-server-service/todayExamsSync';
import { buildConfigFormFromConfig } from '@/src/features/external-portal/components/global-sync-queue-manager/utils';
import fs from 'node:fs';
import path from 'node:path';
import { GLOBAL_JOB_DEFINITIONS } from '@/src/features/external-portal/types/globalSyncQueue.types';
import { prisma } from '@/src/lib/prisma';

function makeLocalWallClockDate(hour: number, minute: number): Date {
  return new Date(2026, 11, 27, hour, minute, 0, 0);
}

test('parseTimeToMinutes parses strict HH:mm (00:00-23:59) and rejects malformed values', () => {
  assert.equal(parseTimeToMinutes('00:00'), 0);
  assert.equal(parseTimeToMinutes('07:00'), 420);
  assert.equal(parseTimeToMinutes(' 20:00 '), 1200);
  assert.equal(parseTimeToMinutes('23:59'), 1439);

  assert.equal(parseTimeToMinutes('7:00'), null);
  assert.equal(parseTimeToMinutes('24:00'), null);
  assert.equal(parseTimeToMinutes('20:60'), null);
  assert.equal(parseTimeToMinutes('-01:00'), null);
  assert.equal(parseTimeToMinutes('12:5'), null);
  assert.equal(parseTimeToMinutes('ab:cd'), null);
  assert.equal(parseTimeToMinutes(''), null);
  assert.equal(parseTimeToMinutes(null), null);
  assert.equal(parseTimeToMinutes(undefined), null);
});

test('validateTodayExamsWindow accepts valid same-day ranges and rejects invalid ranges', () => {
  const defaultOk = validateTodayExamsWindow({ startTime: '07:00', endTime: '20:00' });
  assert.equal(defaultOk.valid, true);
  assert.equal(defaultOk.startTime, '07:00');
  assert.equal(defaultOk.endTime, '20:00');

  const customOk = validateTodayExamsWindow({ startTime: ' 06:30 ', endTime: ' 21:00 ' });
  assert.equal(customOk.valid, true);
  assert.equal(customOk.startTime, '06:30');
  assert.equal(customOk.endTime, '21:00');

  const equalRejected = validateTodayExamsWindow({ startTime: '12:00', endTime: '12:00' });
  assert.equal(equalRejected.valid, false);
  assert.match(equalRejected.error ?? '', /nhỏ hơn/);

  const reversedRejected = validateTodayExamsWindow({ startTime: '20:00', endTime: '07:00' });
  assert.equal(reversedRejected.valid, false);
  assert.match(reversedRejected.error ?? '', /nhỏ hơn/);

  const badStart = validateTodayExamsWindow({ startTime: '25:00', endTime: '20:00' });
  assert.equal(badStart.valid, false);
  assert.match(badStart.error ?? '', /HH:mm/);

  const badEnd = validateTodayExamsWindow({ startTime: '07:00', endTime: '20:99' });
  assert.equal(badEnd.valid, false);
  assert.match(badEnd.error ?? '', /HH:mm/);
});

test('isWithinTodayExamsWindow enforces inclusive [07:00, 20:00] boundaries and custom windows', () => {
  // Default 07:00 - 20:00
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(0, 0) }), false);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(2, 30) }), false);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(6, 59) }), false);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(7, 0) }), true);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(12, 15) }), true);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(19, 59) }), true);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(20, 0) }), true);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(20, 1) }), false);
  assert.equal(isWithinTodayExamsWindow({ nowVN: makeLocalWallClockDate(23, 59) }), false);

  // Custom 06:30 - 21:00
  assert.equal(
    isWithinTodayExamsWindow({
      nowVN: makeLocalWallClockDate(6, 29),
      startTime: '06:30',
      endTime: '21:00',
    }),
    false
  );
  assert.equal(
    isWithinTodayExamsWindow({
      nowVN: makeLocalWallClockDate(6, 30),
      startTime: '06:30',
      endTime: '21:00',
    }),
    true
  );
  assert.equal(
    isWithinTodayExamsWindow({
      nowVN: makeLocalWallClockDate(21, 0),
      startTime: '06:30',
      endTime: '21:00',
    }),
    true
  );
  assert.equal(
    isWithinTodayExamsWindow({
      nowVN: makeLocalWallClockDate(21, 1),
      startTime: '06:30',
      endTime: '21:00',
    }),
    false
  );
});

test('Vietnam UTC+7 conversion works accurately regardless of host timezone', () => {
  // 2026-12-26T23:59:00Z => 06:59 VN
  const beforeStartUtc = new Date('2026-12-26T23:59:00.000Z');
  assert.deepEqual(getVietnamTimeParts(beforeStartUtc), { hour: 6, minute: 59, totalMinutes: 419 });
  assert.equal(isDateWithinTodayExamsWindowVN({ date: beforeStartUtc }), false);

  // 2026-12-27T00:00:00Z => 07:00 VN
  const atStartUtc = new Date('2026-12-27T00:00:00.000Z');
  assert.deepEqual(getVietnamTimeParts(atStartUtc), { hour: 7, minute: 0, totalMinutes: 420 });
  assert.equal(isDateWithinTodayExamsWindowVN({ date: atStartUtc }), true);

  // 2026-12-27T13:00:00Z => 20:00 VN
  const atEndUtc = new Date('2026-12-27T13:00:00.000Z');
  assert.deepEqual(getVietnamTimeParts(atEndUtc), { hour: 20, minute: 0, totalMinutes: 1200 });
  assert.equal(isDateWithinTodayExamsWindowVN({ date: atEndUtc }), true);

  // 2026-12-27T13:01:00Z => 20:01 VN
  const afterEndUtc = new Date('2026-12-27T13:01:00.000Z');
  assert.deepEqual(getVietnamTimeParts(afterEndUtc), { hour: 20, minute: 1, totalMinutes: 1201 });
  assert.equal(isDateWithinTodayExamsWindowVN({ date: afterEndUtc }), false);

  // 2026-12-26T17:00:00Z => 00:00 VN midnight
  const midnightUtc = new Date('2026-12-26T17:00:00.000Z');
  assert.deepEqual(getVietnamTimeParts(midnightUtc), { hour: 0, minute: 0, totalMinutes: 0 });
  assert.equal(isDateWithinTodayExamsWindowVN({ date: midnightUtc }), false);
});

test('normalizeTodayExamsJobConfig & getNormalizedGlobalSyncConfig maintain backward compatibility and Job 4 independence', () => {
  const fromUndefined = getNormalizedGlobalSyncConfig(undefined);
  assert.deepEqual(fromUndefined.todayExamsJob, {
    isEnabled: true,
    startTime: DEFAULT_TODAY_EXAMS_START_TIME,
    endTime: DEFAULT_TODAY_EXAMS_END_TIME,
  });

  // Legacy config where Job 4 (examsJob) is disabled and todayExamsJob did not exist yet
  const legacyNoToday = getNormalizedGlobalSyncConfig({
    isEnabled: true,
    examsJob: { isEnabled: false, scheduleTime: '07:00' },
  });
  assert.equal(legacyNoToday.examsJob?.isEnabled, false);
  assert.deepEqual(legacyNoToday.todayExamsJob, {
    isEnabled: true,
    startTime: '07:00',
    endTime: '20:00',
  });

  // Independent toggle: todayExamsJob disabled while Job 4 stays enabled
  const todayDisabled = getNormalizedGlobalSyncConfig({
    isEnabled: true,
    examsJob: { isEnabled: true, scheduleTime: '07:00' },
    todayExamsJob: { isEnabled: false, startTime: '06:30', endTime: '21:00' },
  });
  assert.equal(todayDisabled.examsJob?.isEnabled, true);
  assert.deepEqual(todayDisabled.todayExamsJob, {
    isEnabled: false,
    startTime: '06:30',
    endTime: '21:00',
  });

  // Corrupted stored window falls back to default 07:00-20:00 while preserving isEnabled
  assert.deepEqual(
    normalizeTodayExamsJobConfig({ isEnabled: false, startTime: '22:00', endTime: '05:00' }),
    { isEnabled: false, startTime: '07:00', endTime: '20:00' }
  );
});

test('evaluateTodayExamsSyncGuard distinguishes DISABLED, OUTSIDE_WINDOW, and allowed states', () => {
  const disabledRes = evaluateTodayExamsSyncGuard({
    nowVN: makeLocalWallClockDate(10, 0),
    windowConfig: { isEnabled: false, startTime: '07:00', endTime: '20:00' },
  });
  assert.equal(disabledRes.allowed, false);
  assert.equal(disabledRes.reason, 'DISABLED');

  const outsideRes = evaluateTodayExamsSyncGuard({
    nowVN: makeLocalWallClockDate(20, 1),
    windowConfig: { isEnabled: true, startTime: '07:00', endTime: '20:00' },
  });
  assert.equal(outsideRes.allowed, false);
  assert.equal(outsideRes.reason, 'OUTSIDE_WINDOW');

  const allowedRes = evaluateTodayExamsSyncGuard({
    nowVN: makeLocalWallClockDate(7, 0),
    windowConfig: { isEnabled: true, startTime: '07:00', endTime: '20:00' },
  });
  assert.equal(allowedRes.allowed, true);
});

test('checkAndQueueTodayExamsSync skips DB queries completely when disabled or outside window (FR-003)', async () => {
  const originalFindMany = prisma.studentQldtExamRecord.findMany;
  let dbQueryCount = 0;

  (prisma.studentQldtExamRecord as any).findMany = async () => {
    dbQueryCount += 1;
    return [];
  };

  try {
    const beforeStart = await checkAndQueueTodayExamsSync(
      '2026-12-27',
      makeLocalWallClockDate(6, 59)
    );
    assert.deepEqual(beforeStart, {
      queuedCount: 0,
      usernames: [],
      skippedReason: 'OUTSIDE_WINDOW',
    });
    assert.equal(dbQueryCount, 0);

    const afterEnd = await checkAndQueueTodayExamsSync(
      '2026-12-27',
      makeLocalWallClockDate(20, 1)
    );
    assert.deepEqual(afterEnd, {
      queuedCount: 0,
      usernames: [],
      skippedReason: 'OUTSIDE_WINDOW',
    });
    assert.equal(dbQueryCount, 0);

    const disabledInsideWindow = await checkAndQueueTodayExamsSync(
      '2026-12-27',
      makeLocalWallClockDate(10, 30),
      { isEnabled: false, startTime: '07:00', endTime: '20:00' }
    );
    assert.deepEqual(disabledInsideWindow, {
      queuedCount: 0,
      usernames: [],
      skippedReason: 'DISABLED',
    });
    assert.equal(dbQueryCount, 0);

    // Custom window 06:30 - 21:00 at 06:45 VN must pass guard and query DB
    const insideCustomWindow = await checkAndQueueTodayExamsSync(
      '2026-12-27',
      makeLocalWallClockDate(6, 45),
      { isEnabled: true, startTime: '06:30', endTime: '21:00' }
    );
    assert.deepEqual(insideCustomWindow, {
      queuedCount: 0,
      usernames: [],
    });
    assert.equal(dbQueryCount, 1);
  } finally {
    (prisma.studentQldtExamRecord as any).findMany = originalFindMany;
  }
});

test('UI helpers & job metadata accurately surface configured operating window (US4)', () => {
  const formDefault = buildConfigFormFromConfig(undefined);
  assert.deepEqual(formDefault.todayExamsJob, {
    isEnabled: true,
    startTime: '07:00',
    endTime: '20:00',
  });

  const formCustom = buildConfigFormFromConfig({
    isEnabled: true,
    todayExamsJob: { isEnabled: false, startTime: '06:30', endTime: '21:00' },
  });
  assert.deepEqual(formCustom.todayExamsJob, {
    isEnabled: false,
    startTime: '06:30',
    endTime: '21:00',
  });

  assert.equal(formatTodayExamsWindowRange(undefined), '07:00–20:00');
  assert.equal(
    formatTodayExamsWindowRange({ isEnabled: true, startTime: '06:30', endTime: '21:00' }),
    '06:30–21:00'
  );
  assert.match(formatTodayExamsJobSummaryText(undefined), /07:00–20:00/);
  assert.match(formatTodayExamsJobSummaryText(undefined), /20–30p/);
  assert.match(
    formatTodayExamsJobSummaryText({ isEnabled: false, startTime: '06:30', endTime: '21:00' }),
    /đang tắt.*06:30–21:00/
  );
  assert.match(GLOBAL_JOB_DEFINITIONS.SYNC_TODAY_EXAMS.description, /07:00–20:00/);
});

test('worker and itemProcessor never abort in-progress SYNC_TODAY_EXAMS items past endTime (FR-005, US3)', () => {
  const rootDir = process.cwd();
  const workerSource = fs.readFileSync(
    path.join(
      rootDir,
      'src/features/external-portal/server/global-sync-queue-server-service/worker.ts'
    ),
    'utf8'
  );
  const itemProcessorSource = fs.readFileSync(
    path.join(
      rootDir,
      'src/features/external-portal/server/global-sync-queue-server-service/itemProcessor.ts'
    ),
    'utf8'
  );

  assert.doesNotMatch(workerSource, /todayExamScanWindow|isWithinTodayExamsWindow|evaluateTodayExamsSyncGuard/);
  assert.doesNotMatch(itemProcessorSource, /todayExamScanWindow|isWithinTodayExamsWindow|evaluateTodayExamsSyncGuard/);
});
