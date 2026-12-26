import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import {
  computeMissingProfileEnrichmentDiff,
  hasAnyMissingEnrichableField,
  hasValidDobForDefaultPassword,
  normalizeDobToDefaultPassword,
} from '@/src/features/external-portal/utils/defaultPasswordNormalizer';
import { probeQldttxDefaultPasswordLogin } from '@/src/features/external-portal/server/qldttx-server-service/defaultPasswordProbe';
import {
  clearDefaultPasswordBatchFailureCount,
  MAX_CONSECUTIVE_PORTAL_ERRORS,
  recordDefaultPasswordPortalOutcome,
} from '@/src/features/external-portal/server/defaultPasswordCheckService';
import {
  DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS,
  getNormalizedGlobalSyncConfig,
  isJobDueToRun,
} from '@/src/features/external-portal/server/global-sync-queue-server-service/config';
import { aggregateDefaultPasswordSummaryFromRows } from '@/src/features/external-portal/server/global-sync-queue-server-service/queueManagement';
import {
  buildAdminStudentsWhere,
  hasActiveAdminStudentFilters,
  parseAdminStudentsSearchParams,
} from '@/src/features/admin-students/server/adminStudentsQueryBuilder';
import {
  ADMIN_STUDENTS_EXPORT_COLUMNS,
  buildAdminStudentsExportXlsx,
} from '@/src/features/admin-students/server/adminStudentsExportService';
import { DEFAULT_ADMIN_STUDENTS_FILTERS } from '@/src/features/admin-students/constants/columns';
import type { AdminStudentRow } from '@/src/features/admin-students/types/adminStudents.types';

function extractSheetXmlFromXlsx(zipBuf: Buffer): string {
  let offset = 0;
  while (offset + 30 <= zipBuf.length) {
    const sig = zipBuf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compMethod = zipBuf.readUInt16LE(offset + 8);
    const compSize = zipBuf.readUInt32LE(offset + 18);
    const nameLen = zipBuf.readUInt16LE(offset + 26);
    const extraLen = zipBuf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const name = zipBuf.subarray(nameStart, nameStart + nameLen).toString('utf8');
    const dataStart = nameStart + nameLen + extraLen;
    const rawData = zipBuf.subarray(dataStart, dataStart + compSize);
    if (name === 'xl/worksheets/sheet1.xml') {
      const inflated = compMethod === 8 ? inflateRawSync(rawData) : rawData;
      return inflated.toString('utf8');
    }
    offset = dataStart + compSize;
  }
  return '';
}

test('normalizeDobToDefaultPassword handles valid multi-format DOBs, padding, and leap years (FR-003)', () => {
  // User prompt example: K23DTCN127, 31/12/1992 -> 31121992
  const ex = normalizeDobToDefaultPassword('31/12/1992');
  assert.equal(ex.valid, true);
  if (ex.valid) {
    assert.equal(ex.password, '31121992');
    assert.equal(ex.normalizedDate, '31/12/1992');
  }

  // Single-digit day/month padding
  const padded = normalizeDobToDefaultPassword(' 5/3/1995 ');
  assert.equal(padded.valid, true);
  if (padded.valid) assert.equal(padded.password, '05031995');

  // Alternative separators and ISO format
  const dashed = normalizeDobToDefaultPassword('31-12-1992');
  assert.equal(dashed.valid && dashed.password, '31121992');

  const dotted = normalizeDobToDefaultPassword('01.09.2001');
  assert.equal(dotted.valid && dotted.password, '01092001');

  const iso = normalizeDobToDefaultPassword('1992-12-31T00:00:00.000Z');
  assert.equal(iso.valid && iso.password, '31121992');

  // Leap year valid vs invalid
  const leapValid = normalizeDobToDefaultPassword('29/02/2000');
  assert.equal(leapValid.valid && leapValid.password, '29022000');

  const leapInvalid = normalizeDobToDefaultPassword('29/02/2001');
  assert.equal(leapInvalid.valid, false);

  // Missing / invalid / placeholder strings
  for (const bad of [null, undefined, '', '   ', 'null', 'N/A', '—', '1992', '31/02/2000', '32/01/1999', '10/13/1999', '01/01/1800']) {
    assert.equal(hasValidDobForDefaultPassword(bad), false, `Expected invalid DOB for: ${String(bad)}`);
  }
});

test('computeMissingProfileEnrichmentDiff fills only empty/placeholder fields and never overwrites valid data (FR-010, SC-003)', () => {
  const existing = {
    soDienThoai: '0912345678', // Valid -> MUST NOT overwrite
    email1: 'null', // Placeholder -> fill
    email2: '', // Empty -> fill
    soCMND: null, // Null -> fill
    noiSinh: 'Hà Nội', // Valid -> MUST NOT overwrite
    quocTich: 'N/A', // Placeholder -> fill
  };

  assert.equal(hasAnyMissingEnrichableField(existing), true);
  assert.equal(
    hasAnyMissingEnrichableField({
      soDienThoai: '0912345678',
      email1: 'a@b.vn',
      email2: 'c@d.vn',
      soCMND: '001204005678',
      noiSinh: 'HN',
      quocTich: 'Việt Nam',
    }),
    false
  );

  const incoming = {
    soDienThoai: '0999999999', // Should be ignored
    email1: 'sv@ptit.edu.vn', // Should fill
    email2: 'N/A', // Placeholder incoming -> should be ignored
    soCMND: '001204009999', // Should fill
    noiSinh: 'Đà Nẵng', // Should be ignored
    quocTich: 'Việt Nam', // Should fill
  };

  const diff = computeMissingProfileEnrichmentDiff(existing, incoming);
  assert.deepEqual(diff.updateData, {
    email1: 'sv@ptit.edu.vn',
    soCMND: '001204009999',
    quocTich: 'Việt Nam',
  });
  assert.deepEqual(diff.enrichedFields, ['email1', 'soCMND', 'quocTich']);
});

test('probeQldttxDefaultPasswordLogin classifies USING_DEFAULT, CHANGED, and ERROR accurately without leaking password (FR-004, SC-001)', async () => {
  const secretPwd = '31121992';

  // 1. 302 with CurrUser access_token -> USING_DEFAULT
  const currUserB64 = Buffer.from(JSON.stringify({ access_token: 'ephemeral_tok_123' }), 'utf8').toString('base64');
  const resDefault = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () =>
      new Response(null, {
        status: 302,
        headers: { location: `https://qldttx.pttc1.edu.vn/#/home?CurrUser=${encodeURIComponent(currUserB64)}` },
      }),
  });
  assert.equal(resDefault.outcome, 'USING_DEFAULT');
  if (resDefault.outcome === 'USING_DEFAULT') {
    assert.equal(resDefault.ephemeralToken, 'Bearer ephemeral_tok_123');
  }

  // 2. 302 without CurrUser -> CHANGED
  const resChanged302 = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'https://qldttx.pttc1.edu.vn/#/xemthongbao' },
      }),
  });
  assert.equal(resChanged302.outcome, 'CHANGED');

  // 3. 200 normal wrong-password HTML -> CHANGED
  const resChanged200 = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () => new Response('<html>Sai tên đăng nhập hoặc mật khẩu</html>', { status: 200 }),
  });
  assert.equal(resChanged200.outcome, 'CHANGED');

  // 4. 429 Rate Limit -> ERROR (NEVER CHANGED!)
  const res429 = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () => new Response('Too Many Requests', { status: 429 }),
  });
  assert.equal(res429.outcome, 'ERROR');
  if (res429.outcome === 'ERROR') {
    assert.equal(res429.isPortalOutage, true);
    assert.equal(res429.errorCode, 'PORTAL_OUTAGE');
    assert.ok(!res429.errorMessage.includes(secretPwd));
  }

  // 5. 503 Service Unavailable -> ERROR
  const res503 = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () => new Response('Service Unavailable', { status: 503 }),
  });
  assert.equal(res503.outcome, 'ERROR');
  if (res503.outcome === 'ERROR') assert.equal(res503.isPortalOutage, true);

  // 6. 200 Cloudflare / Maintenance -> ERROR (NOT CHANGED!)
  const resWaf = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () => new Response('<html>Just a moment... Cloudflare challenge</html>', { status: 200 }),
  });
  assert.equal(resWaf.outcome, 'ERROR');
  if (resWaf.outcome === 'ERROR') assert.equal(resWaf.isPortalOutage, true);

  // 7. Network throw / Timeout -> ERROR without leaking password
  const resNet = await probeQldttxDefaultPasswordLogin({
    username: 'K23DTCN127',
    password: secretPwd,
    fetchImpl: async () => {
      throw new TypeError(`fetch failed for ${secretPwd}`);
    },
  });
  assert.equal(resNet.outcome, 'ERROR');
  if (resNet.outcome === 'ERROR') {
    assert.equal(resNet.isPortalOutage, true);
    assert.equal(resNet.errorCode, 'NETWORK');
    assert.ok(!resNet.errorMessage.includes(secretPwd));
  }
});

test('circuit breaker trips after consecutive portal outages and resets on normal result (FR-008, SC-006)', () => {
  const batchId = 'test-batch-circuit-breaker';
  clearDefaultPasswordBatchFailureCount(batchId);

  for (let i = 1; i < MAX_CONSECUTIVE_PORTAL_ERRORS; i++) {
    const r = recordDefaultPasswordPortalOutcome(batchId, true);
    assert.equal(r.consecutiveErrors, i);
    assert.equal(r.shouldTripCircuitBreaker, false);
  }

  // Reset on non-outage outcome
  const reset = recordDefaultPasswordPortalOutcome(batchId, false);
  assert.equal(reset.consecutiveErrors, 0);
  assert.equal(reset.shouldTripCircuitBreaker, false);

  // Hit threshold consecutively -> trips
  let finalResult = { consecutiveErrors: 0, shouldTripCircuitBreaker: false };
  for (let i = 1; i <= MAX_CONSECUTIVE_PORTAL_ERRORS; i++) {
    finalResult = recordDefaultPasswordPortalOutcome(batchId, true);
  }
  assert.equal(finalResult.consecutiveErrors, MAX_CONSECUTIVE_PORTAL_ERRORS);
  assert.equal(finalResult.shouldTripCircuitBreaker, true);

  clearDefaultPasswordBatchFailureCount(batchId);
});

test('Job 8 default schedule uses 50-day cycle and respects intervalDays in isJobDueToRun (FR-002, SC-002)', () => {
  assert.equal(DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS, 50);

  const normalized = getNormalizedGlobalSyncConfig(null);
  assert.ok(normalized.defaultPasswordCheckJob);
  assert.equal(normalized.defaultPasswordCheckJob.isEnabled, true);
  assert.equal(normalized.defaultPasswordCheckJob.scheduleTime, '03:00');
  assert.equal(normalized.defaultPasswordCheckJob.intervalDays, 50);

  const baseJob = {
    isEnabled: true,
    scheduleTime: '03:00',
    intervalDays: 50,
    lastSyncDate: '2026-01-01',
    lastSyncAt: null,
  };

  // Day 10 -> not due
  assert.equal(
    isJobDueToRun({ jobConfig: baseJob, currentHour: 4, currentMinute: 0, currentDateStr: '2026-01-11' }),
    false
  );
  // Day 49 -> not due
  assert.equal(
    isJobDueToRun({ jobConfig: baseJob, currentHour: 4, currentMinute: 0, currentDateStr: '2026-02-19' }),
    false
  );
  // Day 50 at 02:59 -> not due yet
  assert.equal(
    isJobDueToRun({ jobConfig: baseJob, currentHour: 2, currentMinute: 59, currentDateStr: '2026-02-20' }),
    false
  );
  // Day 50 at 03:00 -> DUE!
  assert.equal(
    isJobDueToRun({ jobConfig: baseJob, currentHour: 3, currentMinute: 0, currentDateStr: '2026-02-20' }),
    true
  );
  // Disabled -> not due
  assert.equal(
    isJobDueToRun({
      jobConfig: { ...baseJob, isEnabled: false },
      currentHour: 3,
      currentMinute: 30,
      currentDateStr: '2026-02-20',
    }),
    false
  );
});

test('aggregateDefaultPasswordSummaryFromRows computes accurate batch counts (FR-009)', () => {
  const summary = aggregateDefaultPasswordSummaryFromRows([
    { status: 'SUCCESS', resultData: JSON.stringify({ status: 'USING_DEFAULT', profileEnriched: true }) },
    { status: 'SUCCESS', resultData: JSON.stringify({ status: 'USING_DEFAULT', profileEnriched: false }) },
    { status: 'SUCCESS', resultData: JSON.stringify({ status: 'CHANGED', profileEnriched: false }) },
    { status: 'SKIPPED', resultData: JSON.stringify({ status: 'INVALID_DOB', profileEnriched: false }) },
    { status: 'SKIPPED', resultData: JSON.stringify({ status: 'SKIPPED_HAS_ACCOUNT', profileEnriched: false }) },
    { status: 'FAILED', resultData: JSON.stringify({ status: 'ERROR', profileEnriched: false }) },
  ]);

  assert.deepEqual(summary, {
    usingDefaultCount: 2,
    changedCount: 1,
    profileEnrichedCount: 1,
    invalidDobCount: 1,
    errorCount: 1,
    skippedCount: 2,
  });
});

test('/admin/students query builder filters by defaultPwdStatus and export includes status without password (FR-013, FR-015, SC-003)', () => {
  const params = new URLSearchParams({ defaultPwdStatus: 'USING_DEFAULT' });
  const parsed = parseAdminStudentsSearchParams(params);
  assert.equal(parsed.filters.defaultPwdStatus, 'USING_DEFAULT');
  assert.equal(hasActiveAdminStudentFilters(parsed.filters), true);

  const where = buildAdminStudentsWhere(parsed.filters, null);
  assert.deepEqual(where, {
    AND: [{ qldttxDefaultPwdStatus: 'USING_DEFAULT' }],
  });

  // Invalid query value safely falls back to ALL
  const invalidParsed = parseAdminStudentsSearchParams(
    new URLSearchParams({ defaultPwdStatus: 'HACKED' })
  );
  assert.equal(invalidParsed.filters.defaultPwdStatus, 'ALL');
  assert.equal(hasActiveAdminStudentFilters(DEFAULT_ADMIN_STUDENTS_FILTERS), false);

  // Excel export contains status & timestamp columns and NEVER contains the derived password "31121992"
  const headers = ADMIN_STUDENTS_EXPORT_COLUMNS.map((c) => c.header);
  assert.ok(headers.includes('MK mặc định QLDTTX'));
  assert.ok(headers.includes('Kiểm tra MK mặc định lúc'));

  const row: AdminStudentRow = {
    id: 99,
    maSV: 'K23DTCN127',
    hoLot: 'Nguyễn Văn',
    ten: 'An',
    hoTen: 'Nguyễn Văn An',
    gioiTinh: 'Nam',
    ngaySinh: '31/12/1992',
    noiSinh: 'Hà Nội',
    quocTich: 'Việt Nam',
    soCMND: '001092001234',
    maLop: 'K23DTCN',
    trangThai: 'DANG_HOC',
    soDienThoai: '0912345678',
    email1: 'an@ptit.edu.vn',
    email2: null,
    ghiChu: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-12-26T00:00:00.000Z',
    account: {
      exists: false,
      userId: null,
      role: null,
      roles: [],
      isActive: false,
      hasPassword: false,
      lastLogin: null,
      createdAt: null,
    },
    defaultPasswordCheck: {
      status: 'USING_DEFAULT',
      checkedAt: '2026-12-26T03:00:00.000Z',
      error: null,
    },
    portals: {
      qldttx: { status: 'NONE', extUsername: null, lastSyncAt: null, syncMessage: null },
      slink: { status: 'NONE', extUsername: null, lastSyncAt: null, syncMessage: null },
      lms: { status: 'NONE', extUsername: null, lastSyncAt: null, syncMessage: null },
    },
    telegram: { status: 'NONE', chatId: null, botUsername: null, lastTestStatus: null, lastTestedAt: null },
    academic: {
      gpa4: null,
      gpa10: null,
      creditsAcc: null,
      classification: null,
      gradeSource: null,
      gradesLastPulledAt: null,
      lmsEnrolled: null,
      lmsCompleted: null,
      lmsCompletedActivities: null,
      lmsDueActivities: null,
      lmsLastPulledAt: null,
      registeredCoursesCount: null,
      registeredCredits: null,
      timetableSubjectsCount: null,
      examCount: 0,
    },
  };

  const xlsxBuf = buildAdminStudentsExportXlsx([row]);
  const sheetXml = extractSheetXmlFromXlsx(xlsxBuf);
  assert.ok(sheetXml.includes('Đang dùng MK mặc định'));
  assert.ok(!sheetXml.includes('31121992'), 'Export must NEVER include derived default password');
});
