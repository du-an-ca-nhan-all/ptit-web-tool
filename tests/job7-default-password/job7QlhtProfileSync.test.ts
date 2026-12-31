import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectFilledProfileFields,
  isConfirmedDefaultPwdProfileAuthRejection,
  syncStudentProfileWithEphemeralSession,
  upsertStudentProfileFromQldttxInfo,
  type StudentProfileSnapshot,
} from '@/src/features/external-portal/server/studentProfileSyncService';
import { executeClassmateContactsSync } from '@/src/features/external-portal/server/global-sync-queue-server-service/classmateContactsLinkedExecutor';
import { executeClassmateContactsWithDefaultPassword } from '@/src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor';
import { aggregateClassmateContactsSummaryFromRows } from '@/src/features/external-portal/server/global-sync-queue-server-service/queueManagement';
import { clearDefaultPasswordBatchFailureCount } from '@/src/features/external-portal/server/defaultPasswordCheckService';
import {
  fetchStudentInfoFromQLDTTX,
  QldttxAuthExpiredError,
  type QldttxStudentProfileInfo,
} from '@/src/features/external-portal/server/qldttxServerService';
import type { ClassmateContactsItemResultData } from '@/src/features/external-portal/server/classmateContactsSyncService';

function makeScanResult(
  authSource: 'LINKED_QLDTTX' | 'DEFAULT_PASSWORD',
  overrides?: Partial<ClassmateContactsItemResultData>
): ClassmateContactsItemResultData {
  return {
    authSource,
    passwordChangedDetected: false,
    forceRescan: false,
    totalSemesters: 2,
    totalCourseGroups: 3,
    scannedGroupsCount: 2,
    skippedGroupsCount: 1,
    emptyGroupsCount: 0,
    failedGroupsCount: 0,
    totalClassmatesSeen: 25,
    createdStudentsCount: 2,
    updatedStudentsCount: 3,
    phonesFilledCount: 4,
    emailsFilledCount: 3,
    groupErrors: [],
    ...overrides,
  };
}

function makeStudentSnapshot(
  maSV: string,
  overrides?: Partial<StudentProfileSnapshot>
): StudentProfileSnapshot {
  return {
    maSV,
    hoTen: 'Nguyễn Văn A',
    maLop: 'D23CQCN01',
    ngaySinh: '15/05/1995',
    gioiTinh: 'Nam',
    soDienThoai: '0912345678',
    soCMND: '001095001234',
    email1: 'a@ptit.edu.vn',
    email2: 'a.personal@gmail.com',
    noiSinh: 'Hà Nội',
    quocTich: 'Việt Nam',
    ...overrides,
  };
}

test('US1: upsertStudentProfileFromQldttxInfo enforces Job 6 8-field overwrite-with-valid-latest merge, placeholder preservation, and auto-create (FR-003, SC-002)', async () => {
  // 1. Existing student: valid incoming overwrites old values; empty/placeholder incoming preserves valid existing values; hoTen/maLop preserved if already set
  let capturedUpdate: any = null;
  const existing = {
    id: 77,
    ...makeStudentSnapshot('K23DTCN100', {
      hoTen: 'Tên Có Sẵn',
      maLop: 'LỚP CŨ',
      soDienThoai: '0900000000',
      email1: 'old@ptit.edu.vn',
      email2: 'keep.me@gmail.com',
      gioiTinh: 'Nam',
      noiSinh: 'Hải Phòng',
      quocTich: 'Việt Nam',
    }),
  };

  const incomingProfile: QldttxStudentProfileInfo = {
    hoTen: 'Tên Mới Từ QLHT',
    maLop: 'LỚP MỚI',
    ngaySinh: '20/06/1996',
    gioiTinh: '0', // normalizes to 'Nữ'
    soDienThoai: '0988777666', // valid -> overwrites '0900000000'
    soCMND: '001096009999', // valid -> overwrites old CMND
    email1: 'new@ptit.edu.vn', // valid -> overwrites 'old@ptit.edu.vn'
    email2: 'N/A', // placeholder -> preserves 'keep.me@gmail.com'
    noiSinh: '   ', // blank -> preserves 'Hải Phòng'
    quocTich: 'null', // placeholder -> preserves 'Việt Nam'
  };

  const updated = await upsertStudentProfileFromQldttxInfo('K23DTCN100', incomingProfile, {
    findExistingStudent: async () => existing,
    createStudent: async () => {
      throw new Error('Should update existing student');
    },
    updateStudent: async (id, data) => {
      assert.equal(id, 77);
      capturedUpdate = data;
      return { maSV: 'K23DTCN100', ...data };
    },
  });

  assert.equal(capturedUpdate.hoTen, 'Tên Có Sẵn');
  assert.equal(capturedUpdate.maLop, 'LỚP CŨ');
  assert.equal(capturedUpdate.ngaySinh, '20/06/1996');
  assert.equal(capturedUpdate.gioiTinh, 'Nữ');
  assert.equal(capturedUpdate.soDienThoai, '0988777666');
  assert.equal(capturedUpdate.soCMND, '001096009999');
  assert.equal(capturedUpdate.email1, 'new@ptit.edu.vn');
  assert.equal(capturedUpdate.email2, 'keep.me@gmail.com');
  assert.equal(capturedUpdate.noiSinh, 'Hải Phòng');
  assert.equal(capturedUpdate.quocTich, 'Việt Nam');
  assert.equal(collectFilledProfileFields(updated).length, 8);

  // 2. Missing student: auto-creates Student record keyed by maSV
  let capturedCreate: any = null;
  const created = await upsertStudentProfileFromQldttxInfo(
    'K23DTCN101',
    {
      hoTen: 'Tân Sinh Viên',
      maLop: 'D23TXCN01',
      ngaySinh: '01/01/2000',
      gioiTinh: '1',
      soDienThoai: '0911223344',
      soCMND: null,
      email1: 'tan@ptit.edu.vn',
      email2: 'undefined',
      noiSinh: 'Đà Nẵng',
      quocTich: 'Việt Nam',
    },
    {
      findExistingStudent: async () => null,
      createStudent: async (data) => {
        capturedCreate = data;
        return data;
      },
      updateStudent: async () => {
        throw new Error('Should create missing student');
      },
    }
  );

  assert.equal(capturedCreate.maSV, 'K23DTCN101');
  assert.equal(capturedCreate.hoTen, 'Tân Sinh Viên');
  assert.equal(capturedCreate.gioiTinh, 'Nam');
  assert.equal(capturedCreate.email2, null);
  assert.equal(collectFilledProfileFields(created).length, 6);
});

test('US1 & US2: syncStudentProfileWithEphemeralSession handles full/empty profiles, classifies auth rejection vs 429/5xx outages, and redacts secrets (FR-005, FR-007, SC-003, SC-004)', async () => {
  // 1. Standard sync
  const synced = await syncStudentProfileWithEphemeralSession({
    username: 'k23dtcn201',
    token: 'Bearer eph_tok_1',
    password: '15051995',
    deps: {
      fetchProfile: async (acc) => {
        assert.equal(acc.username, 'K23DTCN201');
        assert.equal(acc.token, 'Bearer eph_tok_1');
        assert.equal(acc.password, '15051995');
        return {
          profile: {
            hoTen: 'SV 201',
            maLop: 'D23',
            ngaySinh: '15/05/1995',
            gioiTinh: 'Nam',
            soDienThoai: '0912345678',
            soCMND: '001095001111',
            email1: 'sv201@ptit.edu.vn',
            email2: null,
            noiSinh: 'Hà Nội',
            quocTich: 'Việt Nam',
          },
        };
      },
      upsertStudent: async (maSV) => makeStudentSnapshot(maSV, { email2: null }),
    },
  });
  assert.equal(synced.status, 'SYNCED');
  if (synced.status === 'SYNCED') {
    assert.equal(synced.filledFieldsCount, 7);
    assert.ok(!synced.filledFields.includes('Email 2'));
  }

  // 2. Edge case: 0/8 empty profile fields still counts as SYNCED (not error)
  const emptyProfile = await syncStudentProfileWithEphemeralSession({
    username: 'K23DTCN202',
    token: 'Bearer eph_tok_2',
    deps: {
      fetchProfile: async () => ({
        profile: {
          hoTen: null,
          maLop: null,
          ngaySinh: null,
          gioiTinh: null,
          soDienThoai: null,
          soCMND: null,
          email1: null,
          email2: null,
          noiSinh: null,
          quocTich: null,
        },
      }),
      upsertStudent: async (maSV) => ({
        maSV,
        hoTen: null,
        maLop: null,
        ngaySinh: null,
        gioiTinh: null,
        soDienThoai: null,
        soCMND: null,
        email1: null,
        email2: null,
        noiSinh: null,
        quocTich: null,
      }),
    },
  });
  assert.equal(emptyProfile.status, 'SYNCED');
  if (emptyProfile.status === 'SYNCED') {
    assert.equal(emptyProfile.filledFieldsCount, 0);
  }

  // 3. Confirmed auth rejection (QldttxAuthExpiredError or HTTP 400/401)
  const authRej = await syncStudentProfileWithEphemeralSession({
    username: 'K23DTCN203',
    token: 'Bearer expired_tok',
    password: '01021998',
    deps: {
      fetchProfile: async () => {
        throw new QldttxAuthExpiredError('401 Unauthorized');
      },
      upsertStudent: async () => {
        throw new Error('Must not upsert on auth rejection');
      },
    },
  });
  assert.equal(authRej.status, 'AUTH_REJECTED');

  // 4. Transient 503/429/timeout MUST NOT be misclassified as AUTH_REJECTED and MUST redact secrets
  assert.equal(isConfirmedDefaultPwdProfileAuthRejection(new Error('HTTP 503 Bad Gateway')), false);
  assert.equal(isConfirmedDefaultPwdProfileAuthRejection(new Error('HTTP 429 Too Many Requests')), false);
  assert.equal(
    isConfirmedDefaultPwdProfileAuthRejection(new Error('Cổng QLHT phản hồi quá thời gian cho phép (20 giây)')),
    false
  );
  assert.equal(
    isConfirmedDefaultPwdProfileAuthRejection(new QldttxAuthExpiredError('Phiên hết hạn')),
    true
  );

  const transientErr = await syncStudentProfileWithEphemeralSession({
    username: 'K23DTCN204',
    token: 'Bearer secret_bearer_xyz',
    password: '09081997',
    deps: {
      fetchProfile: async () => {
        throw new Error('503 Service Unavailable for 09081997 token Bearer secret_bearer_xyz');
      },
      upsertStudent: async () => {
        throw new Error('Must not upsert on error');
      },
    },
  });
  assert.equal(transientErr.status, 'ERROR');
  if (transientErr.status === 'ERROR') {
    assert.ok(!transientErr.errorMessage.includes('09081997'));
    assert.ok(!transientErr.errorMessage.includes('secret_bearer_xyz'));
  }
});

test('US1 & US2: Linked-account Job 7 executor reuses refreshed token, syncs profile with 0 new groups, and isolates faults (FR-001, FR-002, FR-004, FR-006, FR-007)', async () => {
  const queueUpdates: any[] = [];
  let receivedProfileToken: string | null | undefined = null;

  // Case 1: 0 new groups + token refreshed during TKB scan -> hands fresh token to profile sync -> SUCCESS
  const okRes = await executeClassmateContactsSync({
    itemId: 'linked-1',
    batchId: 'batch-linked',
    normUsername: 'K23DTCN301',
    forceRescan: false,
    extAcc: {
      id: 1,
      token: 'Bearer initial_linked_tok',
      extUsername: 'K23DTCN301',
      extPassword: 'linked_secret_password',
    },
    deps: {
      scanClassmates: async (p) => {
        p.onEphemeralTokenRefreshed?.('Bearer refreshed_linked_tok');
        return makeScanResult('LINKED_QLDTTX', {
          scannedGroupsCount: 0,
          skippedGroupsCount: 3,
          createdStudentsCount: 0,
          phonesFilledCount: 0,
          emailsFilledCount: 0,
        });
      },
      syncProfile: async (p) => {
        receivedProfileToken = p.token;
        return {
          synced: true,
          student: makeStudentSnapshot('K23DTCN301'),
        };
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
    },
  });

  assert.equal(okRes.outcome, 'SCANNED');
  assert.equal(receivedProfileToken, 'Bearer refreshed_linked_tok');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('[TK liên kết]'));
  assert.ok(queueUpdates[0].resultMessage.includes('Hồ sơ QLHT: 8/8 trường'));
  const parsed1 = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsed1.profileSyncStatus, 'SYNCED');
  assert.equal(parsed1.profileSyncFieldsCount, 8);

  // Case 2: TKB OK + Profile fails transiently -> SUCCESS with contacts preserved & sanitized error note
  queueUpdates.length = 0;
  const profileFailRes = await executeClassmateContactsSync({
    itemId: 'linked-2',
    batchId: 'batch-linked',
    normUsername: 'K23DTCN302',
    forceRescan: false,
    extAcc: {
      id: 2,
      token: 'Bearer tok_2',
      extUsername: 'K23DTCN302',
      extPassword: 'secret_pw_2',
    },
    deps: {
      scanClassmates: async () => makeScanResult('LINKED_QLDTTX'),
      syncProfile: async () => {
        throw new Error('HTTP 502 error using secret_pw_2');
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
    },
  });

  assert.equal(profileFailRes.outcome, 'SCANNED');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('bổ sung 4 SĐT & 3 Email'));
  assert.ok(queueUpdates[0].resultMessage.includes('Hồ sơ QLHT: Lỗi đồng bộ'));
  assert.ok(!queueUpdates[0].resultMessage.includes('secret_pw_2'));
  const parsed2 = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsed2.phonesFilledCount, 4);
  assert.equal(parsed2.profileSyncStatus, 'FAILED');

  // Case 3: TKB transient fail + Profile OK -> SUCCESS with partial error note
  queueUpdates.length = 0;
  const tkbFailRes = await executeClassmateContactsSync({
    itemId: 'linked-3',
    batchId: 'batch-linked',
    normUsername: 'K23DTCN303',
    forceRescan: false,
    extAcc: {
      id: 3,
      token: 'Bearer tok_3',
      extUsername: 'K23DTCN303',
      extPassword: 'secret_pw_3',
    },
    deps: {
      scanClassmates: async () => {
        throw new Error('Timeout 504 on TKB');
      },
      syncProfile: async () => ({
        synced: true,
        student: makeStudentSnapshot('K23DTCN303', { email2: null, noiSinh: null }),
      }),
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
    },
  });

  assert.equal(tkbFailRes.outcome, 'SCANNED');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('Lỗi quét TKB'));
  assert.ok(queueUpdates[0].resultMessage.includes('Hồ sơ QLHT: 6/8 trường'));
  const parsed3 = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsed3.profileSyncStatus, 'SYNCED');
  assert.equal(parsed3.profileSyncFieldsCount, 6);
  assert.ok(parsed3.tkbScanError);

  // Case 4: Both TKB and Profile fail transiently -> FAILED
  queueUpdates.length = 0;
  const bothFailRes = await executeClassmateContactsSync({
    itemId: 'linked-4',
    batchId: 'batch-linked',
    normUsername: 'K23DTCN304',
    forceRescan: false,
    extAcc: {
      id: 4,
      token: 'Bearer tok_4',
      extUsername: 'K23DTCN304',
      extPassword: 'secret_pw_4',
    },
    deps: {
      scanClassmates: async () => {
        throw new Error('TKB 503');
      },
      syncProfile: async () => {
        throw new Error('Profile 503');
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
    },
  });

  assert.equal(bothFailRes.outcome, 'ERROR');
  assert.equal(queueUpdates[0].status, 'FAILED');
  assert.equal(JSON.parse(queueUpdates[0].resultData).profileSyncStatus, 'FAILED');

  // Case 5: TKB throws QldttxAuthExpiredError -> skips Profile sync and marks FAILED
  queueUpdates.length = 0;
  let profileCalledOnAuthExpired = false;
  const authExpiredRes = await executeClassmateContactsSync({
    itemId: 'linked-5',
    batchId: 'batch-linked',
    normUsername: 'K23DTCN305',
    forceRescan: false,
    extAcc: {
      id: 5,
      token: 'Bearer tok_5',
      extUsername: 'K23DTCN305',
      extPassword: 'secret_pw_5',
    },
    deps: {
      scanClassmates: async () => {
        throw new QldttxAuthExpiredError('Token expired and password rejected');
      },
      syncProfile: async () => {
        profileCalledOnAuthExpired = true;
        return { synced: true, student: makeStudentSnapshot('K23DTCN305') };
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
    },
  });

  assert.equal(authExpiredRes.outcome, 'ERROR');
  assert.equal(profileCalledOnAuthExpired, false);
  assert.equal(queueUpdates[0].status, 'FAILED');
  assert.equal(JSON.parse(queueUpdates[0].resultData).profileSyncStatus, 'NOT_APPLICABLE');
});

test('US1 & US2: Default-password Job 7 executor runs 3-step ephemeral session with full fault isolation & auth-rejection transitions (FR-001..FR-007, SC-001..SC-004)', async () => {
  const batchId = 'batch-default-pwd-profile';
  clearDefaultPasswordBatchFailureCount(batchId);

  const statusUpdates: any[] = [];
  const queueUpdates: any[] = [];

  // Case 1: Token refreshed during TKB scan is reused for BOTH Grades and Profile; 0 new groups still syncs Profile
  let gradeToken = '';
  let profileToken = '';
  const allOkRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'dp-1',
    batchId,
    normUsername: 'K23DTCN401',
    forceRescan: false,
    student: { id: 401, maSV: 'K23DTCN401', ngaySinh: '15/05/1995' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer init_ephemeral' }),
      scanClassmates: async (p) => {
        p.onEphemeralTokenRefreshed?.('Bearer fresh_ephemeral_401');
        return makeScanResult('DEFAULT_PASSWORD', {
          scannedGroupsCount: 0,
          skippedGroupsCount: 2,
          createdStudentsCount: 0,
          phonesFilledCount: 0,
          emailsFilledCount: 0,
        });
      },
      syncGrades: async (p) => {
        gradeToken = p.token;
        return {
          status: 'SYNCED',
          gpa10: 8.4,
          gpa4: 3.5,
          totalCreditsAccumulated: 40,
          totalPassedCredits: 40,
          totalCreditsRegistered: 40,
          totalSubjects: 13,
          classification: 'Giỏi',
        };
      },
      syncProfile: async (p) => {
        profileToken = p.token;
        return {
          status: 'SYNCED',
          filledFieldsCount: 8,
          filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'CMND', 'Email 1', 'Email 2', 'Nơi sinh', 'Quốc tịch'],
          student: makeStudentSnapshot('K23DTCN401'),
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

  assert.equal(allOkRes.outcome, 'SCANNED');
  assert.equal(gradeToken, 'Bearer fresh_ephemeral_401');
  assert.equal(profileToken, 'Bearer fresh_ephemeral_401');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('Hồ sơ QLHT: 8/8 trường'));
  assert.ok(!queueUpdates[0].resultMessage.includes('15051995'));
  assert.ok(!queueUpdates[0].resultData.includes('fresh_ephemeral_401'));
  const parsed1 = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsed1.profileSyncStatus, 'SYNCED');
  assert.equal(parsed1.profileSyncFieldsCount, 8);

  // Case 2: TKB fail + Grades fail transiently, Profile OK -> SUCCESS, stays USING_DEFAULT
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const onlyProfileOkRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'dp-2',
    batchId,
    normUsername: 'K23DTCN402',
    forceRescan: false,
    student: { id: 402, maSV: 'K23DTCN402', ngaySinh: '16/05/1995' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_402' }),
      scanClassmates: async () => {
        throw new Error('Timeout TKB');
      },
      syncGrades: async () => ({ status: 'ERROR', errorMessage: '502 Grades' }),
      syncProfile: async () => ({
        status: 'SYNCED',
        filledFieldsCount: 7,
        filledFields: ['Ngày sinh', 'Giới tính', 'SĐT', 'CMND', 'Email 1', 'Nơi sinh', 'Quốc tịch'],
        student: makeStudentSnapshot('K23DTCN402', { email2: null }),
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

  assert.equal(onlyProfileOkRes.outcome, 'SCANNED');
  assert.equal(statusUpdates.length, 1);
  assert.equal(statusUpdates[0].status, 'USING_DEFAULT');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  assert.ok(queueUpdates[0].resultMessage.includes('Lỗi quét TKB'));
  assert.ok(queueUpdates[0].resultMessage.includes('Điểm QLDTTX: Lỗi đồng bộ'));
  assert.ok(queueUpdates[0].resultMessage.includes('Hồ sơ QLHT: 7/8 trường'));

  // Case 3: All 3 steps fail transiently -> FAILED, NEVER marked CHANGED
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const allThreeFailRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'dp-3',
    batchId,
    normUsername: 'K23DTCN403',
    forceRescan: false,
    student: { id: 403, maSV: 'K23DTCN403', ngaySinh: '17/05/1995' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_403' }),
      scanClassmates: async () => {
        throw new Error('TKB 503');
      },
      syncGrades: async () => ({ status: 'ERROR', errorMessage: 'Grades 503' }),
      syncProfile: async () => ({ status: 'ERROR', errorMessage: 'Profile 503' }),
      updateStudentStatus: async (u) => {
        statusUpdates.push(u);
      },
      updateQueueItem: async (u) => {
        queueUpdates.push(u);
      },
      cancelRemainingBatchItems: async () => {},
    },
  });

  assert.equal(allThreeFailRes.outcome, 'ERROR');
  assert.equal(statusUpdates.length, 1);
  assert.equal(statusUpdates[0].status, 'USING_DEFAULT', 'Transient errors MUST NOT mark CHANGED');
  assert.equal(queueUpdates[0].status, 'FAILED');
  assert.equal(JSON.parse(queueUpdates[0].resultData).profileSyncStatus, 'FAILED');

  // Case 4: Step C AUTH_REJECTED after Grades succeeded -> student marked CHANGED, queue item stays SUCCESS preserving prior data
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const stepCAuthRejWithPriorRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'dp-4',
    batchId,
    normUsername: 'K23DTCN404',
    forceRescan: false,
    student: { id: 404, maSV: 'K23DTCN404', ngaySinh: '18/05/1995' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_404' }),
      scanClassmates: async () =>
        makeScanResult('DEFAULT_PASSWORD', {
          scannedGroupsCount: 0,
          createdStudentsCount: 0,
          phonesFilledCount: 0,
          emailsFilledCount: 0,
        }),
      syncGrades: async () => ({
        status: 'SYNCED',
        gpa10: 7.8,
        gpa4: 3.1,
        totalCreditsAccumulated: 20,
        totalPassedCredits: 20,
        totalCreditsRegistered: 20,
        totalSubjects: 7,
        classification: 'Khá',
      }),
      syncProfile: async () => ({
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLHT bị từ chối',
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

  assert.equal(stepCAuthRejWithPriorRes.outcome, 'PASSWORD_CHANGED');
  assert.equal(statusUpdates[statusUpdates.length - 1].status, 'CHANGED');
  assert.equal(queueUpdates[0].status, 'SUCCESS');
  const parsed4 = JSON.parse(queueUpdates[0].resultData);
  assert.equal(parsed4.passwordChangedDetected, true);
  assert.equal(parsed4.gradeSyncStatus, 'SYNCED');
  assert.equal(parsed4.profileSyncStatus, 'SKIPPED_AUTH_CHANGED');

  // Case 5: Step C AUTH_REJECTED when no prior contacts collected & grades failed -> student CHANGED, queue item SKIPPED
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  const stepCAuthRejNoPriorRes = await executeClassmateContactsWithDefaultPassword({
    itemId: 'dp-5',
    batchId,
    normUsername: 'K23DTCN405',
    forceRescan: false,
    student: { id: 405, maSV: 'K23DTCN405', ngaySinh: '19/05/1995' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_405' }),
      scanClassmates: async () =>
        makeScanResult('DEFAULT_PASSWORD', {
          scannedGroupsCount: 0,
          createdStudentsCount: 0,
          phonesFilledCount: 0,
          emailsFilledCount: 0,
        }),
      syncGrades: async () => ({ status: 'ERROR', errorMessage: 'Timeout' }),
      syncProfile: async () => ({
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLHT bị từ chối',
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

  assert.equal(stepCAuthRejNoPriorRes.outcome, 'PASSWORD_CHANGED');
  assert.equal(statusUpdates[statusUpdates.length - 1].status, 'CHANGED');
  assert.equal(queueUpdates[0].status, 'SKIPPED');
  assert.equal(JSON.parse(queueUpdates[0].resultData).profileSyncStatus, 'SKIPPED_AUTH_CHANGED');

  // Case 6: Step B AUTH_REJECTED -> skips Step C cleanly
  statusUpdates.length = 0;
  queueUpdates.length = 0;
  let stepCCalledAfterGradeAuthReject = false;
  await executeClassmateContactsWithDefaultPassword({
    itemId: 'dp-6',
    batchId,
    normUsername: 'K23DTCN406',
    forceRescan: false,
    student: { id: 406, maSV: 'K23DTCN406', ngaySinh: '20/05/1995' },
    deps: {
      probeLogin: async () => ({ outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer tok_406' }),
      scanClassmates: async () => makeScanResult('DEFAULT_PASSWORD'),
      syncGrades: async () => ({ status: 'AUTH_REJECTED', errorMessage: '401' }),
      syncProfile: async () => {
        stepCCalledAfterGradeAuthReject = true;
        return {
          status: 'SYNCED',
          filledFieldsCount: 8,
          filledFields: [],
          student: makeStudentSnapshot('K23DTCN406'),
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

  assert.equal(stepCCalledAfterGradeAuthReject, false);
  assert.equal(JSON.parse(queueUpdates[0].resultData).profileSyncStatus, 'SKIPPED_AUTH_CHANGED');

  clearDefaultPasswordBatchFailureCount(batchId);
});

test('US3: aggregateClassmateContactsSummaryFromRows aggregates profilesSyncedCount & profilesFailedCount across both sources and preserves legacy compatibility (FR-009, SC-005, SC-006)', () => {
  const mixedSummary = aggregateClassmateContactsSummaryFromRows([
    {
      resultData: JSON.stringify({
        authSource: 'LINKED_QLDTTX',
        scannedGroupsCount: 2,
        profileSyncStatus: 'SYNCED',
        profileSyncFieldsCount: 8,
      }),
    },
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        scannedGroupsCount: 1,
        gradeSyncStatus: 'SYNCED',
        profileSyncStatus: 'SYNCED',
        profileSyncFieldsCount: 6,
      }),
    },
    {
      resultData: JSON.stringify({
        authSource: 'LINKED_QLDTTX',
        scannedGroupsCount: 1,
        profileSyncStatus: 'FAILED',
        profileSyncError: '502 Bad Gateway',
      }),
    },
    {
      resultData: JSON.stringify({
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: true,
        gradeSyncStatus: 'SKIPPED_AUTH_CHANGED',
        profileSyncStatus: 'SKIPPED_AUTH_CHANGED',
      }),
    },
    // Legacy historical row with no profileSyncStatus field at all
    {
      resultData: JSON.stringify({
        authSource: 'LINKED_QLDTTX',
        scannedGroupsCount: 3,
      }),
    },
  ]);

  assert.equal(mixedSummary.profilesSyncedCount, 2);
  assert.equal(mixedSummary.profilesFailedCount, 1);
  assert.equal(mixedSummary.linkedAccountsProcessed, 3);
  assert.equal(mixedSummary.defaultPwdAccountsProcessed, 2);
  assert.equal(mixedSummary.gradesSyncedCount, 1);

  // Purely historical batch -> defaults safely to 0
  const legacyOnly = aggregateClassmateContactsSummaryFromRows([
    { resultData: JSON.stringify({ scannedGroupsCount: 5, phonesFilledCount: 9 }) },
    { resultData: null },
  ]);
  assert.equal(legacyOnly.profilesSyncedCount, 0);
  assert.equal(legacyOnly.profilesFailedCount, 0);
});

test('Foundational: fetchStudentInfoFromQLDTTX throws QldttxAuthExpiredError on HTTP 401 and JSON soft-401', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // 1. HTTP 401
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ result: false, code: 401, message: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        fetchStudentInfoFromQLDTTX({
          username: 'K23DTCN500',
          token: 'Bearer expired_tok',
        }),
      (err: unknown) => err instanceof QldttxAuthExpiredError
    );

    // 2. JSON soft-401 (HTTP 200 with { result: false, code: 401 })
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ result: false, code: 401, message: 'Token expired' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        fetchStudentInfoFromQLDTTX({
          username: 'K23DTCN500',
          token: 'Bearer soft_expired_tok',
        }),
      (err: unknown) => err instanceof QldttxAuthExpiredError
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
