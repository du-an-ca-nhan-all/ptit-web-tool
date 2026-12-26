import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatExamRecord } from '@/src/app/api/exam-records/route/utils';
import {
  buildMonitorClassKeys,
  buildTelHref,
  filterAndSortStudents,
  isSelectedClassWithoutMonitor,
  sanitizeStudentPhone,
} from '@/src/features/envelope-settlement/components/room-students-modal/utils';
import type { ExamRecord, LoginUser } from '@/src/types';

function makeRawExamRow(overrides: {
  id?: number;
  maSV: string;
  maLop?: string | null;
  soDienThoai?: string | null;
}) {
  return {
    id: overrides.id ?? 1,
    maSV: overrides.maSV,
    nhomThi: '01',
    mapThi: 'P201',
    maMH: 'INT101',
    tenMH: 'Cơ sở dữ liệu',
    maHTThi: 'Trắc nghiệm',
    nhomHoc: '01',
    toThi: '01',
    maLopMH: overrides.maLop ?? null,
    ngayThi: '28/12/2026',
    gioThi: '08:00',
    soPhutThi: '60',
    maDotThi: '20252_TX',
    tenDotThi: 'ĐHTX',
    batchCode: '20252_TX',
    isPostponed: false,
    student: {
      hoLot: 'Nguyễn Văn',
      ten: 'An',
      gioiTinh: 'Nam',
      ngaySinh: '01/01/2000',
      maLop: overrides.maLop ?? null,
      trangThai: 'DANG_HOC',
      soDienThoai: overrides.soDienThoai ?? null,
    },
  };
}

test('formatExamRecord enforces strict server-side phone privacy for monitorless classes only (FR-005, FR-008, SC-002)', () => {
  const monitorClassKeys = new Set<string>(['D25TXCN11-K']);

  // 1. Without monitorClassKeys (unauthenticated / non-privileged / default call) -> NEVER returns soDienThoai
  const publicRec = formatExamRecord(
    makeRawExamRow({ maSV: 'B25TXCN001', maLop: 'D25TXCN99-K', soDienThoai: '0912345678' })
  );
  assert.equal('soDienThoai' in publicRec, false);

  // 2. Class WITH active monitor (case/whitespace insensitive) -> NEVER returns soDienThoai
  const coveredRec = formatExamRecord(
    makeRawExamRow({ maSV: 'B25TXCN002', maLop: ' d25txcn11-k ', soDienThoai: '0987654321' }),
    { monitorClassKeys }
  );
  assert.equal('soDienThoai' in coveredRec, false);

  // 3. Class WITHOUT monitor with valid phone -> returns trimmed phone preserving leading zero
  const monitorlessRec = formatExamRecord(
    makeRawExamRow({ maSV: 'B25TXCN003', maLop: 'D25TXCN99-K', soDienThoai: ' 0912345678 ' }),
    { monitorClassKeys }
  );
  assert.equal(monitorlessRec.soDienThoai, '0912345678');

  // 4. Class WITHOUT monitor with placeholder phone -> returns null
  const placeholderRec = formatExamRecord(
    makeRawExamRow({ maSV: 'B25TXCN004', maLop: 'D25TXCN99-K', soDienThoai: 'N/A' }),
    { monitorClassKeys }
  );
  assert.equal(placeholderRec.soDienThoai, null);

  // 5. Unassigned student (null maLop) -> treated as monitorless
  const unassignedRec = formatExamRecord(
    makeRawExamRow({ maSV: 'B25TXCN005', maLop: null, soDienThoai: '0901234567' }),
    { monitorClassKeys }
  );
  assert.equal(unassignedRec.soDienThoai, '0901234567');
});

test('isSelectedClassWithoutMonitor shows phone column ONLY for specific monitorless classes (FR-002..FR-004, Q1)', () => {
  const loginUsers: LoginUser[] = [
    { username: 'MON01', role: 'lop_truong', lop: ' D25TXCN11-K ', fullName: 'Lớp Trưởng A' },
    { username: 'SV01', role: 'sinh_vien', lop: 'D25TXCN99-K', fullName: 'Sinh Viên B' },
  ];
  const monitorClassKeys = buildMonitorClassKeys(loginUsers);

  assert.equal(isSelectedClassWithoutMonitor('ALL', monitorClassKeys), false);
  assert.equal(isSelectedClassWithoutMonitor('', monitorClassKeys), false);
  assert.equal(isSelectedClassWithoutMonitor(null, monitorClassKeys), false);
  assert.equal(isSelectedClassWithoutMonitor('d25txcn11-k', monitorClassKeys), false);
  assert.equal(isSelectedClassWithoutMonitor(' D25TXCN11-K ', monitorClassKeys), false);
  assert.equal(isSelectedClassWithoutMonitor('D25TXCN99-K', monitorClassKeys), true);
  assert.equal(isSelectedClassWithoutMonitor('Khác', monitorClassKeys), true);
});

test('sanitizeStudentPhone and buildTelHref clean placeholders and preserve leading zeros (FR-006, SC-005)', () => {
  assert.equal(sanitizeStudentPhone(' 0912 345 678 '), '0912 345 678');
  assert.equal(buildTelHref('0912 345-678'), 'tel:0912345678');

  for (const bad of [null, undefined, '', '   ', 'null', 'N/A', 'na', '—', '-', false]) {
    assert.equal(sanitizeStudentPhone(bad), null, `Expected null for ${String(bad)}`);
  }
});

test('filterAndSortStudents supports conditional phone search and unassigned Khác class filter (FR-007)', () => {
  const base = {
    PHAI: 'Nam',
    NgaySinhC: '01/01/2000',
    NhomThi: '01',
    MAPTHI: 'P201',
    MaMH: 'INT101',
    TenMH: 'CSDL',
    MaHTThi: 'TN',
    NhomHoc: '01',
    'To thi': '01',
    NgayThi: '28/12/2026',
    GioThi: '08:00',
    SoPhutThi: '60',
    MaDotThi: '20252_TX',
    TenDotThi: 'ĐHTX',
  };

  const students: ExamRecord[] = [
    { ...base, MaSV: 'SV001', HoLotSV: 'Nguyễn', TenSV: 'An', MaLop: 'D25TXCN99-K', soDienThoai: '0912 345 678' },
    { ...base, MaSV: 'SV002', HoLotSV: 'Trần', TenSV: 'Bình', MaLop: 'D25TXCN99-K', soDienThoai: null },
    { ...base, MaSV: 'SV003', HoLotSV: 'Lê', TenSV: 'Cúc', MaLop: '', soDienThoai: '0988777666' },
  ];

  // Phone search enabled when viewing monitorless class
  const byPhone = filterAndSortStudents(students, 'D25TXCN99-K', '0912345', { allowPhoneSearch: true });
  assert.equal(byPhone.length, 1);
  assert.equal(byPhone[0].MaSV, 'SV001');

  // Phone search disabled in ALL mode or monitor-covered class
  const hiddenByPhone = filterAndSortStudents(students, 'ALL', '0912345', { allowPhoneSearch: false });
  assert.equal(hiddenByPhone.length, 0);

  // Unassigned class filter 'Khác' works properly
  const unassigned = filterAndSortStudents(students, 'Khác', '', { allowPhoneSearch: true });
  assert.equal(unassigned.length, 1);
  assert.equal(unassigned[0].MaSV, 'SV003');
});

test('RoomStudentsTable removes Ngày sinh column completely by default (FR-001, SC-001)', () => {
  const tableSource = readFileSync(
    join(
      process.cwd(),
      'src/features/envelope-settlement/components/room-students-modal/RoomStudentsTable.tsx'
    ),
    'utf8'
  );

  assert.equal(tableSource.includes('Ngày sinh'), false, 'Ngày sinh column header must be removed');
  assert.equal(tableSource.includes('NgaySinhC'), false, 'NgaySinhC cell must be removed');
  assert.equal(tableSource.includes('showPhoneColumn'), true, 'Conditional phone column must exist');
});
