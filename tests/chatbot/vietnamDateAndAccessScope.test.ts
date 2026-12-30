import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDaysBetweenIso,
  getVietnamNowParts,
  getVietnamWeekRange,
  parseFlexibleDateToIso,
  parseTimeToMinutes,
  selectNearestUpcomingExams,
} from '@/src/features/chatbot/server/vietnamDateUtils';
import {
  checkPortalRefreshCooldown,
  formatRemainingWaitText,
  recordPortalRefreshAttempt,
  resetPortalRefreshCooldowns,
} from '@/src/features/chatbot/server/refreshCooldown';
import { authorizeAcademicLookup } from '@/src/features/chatbot/server/accessScopeService';
import type { ResolvedChatbotUser } from '@/src/features/chatbot/server/types';

test('getVietnamNowParts converts UTC timestamp accurately to GMT+7 across midnight boundary', () => {
  // 2026-06-14T18:30:00Z == 2026-06-15 01:30 GMT+7 (Monday)
  const parts = getVietnamNowParts(new Date('2026-06-14T18:30:00.000Z'));
  assert.equal(parts.dateIso, '2026-06-15');
  assert.equal(parts.displayDate, '15/06/2026');
  assert.equal(parts.hour, 1);
  assert.equal(parts.minute, 30);
  assert.equal(parts.minutesOfDay, 90);
  assert.equal(parts.dayOfWeekIso, 1);
});

test('getVietnamWeekRange returns Monday-to-Sunday range for this week and next week', () => {
  // 2026-06-17 is Wednesday in GMT+7
  const wed = new Date('2026-06-17T03:00:00.000Z');
  const thisWeek = getVietnamWeekRange(wed, 0);
  assert.equal(thisWeek.startIso, '2026-06-15');
  assert.equal(thisWeek.endIso, '2026-06-21');

  const nextWeek = getVietnamWeekRange(wed, 1);
  assert.equal(nextWeek.startIso, '2026-06-22');
  assert.equal(nextWeek.endIso, '2026-06-28');

  // Sunday edge case: 2026-06-21 23:30 GMT+7 (still Sunday in Vietnam, 16:30 UTC)
  const sun = new Date('2026-06-21T16:30:00.000Z');
  const sunWeek = getVietnamWeekRange(sun, 0);
  assert.equal(sunWeek.startIso, '2026-06-15');
  assert.equal(sunWeek.endIso, '2026-06-21');
});

test('parseFlexibleDateToIso, parseTimeToMinutes, and calculateDaysBetweenIso work cleanly', () => {
  assert.equal(parseFlexibleDateToIso('5/6/2026'), '2026-06-05');
  assert.equal(parseFlexibleDateToIso('2026-06-15'), '2026-06-15');
  assert.equal(parseTimeToMinutes('08:30'), 510);
  assert.equal(parseTimeToMinutes('14g15'), 855);
  assert.equal(parseTimeToMinutes('invalid'), null);
  assert.equal(calculateDaysBetweenIso('2026-06-15', '2026-06-18'), 3);
  assert.equal(calculateDaysBetweenIso('2026-06-15', '2026-06-14'), -1);
});

test('selectNearestUpcomingExams skips postponed exams, skips same-day passed exams, and returns all same-day sessions', () => {
  // Current time: 2026-06-15 10:00 GMT+7 (03:00 UTC)
  const now = new Date('2026-06-15T03:00:00.000Z');
  const exams = [
    { id: 'past_day', dateIso: '2026-06-14', startMinutes: 480, isPostponed: false },
    { id: 'today_passed', dateIso: '2026-06-15', startMinutes: 480, isPostponed: false }, // 08:00 passed
    { id: 'today_postponed', dateIso: '2026-06-15', startMinutes: 780, isPostponed: true }, // 13:00 postponed
    { id: 'today_afternoon_1', dateIso: '2026-06-15', startMinutes: 840, isPostponed: false }, // 14:00
    { id: 'today_afternoon_2', dateIso: '2026-06-15', startMinutes: 960, isPostponed: false }, // 16:00
    { id: 'next_day', dateIso: '2026-06-18', startMinutes: 480, isPostponed: false },
  ];

  const nearest = selectNearestUpcomingExams(exams, now);
  assert.deepEqual(
    nearest.map((e) => e.id),
    ['today_afternoon_1', 'today_afternoon_2']
  );

  // Later same day (17:00 GMT+7 = 10:00 UTC): all today sessions passed -> selects next_day
  const laterNow = new Date('2026-06-15T10:00:00.000Z');
  const nextNearest = selectNearestUpcomingExams(exams, laterNow);
  assert.deepEqual(
    nextNearest.map((e) => e.id),
    ['next_day']
  );
});

test('portal refresh cooldown tracks resources independently per user', () => {
  resetPortalRefreshCooldowns();
  const t0 = 1_700_000_000_000;

  assert.equal(checkPortalRefreshCooldown('B25DTCN001', 'EXAM_QLDTTX', 5, t0).allowed, true);
  recordPortalRefreshAttempt('B25DTCN001', 'EXAM_QLDTTX', t0);

  const blocked = checkPortalRefreshCooldown('B25DTCN001', 'EXAM_QLDTTX', 5, t0 + 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remainingSeconds, 240);
  assert.equal(formatRemainingWaitText(blocked.remainingSeconds), '4 phút');

  // Different resource for same user is still allowed
  assert.equal(checkPortalRefreshCooldown('B25DTCN001', 'LMS', 5, t0 + 60_000).allowed, true);

  // Allowed again after cooldown expires
  assert.equal(checkPortalRefreshCooldown('B25DTCN001', 'EXAM_QLDTTX', 5, t0 + 301_000).allowed, true);
  resetPortalRefreshCooldowns();
});

test('authorizeAcademicLookup enforces Admin (all), Class Monitor (same class only), and Student (denied)', async () => {
  const students: Record<string, { maSV: string; hoTen: string; maLop: string }> = {
    B25DTCN001: { maSV: 'B25DTCN001', hoTen: 'Nguyen Van A', maLop: 'D25TXCN11-K' },
    B25DTCN002: { maSV: 'B25DTCN002', hoTen: 'Tran Thi B', maLop: 'D25TXCN11-K' },
    B25DTCN999: { maSV: 'B25DTCN999', hoTen: 'Le Van C', maLop: 'D25TXCN99-K' },
  };
  let dbLookups = 0;
  const deps = {
    findStudentByMaSV: async (maSV: string) => {
      dbLookups++;
      return students[maSV] || null;
    },
  };

  const regularStudent: ResolvedChatbotUser = {
    id: 1,
    username: 'B25DTCN001',
    role: 'sinh_vien',
    isAdmin: false,
    isMonitor: false,
    maLop: 'D25TXCN11-K',
    isActive: true,
    linkId: 1,
    apiKeyId: 1,
  };
  const studentDenied = await authorizeAcademicLookup({
    caller: regularStudent,
    targetMaSV: 'B25DTCN002',
    deps,
  });
  assert.equal(studentDenied.allowed, false);
  if (!studentDenied.allowed) assert.equal(studentDenied.reason, 'FORBIDDEN_STUDENT');
  assert.equal(dbLookups, 0); // Must not query target student at all

  const monitor: ResolvedChatbotUser = {
    id: 2,
    username: 'B25DTCN001',
    role: 'lop_truong',
    isAdmin: false,
    isMonitor: true,
    maLop: 'D25TXCN11-K',
    isActive: true,
    linkId: 2,
    apiKeyId: 2,
  };
  const monitorSameClass = await authorizeAcademicLookup({
    caller: monitor,
    targetMaSV: 'B25DTCN002',
    deps,
  });
  assert.equal(monitorSameClass.allowed, true);
  if (monitorSameClass.allowed) assert.equal(monitorSameClass.callerRole, 'MONITOR');

  const monitorOtherClass = await authorizeAcademicLookup({
    caller: monitor,
    targetMaSV: 'B25DTCN999',
    deps,
  });
  assert.equal(monitorOtherClass.allowed, false);
  if (!monitorOtherClass.allowed) assert.equal(monitorOtherClass.reason, 'FORBIDDEN_OUT_OF_CLASS');

  const monitorMissingStudent = await authorizeAcademicLookup({
    caller: monitor,
    targetMaSV: 'NO_SUCH_SV',
    deps,
  });
  assert.equal(monitorMissingStudent.allowed, false);
  if (!monitorMissingStudent.allowed) {
    assert.equal(monitorMissingStudent.reason, 'FORBIDDEN_OUT_OF_CLASS');
    // Uniform denial message prevents existence enumeration
    assert.equal(monitorMissingStudent.reply.text, monitorOtherClass.reply.text);
  }

  const admin: ResolvedChatbotUser = {
    id: 3,
    username: 'ADMIN01',
    role: 'admin',
    isAdmin: true,
    isMonitor: false,
    maLop: null,
    isActive: true,
    linkId: 3,
    apiKeyId: 3,
  };
  const adminAnyClass = await authorizeAcademicLookup({
    caller: admin,
    targetMaSV: 'B25DTCN999',
    deps,
  });
  assert.equal(adminAnyClass.allowed, true);
  if (adminAnyClass.allowed) assert.equal(adminAnyClass.callerRole, 'ADMIN');

  const adminNotFound = await authorizeAcademicLookup({
    caller: admin,
    targetMaSV: 'NO_SUCH_SV',
    deps,
  });
  assert.equal(adminNotFound.allowed, false);
  if (!adminNotFound.allowed) assert.equal(adminNotFound.reason, 'NOT_FOUND');
});
