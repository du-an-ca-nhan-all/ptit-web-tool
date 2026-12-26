export interface ExamRoomReviewMember {
  maSV: string;
  hoTen: string;
  maLop: string;
}

export interface ExamRecord {
  id?: number;
  MaSV: string;
  HoLotSV: string;
  TenSV: string;
  PHAI: string;
  NgaySinhC: string;
  NhomThi: string;
  MAPTHI: string;
  MaMH: string;
  TenMH: string;
  MaHTThi: string;
  NhomHoc: string;
  'To thi': string;
  ToThi?: string;
  MaLop: string;
  NgayThi: string;
  GioThi: string;
  SoPhutThi: string;
  MaDotThi: string;
  TenDotThi: string;
  batchCode?: string;
  soDienThoai?: string | null; // Chỉ cấp cho Admin/Lớp trưởng đối với sinh viên thuộc lớp chưa có lớp trưởng
  studentStatus?: string; // 'DANG_HOC' | 'BAO_LUU' | 'NGHI_HOC' | 'CHUYEN_LOP' | 'LOAI_BO'
  isPostponed?: boolean; // true nếu không thi môn này hoặc hoãn thi (không chia tiền đầu người)
  roomClassmateCount?: number; // Số sinh viên cùng lớp trong phòng thi này (tính cả bản thân)
  roomTotalCount?: number; // Tổng số sinh viên trong phòng thi này
  isUserInReviewBatch?: boolean; // Người dùng hiện tại có trong danh sách đăng ký ôn tập đợt này không
  roomReviewSameClassCount?: number; // Số SV lớp mình đăng ký ôn tập trong phòng thi này
  roomReviewOtherClassCount?: number; // Số SV lớp khác đăng ký ôn tập trong phòng thi này
  roomReviewSameClassMembers?: ExamRoomReviewMember[]; // Danh sách SV lớp mình đăng ký ôn tập trong phòng
  roomReviewOtherClassMembers?: ExamRoomReviewMember[]; // Danh sách SV lớp khác đăng ký ôn tập trong phòng
  [key: string]: any;
}

export interface ExamBatchItem {
  id: number;
  code: string;
  name: string;
  semester?: string | null;
  academicYear?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
  description?: string | null;
  totalRecords?: number;
  totalStudents?: number;
  totalRooms?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginUser {
  id?: number;
  username: string; // Mã sinh viên
  role?: string; // 'admin' | 'lop_truong' | 'admin,lop_truong' | 'sinh_vien'
  roles?: string[]; // Danh sách các vai trò user sở hữu: ['admin', 'lop_truong', 'sinh_vien']
  activeRole?: string; // Vai trò hiện đang kích hoạt sử dụng
  isAdmin?: boolean;
  isMonitor?: boolean;
  password_hash?: string;
  fullName?: string; // Lấy từ Student.hoTen
  phoneNumber?: string; // Lấy từ Student.soDienThoai
  lop?: string; // Lấy từ Student.maLop
  impersonatedBy?: string | null; // Admin gốc đang giả lập tài khoản này
  student?: any;
}

export function isUserMonitor(user?: LoginUser | null): boolean {
  if (!user) return false;
  if (user.isMonitor) return true;
  if (typeof user.role === 'string') {
    const roles = user.role.split(',').map((r) => r.trim().toLowerCase());
    if (roles.includes('lop_truong')) return true;
  }
  if (Array.isArray(user.roles)) {
    if (user.roles.map((r) => String(r).trim().toLowerCase()).includes('lop_truong')) return true;
  }
  return false;
}

export function isUserAdmin(user?: LoginUser | null): boolean {
  if (!user) return false;
  if (user.isAdmin) return true;
  if (typeof user.role === 'string') {
    const roles = user.role.split(',').map((r) => r.trim().toLowerCase());
    if (roles.includes('admin')) return true;
  }
  if (Array.isArray(user.roles)) {
    if (user.roles.map((r) => String(r).trim().toLowerCase()).includes('admin')) return true;
  }
  return false;
}

export interface StudentProfile {
  id?: number;
  maSV: string;
  hoLot?: string;
  ten?: string;
  hoTen?: string;
  gioiTinh?: string | null;
  ngaySinh?: string | null;
  maLop?: string;
  trangThai?: string; // 'DANG_HOC' | 'BAO_LUU' | 'NGHI_HOC' | 'CHUYEN_LOP'
  soDienThoai?: string | null;
  soCMND?: string | null;
  email1?: string | null;
  email2?: string | null;
  noiSinh?: string | null;
  quocTich?: string | null;
  ghiChu?: string;
}

export interface SessionClassCount {
  className: string;
  count: number;
}

export interface ExamSession {
  id: string; // MAPTHI|NgayThi|GioThi|TenMH
  room: string;
  date: string;
  time: string;
  subject: string;
  subjectCode: string;
  examFormat: string;
  batchCode?: string;
  classCounts: SessionClassCount[];
  totalStudents: number;
  records: ExamRecord[];
  activeStudentIds?: string[];
  postponedStudentIds?: string[];
}

export interface ExternalAccountItem {
  id?: number;
  username: string;
  systemKey: string;
  systemName: string;
  systemUrl: string;
  extUsername: string;
  extPassword?: string;
  token?: string | null;
  status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  lastSyncAt?: string | null;
  syncMessage?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExternalSystemConfig {
  key: string;
  name: string;
  url: string;
  description: string;
  placeholderUser: string;
  badgeColor: string;
  iconKey: string;
}

export const AVAILABLE_EXTERNAL_SYSTEMS: ExternalSystemConfig[] = [
  {
    key: 'QLDTTX_PTTC1',
    name: 'Cổng Quản Lý Đào Tạo Từ Xa (PTTC1)',
    url: 'https://qldttx.pttc1.edu.vn/',
    description: 'Hệ thống quản lý đào tạo trực tuyến / từ xa của Học viện Bưu chính Viễn thông Cơ sở 1.',
    placeholderUser: 'Nhập mã sinh viên (Ví dụ: K25DTCN402)',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconKey: 'GraduationCap',
  },
  {
    key: 'LMS_PTTC1',
    name: 'Hệ thống học tập trực tuyến',
    url: 'https://lms.pttc1.edu.vn/',
    description: 'Hệ thống học tập trực tuyến (LMS) của Học viện Công nghệ Bưu chính Viễn thông Cơ sở 1.',
    placeholderUser: 'Nhập mã sinh viên / tên đăng nhập LMS (Ví dụ: K25DTCN402)',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    iconKey: 'BookOpen',
  },
  {
    key: 'SLINK_PTIT',
    name: 'Cổng thông tin PTIT S-Link',
    url: 'https://slink.ptit.edu.vn/',
    description:
      'Cổng thông tin & ứng dụng sinh viên PTIT S-Link (xác thực OAuth). Kết nối bằng Refresh Token để hệ thống tự động gia hạn Access Token và Refresh Token định kỳ.',
    placeholderUser: 'Email sinh viên PTIT (tự động nhận diện từ Refresh Token)',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    iconKey: 'Smartphone',
  },
];

export interface TelegramConfigItem {
  id?: number;
  username: string;
  botToken?: string | null;
  chatId: string;
  threadId?: string | null;
  isEnabled: boolean;
  notifyExamSchedule: boolean;
  notifyClassActivity: boolean;
  notifyQldtAnnouncements?: boolean;
  qldtCheckInterval?: number;
  lastQldtCheckedAt?: string | null;
  notifySlinkAnnouncements?: boolean;
  slinkCheckInterval?: number;
  lastSlinkCheckedAt?: string | null;
  notifyLmsAnnouncements?: boolean;
  lmsCheckInterval?: number;
  lastLmsCheckedAt?: string | null;
  notifyClassSchedule?: boolean;
  classReminderBefore?: number;
  lastTestedAt?: string | null;
  lastTestStatus?: 'SUCCESS' | 'FAILED' | null;
  lastTestError?: string | null;
  botUsername?: string | null;
  botFirstName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SystemTelegramBotInfo {
  isConfigured: boolean;
  botUsername?: string | null;
  botFirstName?: string | null;
  botUrl?: string | null;
  addToGroupUrl?: string | null;
  addToChannelUrl?: string | null;
  updatedAt?: string | null;
}
