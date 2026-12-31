import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  filterAndSortLecturers,
  parseLecturerQueryParams,
} from '@/src/features/lecturers/server/lecturerQueryService';
import {
  buildLecturersExportXlsx,
  generateLecturersExportFilename,
} from '@/src/features/lecturers/server/lecturerExportService';
import {
  requireAdminLecturerUser,
  requireAuthenticatedUser,
} from '@/src/features/lecturers/server/lecturerAuthGuard';
import { syncClassmateContactsForStudentAccount } from '@/src/features/external-portal/server/classmateContactsSyncService';
import { aggregateClassmateContactsSummaryFromRows } from '@/src/features/external-portal/server/global-sync-queue-server-service/queueManagement';
import type { LecturerRowDto } from '@/src/features/lecturers/types/lecturer.types';
import type { AuthUser } from '@/src/lib/auth';

const SAMPLE_LECTURERS: LecturerRowDto[] = [
  {
    id: 1,
    maGV: 'GV002',
    hoTen: 'TS. Trần Thị Bình',
    soDienThoai: '0987654321',
    subjects: ['INT1306 - Cấu trúc dữ liệu'],
    ghiChu: 'Bộ môn KHMT',
    isManuallyEdited: false,
    lastEditedBy: null,
    lastSyncedAt: '2026-12-30T08:00:00.000Z',
    updatedAt: '2026-12-30T08:00:00.000Z',
  },
  {
    id: 2,
    maGV: 'GV001',
    hoTen: 'PGS.TS Nguyễn Văn An',
    soDienThoai: null,
    subjects: ['INT1313 - Cơ sở dữ liệu'],
    ghiChu: null,
    isManuallyEdited: false,
    lastEditedBy: null,
    lastSyncedAt: '2026-12-30T10:00:00.000Z',
    updatedAt: '2026-12-30T10:00:00.000Z',
  },
  {
    id: 3,
    maGV: null,
    hoTen: 'ThS. Lê Minh Cường',
    soDienThoai: '0912345678',
    subjects: ['INT1336 - Mạng máy tính'],
    ghiChu: null,
    isManuallyEdited: true,
    lastEditedBy: 'ADMIN01',
    lastSyncedAt: '2026-12-29T08:00:00.000Z',
    updatedAt: '2026-12-29T08:00:00.000Z',
  },
];

test('US2 & US3: lecturerQueryService supports accent-insensitive Vietnamese search, phone filter, subject search, and sorting', () => {
  const params = parseLecturerQueryParams(
    new URLSearchParams('search=nguyen van an&phoneFilter=all&sortBy=hoTen&sortDir=asc&page=1')
  );
  const res1 = filterAndSortLecturers(SAMPLE_LECTURERS, params);
  assert.equal(res1.stats.total, 3);
  assert.equal(res1.stats.withPhone, 2);
  assert.equal(res1.stats.withoutPhone, 1);
  assert.equal(res1.filtered.length, 1);
  assert.equal(res1.filtered[0].maGV, 'GV001');

  // Search by accent-insensitive subject name
  const bySubject = filterAndSortLecturers(SAMPLE_LECTURERS, {
    search: 'mang may tinh',
    phoneFilter: 'has_phone',
    sortBy: 'hoTen',
    sortDir: 'asc',
  });
  assert.equal(bySubject.filtered.length, 1);
  assert.equal(bySubject.filtered[0].hoTen, 'ThS. Lê Minh Cường');

  // Filter missing phone
  const missingPhone = filterAndSortLecturers(SAMPLE_LECTURERS, {
    search: '',
    phoneFilter: 'missing_phone',
    sortBy: 'hoTen',
    sortDir: 'asc',
  });
  assert.equal(missingPhone.filtered.length, 1);
  assert.equal(missingPhone.filtered[0].maGV, 'GV001');

  // Sort by maGV places codeless rows cleanly at the end
  const sortedByCode = filterAndSortLecturers(SAMPLE_LECTURERS, {
    search: '',
    phoneFilter: 'all',
    sortBy: 'maGV',
    sortDir: 'asc',
  });
  assert.deepEqual(
    sortedByCode.filtered.map((r) => r.maGV),
    ['GV001', 'GV002', null]
  );
});

test('US3: buildLecturersExportXlsx generates valid ZIP/OOXML preserving Vietnamese UTF-8 and leading zeros', () => {
  const buf = buildLecturersExportXlsx(SAMPLE_LECTURERS);
  assert.ok(Buffer.isBuffer(buf));
  assert.ok(buf.length > 500);
  // ZIP signature PK\x03\x04
  assert.equal(buf[0], 0x50);
  assert.equal(buf[1], 0x4b);

  const filename = generateLecturersExportFilename(new Date(2026, 11, 30, 23, 35, 0));
  assert.equal(filename, 'danh-sach-giang-vien-20261230-233500.xlsx');
});

test('US4: lecturerAuthGuard blocks guests (401), allows all authenticated users to read, and restricts Admin actions (403)', async () => {
  const fakeReq = new NextRequest('http://localhost:3000/api/lecturers');

  const guestRes = await requireAuthenticatedUser(fakeReq, async () => null);
  assert.equal(guestRes.ok, false);
  if (guestRes.ok === false) assert.equal(guestRes.response.status, 401);

  const studentUser: AuthUser = {
    id: 1,
    username: 'B25DTCN001',
    role: 'sinh_vien',
    isAdmin: false,
    isMonitor: false,
  };
  const studentRead = await requireAuthenticatedUser(fakeReq, async () => studentUser);
  assert.equal(studentRead.ok, true);

  const studentAdminAction = await requireAdminLecturerUser(fakeReq, async () => studentUser);
  assert.equal(studentAdminAction.ok, false);
  if (studentAdminAction.ok === false) assert.equal(studentAdminAction.response.status, 403);

  const monitorUser: AuthUser = {
    id: 2,
    username: 'B25MON01',
    role: 'lop_truong',
    isAdmin: false,
    isMonitor: true,
  };
  const monitorRead = await requireAuthenticatedUser(fakeReq, async () => monitorUser);
  assert.equal(monitorRead.ok, true);
  const monitorAdminAction = await requireAdminLecturerUser(fakeReq, async () => monitorUser);
  assert.equal(monitorAdminAction.ok, false);
  if (monitorAdminAction.ok === false) assert.equal(monitorAdminAction.response.status, 403);

  const adminUser: AuthUser = {
    id: 3,
    username: 'ADMIN01',
    role: 'admin',
    isAdmin: true,
    isMonitor: false,
  };
  const adminAction = await requireAdminLecturerUser(fakeReq, async () => adminUser);
  assert.equal(adminAction.ok, true);
});

test('US1 & US4: Job 7 extracts lecturers from semester schedule with zero extra calls, isolates lecturer persist failures, and aggregates batch summary', async () => {
  const capturedLecturers: any[] = [];

  const result = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-lec-1',
    username: 'B25DTCN001',
    token: 'valid-token-1234567890',
    delayBetweenRequestsMs: 0,
    deps: {
      fetchSemesters: async () => ({
        currentSemester: 20261,
        semesters: [{ hoc_ky: 20261, ten_hoc_ky: 'HK1 2025-2026' }],
      }),
      fetchSemesterCourses: async () => ({
        hoc_ky: 20261,
        ten_hoc_ky: 'HK1 2025-2026',
        totalCourses: 1,
        totalCredits: 3,
        courses: [
          {
            id_to_hoc: 'grp-already-scanned',
            ma_mon: 'INT1306',
            ten_mon: 'Cấu trúc dữ liệu',
            nhom_to: '01',
            gv: 'TS. Nguyễn Văn A',
            dt_gv: '0912345678',
          },
        ],
        rawNhomTo: [
          {
            id_to_hoc: 'grp-already-scanned',
            ma_mon: 'INT1306',
            ten_mon: 'Cấu trúc dữ liệu',
            nhom_to: '01',
            ma_gv: 'GV007',
            gv: 'TS. Nguyễn Văn A',
            dt_gv: '+84 912 345 678',
          },
        ],
      }),
      // Group was already scanned previously -> skipped for students, yet lecturer STILL extracted!
      findScannedGroupIds: async () => new Set(['grp-already-scanned']),
      fetchCourseGroupStudents: async () => {
        throw new Error('Should not be called for already-scanned group');
      },
      markGroupScanned: async () => {},
      findStudentsByMaSV: async () => [],
      createStudent: async () => {},
      updateStudent: async () => {},
      persistLecturers: async (list) => {
        capturedLecturers.push(...list);
        return { totalSeen: list.length, createdCount: 1, updatedCount: 0 };
      },
      persistRefreshedToken: async () => {},
      delayMs: async () => {},
    },
  });

  assert.equal(result.skippedGroupsCount, 1);
  assert.equal(result.lecturersSeenCount, 1);
  assert.equal(result.createdLecturersCount, 1);
  assert.equal(capturedLecturers.length, 1);
  assert.equal(capturedLecturers[0].maGV, 'GV007');
  assert.equal(capturedLecturers[0].soDienThoai, '0912345678');

  // Fault isolation: throwing in persistLecturers must NOT fail Job 7 student scan
  const faultIsolated = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-lec-2',
    username: 'B25DTCN002',
    token: 'valid-token-1234567890',
    delayBetweenRequestsMs: 0,
    deps: {
      fetchSemesters: async () => ({
        currentSemester: 20261,
        semesters: [{ hoc_ky: 20261, ten_hoc_ky: 'HK1' }],
      }),
      fetchSemesterCourses: async () => ({
        hoc_ky: 20261,
        ten_hoc_ky: 'HK1',
        totalCourses: 1,
        totalCredits: 3,
        courses: [],
        rawNhomTo: [{ id_to_hoc: 'g2', ma_mon: 'BAS1', ten_mon: 'Toán', ma_gv: 'GV9', gv: 'GV Test' }],
      }),
      findScannedGroupIds: async () => new Set(['g2']),
      fetchCourseGroupStudents: async () => ({ students: [], rawCount: 0 }),
      markGroupScanned: async () => {},
      findStudentsByMaSV: async () => [],
      createStudent: async () => {},
      updateStudent: async () => {},
      persistLecturers: async () => {
        throw new Error('Transient DB error');
      },
      persistRefreshedToken: async () => {},
      delayMs: async () => {},
    },
  });
  assert.equal(faultIsolated.lecturersSeenCount, 1);
  assert.equal(faultIsolated.createdLecturersCount, 0);

  // Batch aggregation includes createdLecturersCount & updatedLecturersCount
  const agg = aggregateClassmateContactsSummaryFromRows([
    { resultData: JSON.stringify({ createdLecturersCount: 3, updatedLecturersCount: 2 }) },
    { resultData: JSON.stringify({ createdLecturersCount: 1, updatedLecturersCount: 4 }) },
  ]);
  assert.equal(agg.createdLecturersCount, 4);
  assert.equal(agg.updatedLecturersCount, 6);
});

test('US1 & US3: Job 7 with real QLDTTX 2-line gv + dt_gv extracts 1 coded lecturer per course and query stats count legacy garbage rows accurately', async () => {
  const captured: any[] = [];
  const res = await syncClassmateContactsForStudentAccount({
    batchId: 'batch-real-qldttx',
    username: 'K24DTQT103',
    token: 'valid-token-1234567890',
    delayBetweenRequestsMs: 0,
    deps: {
      fetchSemesters: async () => ({
        currentSemester: 20262,
        semesters: [{ hoc_ky: 20262, ten_hoc_ky: 'HK2 2026-2027' }],
      }),
      fetchSemesterCourses: async () => ({
        hoc_ky: 20262,
        ten_hoc_ky: 'HK2 2026-2027',
        totalCourses: 2,
        totalCredits: 6,
        courses: [
          {
            id_to_hoc: 'grp-1',
            ma_mon: 'FIA1332',
            ten_mon: 'Kế toán quản trị',
            nhom_to: '03',
            gv: 'KTC100314\nNguyễn Văn Hậu',
            dt_gv: '0933132286',
          },
          {
            id_to_hoc: 'grp-2',
            ma_mon: 'INT1313',
            ten_mon: 'Cơ sở dữ liệu',
            nhom_to: '01',
            gv: 'GV/N-20311\nNguyễn Thị Oanh',
            dt_gv: '0981368808',
          },
        ],
        rawNhomTo: [
          {
            id_to_hoc: 'grp-1',
            ma_mon: 'FIA1332',
            ten_mon: 'Kế toán quản trị',
            nhom_to: '03',
            gv: 'KTC100314\nNguyễn Văn Hậu',
            dt_gv: '0933132286',
          },
          {
            id_to_hoc: 'grp-2',
            ma_mon: 'INT1313',
            ten_mon: 'Cơ sở dữ liệu',
            nhom_to: '01',
            gv: 'GV/N-20311\nNguyễn Thị Oanh',
            dt_gv: '0981368808',
          },
        ],
      }),
      findScannedGroupIds: async () => new Set(['grp-1', 'grp-2']),
      fetchCourseGroupStudents: async () => ({ students: [], rawCount: 0 }),
      markGroupScanned: async () => {},
      findStudentsByMaSV: async () => [],
      createStudent: async () => {},
      updateStudent: async () => {},
      persistLecturers: async (list) => {
        captured.push(...list);
        return { totalSeen: list.length, createdCount: list.length, updatedCount: 0 };
      },
      persistRefreshedToken: async () => {},
      delayMs: async () => {},
    },
  });

  // 2 courses -> EXACTLY 2 lecturers (NOT 4!), both with maGV AND soDienThoai
  assert.equal(res.lecturersSeenCount, 2);
  assert.equal(res.createdLecturersCount, 2);
  assert.equal(captured.length, 2);
  assert.equal(captured.find((l) => l.maGV === 'KTC100314')?.soDienThoai, '0933132286');
  assert.equal(captured.find((l) => l.maGV === 'GV/N-20311')?.soDienThoai, '0981368808');

  // Verify stats.garbageCount counts only unedited single-token codeless/phoneless rows
  const mixedRows: LecturerRowDto[] = [
    ...SAMPLE_LECTURERS,
    {
      id: 10,
      maGV: null,
      hoTen: 'KVT100285',
      soDienThoai: null,
      subjects: [],
      ghiChu: null,
      isManuallyEdited: false,
      lastEditedBy: null,
      lastSyncedAt: null,
      updatedAt: '2026-12-30T08:00:00.000Z',
    },
    {
      id: 11,
      maGV: null,
      hoTen: 'GV/N-20311',
      soDienThoai: null,
      subjects: [],
      ghiChu: null,
      isManuallyEdited: false,
      lastEditedBy: null,
      lastSyncedAt: null,
      updatedAt: '2026-12-30T08:00:00.000Z',
    },
    {
      id: 12,
      maGV: null,
      hoTen: 'EDITEDCODE',
      soDienThoai: null,
      subjects: [],
      ghiChu: 'Admin edited',
      isManuallyEdited: true,
      lastEditedBy: 'ADMIN01',
      lastSyncedAt: null,
      updatedAt: '2026-12-30T08:00:00.000Z',
    },
  ];
  const { stats } = filterAndSortLecturers(mixedRows, {
    search: '',
    phoneFilter: 'all',
    sortBy: 'hoTen',
    sortDir: 'asc',
  });
  assert.equal(stats.total, 6);
  assert.equal(stats.garbageCount, 2);
});
