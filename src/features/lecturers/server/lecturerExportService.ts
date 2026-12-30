import { buildXlsxBuffer, type XlsxColumnSpec } from '@/src/lib/xlsx-export';
import type { LecturerRowDto } from '../types/lecturer.types';

export const LECTURERS_EXPORT_COLUMNS: XlsxColumnSpec[] = [
  { header: 'STT', width: 7 },
  { header: 'Mã giảng viên', width: 18 },
  { header: 'Họ và tên', width: 28 },
  { header: 'Số điện thoại', width: 18 },
  { header: 'Môn giảng dạy', width: 42 },
  { header: 'Ghi chú', width: 30 },
  { header: 'Cập nhật gần nhất', width: 20 },
];

function formatDateTimeVn(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildLecturersExportXlsx(lecturers: LecturerRowDto[]): Buffer {
  const rows = lecturers.map((lec, idx) => [
    String(idx + 1),
    lec.maGV || 'Chưa có mã',
    lec.hoTen,
    lec.soDienThoai || '',
    lec.subjects.join('; '),
    lec.ghiChu || '',
    formatDateTimeVn(lec.updatedAt || lec.lastSyncedAt),
  ]);

  return buildXlsxBuffer({
    sheetName: 'DanhSachGiangVien',
    columns: LECTURERS_EXPORT_COLUMNS,
    rows,
  });
}

export function generateLecturersExportFilename(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join('');
  return `danh-sach-giang-vien-${stamp}.xlsx`;
}
