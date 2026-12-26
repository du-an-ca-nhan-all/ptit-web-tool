import type {
  AdminStudentColumnKey,
  AdminStudentsFilterState,
  AdminSyncTarget,
  ColumnPresetKey,
} from '../types/adminStudents.types';

export interface ColumnDefinition {
  key: AdminStudentColumnKey;
  label: string;
  group: 'PROFILE' | 'ACCOUNT' | 'PORTAL' | 'ACADEMIC';
  minWidth?: string;
}

export const ADMIN_STUDENT_COLUMNS: ColumnDefinition[] = [
  { key: 'maLop', label: 'Lớp Quản Lý', group: 'PROFILE', minWidth: '125px' },
  { key: 'trangThai', label: 'Trạng Thái', group: 'PROFILE', minWidth: '115px' },
  { key: 'gioiTinh', label: 'Giới Tính', group: 'PROFILE', minWidth: '85px' },
  { key: 'ngaySinh', label: 'Ngày Sinh', group: 'PROFILE', minWidth: '105px' },
  { key: 'soCMND', label: 'Số CMND/CCCD', group: 'PROFILE', minWidth: '135px' },
  { key: 'soDienThoai', label: 'Số Điện Thoại', group: 'PROFILE', minWidth: '130px' },
  { key: 'email1', label: 'Email Chính', group: 'PROFILE', minWidth: '185px' },
  { key: 'email2', label: 'Email Phụ', group: 'PROFILE', minWidth: '175px' },
  { key: 'noiSinh', label: 'Nơi Sinh', group: 'PROFILE', minWidth: '140px' },
  { key: 'quocTich', label: 'Quốc Tịch', group: 'PROFILE', minWidth: '105px' },
  { key: 'accountStatus', label: 'Tài Khoản', group: 'ACCOUNT', minWidth: '145px' },
  { key: 'accountRoles', label: 'Vai Trò', group: 'ACCOUNT', minWidth: '130px' },
  { key: 'lastLogin', label: 'Đăng Nhập Cuối', group: 'ACCOUNT', minWidth: '145px' },
  { key: 'portalQldttx', label: 'QLDTTX / QLHT', group: 'PORTAL', minWidth: '130px' },
  { key: 'portalSlink', label: 'S-Link', group: 'PORTAL', minWidth: '120px' },
  { key: 'portalLms', label: 'LMS PTTC1', group: 'PORTAL', minWidth: '120px' },
  { key: 'telegram', label: 'Telegram', group: 'PORTAL', minWidth: '125px' },
  { key: 'gpa', label: 'GPA / Tín Chỉ', group: 'ACADEMIC', minWidth: '130px' },
  { key: 'lmsProgress', label: 'Tiến Độ LMS', group: 'ACADEMIC', minWidth: '125px' },
  { key: 'registeredCourses', label: 'ĐKMH', group: 'ACADEMIC', minWidth: '100px' },
  { key: 'examCount', label: 'Môn Thi', group: 'ACADEMIC', minWidth: '90px' },
  { key: 'ghiChu', label: 'Ghi Chú', group: 'PROFILE', minWidth: '160px' },
  { key: 'createdAt', label: 'Ngày Tạo', group: 'PROFILE', minWidth: '115px' },
];

export const COLUMN_PRESETS: Record<
  ColumnPresetKey,
  { label: string; columns: AdminStudentColumnKey[] }
> = {
  OVERVIEW: {
    label: 'Tổng Hợp',
    columns: [
      'maLop',
      'trangThai',
      'soDienThoai',
      'email1',
      'soCMND',
      'accountStatus',
      'accountRoles',
      'lastLogin',
      'portalQldttx',
      'portalSlink',
      'portalLms',
      'telegram',
      'gpa',
      'examCount',
    ],
  },
  PROFILE_CONTACT: {
    label: 'Hồ Sơ & Liên Hệ',
    columns: [
      'maLop',
      'trangThai',
      'gioiTinh',
      'ngaySinh',
      'soCMND',
      'soDienThoai',
      'email1',
      'email2',
      'noiSinh',
      'quocTich',
      'ghiChu',
      'createdAt',
    ],
  },
  ACCOUNT_SECURITY: {
    label: 'Tài Khoản & Quyền',
    columns: [
      'maLop',
      'trangThai',
      'soDienThoai',
      'accountStatus',
      'accountRoles',
      'lastLogin',
      'createdAt',
    ],
  },
  PORTALS_TELEGRAM: {
    label: 'Cổng Trường & Telegram',
    columns: [
      'maLop',
      'accountStatus',
      'portalQldttx',
      'portalSlink',
      'portalLms',
      'telegram',
      'lastLogin',
    ],
  },
  ACADEMIC_EXAM: {
    label: 'Học Tập & Thi Cử',
    columns: [
      'maLop',
      'trangThai',
      'gpa',
      'lmsProgress',
      'registeredCourses',
      'examCount',
      'portalQldttx',
      'portalLms',
    ],
  },
  ALL: {
    label: 'Tất Cả Cột',
    columns: ADMIN_STUDENT_COLUMNS.map((c) => c.key),
  },
};

export const DEFAULT_ADMIN_STUDENTS_FILTERS: AdminStudentsFilterState = {
  search: '',
  classCode: 'ALL',
  status: 'ALL',
  gender: 'ALL',
  accountState: 'ALL',
  accountActive: 'ALL',
  passwordState: 'ALL',
  role: 'ALL',
  loginRecency: 'ALL',
  phoneState: 'ALL',
  emailState: 'ALL',
  cccdState: 'ALL',
  qldttxStatus: 'ALL',
  slinkStatus: 'ALL',
  lmsStatus: 'ALL',
  telegramState: 'ALL',
  hasExams: 'ALL',
  hasGrades: 'ALL',
  sortBy: 'maLop',
  sortDir: 'asc',
};

export const STUDENT_STATUS_LABELS: Record<string, { label: string; colorClass: string }> = {
  DANG_HOC: {
    label: 'Đang học',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  BAO_LUU: {
    label: 'Bảo lưu',
    colorClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  NGHI_HOC: {
    label: 'Nghỉ học',
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CHUYEN_LOP: {
    label: 'Chuyển lớp',
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
};

export const SYNC_TARGET_METADATA: Record<
  AdminSyncTarget,
  { label: string; description: string; portalKey: 'qldttx' | 'slink' | 'lms' }
> = {
  PROFILE: {
    label: 'Hồ sơ cá nhân (QLHT)',
    description: 'Ngày sinh, giới tính, SĐT, CMND/CCCD, email, nơi sinh, quốc tịch',
    portalKey: 'qldttx',
  },
  TIMETABLE: {
    label: 'Thời khóa biểu (QLDTTX)',
    description: 'Lịch học học kỳ mới nhất từ cổng Quản lý đào tạo từ xa',
    portalKey: 'qldttx',
  },
  GRADES_QLDT: {
    label: 'Bảng điểm (QLDTTX)',
    description: 'GPA hệ 4/10, tín chỉ tích lũy, điểm thành phần từ QLDTTX',
    portalKey: 'qldttx',
  },
  GRADES_SLINK: {
    label: 'Bảng điểm (PTIT S-Link)',
    description: 'Kết quả học tập & khóa ngành từ cổng PTIT S-Link',
    portalKey: 'slink',
  },
  LMS: {
    label: 'Khóa học trực tuyến (LMS)',
    description: 'Danh sách khóa học, tiến độ hoàn thành & hoạt động còn hạn',
    portalKey: 'lms',
  },
};

export const COLUMN_VISIBILITY_STORAGE_KEY = 'ptit_admin_students_columns_v1';
export const COLUMN_PRESET_STORAGE_KEY = 'ptit_admin_students_preset_v1';
