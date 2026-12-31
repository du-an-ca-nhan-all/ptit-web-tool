export type GlobalJobType =
  | 'SYNC_TIMETABLE'
  | 'SYNC_GRADES'
  | 'SYNC_LMS'
  | 'SYNC_EXAMS'
  | 'SYNC_SLINK_GRADES'
  | 'SYNC_PROFILE'
  | 'SYNC_CLASSMATE_CONTACTS'
  | 'CHECK_DEFAULT_PASSWORD'
  | 'SYNC_TODAY_EXAMS'
  | 'SYNC_ALL';

export interface EnqueueGlobalSyncOptions {
  jobType: GlobalJobType;
  title?: string;
  triggeredBy?: string; // 'SYSTEM_CRON' | 'ADMIN_MANUAL' | username
  targetUsernames?: string[];
  scheduledTime?: string;
  forceRescan?: boolean;
}

/**
 * Định nghĩa nhãn & tiêu đề cho từng loại Job Global
 */
export const GLOBAL_JOB_DEFINITIONS: Record<
  string,
  { key: string; name: string; shortName: string; description: string; icon: string }
> = {
  SYNC_TIMETABLE: {
    key: 'SYNC_TIMETABLE',
    name: 'Đồng Bộ Lịch Học & Thời Khóa Biểu',
    shortName: 'Đồng bộ Lịch học',
    description: 'Kéo thời khóa biểu & lịch học cá nhân từ Cổng QLDTTX cho toàn bộ sinh viên',
    icon: 'Calendar',
  },
  SYNC_GRADES: {
    key: 'SYNC_GRADES',
    name: 'Đồng Bộ Điểm & Kết Quả Học Tập',
    shortName: 'Đồng bộ Điểm số',
    description: 'Kéo bảng điểm, điểm thành phần & GPA từ Cổng QLDTTX cho toàn bộ sinh viên',
    icon: 'GraduationCap',
  },
  SYNC_LMS: {
    key: 'SYNC_LMS',
    name: 'Đồng Bộ Kết Quả Học Tập LMS PTTC1',
    shortName: 'Đồng bộ LMS',
    description: 'Kéo danh sách khóa học, tiến độ % và điểm quá trình từ Cổng LMS PTTC1',
    icon: 'BookOpen',
  },
  SYNC_EXAMS: {
    key: 'SYNC_EXAMS',
    name: 'Đồng Bộ Lịch Thi Cá Nhân QLDTTX',
    shortName: 'Đồng bộ Lịch thi',
    description: 'Kéo lịch thi cá nhân, phòng thi & báo thay đổi từ Cổng QLDTTX cho toàn bộ sinh viên (7h sáng)',
    icon: 'CalendarDays',
  },
  SYNC_SLINK_GRADES: {
    key: 'SYNC_SLINK_GRADES',
    name: 'Đồng Bộ Kết Quả Học Tập PTIT S-Link',
    shortName: 'Đồng bộ Điểm S-Link',
    description: 'Kéo kết quả học tập, điểm chi tiết & GPA từ Cổng PTIT S-Link cho toàn bộ sinh viên',
    icon: 'Award',
  },
  SYNC_PROFILE: {
    key: 'SYNC_PROFILE',
    name: 'Đồng Bộ Thông Tin Cá Nhân Sinh Viên (QLHT)',
    shortName: 'Đồng bộ Hồ sơ SV',
    description: 'Kéo ngày sinh, giới tính, SĐT, CMND/CCCD, Email 1/2, nơi sinh & quốc tịch từ Cổng QLHT',
    icon: 'UserCheck',
  },
  SYNC_CLASSMATE_CONTACTS: {
    key: 'SYNC_CLASSMATE_CONTACTS',
    name: 'Thu Thập SĐT & Email Từ Tổ Học TKB (10 ngày/lần)',
    shortName: 'Quét SĐT & Email TKB',
    description:
      'Quét danh sách sinh viên học cùng tổ học trên TKB học kỳ từ cả tài khoản đã liên kết QLDTTX lẫn sinh viên đang dùng MK mặc định (bỏ qua tổ học đã quét), đồng bộ Hồ Sơ SV QLHT cho cả 2 nguồn và đồng bộ Điểm QLDTTX cho nhóm MK mặc định',
    icon: 'PhoneCall',
  },
  CHECK_DEFAULT_PASSWORD: {
    key: 'CHECK_DEFAULT_PASSWORD',
    name: 'Kiểm Tra Mật Khẩu Mặc Định QLDTTX (50 ngày/lần)',
    shortName: 'Kiểm tra MK mặc định QLDTTX',
    description:
      'Kiểm tra tài khoản cổng QLDTTX của sinh viên chưa liên kết cổng QLDTTX đang dùng mật khẩu ngày sinh ddmmyyyy và bổ sung hồ sơ trống (tuyệt đối không lưu mật khẩu)',
    icon: 'ShieldAlert',
  },
  SYNC_TODAY_EXAMS: {
    key: 'SYNC_TODAY_EXAMS',
    name: 'Quét Ca Thi Hôm Nay (QLDTTX)',
    shortName: 'Quét ca thi hôm nay',
    description:
      'Kiểm tra biến động phòng thi / ca thi hôm nay cho sinh viên có lịch thi (20-30 phút/lần, mặc định 07:00–20:00 giờ VN)',
    icon: 'Flame',
  },
  SYNC_ALL: {
    key: 'SYNC_ALL',
    name: 'Đồng Bộ Toàn Diện (Lịch học + Điểm + LMS + Lịch thi + S-Link + Hồ sơ SV)',
    shortName: 'Đồng bộ Tất cả',
    description: 'Đồng bộ đồng thời tất cả tác vụ: Lịch học, Điểm số QLDTTX, Khóa học LMS, Lịch thi, Điểm S-Link và Hồ sơ sinh viên QLHT',
    icon: 'Layers',
  },
};
