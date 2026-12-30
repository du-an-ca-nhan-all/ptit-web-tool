import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminStudentsOrderBy,
  buildAdminStudentsWhere,
  hasActiveAdminStudentFilters,
  parseAdminStudentsSearchParams,
} from '@/src/features/admin-students/server/adminStudentsQueryBuilder';
import {
  checkSelfAccountGuard,
  isSameUsername,
} from '@/src/features/admin-students/server/adminAuthGuard';
import {
  createAdminStudentSchema,
  deleteAdminStudentSchema,
  normalizeRoleListToDbString,
  patchAdminStudentSchema,
  syncAdminStudentSchema,
} from '@/src/features/admin-students/schemas/adminStudents.schema';
import { DEFAULT_ADMIN_STUDENTS_FILTERS } from '@/src/features/admin-students/constants/columns';

test('parseAdminStudentsSearchParams parses filters, sort, and pagination safely', () => {
  const params = new URLSearchParams({
    search: '  09123  ',
    classCode: 'D25TXCN11-K',
    status: 'DANG_HOC',
    accountState: 'HAS_ACCOUNT',
    accountActive: 'LOCKED',
    phoneState: 'MISSING',
    qldttxStatus: 'ERROR',
    telegramState: 'ENABLED',
    hasExams: 'YES',
    sortBy: 'lastLogin',
    sortDir: 'desc',
    page: '2',
    limit: '100',
  });

  const parsed = parseAdminStudentsSearchParams(params);
  assert.equal(parsed.filters.search, '09123');
  assert.equal(parsed.filters.classCode, 'D25TXCN11-K');
  assert.equal(parsed.filters.accountActive, 'LOCKED');
  assert.equal(parsed.filters.phoneState, 'MISSING');
  assert.equal(parsed.filters.qldttxStatus, 'ERROR');
  assert.equal(parsed.filters.sortBy, 'lastLogin');
  assert.equal(parsed.filters.sortDir, 'desc');
  assert.equal(parsed.page, 2);
  assert.equal(parsed.limit, 100);
  assert.equal(hasActiveAdminStudentFilters(parsed.filters), true);
  assert.equal(hasActiveAdminStudentFilters(DEFAULT_ADMIN_STUDENTS_FILTERS), false);
});

test('buildAdminStudentsWhere builds multi-dimensional AND conditions accurately', () => {
  const where = buildAdminStudentsWhere(
    {
      ...DEFAULT_ADMIN_STUDENTS_FILTERS,
      search: '001204',
      classCode: 'UNASSIGNED',
      accountState: 'HAS_ACCOUNT',
      accountActive: 'LOCKED',
      phoneState: 'MISSING',
      emailState: 'HAS',
      qldttxStatus: 'ERROR',
      telegramState: 'ENABLED',
      hasExams: 'YES',
      hasGrades: 'YES',
    },
    '20252_TX',
    new Date('2026-12-26T00:00:00.000Z')
  );

  assert.ok(Array.isArray(where.AND));
  assert.equal((where.AND as unknown[]).length, 10);

  // hasGrades=YES/NO must query Student.gradeRecord directly (works for students without User account)
  const yesGradesWhere = buildAdminStudentsWhere(
    { ...DEFAULT_ADMIN_STUDENTS_FILTERS, hasGrades: 'YES' },
    '20252_TX'
  );
  assert.deepEqual(yesGradesWhere, {
    AND: [
      {
        OR: [
          { gradeRecord: { isNot: null } },
          { user: { is: { slinkGradeRecord: { isNot: null } } } },
        ],
      },
    ],
  });

  const noGradesWhere = buildAdminStudentsWhere(
    { ...DEFAULT_ADMIN_STUDENTS_FILTERS, hasGrades: 'NO' },
    '20252_TX'
  );
  assert.deepEqual(noGradesWhere, {
    AND: [
      {
        AND: [
          { gradeRecord: { is: null } },
          {
            OR: [
              { user: { is: null } },
              { user: { is: { slinkGradeRecord: { is: null } } } },
            ],
          },
        ],
      },
    ],
  });

  const emptyWhere = buildAdminStudentsWhere(DEFAULT_ADMIN_STUDENTS_FILTERS, '20252_TX');
  assert.deepEqual(emptyWhere, {});
});

test('buildAdminStudentsOrderBy maps all supported sort keys', () => {
  assert.deepEqual(buildAdminStudentsOrderBy('maSV', 'desc'), [{ maSV: 'desc' }]);
  assert.deepEqual(buildAdminStudentsOrderBy('lastLogin', 'desc'), [
    { user: { lastLogin: { sort: 'desc', nulls: 'last' } } },
    { maSV: 'asc' },
  ]);
  const gpaOrder = buildAdminStudentsOrderBy('gpa', 'desc');
  assert.deepEqual(gpaOrder, [
    { gradeRecord: { gpa4: { sort: 'desc', nulls: 'last' } } },
    { user: { slinkGradeRecord: { gpa4: { sort: 'desc', nulls: 'last' } } } },
    { maSV: 'asc' },
  ]);
});

test('checkSelfAccountGuard blocks self-lock, self-demote admin, and self-delete', () => {
  assert.equal(isSameUsername('admin', ' ADMIN '), true);

  const lockSelf = checkSelfAccountGuard({
    actorUsername: 'ADMIN01',
    targetUsername: 'admin01',
    action: 'LOCK',
  });
  assert.equal(lockSelf.allowed, false);

  const deleteSelf = checkSelfAccountGuard({
    actorUsername: 'ADMIN01',
    targetUsername: 'ADMIN01',
    action: 'DELETE',
  });
  assert.equal(deleteSelf.allowed, false);

  const demoteSelf = checkSelfAccountGuard({
    actorUsername: 'ADMIN01',
    targetUsername: 'ADMIN01',
    action: 'UPDATE_ROLE',
    nextRoles: ['sinh_vien', 'lop_truong'],
  });
  assert.equal(demoteSelf.allowed, false);

  const keepSelfAdmin = checkSelfAccountGuard({
    actorUsername: 'ADMIN01',
    targetUsername: 'ADMIN01',
    action: 'UPDATE_ROLE',
    nextRoles: ['sinh_vien', 'lop_truong', 'admin'],
  });
  assert.equal(keepSelfAdmin.allowed, true);

  const lockOther = checkSelfAccountGuard({
    actorUsername: 'ADMIN01',
    targetUsername: 'B25TXCN001',
    action: 'LOCK',
  });
  assert.equal(lockOther.allowed, true);
});

test('schemas validate student creation, roles normalization, deletion confirm, and sync targets', () => {
  assert.equal(normalizeRoleListToDbString(['sinh_vien']), 'sinh_vien');
  assert.equal(normalizeRoleListToDbString(['sinh_vien', 'lop_truong']), 'lop_truong');
  assert.equal(normalizeRoleListToDbString(['admin']), 'admin');
  assert.equal(normalizeRoleListToDbString(['admin', 'lop_truong']), 'admin,lop_truong');

  const validCreate = createAdminStudentSchema.safeParse({
    maSV: ' b25txcn999 ',
    hoTen: 'Lê Văn Test',
    soDienThoai: '0912345678',
    email1: 'test@ptit.edu.vn',
    soCMND: 'null',
  });
  assert.equal(validCreate.success, true);
  if (validCreate.success) {
    assert.equal(validCreate.data.maSV, 'B25TXCN999');
    assert.equal(validCreate.data.soCMND, null);
  }

  const invalidPhone = createAdminStudentSchema.safeParse({
    maSV: 'B25TXCN999',
    soDienThoai: '123',
  });
  assert.equal(invalidPhone.success, false);

  const validPatch = patchAdminStudentSchema.safeParse({
    mode: 'ACCOUNT',
    action: 'UPDATE_ROLE',
    roles: ['sinh_vien', 'lop_truong'],
  });
  assert.equal(validPatch.success, true);

  const validDelete = deleteAdminStudentSchema.safeParse({ confirmMaSV: ' b25txcn001 ' });
  assert.equal(validDelete.success, true);
  if (validDelete.success) {
    assert.equal(validDelete.data.confirmMaSV, 'B25TXCN001');
  }

  const emptySync = syncAdminStudentSchema.safeParse({ targets: [] });
  assert.equal(emptySync.success, false);
});
