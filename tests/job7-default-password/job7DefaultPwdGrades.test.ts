import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStudentGrades,
  isConfirmedDefaultPwdGradeAuthRejection,
  syncStudentGradesWithEphemeralSession,
} from '@/src/features/external-portal/server/studentGradesServerService';
import { executeClassmateContactsWithDefaultPassword } from '@/src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor';
import { aggregateClassmateContactsSummaryFromRows } from '@/src/features/external-portal/server/global-sync-queue-server-service/queueManagement';
import { clearDefaultPasswordBatchFailureCount } from '@/src/features/external-portal/server/defaultPasswordCheckService';
import { QldttxAuthExpiredError } from '@/src/features/external-portal/server/qldttxServerService';
import { mapRawStudentToAdminRow } from '@/src/features/admin-students/server/adminStudentsReadService';
import { buildGradeResultFromRawData } from '@/src/features/external-portal/server/student-grades-server-service/buildGradeResult';

const SAMPLE_FETCHED_GRADES = {
  data: {
    data: {
      ds_diem_hocky: [
        {
          hoc_ky: '20251',
          ten_hoc_ky: 'Học kỳ 1 - Năm học 2025-2026',
          dtb_hk_he10: '8.20',
          dtb_hk_he4: '3.40',
          dtb_tich_luy_he_10: '8.20',
          dtb_tich_luy_he_4: '3.40',
          so_tin_chi_dat_hk: '6',
          so_tin_chi_dat_tich_luy: '6',
          ds_diem_mon_hoc: [
            {
              ma_mon: 'INT101',
              ten_mon: 'Cơ sở dữ liệu',
              so_tin_chi: '3',
              diem_tk: '8.5',
              diem_tk_so: '3.7',
              diem_tk_chu: 'A',
              ket_qua: 1,
            },
            {
              ma_mon: 'INT102',
              ten_mon: 'Mạng máy tính',
              so_tin_chi: '3',
              diem_tk: '7.9',
              diem_tk_so: '3.1',
              diem_tk_chu: 'B',
              ket_qua: 1,
            },
          ],
        },
      ],
    },
  },
  summaryData: {
    data: {
      diem_tb_tich_luy: '8.20',
      diem_tl_he_4: '3.40',
      so_tc_tich_luy: '6',
    },
  },
  lowGradesData: null,
  semesters: [
    {
      hoc_ky: '20251',
      ten_hoc_ky: 'Học kỳ 1 - Năm học 2025-2026',
      dtb_hk_he10: '8.20',
      dtb_hk_he4: '3.40',
      dtb_tich_luy_he_10: '8.20',
      dtb_tich_luy_he_4: '3.40',
      so_tin_chi_dat_hk: '6',
      so_tin_chi_dat_tich_luy: '6',
      ds_diem_mon_hoc: [
        {
          ma_mon: 'INT101',
          ten_mon: 'Cơ sở dữ liệu',
          so_tin_chi: '3',
          diem_tk: '8.5',
          diem_tk_so: '3.7',
          diem_tk_chu: 'A',
          ket_qua: 1,
        },
        {
          ma_mon: 'INT102',
          ten_mon: 'Mạng máy tính',
          so_tin_chi: '3',
          diem_tk: '7.9',
          diem_tk_so: '3.1',
          diem_tk_chu: 'B',
          ket_qua: 1,
        },
      ],
    },
  ],
  summary: {
    gpa10: 8.2,
    gpa4: 3.4,
    totalCreditsAccumulated: 6,
    totalPassedCredits: 6,
    totalCreditsRegistered: 6,
    classification: 'Giỏi',
  },
};

test('US1: syncStudentGradesWithEphemeralSession syncs full grades, handles empty grades, classifies auth rejection, and sanitizes secrets (FR-001, FR-003, FR-005)', async () => {
  const persistedCalls: Array<{ username: string; summary: any }> = [];

  // 1. Standard grade sync with ephemeral token
  const synced = await syncStudentGradesWithEphemeralSession({
    username: 'k23dtcn500',
    token: 'Bearer ephemeral_tok_123',
    password: '31121992',
    deps: {
      fetchGrades: async (acc) => {
        assert.equal(acc.username, 'K23DTCN500');
        assert.equal(acc.token, 'Bearer ephemeral_tok_123');
        assert.equal(acc.password, '31121992');
        return SAMPLE_FETCHED_GRADES;
      },
      persistGradeRecord: async (cleanUsername, _raw, resultObj) => {
        persistedCalls.push({ username: cleanUsername, summary: resultObj.summary });
      },
    },
  });

  assert.equal(synced.status, 'SYNCED');
  if (synced.status === 'SYNCED') {
    assert.equal(synced.gpa4, 3.4);
    assert.equal(synced.gpa10, 8.2);
    assert.equal(synced.totalPassedCredits, 6);
    assert.equal(synced.totalSubjects, 2);
    assert.equal(synced.classification, 'Giỏi');
  }
  assert.equal(persistedCalls.length, 1);
  assert.equal(persistedCalls[0].username, 'K23DTCN500');

  // 2. Empty grades (new student with 0 courses) -> still SYNCED cleanly
  const emptySynced = await syncStudentGradesWithEphemeralSession({
    username: 'K26DTCN001',
    token: 'Bearer ephemeral_tok_new',
    deps: {
      fetchGrades: async () => ({
        data: { data: { ds_diem_hocky: [] } },
        summaryData: null,
        lowGradesData: null,
        semesters: [],
        summary: {
          gpa10: null,
          gpa4: null,
          totalCreditsAccumulated: 0,
          totalPassedCredits: 0,
          totalCreditsRegistered: 0,
          classification: 'Chưa xếp loại',
        },
      }),
      persistGradeRecord: async () => {},
    },
  });
  assert.equal(emptySynced.status, 'SYNCED');
  if (emptySynced.status === 'SYNCED') {
    assert.equal(emptySynced.gpa4, null);
    assert.equal(emptySynced.gpa10, null);
    assert.equal(emptySynced.totalSubjects, 0);
  }

  // 3. Auth rejection -> AUTH_REJECTED
  const authRejected = await syncStudentGradesWithEphemeralSession({
    username: 'K23DTCN501',
    token: 'Bearer expired_tok',
    deps: {
      fetchGrades: async () => {
        throw new QldttxAuthExpiredError('401 Unauthorized');
      },
      persistGradeRecord: async () => {
        throw new Error('Must not persist on auth rejection');
      },
    },
  });
  assert.equal(authRejected.status, 'AUTH_REJECTED');

  // 4. Transient error -> ERROR and redacts password & Bearer token
  const transientErr = await syncStudentGradesWithEphemeralSession({
    username: 'K23DTCN502',
    token: 'Bearer leak_me_secret',
    password: '01021999',
    deps: {
      fetchGrades: async () => {
        throw new Error('503 timeout for 01021999 with Bearer leak_me_secret');
      },
      persistGradeRecord: async () => {},
    },
  });
  assert.equal(transientErr.status, 'ERROR');
  if (transientErr.status === 'ERROR') {
    assert.ok(!transientErr.errorMessage.includes('01021999'));
    assert.ok(!transientErr.errorMessage.includes('leak_me_secret'));
  }
});

test('US1 & US3: Job 7 default-password executor reuses ephemeral session even with 0 new groups and isolates TKB vs Grade faults (FR-004, FR-006, SC-001, SC-004)', async () => {
  const batchId = 'job7-grades-isolation-batch';
  clearDefaultPasswordBatchFailureCount(batchId);

  const statusUpdates: any[] = [];
  const queueUpdates: any[] = [];
  let probeCallCount = 0;
  let syncedToken = '';

  // Case A: 0 new course groups (all already scanned) -> STILL syncs QLDTTX grades using exact same ephemeral token (1 login total)
  const zeroGroupsRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-zero-groups',
    batchId,
    normUsername: 'K23DTCN601',
    forceRescan: false,
    student: { id: 101, maSV: 'K23DTCN601', ngaySinh: '15/05/1995' },
    deps: {
      probeLogin: async () => {
        probeCallCount += 1;
        return { outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer reused_session_tok' };
      },
      scanClassmates: async () => ({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        forceRescan: false,
        totalSemesters: 1,
        totalCourseGroups: 3,
        scannedGroupsCount: 0,
        skippedGroupsCount: 3,
        emptyGroupsCount: 0,
        failedGroupsCount: 0,
        totalClassmatesSeen: 0,
        createdStudentsCount: 0,
        updatedStudentsCount: 0,
        phonesFilledCount: 0,
        emailsFilledCount: 0,
        groupErrors: [],
      }),
      syncGrades: async (p) => {
        syncedToken = p.token;
        return {
          status: 'SYNCED',
          gpa10: 8.2,
          gpa4: 3.4,
          totalCreditsAccumulated: 36,
          totalPassedCredits: 36,
          totalCreditsRegistered: 39,
          totalSubjects: 12,
          classification: 'Giỏi',
        };
      },
      syncProfile: async () => ({
        status: 'SYNCED',
        filledFieldsCount: 6,
        filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'CMND', 'Email 1', 'Quốc tịch'],
        student: {
          maSV: 'K23DTCN601',
          hoTen: 'SV 601',
          maLop: 'D23',
          ngaySinh: '15/05/1995',
          gioiTinh: 'Nam',
          soDienThoai: '0901112223',
          soCMND: '012345678901',
          email1: 'sv601@ptit.edu.vn',
          email2: null,
          noiSinh: null,
          quocTich: 'Việt Nam',
        },
      }),
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(zeroGroupsRes.outcome, 'SCANNED');
  assert.equal(probeCallCount, 1, 'Must authenticate ephemerally only ONCE per student');
  assert.equal(syncedToken, 'Bearer reused_session_tok');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('Điểm QLDTTX: GPA4 3.40 / GPA10 8.20 (36 TC đạt)'));
  const parsedA = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsedA.gradeSyncStatus, 'SYNCED');
  assert.equal(parsedA.gradeSyncGpa4, 3.4);

  // Case B: TKB scan succeeds, Grade sync fails transiently -> contact results preserved, item SUCCESS, student NOT marked CHANGED
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const gradeFailRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-grade-fail',
    batchId,
    normUsername: 'K23DTCN602',
    forceRescan: false,
    student: { id: 102, maSV: 'K23DTCN602', ngaySinh: '10/10/1996' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_b' }),
      scanClassmates: async () => ({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        forceRescan: false,
        totalSemesters: 1,
        totalCourseGroups: 2,
        scannedGroupsCount: 2,
        skippedGroupsCount: 0,
        emptyGroupsCount: 0,
        failedGroupsCount: 0,
        totalClassmatesSeen: 30,
        createdStudentsCount: 3,
        updatedStudentsCount: 2,
        phonesFilledCount: 5,
        emailsFilledCount: 4,
        groupErrors: [],
      }),
      syncGrades: async () => ({
        status: 'ERROR',
        errorMessage: 'Cổng QLDTTX phản hồi lỗi (502)',
      }),
      syncProfile: async () => ({
        status: 'SYNCED',
        filledFieldsCount: 5,
        filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'Email 1', 'Quốc tịch'],
        student: {
          maSV: 'K23DTCN602',
          hoTen: 'SV 602',
          maLop: 'D23',
          ngaySinh: '10/10/1996',
          gioiTinh: 'Nữ',
          soDienThoai: '0902223334',
          soCMND: null,
          email1: 'sv602@ptit.edu.vn',
          email2: null,
          noiSinh: null,
          quocTich: 'Việt Nam',
        },
      }),
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(gradeFailRes.outcome, 'SCANNED');
  assert.equal(statusUpdates.length, 1);
  assert.equal(statusUpdates[0].status, 'USING_DEFAULT', 'Transient grade error MUST NOT mark CHANGED');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('bổ sung 5 SĐT & 4 Email'));
  assert.ok(queueUpdates[0].resultMessage.includes('Điểm QLDTTX: Lỗi đồng bộ'));
  const parsedB = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsedB.phonesFilledCount, 5);
  assert.equal(parsedB.gradeSyncStatus, 'FAILED');

  // Case C: TKB scan throws transient error, Grade sync succeeds -> grades still synced and item SUCCESS
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const tkbFailRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-tkb-fail',
    batchId,
    normUsername: 'K23DTCN603',
    forceRescan: false,
    student: { id: 103, maSV: 'K23DTCN603', ngaySinh: '12/12/1997' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_c' }),
      scanClassmates: async () => {
        throw new Error('Timeout fetching timetable');
      },
      syncGrades: async () => ({
        status: 'SYNCED',
        gpa10: 7.5,
        gpa4: 3.0,
        totalCreditsAccumulated: 24,
        totalPassedCredits: 24,
        totalCreditsRegistered: 24,
        totalSubjects: 8,
        classification: 'Khá',
      }),
      syncProfile: async () => ({
        status: 'SYNCED',
        filledFieldsCount: 4,
        filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'Email 1'],
        student: {
          maSV: 'K23DTCN603',
          hoTen: 'SV 603',
          maLop: 'D23',
          ngaySinh: '12/12/1997',
          gioiTinh: 'Nam',
          soDienThoai: '0903334445',
          soCMND: null,
          email1: 'sv603@ptit.edu.vn',
          email2: null,
          noiSinh: null,
          quocTich: null,
        },
      }),
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(tkbFailRes.outcome, 'SCANNED');
  assert.equal(statusUpdates[0].status, 'USING_DEFAULT');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('Lỗi quét TKB'));
  assert.ok(queueUpdates[0].resultMessage.includes('GPA4 3.00'));
  const parsedC = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsedC.gradeSyncStatus, 'SYNCED');
  assert.ok(parsedC.tkbScanError);

  // Case D: Auth rejected during grade sync (when no contacts scanned) -> marks CHANGED & SKIPPED
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const gradeAuthRejectedRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-grade-auth-rejected',
    batchId,
    normUsername: 'K23DTCN604',
    forceRescan: false,
    student: { id: 104, maSV: 'K23DTCN604', ngaySinh: '20/08/1998' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_d' }),
      scanClassmates: async () => ({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        forceRescan: false,
        totalSemesters: 1,
        totalCourseGroups: 1,
        scannedGroupsCount: 0,
        skippedGroupsCount: 1,
        emptyGroupsCount: 0,
        failedGroupsCount: 0,
        totalClassmatesSeen: 0,
        createdStudentsCount: 0,
        updatedStudentsCount: 0,
        phonesFilledCount: 0,
        emailsFilledCount: 0,
        groupErrors: [],
      }),
      syncGrades: async () => ({
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên bị từ chối',
      }),
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(gradeAuthRejectedRes.outcome, 'PASSWORD_CHANGED');
  assert.equal(statusUpdates[statusUpdates.length - 1].status, 'CHANGED');
  assert.equal(queueUpdates[0].status, 'SKIPPED');
  const parsedD = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsedD.passwordChangedDetected, true);
  assert.equal(parsedD.gradeSyncStatus, 'SKIPPED_AUTH_CHANGED');

  clearDefaultPasswordBatchFailureCount(batchId);
});

test('US2: getStudentGrades enforces Admin-only visibility for unlinked QLDTTX grade records (FR-008, SC-003)', async () => {
  const cachedForUnlinked = buildGradeResultFromRawData('K23DTCN700', SAMPLE_FETCHED_GRADES, {
    isConfigured: false,
    isLiveSync: false,
    isCachedDb: true,
    lastSyncAt: '2026-12-27T10:00:00.000Z',
  });

  const sharedDeps = {
    findExternalAccount: async () => null, // Student has NOT linked QLDTTX
    readCachedGrades: async (
      _username: string,
      _fallbackSyncAt: Date | null | undefined,
      _requireSemesters: boolean,
      opts?: { isConfigured?: boolean; hasLinkedAccount?: boolean }
    ) => ({
      ...cachedForUnlinked,
      isConfigured: opts?.isConfigured ?? false,
      hasLinkedAccount: opts?.hasLinkedAccount ?? false,
    }),
  };

  // 1. Admin normal view (allowUnlinkedCachedRead: true, forceRefresh: false) -> sees full cached grades
  const adminView = await getStudentGrades('K23DTCN700', {
    forceRefresh: false,
    allowUnlinkedCachedRead: true,
    deps: sharedDeps,
  });
  assert.equal(adminView.success, true);
  assert.equal(adminView.isConfigured, false);
  assert.equal(adminView.hasLinkedAccount, false);
  assert.equal(adminView.isCachedDb, true);
  assert.equal(adminView.summary.gpa4, 3.4);
  assert.equal(adminView.semesters.length, 1);

  // 2. Admin requesting live refresh (forceRefresh: true) -> NOT_CONFIGURED (cannot live refresh unlinked portal)
  const adminRefresh = await getStudentGrades('K23DTCN700', {
    forceRefresh: true,
    allowUnlinkedCachedRead: true,
    deps: sharedDeps,
  });
  assert.equal(adminRefresh.success, false);
  assert.equal(adminRefresh.errorType, 'NOT_CONFIGURED');

  // 3. Class Monitor or unlinked Student (allowUnlinkedCachedRead: false) -> NOT_CONFIGURED (0% exposure)
  const monitorOrStudentView = await getStudentGrades('K23DTCN700', {
    forceRefresh: false,
    allowUnlinkedCachedRead: false,
    deps: sharedDeps,
  });
  assert.equal(monitorOrStudentView.success, false);
  assert.equal(monitorOrStudentView.errorType, 'NOT_CONFIGURED');
  assert.equal(monitorOrStudentView.semesters.length, 0);

  // 4. Default call (flag omitted) -> NOT_CONFIGURED
  const defaultView = await getStudentGrades('K23DTCN700', {
    deps: sharedDeps,
  });
  assert.equal(defaultView.success, false);
  assert.equal(defaultView.errorType, 'NOT_CONFIGURED');
});

test('US2: mapRawStudentToAdminRow maps Student.gradeRecord even when student has no User account (FR-007, SC-003)', () => {
  const pulledAt = new Date('2026-12-27T11:00:00.000Z');
  const row = mapRawStudentToAdminRow(
    {
      id: 999,
      maSV: 'K23DTCN888',
      hoLot: 'Nguyễn Văn',
      ten: 'Không User',
      hoTen: 'Nguyễn Văn Không User',
      gioiTinh: 'Nam',
      ngaySinh: '01/01/2000',
      noiSinh: null,
      quocTich: null,
      soCMND: null,
      maLop: 'D25TXCN01-K',
      trangThai: 'DANG_HOC',
      soDienThoai: '0912345678',
      email1: null,
      email2: null,
      ghiChu: null,
      qldttxDefaultPwdStatus: 'USING_DEFAULT',
      qldttxDefaultPwdCheckedAt: pulledAt,
      qldttxDefaultPwdError: null,
      createdAt: pulledAt,
      updatedAt: pulledAt,
      examRecords: [],
      user: null, // NO User account!
      gradeRecord: {
        gpa4: 3.45,
        gpa10: 8.3,
        creditsAcc: 42,
        classification: 'Giỏi',
        lastPulledAt: pulledAt,
      },
    },
    new Map()
  );

  assert.equal(row.account.exists, false);
  assert.equal(row.academic.gpa4, 3.45);
  assert.equal(row.academic.gpa10, 8.3);
  assert.equal(row.academic.creditsAcc, 42);
  assert.equal(row.academic.classification, 'Giỏi');
  assert.equal(row.academic.gradeSource, 'QLDTTX');
  assert.equal(row.academic.gradesLastPulledAt, pulledAt.toISOString());
});

test('US3: aggregateClassmateContactsSummaryFromRows aggregates gradesSyncedCount and gradesFailedCount (FR-010)', () => {
  const summary = aggregateClassmateContactsSummaryFromRows([
    // Linked account (no grade sync in Job 7)
    {
      resultData: JSON.stringify({
        authSource: 'LINKED_QLDTTX',
        scannedGroupsCount: 2,
        skippedGroupsCount: 1,
        createdStudentsCount: 1,
        phonesFilledCount: 3,
        emailsFilledCount: 2,
      }),
    },
    // Default password account - grades synced
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        gradeSyncStatus: 'SYNCED',
        gradeSyncGpa4: 3.4,
        scannedGroupsCount: 1,
        skippedGroupsCount: 2,
        createdStudentsCount: 2,
        phonesFilledCount: 4,
        emailsFilledCount: 1,
      }),
    },
    // Default password account - grade sync failed transiently
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        gradeSyncStatus: 'FAILED',
        gradeSyncError: 'HTTP 502',
        scannedGroupsCount: 1,
        skippedGroupsCount: 0,
        createdStudentsCount: 0,
        phonesFilledCount: 1,
        emailsFilledCount: 0,
      }),
    },
    // Default password account - password changed
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: true,
        gradeSyncStatus: 'SKIPPED_AUTH_CHANGED',
        scannedGroupsCount: 0,
        skippedGroupsCount: 0,
        createdStudentsCount: 0,
        phonesFilledCount: 0,
        emailsFilledCount: 0,
      }),
    },
  ]);

  assert.equal(summary.linkedAccountsProcessed, 1);
  assert.equal(summary.defaultPwdAccountsProcessed, 3);
  assert.equal(summary.passwordChangedDetectedCount, 1);
  assert.equal(summary.gradesSyncedCount, 1);
  assert.equal(summary.gradesFailedCount, 1);
});

test('US1 & US3: HTTP 5xx/429/timeout outages during grade sync are NEVER misclassified as AUTH_REJECTED/CHANGED (FR-006, SC-004)', async () => {
  // Even if loginAndGetToken error message contains Vietnamese "đăng nhập/mật khẩu" on HTTP 503 or 429,
  // it MUST NOT be classified as AUTH_REJECTED!
  assert.equal(
    isConfirmedDefaultPwdGradeAuthRejection(
      new Error('Đăng nhập thất bại (HTTP 503) - Sai tên đăng nhập/mật khẩu hoặc cổng trường không phản hồi.')
    ),
    false
  );
  assert.equal(
    isConfirmedDefaultPwdGradeAuthRejection(
      new Error('Đăng nhập thất bại (HTTP 429) - Too many requests')
    ),
    false
  );
  assert.equal(
    isConfirmedDefaultPwdGradeAuthRejection(
      new Error('Cổng QLHT phản hồi quá thời gian cho phép (20 giây).')
    ),
    false
  );
  assert.equal(
    isConfirmedDefaultPwdGradeAuthRejection(
      new Error('Đăng nhập thất bại (HTTP 200) - Sai tên đăng nhập/mật khẩu hoặc cổng trường không phản hồi.')
    ),
    true
  );
  assert.equal(
    isConfirmedDefaultPwdGradeAuthRejection(new QldttxAuthExpiredError('401 Unauthorized')),
    true
  );

  // End-to-end via syncStudentGradesWithEphemeralSession: HTTP 503 -> ERROR (not AUTH_REJECTED)
  const outageRes = await syncStudentGradesWithEphemeralSession({
    username: 'K23DTCN901',
    token: 'Bearer tok_outage',
    password: '01012000',
    deps: {
      fetchGrades: async () => {
        throw new Error(
          'Đăng nhập thất bại (HTTP 503) - Sai tên đăng nhập/mật khẩu hoặc cổng trường không phản hồi.'
        );
      },
      persistGradeRecord: async () => {},
    },
  });
  assert.equal(outageRes.status, 'ERROR');
});

test('US1: Job 7 passes refreshed in-memory ephemeral token from scanClassmates to syncGrades without extra login (FR-001, SC-001)', async () => {
  const batchId = 'job7-ephemeral-token-handoff-batch';
  clearDefaultPasswordBatchFailureCount(batchId);

  let receivedGradeToken = '';
  const res = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-token-handoff',
    batchId,
    normUsername: 'K23DTCN902',
    forceRescan: false,
    student: { id: 902, maSV: 'K23DTCN902', ngaySinh: '02/03/1999' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer initial_tok' }),
      scanClassmates: async (p) => {
        p.onEphemeralTokenRefreshed?.('Bearer refreshed_in_memory_tok');
        return {
          authSource: 'DEFAULT_PASSWORD',
          passwordChangedDetected: false,
          forceRescan: false,
          totalSemesters: 1,
          totalCourseGroups: 1,
          scannedGroupsCount: 1,
          skippedGroupsCount: 0,
          emptyGroupsCount: 0,
          failedGroupsCount: 0,
          totalClassmatesSeen: 10,
          createdStudentsCount: 0,
          updatedStudentsCount: 1,
          phonesFilledCount: 1,
          emailsFilledCount: 0,
          groupErrors: [],
        };
      },
      syncGrades: async (p) => {
        receivedGradeToken = p.token;
        return {
          status: 'SYNCED',
          gpa10: 8.0,
          gpa4: 3.2,
          totalCreditsAccumulated: 30,
          totalPassedCredits: 30,
          totalCreditsRegistered: 30,
          totalSubjects: 10,
          classification: 'Giỏi',
        };
      },
      syncProfile: async () => ({
        status: 'SYNCED',
        filledFieldsCount: 4,
        filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'Email 1'],
        student: {
          maSV: 'K23DTCN902',
          hoTen: 'SV 902',
          maLop: 'D23',
          ngaySinh: '02/03/1999',
          gioiTinh: 'Nam',
          soDienThoai: '0909998887',
          soCMND: null,
          email1: 'sv902@ptit.edu.vn',
          email2: null,
          noiSinh: null,
          quocTich: null,
        },
      }),
      updateStudentStatus: async () => {},
      updateQueueItem: async () => {},
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(res.outcome, 'SCANNED');
  assert.equal(receivedGradeToken, 'Bearer refreshed_in_memory_tok');
  clearDefaultPasswordBatchFailureCount(batchId);
});
