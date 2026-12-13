import {
  cleanProfileString,
  normalizeGenderValue,
} from '@/src/features/external-portal/server/qldttx-server-service/profileSanitizer';

export interface SessionExamRecordInput {
  id: number;
  maMH?: string | null;
  tenMH?: string | null;
  mapThi?: string | null;
  ngayThi?: string | null;
  gioThi?: string | null;
  maHTThi?: string | null;
  soPhutThi?: string | null;
  isPostponed?: boolean | null;
}

export interface SessionStudentInput {
  maSV: string;
  hoLot?: string | null;
  ten?: string | null;
  hoTen?: string | null;
  gioiTinh?: string | null;
  ngaySinh?: string | null;
  maLop?: string | null;
  trangThai?: string | null;
  soDienThoai?: string | null;
  soCMND?: string | null;
  email1?: string | null;
  email2?: string | null;
  noiSinh?: string | null;
  quocTich?: string | null;
  ghiChu?: string | null;
  examRecords?: SessionExamRecordInput[];
}

export interface FormattedSessionStudent {
  maSV: string;
  hoLot: string;
  ten: string;
  hoTen: string;
  gioiTinh: string | null;
  ngaySinh: string | null;
  maLop: string;
  trangThai: string;
  soDienThoai: string | null;
  soCMND: string | null;
  email1: string | null;
  email2: string | null;
  noiSinh: string | null;
  quocTich: string | null;
  ghiChu: string;
  examCount?: number;
  exams?: Array<{
    id: number;
    MaMH: string;
    TenMH: string;
    MAPTHI: string;
    NgayThi: string;
    GioThi: string;
    MaHTThi: string;
    SoPhutThi: string;
    isPostponed: boolean;
  }>;
}

/**
 * Formats a Prisma Student record into a consistent, sanitized session DTO
 * returned by /api/auth/login, /api/auth/me, /api/auth/impersonate, and /api/auth/revert-impersonate.
 */
export function formatStudentSessionProfile(
  student: SessionStudentInput | null | undefined
): FormattedSessionStudent | null {
  if (!student) {
    return null;
  }

  const hoLot = cleanProfileString(student.hoLot) || '';
  const ten = cleanProfileString(student.ten) || '';
  const hoTen =
    cleanProfileString(student.hoTen) || `${hoLot} ${ten}`.trim();

  const formatted: FormattedSessionStudent = {
    maSV: student.maSV,
    hoLot,
    ten,
    hoTen,
    gioiTinh: normalizeGenderValue(student.gioiTinh),
    ngaySinh: cleanProfileString(student.ngaySinh),
    maLop: cleanProfileString(student.maLop) || '',
    trangThai: cleanProfileString(student.trangThai) || 'DANG_HOC',
    soDienThoai: cleanProfileString(student.soDienThoai),
    soCMND: cleanProfileString(student.soCMND),
    email1: cleanProfileString(student.email1),
    email2: cleanProfileString(student.email2),
    noiSinh: cleanProfileString(student.noiSinh),
    quocTich: cleanProfileString(student.quocTich),
    ghiChu: cleanProfileString(student.ghiChu) || '',
  };

  if (Array.isArray(student.examRecords)) {
    formatted.examCount = student.examRecords.length;
    formatted.exams = student.examRecords.map((r) => ({
      id: r.id,
      MaMH: r.maMH || '',
      TenMH: r.tenMH || '',
      MAPTHI: r.mapThi || '',
      NgayThi: r.ngayThi || '',
      GioThi: r.gioThi || '',
      MaHTThi: r.maHTThi || '',
      SoPhutThi: r.soPhutThi || '',
      isPostponed: Boolean(r.isPostponed),
    }));
  }

  return formatted;
}
