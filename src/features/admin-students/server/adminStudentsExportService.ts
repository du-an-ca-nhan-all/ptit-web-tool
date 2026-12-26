import { buildXlsxBuffer, type XlsxColumnSpec } from '@/src/lib/xlsx-export';
import { DEFAULT_PASSWORD_STATUS_LABELS, STUDENT_STATUS_LABELS } from '../constants/columns';
import type { AdminStudentRow, PortalConnectionStatus } from '../types/adminStudents.types';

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

function formatPortalStatusVn(status: PortalConnectionStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'Đã kết nối';
    case 'ERROR':
      return 'Đang lỗi';
    case 'DISCONNECTED':
      return 'Ngắt kết nối';
    default:
      return 'Chưa liên kết';
  }
}

function formatRolesVn(roles: string[]): string {
  if (!roles || roles.length === 0) return 'Chưa có tài khoản';
  const labels: string[] = [];
  if (roles.includes('admin')) labels.push('Quản trị viên');
  if (roles.includes('lop_truong')) labels.push('Lớp trưởng');
  if (labels.length === 0 || roles.includes('sinh_vien')) {
    if (labels.length === 0) labels.push('Sinh viên');
  }
  return labels.join(', ');
}

export const ADMIN_STUDENTS_EXPORT_COLUMNS: XlsxColumnSpec[] = [
  { header: 'STT', width: 7 },
  { header: 'Mã SV', width: 16 },
  { header: 'Họ và tên đệm', width: 20 },
  { header: 'Tên', width: 12 },
  { header: 'Họ và tên đầy đủ', width: 26 },
  { header: 'Giới tính', width: 11 },
  { header: 'Ngày sinh', width: 14 },
  { header: 'Số CMND/CCCD', width: 18 },
  { header: 'Nơi sinh', width: 20 },
  { header: 'Quốc tịch', width: 14 },
  { header: 'Lớp quản lý', width: 16 },
  { header: 'Trạng thái học tập', width: 16 },
  { header: 'Số điện thoại', width: 16 },
  { header: 'Email chính', width: 28 },
  { header: 'Email phụ', width: 26 },
  { header: 'Tài khoản hệ thống', width: 18 },
  { header: 'Trạng thái tài khoản', width: 18 },
  { header: 'Mật khẩu hệ thống', width: 16 },
  { header: 'Vai trò', width: 20 },
  { header: 'Đăng nhập gần nhất', width: 20 },
  { header: 'MK mặc định QLDTTX', width: 22 },
  { header: 'Kiểm tra MK mặc định lúc', width: 22 },
  { header: 'Cổng QLDTTX/QLHT', width: 16 },
  { header: 'Cổng S-Link', width: 15 },
  { header: 'Cổng LMS PTTC1', width: 16 },
  { header: 'Thông báo Telegram', width: 18 },
  { header: 'GPA (Hệ 4)', width: 12 },
  { header: 'GPA (Hệ 10)', width: 12 },
  { header: 'Tín chỉ tích lũy', width: 15 },
  { header: 'Xếp loại học lực', width: 18 },
  { header: 'Tiến độ LMS', width: 16 },
  { header: 'Môn ĐKMH', width: 12 },
  { header: 'Môn thi đợt hiện tại', width: 16 },
  { header: 'Ghi chú', width: 28 },
  { header: 'Ngày tạo hồ sơ', width: 20 },
];

export function buildAdminStudentsExportXlsx(students: AdminStudentRow[]): Buffer {
  const rows = students.map((s, idx) => {
    const statusLabel = STUDENT_STATUS_LABELS[s.trangThai]?.label || s.trangThai || 'Đang học';
    const telegramLabel =
      s.telegram.status === 'ENABLED'
        ? 'Đang bật'
        : s.telegram.status === 'DISABLED'
          ? 'Đã tắt'
          : 'Chưa cấu hình';
    const lmsProgress =
      s.academic.lmsEnrolled !== null
        ? `${s.academic.lmsCompleted ?? 0}/${s.academic.lmsEnrolled} môn`
        : '';

    return [
      String(idx + 1),
      s.maSV,
      s.hoLot,
      s.ten,
      s.hoTen,
      s.gioiTinh || '',
      s.ngaySinh || '',
      s.soCMND || '',
      s.noiSinh || '',
      s.quocTich || '',
      s.maLop || 'Chưa phân lớp',
      statusLabel,
      s.soDienThoai || '',
      s.email1 || '',
      s.email2 || '',
      s.account.exists ? 'Đã tạo' : 'Chưa có',
      !s.account.exists ? 'Chưa có' : s.account.isActive ? 'Đang hoạt động' : 'Đang bị khóa',
      !s.account.exists ? 'Chưa có' : s.account.hasPassword ? 'Đã đặt' : 'Chưa đặt',
      formatRolesVn(s.account.roles),
      formatDateTimeVn(s.account.lastLogin),
      DEFAULT_PASSWORD_STATUS_LABELS[s.defaultPasswordCheck?.status || 'UNCHECKED']?.label ||
        'Chưa kiểm tra',
      formatDateTimeVn(s.defaultPasswordCheck?.checkedAt),
      formatPortalStatusVn(s.portals.qldttx.status),
      formatPortalStatusVn(s.portals.slink.status),
      formatPortalStatusVn(s.portals.lms.status),
      telegramLabel,
      s.academic.gpa4 !== null ? s.academic.gpa4.toFixed(2) : '',
      s.academic.gpa10 !== null ? s.academic.gpa10.toFixed(2) : '',
      s.academic.creditsAcc !== null ? String(s.academic.creditsAcc) : '',
      s.academic.classification || '',
      lmsProgress,
      s.academic.registeredCoursesCount !== null ? String(s.academic.registeredCoursesCount) : '',
      String(s.academic.examCount),
      s.ghiChu || '',
      formatDateTimeVn(s.createdAt),
    ];
  });

  return buildXlsxBuffer({
    sheetName: 'DanhSachSinhVien',
    columns: ADMIN_STUDENTS_EXPORT_COLUMNS,
    rows,
  });
}

export function generateExportFilename(now: Date = new Date()): string {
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
  return `danh-sach-sinh-vien-admin-${stamp}.xlsx`;
}
