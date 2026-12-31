import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizePhoneNumber,
  sanitizeEmail,
  normalizeClassmateRecord,
  computeFillOnlyStudentUpdate,
  buildNewStudentCreateData,
} from '../src/features/external-portal/server/qldttx-server-service/classmateContactsSanitizer';
import {
  fetchCourseGroupStudentsFromQLDTTX,
  QldttxAuthExpiredError,
} from '../src/features/external-portal/server/qldttx-server-service/courseGroupStudents';
import { QLDTTX_COURSE_GROUP_STUDENTS_API_URL } from '../src/features/external-portal/server/qldttx-server-service/constants';
import {
  syncClassmateContactsForStudentAccount,
  clearBatchCourseGroupClaimCache,
  type ClassmateContactsSyncDeps,
} from '../src/features/external-portal/server/classmateContactsSyncService';
import {
  getNormalizedGlobalSyncConfig,
  isJobDueToRun,
  normalizeIntervalDays,
} from '../src/features/external-portal/server/global-sync-queue-server-service/config';
import { fetchStudentSemestersFromQLDTTX } from '../src/features/external-portal/server/qldttx-server-service/timetable';
import { fetchSemesterCoursesFromQLDTTX } from '../src/features/external-portal/server/qldttx-server-service/courses';
import { aggregateClassmateContactsSummaryFromRows } from '../src/features/external-portal/server/global-sync-queue-server-service/queueManagement';

test('sanitizePhoneNumber and sanitizeEmail clean valid values and reject garbage/placeholders', () => {
  assert.equal(sanitizePhoneNumber(' 0912.345-678 '), '0912345678');
  assert.equal(sanitizePhoneNumber('+84 987 654 321'), '0987654321');
  assert.equal(sanitizePhoneNumber('null'), null);
  assert.equal(sanitizePhoneNumber('N/A'), null);
  assert.equal(sanitizePhoneNumber('undefined'), null);
  assert.equal(sanitizePhoneNumber('123'), null);
  assert.equal(sanitizePhoneNumber('abc-def-ghij'), null);
  assert.equal(sanitizePhoneNumber(''), null);

  assert.equal(sanitizeEmail('  Student.PTIT@PTIT.EDU.VN '), 'student.ptit@ptit.edu.vn');
  assert.equal(sanitizeEmail('null'), null);
  assert.equal(sanitizeEmail('N/A'), null);
  assert.equal(sanitizeEmail('not-an-email'), null);
  assert.equal(sanitizeEmail('missing@domain'), null);
});

test('normalizeClassmateRecord maps real QLDTTX ds_sinh_vien fields (ma_sinh_vien, dien_thoai, e_mail)', () => {
  const normalized = normalizeClassmateRecord({
    ma_sinh_vien: ' k25dtcn402 ',
    ho_lot: 'Lê Văn',
    ten: 'Thành',
    ma_lop: 'D25TXCN11-K',
    ngay_sinh: '01/01/2000',
    dien_thoai: '0912 345 678',
    e_mail: 'ThanhLV@ptit.edu.vn',
  });

  assert.deepEqual(normalized, {
    maSV: 'K25DTCN402',
    hoLot: 'Lê Văn',
    ten: 'Thành',
    hoTen: 'Lê Văn Thành',
    maLop: 'D25TXCN11-K',
    ngaySinh: '01/01/2000',
    soDienThoai: '0912345678',
    email: 'thanhlv@ptit.edu.vn',
    email2: null,
  });

  assert.equal(normalizeClassmateRecord({ ho_lot: 'Missing ID' }), null);
});

test('computeFillOnlyStudentUpdate preserves valid existing fields and fills empty/placeholder ones', () => {
  const incoming = normalizeClassmateRecord({
    ma_sinh_vien: 'K25DTCN001',
    ho_lot: 'Nguyễn Văn',
    ten: 'An',
    ma_lop: 'D25TXCN11-K',
    dien_thoai: '0999888777',
    e_mail: 'new.an@ptit.edu.vn',
  })!;

  // Existing student has valid phone and placeholder email1 ("null")
  const diff1 = computeFillOnlyStudentUpdate(
    {
      maSV: 'K25DTCN001',
      hoLot: 'Nguyễn Văn',
      ten: 'An',
      hoTen: 'Nguyễn Văn An',
      maLop: 'D25TXCN11-K',
      ngaySinh: '10/10/2000',
      soDienThoai: '0911222333',
      email1: 'null',
      email2: null,
    },
    incoming
  );

  assert.equal(diff1.hasChanges, true);
  assert.equal(diff1.phoneFilled, false);
  assert.equal(diff1.emailFilled, true);
  assert.equal(diff1.data.soDienThoai, undefined); // Must NOT overwrite valid existing phone
  assert.equal(diff1.data.email1, 'new.an@ptit.edu.vn');

  // Existing student already has valid email1 different from incoming -> fills email2, never overwrites email1
  const diff2 = computeFillOnlyStudentUpdate(
    {
      maSV: 'K25DTCN001',
      hoLot: 'Nguyễn Văn',
      ten: 'An',
      hoTen: 'Nguyễn Văn An',
      maLop: 'D25TXCN11-K',
      soDienThoai: '0911222333',
      email1: 'existing@ptit.edu.vn',
      email2: null,
    },
    incoming
  );

  assert.equal(diff2.emailFilled, true);
  assert.equal(diff2.data.email1, undefined);
  assert.equal(diff2.data.email2, 'new.an@ptit.edu.vn');

  // New student payload defaults trangThai = DANG_HOC
  const createData = buildNewStudentCreateData(incoming);
  assert.equal(createData.trangThai, 'DANG_HOC');
  assert.equal(createData.soDienThoai, '0999888777');
  assert.equal(createData.email1, 'new.an@ptit.edu.vn');
});

test('fetchCourseGroupStudentsFromQLDTTX sends exact Edusoft payload, handles soft-401 and errors', async () => {
  const originalFetch = globalThis.fetch;
  try {
    let capturedUrl = '';
    let capturedBody: any = null;

    globalThis.fetch = (async (input: any, init?: any) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body || '{}'));
      return new Response(
        JSON.stringify({
          code: 200,
          result: true,
          data: {
            ds_sinh_vien: [
              {
                ma_sinh_vien: 'K25DTCN101',
                ho_lot: 'Trần Minh',
                ten: 'Bình',
                ma_lop: 'D25TXCN11-K',
                dien_thoai: '0901234567',
                e_mail: 'binh@ptit.edu.vn',
              },
              {
                ma_sinh_vien: 'K25DTCN101', // duplicate row in same roster
                ho_lot: 'Trần Minh',
                ten: 'Bình',
                dien_thoai: '0901234567',
                e_mail: 'binh@ptit.edu.vn',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const res = await fetchCourseGroupStudentsFromQLDTTX(
      { username: 'K25DTCN402', token: 'valid-jwt-token' },
      '-7160060757125947688'
    );

    assert.equal(capturedUrl, QLDTTX_COURSE_GROUP_STUDENTS_API_URL);
    assert.deepEqual(capturedBody, {
      filter: { id_to_hoc: '-7160060757125947688', id_sinh_hoat: null },
      additional: {
        paging: { limit: 9999, page: 1 },
        ordering: [{ name: null, order_type: 0 }],
      },
    });
    assert.equal(res.students.length, 1);
    assert.equal(res.students[0].maSV, 'K25DTCN101');
    assert.equal(res.students[0].soDienThoai, '0901234567');
    assert.equal(res.students[0].email, 'binh@ptit.edu.vn');

    // Soft-401 response without password must throw QldttxAuthExpiredError
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ result: false, code: 401, message: 'Expired' }), {
        status: 200,
      })) as typeof fetch;

    await assert.rejects(
      () => fetchCourseGroupStudentsFromQLDTTX({ username: 'K25DTCN402', token: 'expired' }, 'G1'),
      QldttxAuthExpiredError
    );

    // Non-auth result: false must throw (never treated as empty roster)
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ result: false, code: 500, message: 'Server busy' }), {
        status: 200,
      })) as typeof fetch;

    await assert.rejects(
      () => fetchCourseGroupStudentsFromQLDTTX({ username: 'K25DTCN402', token: 'valid' }, 'G1'),
      /từ chối truy vấn/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('syncClassmateContactsForStudentAccount deduplicates permanently, handles empty/error groups, and supports forceRescan', async () => {
  const scannedDb = new Set<string>(['G_ALREADY_SCANNED']);
  const studentDb = new Map<string, any>([
    [
      'SV_EXISTING',
      {
        maSV: 'SV_EXISTING',
        hoLot: 'Lê',
        ten: 'Cũ',
        hoTen: 'Lê Cũ',
        maLop: 'D25TXCN11-K',
        ngaySinh: null,
        soDienThoai: '0911111111', // must be preserved!
        email1: null, // must be filled!
        email2: null,
      },
    ],
  ]);

  const apiCalls: string[] = [];
  let failOnceOnFlaky = true;
  let persistedToken = '';

  const mockDeps: ClassmateContactsSyncDeps = {
    fetchSemesters: async () => ({
      currentSemester: 20261,
      semesters: [
        { hoc_ky: 20252, ten_hoc_ky: 'HK2 2025-2026' },
        { hoc_ky: 20261, ten_hoc_ky: 'HK1 2026-2027' },
      ],
      newToken: 'refreshed-tok-1',
    }),
    fetchSemesterCourses: async (_acc, hocKy) => ({
      hoc_ky: Number(hocKy),
      ten_hoc_ky: `HK ${hocKy}`,
      totalCourses: 2,
      totalCredits: 6,
      rawNhomTo: [],
      courses:
        Number(hocKy) === 20252
          ? [
              { id_to_hoc: 'G_ALREADY_SCANNED', ma_mon: 'OLD01', ten_mon: 'Môn cũ', nhom_to: '01' },
              { id_to_hoc: 'G_SHARED', ma_mon: 'INT1306', ten_mon: 'CTDL', nhom_to: '01' },
            ]
          : [
              { id_to_hoc: 'G_EMPTY', ma_mon: 'EMP01', ten_mon: 'Môn rỗng', nhom_to: '01' },
              { id_to_hoc: 'G_FLAKY', ma_mon: 'FLK01', ten_mon: 'Môn lỗi tạm', nhom_to: '02' },
            ],
    }),
    fetchCourseGroupStudents: async (_acc, idToHoc) => {
      apiCalls.push(idToHoc);
      if (idToHoc === 'G_EMPTY') {
        return { students: [], rawCount: 0 };
      }
      if (idToHoc === 'G_FLAKY' && failOnceOnFlaky) {
        failOnceOnFlaky = false;
        throw new Error('Temporary network timeout');
      }
      if (idToHoc === 'G_SHARED') {
        return {
          rawCount: 2,
          students: [
            normalizeClassmateRecord({
              ma_sinh_vien: 'SV_EXISTING',
              ho_lot: 'Lê',
              ten: 'Cũ',
              dien_thoai: '0988888888', // should NOT overwrite 0911111111
              e_mail: 'cu@ptit.edu.vn', // should fill email1
            })!,
            normalizeClassmateRecord({
              ma_sinh_vien: 'SV_NEW',
              ho_lot: 'Phạm',
              ten: 'Mới',
              ma_lop: 'D25TXCN12-K',
              dien_thoai: '0922222222',
              e_mail: 'moi@ptit.edu.vn',
            })!,
          ],
        };
      }
      return {
        rawCount: 1,
        students: [
          normalizeClassmateRecord({
            ma_sinh_vien: 'SV_FLAKY_OK',
            ho_lot: 'Vũ',
            ten: 'Khôi',
            dien_thoai: '0933333333',
            e_mail: 'khoi@ptit.edu.vn',
          })!,
        ],
      };
    },
    findScannedGroupIds: async (ids) => new Set(ids.filter((id) => scannedDb.has(id))),
    markGroupScanned: async ({ candidate }) => {
      scannedDb.add(candidate.idToHoc);
    },
    findStudentsByMaSV: async (maSVs) =>
      maSVs.map((m) => studentDb.get(m.toUpperCase())).filter(Boolean),
    createStudent: async (data) => {
      studentDb.set(data.maSV.toUpperCase(), { ...data });
    },
    updateStudent: async (maSV, data) => {
      const prev = studentDb.get(maSV.toUpperCase());
      studentDb.set(maSV.toUpperCase(), { ...prev, ...data });
    },
    persistRefreshedToken: async ({ newToken }) => {
      persistedToken = newToken;
    },
    delayMs: async () => {},
  };

  // Run Student 1 in batch-1
  const res1 = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-1',
    username: 'SV_ACC_1',
    token: 'tok',
    forceRescan: false,
    delayBetweenRequestsMs: 0,
    deps: mockDeps,
  });

  assert.equal(res1.totalSemesters, 2);
  assert.equal(res1.totalCourseGroups, 4);
  assert.equal(res1.skippedGroupsCount, 1); // G_ALREADY_SCANNED
  assert.equal(res1.scannedGroupsCount, 1); // G_SHARED
  assert.equal(res1.emptyGroupsCount, 1); // G_EMPTY
  assert.equal(res1.failedGroupsCount, 1); // G_FLAKY failed once
  assert.equal(res1.createdStudentsCount, 1); // SV_NEW
  assert.equal(res1.updatedStudentsCount, 1); // SV_EXISTING
  assert.equal(persistedToken, 'refreshed-tok-1');

  // Verify fill-only preserved existing phone and filled email1
  assert.equal(studentDb.get('SV_EXISTING').soDienThoai, '0911111111');
  assert.equal(studentDb.get('SV_EXISTING').email1, 'cu@ptit.edu.vn');
  // Verify new student created
  assert.equal(studentDb.get('SV_NEW').soDienThoai, '0922222222');
  // Verify G_EMPTY & G_FLAKY were NOT marked permanently scanned
  assert.equal(scannedDb.has('G_SHARED'), true);
  assert.equal(scannedDb.has('G_EMPTY'), false);
  assert.equal(scannedDb.has('G_FLAKY'), false);

  // Run Student 2 in the SAME batch-1:
  // - G_ALREADY_SCANNED & G_SHARED skipped (DB + batch claim)
  // - G_EMPTY skipped in same batch (intra-batch claim!)
  // - G_FLAKY retried and SUCCEEDS because its claim was released on error!
  const res2 = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-1',
    username: 'SV_ACC_2',
    token: 'tok',
    forceRescan: false,
    delayBetweenRequestsMs: 0,
    deps: mockDeps,
  });

  assert.equal(res2.skippedGroupsCount, 3); // G_ALREADY_SCANNED, G_SHARED, G_EMPTY
  assert.equal(res2.scannedGroupsCount, 1); // G_FLAKY succeeded on retry!
  assert.equal(scannedDb.has('G_FLAKY'), true);
  assert.equal(studentDb.get('SV_FLAKY_OK').soDienThoai, '0933333333');

  clearBatchCourseGroupClaimCache('batch-1');

  // Force-rescan batch-2: scans G_ALREADY_SCANNED & G_SHARED again for SV_ACC_1,
  // but skips ALL 4 for SV_ACC_2 within the same force-rescan batch!
  apiCalls.length = 0;
  const resForce1 = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-2',
    username: 'SV_ACC_1',
    token: 'tok',
    forceRescan: true,
    delayBetweenRequestsMs: 0,
    deps: mockDeps,
  });
  const resForce2 = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-2',
    username: 'SV_ACC_2',
    token: 'tok',
    forceRescan: true,
    delayBetweenRequestsMs: 0,
    deps: mockDeps,
  });

  assert.equal(resForce1.skippedGroupsCount, 0);
  assert.equal(resForce2.skippedGroupsCount, 4);
  assert.equal(apiCalls.length, 4); // each of 4 groups called strictly ONCE in force-rescan batch
  clearBatchCourseGroupClaimCache('batch-2');
});

test('10-day interval scheduler enforces cycle boundaries and preserves daily jobs', () => {
  const normalized = getNormalizedGlobalSyncConfig(null);
  assert.equal(normalized.classmateContactsJob?.isEnabled, true);
  assert.equal(normalized.classmateContactsJob?.scheduleTime, '02:00');
  assert.equal(normalized.classmateContactsJob?.intervalDays, 10);

  assert.equal(normalizeIntervalDays(0, 10), 10);
  assert.equal(normalizeIntervalDays(999, 10), 365);
  assert.equal(normalizeIntervalDays(14, 10), 14);

  // Never run before: due at 02:00, not at 01:59
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '02:00', intervalDays: 10, lastSyncDate: null },
      currentHour: 1,
      currentMinute: 59,
      currentDateStr: '2026-12-25',
    }),
    false
  );
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '02:00', intervalDays: 10, lastSyncDate: null },
      currentHour: 2,
      currentMinute: 0,
      currentDateStr: '2026-12-25',
    }),
    true
  );

  // Day 9 after 2026-12-25 (2027-01-03): NOT due yet
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '02:00', intervalDays: 10, lastSyncDate: '2026-12-25' },
      currentHour: 10,
      currentMinute: 0,
      currentDateStr: '2027-01-03',
    }),
    false
  );

  // Day 10 after 2026-12-25 (2027-01-04): NOT due at 01:59, DUE at 02:00
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '02:00', intervalDays: 10, lastSyncDate: '2026-12-25' },
      currentHour: 1,
      currentMinute: 59,
      currentDateStr: '2027-01-04',
    }),
    false
  );
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '02:00', intervalDays: 10, lastSyncDate: '2026-12-25' },
      currentHour: 2,
      currentMinute: 0,
      currentDateStr: '2027-01-04',
    }),
    true
  );

  // Daily job (no intervalDays) remains daily
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '22:00', lastSyncDate: '2026-12-25' },
      currentHour: 22,
      currentMinute: 30,
      currentDateStr: '2026-12-25',
    }),
    false
  );
  assert.equal(
    isJobDueToRun({
      jobConfig: { isEnabled: true, scheduleTime: '22:00', lastSyncDate: '2026-12-25' },
      currentHour: 22,
      currentMinute: 0,
      currentDateStr: '2026-12-26',
    }),
    true
  );
});

test('structural guards: SYNC_ALL excludes Job 7, overlap guard exists, and admin auth is enforced', () => {
  const enqueueSrc = fs.readFileSync(
    path.resolve(
      process.cwd(),
      'src/features/external-portal/server/global-sync-queue-server-service/enqueue.ts'
    ),
    'utf8'
  );
  const syncAllBlock = enqueueSrc.slice(
    enqueueSrc.indexOf("if (options.jobType === 'SYNC_ALL')"),
    enqueueSrc.indexOf('export async function enqueueSingleGlobalJobType')
  );
  assert.doesNotMatch(syncAllBlock, /SYNC_CLASSMATE_CONTACTS/);
  assert.match(enqueueSrc, /alreadyRunning:\s*true/);

  const routeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/app/api/global-sync/route.ts'),
    'utf8'
  );
  assert.match(routeSrc, /if \(!authUser\.isAdmin\)/);
  assert.match(routeSrc, /classmateContactsJob/);
});

test('fetchStudentSemestersFromQLDTTX and fetchSemesterCoursesFromQLDTTX reject soft-401 and result:false', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ result: false, code: 401, message: 'Token expired' }), {
        status: 200,
      })) as typeof fetch;

    await assert.rejects(
      () => fetchStudentSemestersFromQLDTTX({ username: 'K25DTCN402', token: 'expired' }),
      QldttxAuthExpiredError
    );

    await assert.rejects(
      () => fetchSemesterCoursesFromQLDTTX({ username: 'K25DTCN402', token: 'expired' }, 20261),
      QldttxAuthExpiredError
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('aggregateClassmateContactsSummaryFromRows accurately totals batch-level metrics', () => {
  const summary = aggregateClassmateContactsSummaryFromRows([
    {
      resultData: JSON.stringify({
        scannedGroupsCount: 3,
        skippedGroupsCount: 1,
        emptyGroupsCount: 1,
        failedGroupsCount: 0,
        createdStudentsCount: 12,
        updatedStudentsCount: 5,
        phonesFilledCount: 15,
        emailsFilledCount: 14,
      }),
    },
    {
      resultData: JSON.stringify({
        scannedGroupsCount: 1,
        skippedGroupsCount: 3,
        emptyGroupsCount: 0,
        failedGroupsCount: 1,
        createdStudentsCount: 2,
        updatedStudentsCount: 4,
        phonesFilledCount: 5,
        emailsFilledCount: 3,
      }),
    },
    { resultData: 'invalid-json' },
    { resultData: null },
  ]);

  assert.deepEqual(summary, {
    scannedGroupsCount: 4,
    skippedGroupsCount: 4,
    emptyGroupsCount: 1,
    failedGroupsCount: 1,
    createdStudentsCount: 14,
    updatedStudentsCount: 9,
    phonesFilledCount: 20,
    emailsFilledCount: 17,
    createdLecturersCount: 0,
    updatedLecturersCount: 0,
    linkedAccountsProcessed: 2,
    defaultPwdAccountsProcessed: 0,
    passwordChangedDetectedCount: 0,
    gradesSyncedCount: 0,
    gradesFailedCount: 0,
    profilesSyncedCount: 0,
    profilesFailedCount: 0,
  });
});
