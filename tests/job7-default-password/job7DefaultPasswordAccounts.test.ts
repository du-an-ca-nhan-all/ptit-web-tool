import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeJob7AccountCandidates } from '@/src/features/external-portal/server/classmate-contacts-sync-service/candidateSelection';
import {
  clearBatchCourseGroupClaimCache,
  syncClassmateContactsForStudentAccount,
} from '@/src/features/external-portal/server/classmateContactsSyncService';
import { executeClassmateContactsWithDefaultPassword } from '@/src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor';
import {
  clearDefaultPasswordBatchFailureCount,
  MAX_CONSECUTIVE_PORTAL_ERRORS,
} from '@/src/features/external-portal/server/defaultPasswordCheckService';
import { aggregateClassmateContactsSummaryFromRows } from '@/src/features/external-portal/server/global-sync-queue-server-service/queueManagement';
import { QldttxAuthExpiredError } from '@/src/features/external-portal/server/qldttxServerService';

test('mergeJob7AccountCandidates merges 2 sources, prioritizes linked accounts, deduplicates MaSV, and flags invalid DOB (FR-001, FR-002, SC-001)', () => {
  const merged = mergeJob7AccountCandidates({
    linkedUsernames: ['b25txcn001', 'B25TXCN002', 'B25TXCN001'],
    defaultPwdStudents: [
      { id: 1, maSV: 'B25TXCN002', hoTen: 'Trùng Liên Kết', ngaySinh: '01/01/2000' }, // Duplicate -> linked wins
      { id: 2, maSV: 'K23DTCN127', hoTen: 'Nguyễn Văn An', ngaySinh: '31/12/1992' }, // Valid default pwd
      { id: 3, maSV: 'K23DTCN128', hoTen: 'Trần Văn Bình', ngaySinh: 'N/A' }, // Invalid DOB
      { id: 4, maSV: 'K23DTCN129', hoTen: 'Lê Thị Cúc', ngaySinh: '5/3/1995' }, // Valid single-digit DOB
    ],
  });

  assert.equal(merged.linkedCount, 2);
  assert.equal(merged.defaultPwdCount, 2);
  assert.deepEqual(
    merged.candidates.map((c) => ({ username: c.username, authSource: c.authSource })),
    [
      { username: 'B25TXCN001', authSource: 'LINKED_QLDTTX' },
      { username: 'B25TXCN002', authSource: 'LINKED_QLDTTX' },
      { username: 'K23DTCN127', authSource: 'DEFAULT_PASSWORD' },
      { username: 'K23DTCN129', authSource: 'DEFAULT_PASSWORD' },
    ]
  );
  assert.equal(merged.invalidDobStudents.length, 1);
  assert.equal(merged.invalidDobStudents[0].maSV, 'K23DTCN128');

  // Works when linked source is empty (only default-password students)
  const onlyDefault = mergeJob7AccountCandidates({
    linkedUsernames: [],
    defaultPwdStudents: [
      { id: 2, maSV: 'K23DTCN127', hoTen: 'Nguyễn Văn An', ngaySinh: '31/12/1992' },
    ],
  });
  assert.equal(onlyDefault.linkedCount, 0);
  assert.equal(onlyDefault.defaultPwdCount, 1);
  assert.equal(onlyDefault.candidates[0].authSource, 'DEFAULT_PASSWORD');

  // Target usernames filter applies across both sources
  const targeted = mergeJob7AccountCandidates({
    linkedUsernames: ['B25TXCN001'],
    defaultPwdStudents: [
      { id: 2, maSV: 'K23DTCN127', hoTen: 'An', ngaySinh: '31/12/1992' },
      { id: 4, maSV: 'K23DTCN129', hoTen: 'Cúc', ngaySinh: '05/03/1995' },
    ],
    targetUsernames: ['k23dtcn127'],
  });
  assert.equal(targeted.candidates.length, 1);
  assert.equal(targeted.candidates[0].username, 'K23DTCN127');
});

test('syncClassmateContactsForStudentAccount with persistToken=false never persists token and shares group dedupe across sources (FR-004, FR-005, SC-002)', async () => {
  const batchId = 'job7-dual-source-dedupe-batch';
  clearBatchCourseGroupClaimCache(batchId);

  let persistTokenCalls = 0;
  let fetchGroupCalls: string[] = [];
  const scannedDb = new Set<string>();
  const createdStudents: any[] = [];

  const sharedDeps = {
    fetchSemesters: async () => ({
      semesters: [{ hoc_ky: 20252, ten_hoc_ky: 'HK2 2025-2026' }],
      newToken: 'Bearer refreshed_ephemeral_token',
    }),
    fetchSemesterCourses: async (acc: any) => ({
      courses:
        acc.username === 'LINKED01'
          ? [{ id_to_hoc: 'GRP_SHARED', ma_mon: 'INT101', ten_mon: 'CSDL', nhom_to: '01' }]
          : [
              { id_to_hoc: 'GRP_SHARED', ma_mon: 'INT101', ten_mon: 'CSDL', nhom_to: '01' },
              { id_to_hoc: 'GRP_ONLY_DEFAULT', ma_mon: 'INT202', ten_mon: 'MMT', nhom_to: '02' },
            ],
      newToken: undefined,
    }),
    fetchCourseGroupStudents: async (_acc: any, idToHoc: string) => {
      fetchGroupCalls.push(idToHoc);
      return {
        students: [
          {
            maSV: `SV_${idToHoc}`,
            hoLot: 'Nguyễn',
            ten: 'Test',
            hoTen: 'Nguyễn Test',
            maLop: 'K23DTCN',
            ngaySinh: '01/01/2000',
            soDienThoai: '0912345678',
            email: 'test@ptit.edu.vn',
            email2: null,
          },
        ],
        newToken: 'Bearer refreshed_ephemeral_token_2',
      };
    },
    findScannedGroupIds: async (ids: string[]) => new Set(ids.filter((id) => scannedDb.has(id))),
    markGroupScanned: async ({ candidate }: any) => {
      scannedDb.add(candidate.idToHoc);
    },
    findStudentsByMaSV: async () => [],
    createStudent: async (data: any) => {
      createdStudents.push(data);
    },
    updateStudent: async () => {},
    persistRefreshedToken: async () => {
      persistTokenCalls += 1;
    },
    delayMs: async () => {},
  };

  // 1. Linked account runs first -> scans GRP_SHARED & persists its refreshed token
  const resLinked = await syncClassmateContactsForStudentAccount({
    batchId,
    username: 'LINKED01',
    extUsername: 'LINKED01',
    token: 'Bearer linked_tok',
    persistToken: true,
    authSource: 'LINKED_QLDTTX',
    deps: sharedDeps as any,
  });
  assert.equal(resLinked.scannedGroupsCount, 1);
  assert.equal(persistTokenCalls, 1);

  // 2. Default-password account runs next -> skips GRP_SHARED, scans GRP_ONLY_DEFAULT, NEVER calls persistRefreshedToken!
  const resDefault = await syncClassmateContactsForStudentAccount({
    batchId,
    username: 'K23DTCN127',
    extUsername: 'K23DTCN127',
    token: 'Bearer ephemeral_tok',
    persistToken: false,
    authSource: 'DEFAULT_PASSWORD',
    deps: sharedDeps as any,
  });

  assert.equal(resDefault.authSource, 'DEFAULT_PASSWORD');
  assert.equal(resDefault.skippedGroupsCount, 1);
  assert.equal(resDefault.scannedGroupsCount, 1);
  assert.deepEqual(fetchGroupCalls, ['GRP_SHARED', 'GRP_ONLY_DEFAULT']);
  assert.equal(persistTokenCalls, 1, 'Default-password account MUST NEVER persist refreshed token');
  assert.equal(createdStudents.length, 2);

  clearBatchCourseGroupClaimCache(batchId);
});

test('executeClassmateContactsWithDefaultPassword handles USING_DEFAULT, CHANGED, mid-scan auth expiry, INVALID_DOB, and 5-error circuit breaker (FR-005..FR-008, FR-011)', async () => {
  const batchId = 'job7-default-pwd-exec-batch';
  clearDefaultPasswordBatchFailureCount(batchId);

  // Case 1: USING_DEFAULT -> refreshes checkedAt, scans with persistToken=false, zero password/token in result
  const statusUpdates: any[] = [];
  const queueUpdates: any[] = [];
  let capturedScanParams: any = null;

  const okRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-1',
    batchId,
    normUsername: 'K23DTCN127',
    forceRescan: false,
    student: { id: 10, maSV: 'K23DTCN127', ngaySinh: '31/12/1992' },
    deps: {
      probeLogin: async ({ username, password }) => {
        assert.equal(username, 'K23DTCN127');
        assert.equal(password, '31121992');
        return { outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer secret_ephemeral_token' };
      },
      scanClassmates: async (p: any) => {
        capturedScanParams = p;
        return {
          authSource: 'DEFAULT_PASSWORD',
          passwordChangedDetected: false,
          forceRescan: false,
          totalSemesters: 2,
          totalCourseGroups: 3,
          scannedGroupsCount: 2,
          skippedGroupsCount: 1,
          emptyGroupsCount: 0,
          failedGroupsCount: 0,
          totalClassmatesSeen: 40,
          createdStudentsCount: 5,
          updatedStudentsCount: 3,
          phonesFilledCount: 4,
          emailsFilledCount: 2,
          groupErrors: [],
        };
      },
      syncGrades: async (p: any) => {
        assert.equal(p.username, 'K23DTCN127');
        assert.equal(p.token, 'Bearer secret_ephemeral_token');
        return {
          status: 'SYNCED',
          gpa10: 8.15,
          gpa4: 3.35,
          totalCreditsAccumulated: 45,
          totalPassedCredits: 45,
          totalCreditsRegistered: 48,
          totalSubjects: 15,
          classification: 'Giỏi',
        };
      },
      syncProfile: async (p: any) => {
        assert.equal(p.username, 'K23DTCN127');
        assert.equal(p.token, 'Bearer secret_ephemeral_token');
        return {
          status: 'SYNCED',
          filledFieldsCount: 8,
          filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'CMND', 'Email 1', 'Email 2', 'Nơi sinh', 'Quốc tịch'],
          student: {
            maSV: 'K23DTCN127',
            hoTen: 'Nguyễn Văn A',
            maLop: 'D23CQCN01',
            ngaySinh: '31/12/1992',
            gioiTinh: 'Nam',
            soDienThoai: '0912345678',
            soCMND: '001092000123',
            email1: 'a@ptit.edu.vn',
            email2: 'a@gmail.com',
            noiSinh: 'Hà Nội',
            quocTich: 'Việt Nam',
          },
        };
      },
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(okRes.outcome, 'SCANNED');
  assert.equal(capturedScanParams.persistToken, false);
  assert.equal(capturedScanParams.authSource, 'DEFAULT_PASSWORD');
  assert.equal(statusUpdates[0].status, 'USING_DEFAULT');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('[MK mặc định]'));
  assert.ok(!queueUpdates[0].resultMessage.includes('31121992'));
  assert.ok(!queueUpdates[0].resultData.includes('31121992'));
  assert.ok(!queueUpdates[0].resultData.includes('secret_ephemeral_token'));

  // Case 2: CHANGED -> updates Student to CHANGED, marks queue item SKIPPED with passwordChangedDetected=true
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const changedRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-2',
    batchId,
    normUsername: 'K23DTCN128',
    forceRescan: false,
    student: { id: 11, maSV: 'K23DTCN128', ngaySinh: '01/05/1998' },
    deps: {
      probeLogin: async () => ({ outcome: 'CHANGED' }),
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(changedRes.outcome, 'PASSWORD_CHANGED');
  assert.equal(statusUpdates[0].status, 'CHANGED');
  assert.equal(queueUpdates[0].status, 'SKIPPED');
  assert.equal(JSON.parse(queueUpdates[0].resultData).passwordChangedDetected, true);

  // Case 3: Mid-scan QldttxAuthExpiredError -> updates Student to CHANGED
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const expiredRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-3',
    batchId,
    normUsername: 'K23DTCN129',
    forceRescan: false,
    student: { id: 12, maSV: 'K23DTCN129', ngaySinh: '15/08/1999' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok' }),
      scanClassmates: async () => {
        throw new QldttxAuthExpiredError('Session expired');
      },
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });
  assert.equal(expiredRes.outcome, 'PASSWORD_CHANGED');
  assert.equal(statusUpdates[statusUpdates.length - 1].status, 'CHANGED');
  assert.equal(queueUpdates[0].status, 'SKIPPED');

  // Case 4: INVALID_DOB -> no probeLogin call, marks Student INVALID_DOB and item SKIPPED
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  let probeCalledOnInvalidDob = false;
  const invalidDobRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'item-4',
    batchId,
    normUsername: 'K23DTCN130',
    forceRescan: false,
    student: { id: 13, maSV: 'K23DTCN130', ngaySinh: '31/02/2000' },
    deps: {
      probeLogin: async () => {
        probeCalledOnInvalidDob = true;
        return { outcome: 'CHANGED' };
      },
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });
  assert.equal(invalidDobRes.outcome, 'INVALID_DOB');
  assert.equal(probeCalledOnInvalidDob, false);
  assert.equal(statusUpdates[0].status, 'INVALID_DOB');
  assert.equal(queueUpdates[0].status, 'SKIPPED');

  // Case 5: 5 consecutive portal outages -> NEVER marks Student as CHANGED, trips circuit breaker on 5th!
  statusUpdates.length = 0;
  let cancelCalledCount = 0;
  for (let i = 1; i <= MAX_CONSECUTIVE_PORTAL_ERRORS; i++) {
    const errRes = await executeClassmateContactsWithDefaultPassword({
      itemId: `item-err-${i}`,
      batchId,
      normUsername: `K23DTCN20${i}`,
      forceRescan: false,
      student: { id: 20 + i, maSV: `K23DTCN20${i}`, ngaySinh: '10/10/2000' },
      deps: {
        probeLogin: async () => ({
          outcome: 'ERROR',
          isPortalOutage: true,
          errorCode: 'PORTAL_OUTAGE',
          errorMessage: 'Cổng QLDTTX tạm gián đoạn (HTTP 503).',
        }),
        updateStudentStatus: async (u) => {
          statusUpdates.push(u);
        },
        updateQueueItem: async () => {},
        cancelRemainingBatchItems: async () => {
          cancelCalledCount += 1;
        },
      },
    });
    assert.equal(errRes.outcome, 'ERROR');
    assert.equal(errRes.circuitBreakerTripped, i === MAX_CONSECUTIVE_PORTAL_ERRORS);
  }
  assert.equal(statusUpdates.length, 0, 'Transient portal error MUST NEVER overwrite Student status to CHANGED');
  assert.equal(cancelCalledCount, 1, 'Circuit breaker must cancel remaining QUEUED items on 5th consecutive outage');

  clearDefaultPasswordBatchFailureCount(batchId);
});

test('aggregateClassmateContactsSummaryFromRows tracks dual sources and password-changed detections (FR-010)', () => {
  const summary = aggregateClassmateContactsSummaryFromRows([
    // Legacy row without authSource -> defaults to LINKED_QLDTTX
    {
      resultData: JSON.stringify({
        scannedGroupsCount: 3,
        skippedGroupsCount: 1,
        createdStudentsCount: 2,
        phonesFilledCount: 4,
        emailsFilledCount: 2,
      }),
    },
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        scannedGroupsCount: 2,
        skippedGroupsCount: 3,
        createdStudentsCount: 5,
        phonesFilledCount: 6,
        emailsFilledCount: 5,
      }),
    },
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: true,
        scannedGroupsCount: 0,
        skippedGroupsCount: 0,
        createdStudentsCount: 0,
        phonesFilledCount: 0,
        emailsFilledCount: 0,
      }),
    },
  ]);

  assert.equal(summary.scannedGroupsCount, 5);
  assert.equal(summary.skippedGroupsCount, 4);
  assert.equal(summary.createdStudentsCount, 7);
  assert.equal(summary.phonesFilledCount, 10);
  assert.equal(summary.emailsFilledCount, 7);
  assert.equal(summary.linkedAccountsProcessed, 1);
  assert.equal(summary.defaultPwdAccountsProcessed, 2);
  assert.equal(summary.passwordChangedDetectedCount, 1);
});
