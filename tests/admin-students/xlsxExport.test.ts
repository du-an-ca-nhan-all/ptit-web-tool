import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { buildXlsxBuffer } from '@/src/lib/xlsx-export';
import {
  ADMIN_STUDENTS_EXPORT_COLUMNS,
  buildAdminStudentsExportXlsx,
  generateExportFilename,
} from '@/src/features/admin-students/server/adminStudentsExportService';
import type { AdminStudentRow } from '@/src/features/admin-students/types/adminStudents.types';

function extractZipEntries(zipBuf: Buffer): Map<string, string> {
  const entries = new Map<string, string>();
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
    const inflated = compMethod === 8 ? inflateRawSync(rawData) : rawData;
    entries.set(name, inflated.toString('utf8'));
    offset = dataStart + compSize;
  }
  return entries;
}

test('buildXlsxBuffer generates valid OOXML archive preserving leading zeros and Vietnamese UTF-8', () => {
  const buf = buildXlsxBuffer({
    sheetName: 'DanhSachSV',
    columns: [
      { header: 'Mã SV', width: 14 },
      { header: 'Họ và tên', width: 24 },
      { header: 'Số điện thoại', width: 16 },
      { header: 'Số CMND/CCCD', width: 18 },
      { header: 'Ghi chú', width: 20 },
    ],
    rows: [
      ['B25TXCN001', 'Nguyễn Thị Ánh & <Đức>', '0912345678', '001204005678', 'Đang học "tốt"'],
    ],
  });

  // ZIP magic bytes PK\x03\x04
  assert.equal(buf[0], 0x50);
  assert.equal(buf[1], 0x4b);
  assert.equal(buf[2], 0x03);
  assert.equal(buf[3], 0x04);

  const entries = extractZipEntries(buf);
  assert.ok(entries.has('[Content_Types].xml'));
  assert.ok(entries.has('_rels/.rels'));
  assert.ok(entries.has('xl/workbook.xml'));
  assert.ok(entries.has('xl/_rels/workbook.xml.rels'));
  assert.ok(entries.has('xl/styles.xml'));
  assert.ok(entries.has('xl/worksheets/sheet1.xml'));

  const sheetXml = entries.get('xl/worksheets/sheet1.xml')!;
  // Leading zeros preserved as inlineStr
  assert.ok(sheetXml.includes('t="inlineStr"'));
  assert.ok(sheetXml.includes('>0912345678<'));
  assert.ok(sheetXml.includes('>001204005678<'));
  // Vietnamese UTF-8 and XML escaping
  assert.ok(sheetXml.includes('Nguyễn Thị Ánh &amp; &lt;Đức&gt;'));
  assert.ok(sheetXml.includes('Đang học &quot;tốt&quot;'));
});

test('buildAdminStudentsExportXlsx includes all admin columns and never leaks passwords or tokens', () => {
  const sampleRow: AdminStudentRow = {
    id: 1,
    maSV: 'B25TXCN001',
    hoLot: 'Trần Văn',
    ten: 'Bình',
    hoTen: 'Trần Văn Bình',
    gioiTinh: 'Nam',
    ngaySinh: '05/03/2001',
    noiSinh: 'Đà Nẵng',
    quocTich: 'Việt Nam',
    soCMND: '048201009999',
    maLop: 'D25TXCN11-K',
    trangThai: 'DANG_HOC',
    soDienThoai: '0987654321',
    email1: 'binh.tv@ptit.edu.vn',
    email2: 'binh@gmail.com',
    ghiChu: 'Lớp trưởng xuất sắc',
    createdAt: '2026-01-10T02:00:00.000Z',
    updatedAt: '2026-12-20T02:00:00.000Z',
    account: {
      exists: true,
      userId: 10,
      role: 'lop_truong',
      roles: ['lop_truong', 'sinh_vien'],
      isActive: true,
      hasPassword: true,
      lastLogin: '2026-12-25T10:00:00.000Z',
      createdAt: '2026-01-10T02:00:00.000Z',
    },
    defaultPasswordCheck: {
      status: 'CHANGED',
      checkedAt: '2026-12-26T03:00:00.000Z',
      error: null,
    },
    portals: {
      qldttx: { status: 'CONNECTED', extUsername: 'B25TXCN001', lastSyncAt: null, syncMessage: null },
      slink: { status: 'ERROR', extUsername: 'B25TXCN001', lastSyncAt: null, syncMessage: 'Token hết hạn' },
      lms: { status: 'NONE', extUsername: null, lastSyncAt: null, syncMessage: null },
    },
    telegram: {
      status: 'ENABLED',
      chatId: '123456',
      botUsername: 'PTIT_bot',
      lastTestStatus: 'SUCCESS',
      lastTestedAt: null,
    },
    academic: {
      gpa4: 3.65,
      gpa10: 8.8,
      creditsAcc: 92,
      classification: 'Xuất sắc',
      gradeSource: 'QLDTTX',
      gradesLastPulledAt: null,
      lmsEnrolled: 6,
      lmsCompleted: 4,
      lmsCompletedActivities: 30,
      lmsDueActivities: 2,
      lmsLastPulledAt: null,
      registeredCoursesCount: 5,
      registeredCredits: 15,
      timetableSubjectsCount: 5,
      examCount: 4,
    },
  };

  const buf = buildAdminStudentsExportXlsx([sampleRow]);
  const entries = extractZipEntries(buf);
  const sheetXml = entries.get('xl/worksheets/sheet1.xml')!;

  assert.ok(ADMIN_STUDENTS_EXPORT_COLUMNS.length >= 30);
  assert.ok(sheetXml.includes('048201009999'));
  assert.ok(sheetXml.includes('0987654321'));
  assert.ok(sheetXml.includes('binh.tv@ptit.edu.vn'));
  assert.ok(sheetXml.includes('3.65'));
  assert.ok(sheetXml.includes('4/6 môn'));
  assert.ok(!sheetXml.toLowerCase().includes('passwordhash'));
  assert.ok(!sheetXml.toLowerCase().includes('refreshtoken'));

  const filename = generateExportFilename(new Date(2026, 11, 26, 18, 30, 5));
  assert.equal(filename, 'danh-sach-sinh-vien-admin-20261226-183005.xlsx');
});
