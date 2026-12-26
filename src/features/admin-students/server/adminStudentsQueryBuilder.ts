import type { Prisma } from '@prisma/client';
import { DEFAULT_ADMIN_STUDENTS_FILTERS } from '../constants/columns';
import type {
  AdminStudentsFilterState,
  AdminStudentsSortBy,
  DefaultPasswordCheckStatus,
  SortDirection,
} from '../types/adminStudents.types';

const PLACEHOLDER_STRINGS = ['', 'null', 'NULL', 'undefined', 'N/A', 'n/a'];
const VALID_DEFAULT_PWD_STATUSES = new Set<string>([
  'UNCHECKED',
  'USING_DEFAULT',
  'CHANGED',
  'INVALID_DOB',
  'ERROR',
]);

export interface ParsedAdminStudentsQuery {
  filters: AdminStudentsFilterState;
  page: number;
  limit: number;
  batchCode: string;
  includeFilteredStats: boolean;
}

function getParam(
  searchParams: URLSearchParams,
  key: string,
  fallback: string
): string {
  const value = searchParams.get(key);
  return value ? value.trim() : fallback;
}

export function parseAdminStudentsSearchParams(
  searchParams: URLSearchParams
): ParsedAdminStudentsQuery {
  const rawSortBy = getParam(searchParams, 'sortBy', DEFAULT_ADMIN_STUDENTS_FILTERS.sortBy);
  const validSortBy: AdminStudentsSortBy[] = [
    'maSV',
    'ten',
    'maLop',
    'lastLogin',
    'gpa',
    'createdAt',
  ];
  const sortBy: AdminStudentsSortBy = validSortBy.includes(rawSortBy as AdminStudentsSortBy)
    ? (rawSortBy as AdminStudentsSortBy)
    : 'maLop';

  const rawSortDir = getParam(searchParams, 'sortDir', 'asc').toLowerCase();
  const sortDir: SortDirection = rawSortDir === 'desc' ? 'desc' : 'asc';

  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(200, Math.max(10, parseInt(searchParams.get('limit') || '50', 10) || 50));

  const rawDefaultPwd = getParam(searchParams, 'defaultPwdStatus', 'ALL');
  const defaultPwdStatus: 'ALL' | DefaultPasswordCheckStatus = VALID_DEFAULT_PWD_STATUSES.has(
    rawDefaultPwd
  )
    ? (rawDefaultPwd as DefaultPasswordCheckStatus)
    : 'ALL';

  const filters: AdminStudentsFilterState = {
    search: (searchParams.get('search') || searchParams.get('q') || '').trim(),
    classCode: getParam(searchParams, 'classCode', 'ALL'),
    status: getParam(searchParams, 'status', 'ALL'),
    gender: getParam(searchParams, 'gender', 'ALL'),
    accountState: getParam(searchParams, 'accountState', 'ALL') as AdminStudentsFilterState['accountState'],
    accountActive: getParam(searchParams, 'accountActive', 'ALL') as AdminStudentsFilterState['accountActive'],
    passwordState: getParam(searchParams, 'passwordState', 'ALL') as AdminStudentsFilterState['passwordState'],
    role: getParam(searchParams, 'role', 'ALL') as AdminStudentsFilterState['role'],
    loginRecency: getParam(searchParams, 'loginRecency', 'ALL') as AdminStudentsFilterState['loginRecency'],
    phoneState: getParam(searchParams, 'phoneState', 'ALL') as AdminStudentsFilterState['phoneState'],
    emailState: getParam(searchParams, 'emailState', 'ALL') as AdminStudentsFilterState['emailState'],
    cccdState: getParam(searchParams, 'cccdState', 'ALL') as AdminStudentsFilterState['cccdState'],
    qldttxStatus: getParam(searchParams, 'qldttxStatus', 'ALL') as AdminStudentsFilterState['qldttxStatus'],
    slinkStatus: getParam(searchParams, 'slinkStatus', 'ALL') as AdminStudentsFilterState['slinkStatus'],
    lmsStatus: getParam(searchParams, 'lmsStatus', 'ALL') as AdminStudentsFilterState['lmsStatus'],
    telegramState: getParam(searchParams, 'telegramState', 'ALL') as AdminStudentsFilterState['telegramState'],
    defaultPwdStatus,
    hasExams: getParam(searchParams, 'hasExams', 'ALL') as AdminStudentsFilterState['hasExams'],
    hasGrades: getParam(searchParams, 'hasGrades', 'ALL') as AdminStudentsFilterState['hasGrades'],
    sortBy,
    sortDir,
  };

  return {
    filters,
    page,
    limit,
    batchCode: (searchParams.get('batchCode') || '').trim(),
    includeFilteredStats: searchParams.get('includeFilteredStats') !== 'false',
  };
}

export function hasActiveAdminStudentFilters(filters: AdminStudentsFilterState): boolean {
  return Boolean(
    filters.search ||
      filters.classCode !== 'ALL' ||
      filters.status !== 'ALL' ||
      filters.gender !== 'ALL' ||
      filters.accountState !== 'ALL' ||
      filters.accountActive !== 'ALL' ||
      filters.passwordState !== 'ALL' ||
      filters.role !== 'ALL' ||
      filters.loginRecency !== 'ALL' ||
      filters.phoneState !== 'ALL' ||
      filters.emailState !== 'ALL' ||
      filters.cccdState !== 'ALL' ||
      filters.qldttxStatus !== 'ALL' ||
      filters.slinkStatus !== 'ALL' ||
      filters.lmsStatus !== 'ALL' ||
      filters.telegramState !== 'ALL' ||
      filters.defaultPwdStatus !== 'ALL' ||
      filters.hasExams !== 'ALL' ||
      filters.hasGrades !== 'ALL'
  );
}

function buildNonEmptyFieldCondition(field: 'soDienThoai' | 'soCMND' | 'email1' | 'email2'): Prisma.StudentWhereInput {
  return {
    AND: [
      { [field]: { not: null } },
      { NOT: { [field]: { in: PLACEHOLDER_STRINGS } } },
    ],
  };
}

function buildMissingFieldCondition(field: 'soDienThoai' | 'soCMND' | 'email1' | 'email2'): Prisma.StudentWhereInput {
  return {
    OR: [{ [field]: null }, { [field]: { in: PLACEHOLDER_STRINGS } }],
  };
}

function buildPortalSystemMatcher(portal: 'qldttx' | 'slink' | 'lms'): Prisma.ExternalAccountWhereInput {
  if (portal === 'qldttx') {
    return {
      OR: [
        { systemKey: 'QLDTTX_PTTC1' },
        { systemUrl: { contains: 'qldttx.pttc1.edu.vn', mode: 'insensitive' } },
      ],
    };
  }
  if (portal === 'slink') {
    return {
      OR: [
        { systemKey: 'SLINK_PTIT' },
        { systemUrl: { contains: 'slink.ptit.edu.vn', mode: 'insensitive' } },
      ],
    };
  }
  return {
    OR: [
      { systemKey: 'LMS_PTTC1' },
      { systemUrl: { contains: 'lms.pttc1.edu.vn', mode: 'insensitive' } },
    ],
  };
}

function buildPortalFilterCondition(
  portal: 'qldttx' | 'slink' | 'lms',
  status: 'ALL' | 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE'
): Prisma.StudentWhereInput | null {
  if (status === 'ALL') return null;
  const matcher = buildPortalSystemMatcher(portal);

  if (status === 'NONE') {
    return {
      OR: [
        { user: { is: null } },
        { user: { is: { externalAccounts: { none: matcher } } } },
      ],
    };
  }

  return {
    user: {
      is: {
        externalAccounts: {
          some: {
            AND: [matcher, { status }],
          },
        },
      },
    },
  };
}

export function buildAdminStudentsWhere(
  filters: AdminStudentsFilterState,
  activeBatchCode: string | null,
  now: Date = new Date()
): Prisma.StudentWhereInput {
  const andConditions: Prisma.StudentWhereInput[] = [];

  if (filters.search) {
    const q = filters.search;
    andConditions.push({
      OR: [
        { maSV: { contains: q, mode: 'insensitive' } },
        { hoLot: { contains: q, mode: 'insensitive' } },
        { ten: { contains: q, mode: 'insensitive' } },
        { hoTen: { contains: q, mode: 'insensitive' } },
        { soDienThoai: { contains: q, mode: 'insensitive' } },
        { email1: { contains: q, mode: 'insensitive' } },
        { email2: { contains: q, mode: 'insensitive' } },
        { soCMND: { contains: q, mode: 'insensitive' } },
        { maLop: { contains: q, mode: 'insensitive' } },
        { ghiChu: { contains: q, mode: 'insensitive' } },
      ],
    });
  }

  if (filters.classCode === 'UNASSIGNED') {
    andConditions.push({ OR: [{ maLop: null }, { maLop: '' }] });
  } else if (filters.classCode && filters.classCode !== 'ALL') {
    andConditions.push({ maLop: filters.classCode });
  }

  if (filters.status && filters.status !== 'ALL') {
    andConditions.push({ trangThai: filters.status });
  }

  if (filters.gender === 'UNKNOWN') {
    andConditions.push({
      OR: [
        { gioiTinh: null },
        { gioiTinh: '' },
        { NOT: { gioiTinh: { in: ['Nam', 'Nữ'] } } },
      ],
    });
  } else if (filters.gender && filters.gender !== 'ALL') {
    andConditions.push({ gioiTinh: filters.gender });
  }

  if (filters.accountState === 'HAS_ACCOUNT') {
    andConditions.push({ user: { isNot: null } });
  } else if (filters.accountState === 'NO_ACCOUNT') {
    andConditions.push({ user: { is: null } });
  }

  if (filters.accountActive === 'ACTIVE') {
    andConditions.push({ user: { is: { isActive: true } } });
  } else if (filters.accountActive === 'LOCKED') {
    andConditions.push({ user: { is: { isActive: false } } });
  }

  if (filters.passwordState === 'HAS_PASSWORD') {
    andConditions.push({
      user: { is: { NOT: { passwordHash: '' } } },
    });
  } else if (filters.passwordState === 'NO_PASSWORD') {
    andConditions.push({
      OR: [
        { user: { is: null } },
        { user: { is: { passwordHash: '' } } },
      ],
    });
  }

  if (filters.role === 'admin') {
    andConditions.push({
      user: { is: { role: { contains: 'admin', mode: 'insensitive' } } },
    });
  } else if (filters.role === 'lop_truong') {
    andConditions.push({
      user: { is: { role: { contains: 'lop_truong', mode: 'insensitive' } } },
    });
  } else if (filters.role === 'sinh_vien_only') {
    andConditions.push({
      user: {
        is: {
          AND: [
            { NOT: { role: { contains: 'admin', mode: 'insensitive' } } },
            { NOT: { role: { contains: 'lop_truong', mode: 'insensitive' } } },
          ],
        },
      },
    });
  }

  if (filters.loginRecency === 'LOGGED_IN') {
    andConditions.push({ user: { is: { lastLogin: { not: null } } } });
  } else if (filters.loginRecency === 'NEVER') {
    andConditions.push({
      OR: [
        { user: { is: null } },
        { user: { is: { lastLogin: null } } },
      ],
    });
  } else if (filters.loginRecency === 'LAST_7D') {
    const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    andConditions.push({ user: { is: { lastLogin: { gte: cutoff } } } });
  } else if (filters.loginRecency === 'LAST_30D') {
    const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    andConditions.push({ user: { is: { lastLogin: { gte: cutoff } } } });
  }

  if (filters.phoneState === 'HAS') {
    andConditions.push(buildNonEmptyFieldCondition('soDienThoai'));
  } else if (filters.phoneState === 'MISSING') {
    andConditions.push(buildMissingFieldCondition('soDienThoai'));
  }

  if (filters.emailState === 'HAS') {
    andConditions.push({
      OR: [buildNonEmptyFieldCondition('email1'), buildNonEmptyFieldCondition('email2')],
    });
  } else if (filters.emailState === 'MISSING') {
    andConditions.push({
      AND: [buildMissingFieldCondition('email1'), buildMissingFieldCondition('email2')],
    });
  }

  if (filters.cccdState === 'HAS') {
    andConditions.push(buildNonEmptyFieldCondition('soCMND'));
  } else if (filters.cccdState === 'MISSING') {
    andConditions.push(buildMissingFieldCondition('soCMND'));
  }

  const qldttxCond = buildPortalFilterCondition('qldttx', filters.qldttxStatus);
  if (qldttxCond) andConditions.push(qldttxCond);

  const slinkCond = buildPortalFilterCondition('slink', filters.slinkStatus);
  if (slinkCond) andConditions.push(slinkCond);

  const lmsCond = buildPortalFilterCondition('lms', filters.lmsStatus);
  if (lmsCond) andConditions.push(lmsCond);

  if (filters.telegramState === 'ENABLED') {
    andConditions.push({
      user: { is: { telegramConfig: { is: { isEnabled: true } } } },
    });
  } else if (filters.telegramState === 'DISABLED') {
    andConditions.push({
      user: { is: { telegramConfig: { is: { isEnabled: false } } } },
    });
  } else if (filters.telegramState === 'NONE') {
    andConditions.push({
      OR: [
        { user: { is: null } },
        { user: { is: { telegramConfig: { is: null } } } },
      ],
    });
  }

  if (filters.defaultPwdStatus && filters.defaultPwdStatus !== 'ALL') {
    andConditions.push({
      qldttxDefaultPwdStatus: filters.defaultPwdStatus,
    });
  }

  if (filters.hasExams === 'YES') {
    if (activeBatchCode) {
      andConditions.push({ examRecords: { some: { batchCode: activeBatchCode } } });
    } else {
      andConditions.push({ id: -1 });
    }
  } else if (filters.hasExams === 'NO') {
    if (activeBatchCode) {
      andConditions.push({ examRecords: { none: { batchCode: activeBatchCode } } });
    }
  }

  if (filters.hasGrades === 'YES') {
    andConditions.push({
      user: {
        is: {
          OR: [
            { gradeRecord: { isNot: null } },
            { slinkGradeRecord: { isNot: null } },
          ],
        },
      },
    });
  } else if (filters.hasGrades === 'NO') {
    andConditions.push({
      OR: [
        { user: { is: null } },
        {
          user: {
            is: {
              AND: [
                { gradeRecord: { is: null } },
                { slinkGradeRecord: { is: null } },
              ],
            },
          },
        },
      ],
    });
  }

  if (andConditions.length === 0) return {};
  return { AND: andConditions };
}

export function buildAdminStudentsOrderBy(
  sortBy: AdminStudentsSortBy,
  sortDir: SortDirection
): Prisma.StudentOrderByWithRelationInput[] {
  switch (sortBy) {
    case 'maSV':
      return [{ maSV: sortDir }];
    case 'ten':
      return [{ ten: sortDir }, { hoLot: sortDir }, { maSV: 'asc' }];
    case 'createdAt':
      return [{ createdAt: sortDir }, { maSV: 'asc' }];
    case 'lastLogin':
      return [
        { user: { lastLogin: { sort: sortDir, nulls: 'last' } } },
        { maSV: 'asc' },
      ];
    case 'gpa':
      return [
        { user: { gradeRecord: { gpa4: { sort: sortDir, nulls: 'last' } } } },
        { user: { slinkGradeRecord: { gpa4: { sort: sortDir, nulls: 'last' } } } },
        { maSV: 'asc' },
      ];
    case 'maLop':
    default:
      return [{ maLop: sortDir }, { ten: 'asc' }, { hoLot: 'asc' }, { maSV: 'asc' }];
  }
}
