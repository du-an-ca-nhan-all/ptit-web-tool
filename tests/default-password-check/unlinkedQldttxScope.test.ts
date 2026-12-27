import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildValidLinkedQldttxUsernameSet,
  filterDefaultPasswordBatchCandidates,
  hasValidQldttxCredentials,
  hasValidQldttxLinkForAccounts,
  isQldttxPortalAccount,
  isValidQldttxAccountLink,
} from '@/src/features/external-portal/utils/qldttxLinkEligibility';
import { checkDefaultPasswordForStudent } from '@/src/features/external-portal/server/defaultPasswordCheckService';
import { aggregateDefaultPasswordSummaryFromRows } from '@/src/features/external-portal/server/global-sync-queue-server-service/queueManagement';
import { mapRawStudentToAdminRow } from '@/src/features/admin-students/server/adminStudentsReadService';
import { GLOBAL_JOB_DEFINITIONS } from '@/src/features/external-portal/types/globalSyncQueue.types';
import { prisma } from '@/src/lib/prisma';

test('isValidQldttxAccountLink identifies valid QLDTTX links and excludes empty credentials & non-QLDTTX portals (FR-002, FR-003)', () => {
  assert.equal(
    isQldttxPortalAccount({ systemKey: 'QLDTTX_PTTC1', systemUrl: '' }),
    true
  );
  assert.equal(
    isQldttxPortalAccount({ systemKey: 'OTHER', systemUrl: 'https://qldttx.pttc1.edu.vn/' }),
    true
  );
  assert.equal(
    isQldttxPortalAccount({ systemKey: 'LMS_PTTC1', systemUrl: 'https://lms.pttc1.edu.vn/' }),
    false
  );
  assert.equal(
    isQldttxPortalAccount({ systemKey: 'SLINK_PTIT', systemUrl: 'https://slink.ptit.edu.vn/' }),
    false
  );

  // Valid credentials: password OR token OR refreshToken
  assert.equal(hasValidQldttxCredentials({ extPassword: 'secret', token: null, refreshToken: null }), true);
  assert.equal(hasValidQldttxCredentials({ extPassword: '', token: 'Bearer abc', refreshToken: null }), true);
  assert.equal(hasValidQldttxCredentials({ extPassword: '', token: null, refreshToken: 'ref123' }), true);

  // Empty / whitespace credentials are NOT valid links
  assert.equal(hasValidQldttxCredentials({ extPassword: '', token: null, refreshToken: null }), false);
  assert.equal(hasValidQldttxCredentials({ extPassword: '   ', token: '  ', refreshToken: '' }), false);

  // Combined checks
  assert.equal(
    isValidQldttxAccountLink({ systemKey: 'QLDTTX_PTTC1', extPassword: 'pw' }),
    true
  );
  assert.equal(
    isValidQldttxAccountLink({ systemKey: 'QLDTTX_PTTC1', extPassword: '   ', token: null, refreshToken: null }),
    false
  );
  assert.equal(
    isValidQldttxAccountLink({ systemKey: 'LMS_PTTC1', extPassword: 'pw' }),
    false
  );

  const linkedSet = buildValidLinkedQldttxUsernameSet([
    { username: 'k23dtcn001', systemKey: 'QLDTTX_PTTC1', extPassword: 'pw1' },
    { username: 'K23DTCN002', systemKey: 'QLDTTX_PTTC1', extPassword: '', token: '   ', refreshToken: null }, // empty -> NOT linked
    { username: 'K23DTCN003', systemKey: 'LMS_PTTC1', extPassword: 'pw3' }, // LMS only -> NOT linked
    { username: 'K23DTCN004', systemKey: 'SLINK_PTIT', refreshToken: 'ref4' }, // S-Link only -> NOT linked
    { username: 'K23DTCN005', systemKey: 'QLDTTX_PTTC1', token: 'tok5' },
  ]);

  assert.deepEqual(Array.from(linkedSet).sort(), ['K23DTCN001', 'K23DTCN005']);
  assert.equal(
    hasValidQldttxLinkForAccounts([
      { systemKey: 'LMS_PTTC1', extPassword: 'pw' },
      { systemKey: 'QLDTTX_PTTC1', extPassword: '' },
    ]),
    false
  );
});

test('filterDefaultPasswordBatchCandidates includes has-User unlinked students and excludes ONLY valid linked QLDTTX students (FR-001..FR-006)', () => {
  const students = [
    // 1. No User, unlinked, valid DOB -> ELIGIBLE
    { id: 1, maSV: 'K23DTCN001', hoTen: 'SV Chưa User', ngaySinh: '01/02/1995', qldttxDefaultPwdStatus: 'UNCHECKED' },
    // 2. Has User (no QLDTTX link), valid DOB -> ELIGIBLE!
    { id: 2, maSV: 'K23DTCN002', hoTen: 'SV Có User Chưa LK', ngaySinh: '31/12/1992', qldttxDefaultPwdStatus: 'UNCHECKED' },
    // 3. Linked QLDTTX valid (even with prior USING_DEFAULT) -> EXCLUDED!
    { id: 3, maSV: 'K23DTCN003', hoTen: 'SV Đã LK QLDTTX', ngaySinh: '15/08/1998', qldttxDefaultPwdStatus: 'USING_DEFAULT' },
    // 4. Unlinked, missing DOB -> INVALID_DOB update (not queued)
    { id: 4, maSV: 'K23DTCN004', hoTen: 'SV Thiếu NS', ngaySinh: null, qldttxDefaultPwdStatus: 'UNCHECKED' },
    // 5. Unlinked, valid DOB, CHANGED -> skipped when forceRescan=false, included when forceRescan=true
    { id: 5, maSV: 'K23DTCN005', hoTen: 'SV Đã Đổi MK', ngaySinh: '20/11/1999', qldttxDefaultPwdStatus: 'CHANGED' },
    // 6. Linked QLDTTX valid with missing DOB -> still EXCLUDED (never marked INVALID_DOB)
    { id: 6, maSV: 'K23DTCN006', hoTen: 'SV Đã LK Thiếu NS', ngaySinh: null, qldttxDefaultPwdStatus: 'UNCHECKED' },
  ];

  const linkedSet = new Set(['K23DTCN003', 'K23DTCN006']);

  // Normal mode (forceRescan = false)
  const normalRes = filterDefaultPasswordBatchCandidates({
    students,
    linkedQldttxUsernames: linkedSet,
    forceRescan: false,
  });
  assert.deepEqual(
    normalRes.eligibleStudents.map((s) => s.maSV),
    ['K23DTCN001', 'K23DTCN002']
  );
  assert.deepEqual(
    normalRes.invalidDobUpdates.map((u) => u.id),
    [4]
  );
  assert.equal(normalRes.skippedLinkedQldttxCount, 2);
  assert.equal(normalRes.skippedChangedCount, 1);

  // Force rescan mode (forceRescan = true) still excludes linked QLDTTX!
  const forceRes = filterDefaultPasswordBatchCandidates({
    students,
    linkedQldttxUsernames: linkedSet,
    forceRescan: true,
  });
  assert.deepEqual(
    forceRes.eligibleStudents.map((s) => s.maSV),
    ['K23DTCN001', 'K23DTCN002', 'K23DTCN005']
  );
  assert.equal(forceRes.skippedLinkedQldttxCount, 2);
  assert.equal(forceRes.skippedChangedCount, 0);
});

test('checkDefaultPasswordForStudent allows has-User unlinked student and skips linked QLDTTX without mutating prior status (FR-003, FR-004, Q2)', async () => {
  const originalFindUnique = prisma.student.findUnique;
  const originalUpdate = prisma.student.update;

  let updateCalls: any[] = [];
  let probeCalledWith: any[] = [];

  (prisma.student as any).update = async (args: any) => {
    updateCalls.push(args);
    return args;
  };

  try {
    // Case 1: Student has a User account + LMS link only (NO QLDTTX link) -> MUST proceed to probe!
    (prisma.student as any).findUnique = async () => ({
      id: 101,
      maSV: 'K23DTCN127',
      ngaySinh: '31/12/1992',
      soDienThoai: '0912345678',
      email1: 'a@b.vn',
      email2: 'c@d.vn',
      soCMND: '001092001234',
      noiSinh: 'Hà Nội',
      quocTich: 'Việt Nam',
      user: {
        id: 55,
        externalAccounts: [
          { systemKey: 'LMS_PTTC1', systemUrl: 'https://lms.pttc1.edu.vn', extPassword: 'lmspw', token: null, refreshToken: null },
          { systemKey: 'QLDTTX_PTTC1', systemUrl: 'https://qldttx.pttc1.edu.vn', extPassword: '  ', token: null, refreshToken: null }, // empty stub!
        ],
      },
    });

    const outcomeUnlinked = await checkDefaultPasswordForStudent('k23dtcn127', {
      probeFn: async (p) => {
        probeCalledWith.push(p);
        return { outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer temp_tok' };
      },
    });

    assert.equal(outcomeUnlinked.status, 'USING_DEFAULT');
    assert.equal(probeCalledWith.length, 1);
    assert.equal(probeCalledWith[0].username, 'K23DTCN127');
    assert.equal(probeCalledWith[0].password, '31121992');
    assert.equal(updateCalls.length, 1);
    assert.equal(updateCalls[0].data.qldttxDefaultPwdStatus, 'USING_DEFAULT');

    // Case 2: Student has a valid QLDTTX link -> MUST return SKIPPED_LINKED_QLDTTX, NEVER probe, NEVER mutate status!
    updateCalls = [];
    probeCalledWith = [];
    (prisma.student as any).findUnique = async () => ({
      id: 102,
      maSV: 'K23DTCN200',
      ngaySinh: '01/01/1999',
      soDienThoai: null,
      email1: null,
      email2: null,
      soCMND: null,
      noiSinh: null,
      quocTich: null,
      user: {
        id: 56,
        externalAccounts: [
          { systemKey: 'QLDTTX_PTTC1', systemUrl: 'https://qldttx.pttc1.edu.vn', extPassword: 'real_password', token: null, refreshToken: null },
        ],
      },
    });

    const outcomeLinked = await checkDefaultPasswordForStudent('K23DTCN200', {
      probeFn: async (p) => {
        probeCalledWith.push(p);
        return { outcome: 'USING_DEFAULT', ephemeralToken: 'Bearer should_never_run' };
      },
    });

    assert.equal(outcomeLinked.status, 'SKIPPED_LINKED_QLDTTX');
    assert.equal(probeCalledWith.length, 0);
    assert.equal(updateCalls.length, 0);
  } finally {
    (prisma.student as any).findUnique = originalFindUnique;
    (prisma.student as any).update = originalUpdate;
  }
});

test('mapRawStudentToAdminRow computes isQldttxLinked accurately without exposing secrets and summary handles both skip codes', () => {
  const secretPwd = 'TOP_SECRET_QLDTTX_PWD_999';
  const secretToken = 'Bearer SUPER_SECRET_TOKEN_999';

  const rowWithLinkedQldttx = mapRawStudentToAdminRow(
    {
      id: 1,
      maSV: 'K23DTCN301',
      hoTen: 'Nguyễn A',
      ngaySinh: '10/10/1999',
      trangThai: 'DANG_HOC',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      qldttxDefaultPwdStatus: 'UNCHECKED',
      examRecords: [],
      user: {
        id: 10,
        role: 'sinh_vien',
        isActive: true,
        passwordHash: 'hashed',
        lastLogin: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        externalAccounts: [
          {
            systemKey: 'QLDTTX_PTTC1',
            systemUrl: 'https://qldttx.pttc1.edu.vn/',
            extUsername: 'K23DTCN301',
            extPassword: secretPwd,
            token: secretToken,
            refreshToken: null,
            status: 'CONNECTED',
            lastSyncAt: null,
            syncMessage: null,
          },
        ],
      },
    },
    new Map()
  );

  assert.equal(rowWithLinkedQldttx.defaultPasswordCheck.isQldttxLinked, true);
  const serialized = JSON.stringify(rowWithLinkedQldttx);
  assert.ok(!serialized.includes(secretPwd), 'Mapped AdminStudentRow must NEVER expose extPassword');
  assert.ok(!serialized.includes(secretToken), 'Mapped AdminStudentRow must NEVER expose token');

  const rowWithUserUnlinked = mapRawStudentToAdminRow(
    {
      id: 2,
      maSV: 'K23DTCN302',
      hoTen: 'Trần B',
      ngaySinh: '11/11/1999',
      trangThai: 'DANG_HOC',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      qldttxDefaultPwdStatus: 'UNCHECKED',
      examRecords: [],
      user: {
        id: 11,
        role: 'sinh_vien',
        isActive: true,
        passwordHash: 'hashed',
        lastLogin: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        externalAccounts: [
          {
            systemKey: 'LMS_PTTC1',
            systemUrl: 'https://lms.pttc1.edu.vn/',
            extUsername: 'K23DTCN302',
            extPassword: 'lmspw',
            token: null,
            refreshToken: null,
            status: 'CONNECTED',
            lastSyncAt: null,
            syncMessage: null,
          },
        ],
      },
    },
    new Map()
  );
  assert.equal(rowWithUserUnlinked.account.exists, true);
  assert.equal(rowWithUserUnlinked.defaultPasswordCheck.isQldttxLinked, false);

  // Batch summary backward compatibility: handles both SKIPPED_LINKED_QLDTTX and legacy SKIPPED_HAS_ACCOUNT
  const summary = aggregateDefaultPasswordSummaryFromRows([
    { status: 'SKIPPED', resultData: JSON.stringify({ status: 'SKIPPED_LINKED_QLDTTX' }) },
    { status: 'SKIPPED', resultData: JSON.stringify({ status: 'SKIPPED_HAS_ACCOUNT' }) },
    { status: 'SUCCESS', resultData: JSON.stringify({ status: 'USING_DEFAULT', profileEnriched: true }) },
  ]);
  assert.equal(summary.skippedCount, 2);
  assert.equal(summary.usingDefaultCount, 1);

  // Job 8 description reflects unlinked QLDTTX scope (US3)
  assert.match(GLOBAL_JOB_DEFINITIONS.CHECK_DEFAULT_PASSWORD.description, /chưa liên kết cổng QLDTTX/);
});
