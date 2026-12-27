export type StudentAcademicStatus = 'DANG_HOC' | 'BAO_LUU' | 'NGHI_HOC' | 'CHUYEN_LOP';

export type PortalConnectionStatus = 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE';

export type TelegramConfigStatus = 'ENABLED' | 'DISABLED' | 'NONE';

export type DefaultPasswordCheckStatus =
  | 'UNCHECKED'
  | 'USING_DEFAULT'
  | 'CHANGED'
  | 'INVALID_DOB'
  | 'ERROR';

export type AdminStudentsSortBy =
  | 'maSV'
  | 'ten'
  | 'maLop'
  | 'lastLogin'
  | 'gpa'
  | 'createdAt';

export type SortDirection = 'asc' | 'desc';

export type StatsScope = 'GLOBAL' | 'FILTERED';

export type AdminSyncTarget =
  | 'PROFILE'
  | 'TIMETABLE'
  | 'GRADES_QLDT'
  | 'GRADES_SLINK'
  | 'LMS';

export type ColumnPresetKey =
  | 'OVERVIEW'
  | 'PROFILE_CONTACT'
  | 'ACCOUNT_SECURITY'
  | 'PORTALS_TELEGRAM'
  | 'ACADEMIC_EXAM'
  | 'ALL';

export type AdminStudentColumnKey =
  | 'gioiTinh'
  | 'ngaySinh'
  | 'soCMND'
  | 'noiSinh'
  | 'quocTich'
  | 'maLop'
  | 'trangThai'
  | 'soDienThoai'
  | 'email1'
  | 'email2'
  | 'accountStatus'
  | 'accountRoles'
  | 'lastLogin'
  | 'qldttxDefaultPwd'
  | 'portalQldttx'
  | 'portalSlink'
  | 'portalLms'
  | 'telegram'
  | 'gpa'
  | 'lmsProgress'
  | 'registeredCourses'
  | 'examCount'
  | 'ghiChu'
  | 'createdAt';

export interface PortalStatusSummary {
  status: PortalConnectionStatus;
  extUsername: string | null;
  lastSyncAt: string | null;
  syncMessage: string | null;
}

export interface AdminStudentAccountSummary {
  exists: boolean;
  userId: number | null;
  role: string | null;
  roles: string[];
  isActive: boolean;
  hasPassword: boolean;
  lastLogin: string | null;
  createdAt: string | null;
}

export interface AdminStudentTelegramSummary {
  status: TelegramConfigStatus;
  chatId: string | null;
  botUsername: string | null;
  lastTestStatus: string | null;
  lastTestedAt: string | null;
}

export interface AdminStudentDefaultPasswordSummary {
  status: DefaultPasswordCheckStatus;
  checkedAt: string | null;
  error: string | null;
  isQldttxLinked?: boolean;
}

export interface AdminStudentAcademicSummary {
  gpa4: number | null;
  gpa10: number | null;
  creditsAcc: number | null;
  classification: string | null;
  gradeSource: 'QLDTTX' | 'SLINK' | null;
  gradesLastPulledAt: string | null;
  lmsEnrolled: number | null;
  lmsCompleted: number | null;
  lmsCompletedActivities: number | null;
  lmsDueActivities: number | null;
  lmsLastPulledAt: string | null;
  registeredCoursesCount: number | null;
  registeredCredits: number | null;
  timetableSubjectsCount: number | null;
  examCount: number;
}

export interface AdminStudentRow {
  id: number;
  maSV: string;
  hoLot: string;
  ten: string;
  hoTen: string;
  gioiTinh: string | null;
  ngaySinh: string | null;
  noiSinh: string | null;
  quocTich: string | null;
  soCMND: string | null;
  maLop: string | null;
  trangThai: StudentAcademicStatus | string;
  soDienThoai: string | null;
  email1: string | null;
  email2: string | null;
  ghiChu: string | null;
  createdAt: string;
  updatedAt: string;
  account: AdminStudentAccountSummary;
  defaultPasswordCheck: AdminStudentDefaultPasswordSummary;
  portals: {
    qldttx: PortalStatusSummary;
    slink: PortalStatusSummary;
    lms: PortalStatusSummary;
  };
  telegram: AdminStudentTelegramSummary;
  academic: AdminStudentAcademicSummary;
}

export interface AdminStudentsStats {
  totalStudents: number;
  totalClasses: number;
  unassignedClassCount: number;
  byStatus: {
    DANG_HOC: number;
    BAO_LUU: number;
    NGHI_HOC: number;
    CHUYEN_LOP: number;
  };
  byGender: {
    male: number;
    female: number;
    other: number;
  };
  withAccount: number;
  withoutAccount: number;
  activeAccounts: number;
  lockedAccounts: number;
  withPassword: number;
  withoutPassword: number;
  loggedInEver: number;
  neverLoggedIn: number;
  activeLast7Days: number;
  activeLast30Days: number;
  byRole: {
    admin: number;
    monitor: number;
    studentOnly: number;
  };
  withPhone: number;
  missingPhone: number;
  withEmail: number;
  missingEmail: number;
  withCccd: number;
  missingCccd: number;
  portals: {
    qldttx: { connected: number; error: number; total: number };
    slink: { connected: number; error: number; total: number };
    lms: { connected: number; error: number; total: number };
  };
  telegram: {
    enabled: number;
    disabled: number;
    none: number;
  };
  defaultPassword: {
    usingDefault: number;
    changed: number;
    unchecked: number;
    invalidDob: number;
    error: number;
    checkedTotal: number;
    eligibleWithoutAccount: number;
  };
  withGrades: number;
  withLms: number;
  withExams: number;
}

export interface AdminStudentDeleteGuard {
  canDelete: boolean;
  isSelf: boolean;
  blockReasons: string[];
  counts: {
    examRecords: number;
    envelopeConfirmations: number;
    hasUserAccount: boolean;
    externalAccounts: number;
    hasTelegram: boolean;
    hasGrades: boolean;
    hasTimetable: boolean;
    hasLms: boolean;
    courseRegistrations: number;
  };
}

export interface AdminStudentDetail extends AdminStudentRow {
  externalAccountsDetail: Array<{
    id: number;
    systemKey: string;
    systemName: string;
    systemUrl: string;
    extUsername: string;
    status: string;
    lastSyncAt: string | null;
    syncMessage: string | null;
    tokenExpiresAt: string | null;
    refreshTokenExpiresAt: string | null;
    lastTokenRefreshedAt: string | null;
  }>;
  telegramDetail: {
    isEnabled: boolean;
    chatId: string;
    threadId: string | null;
    botUsername: string | null;
    botFirstName: string | null;
    notifyExamSchedule: boolean;
    notifyClassActivity: boolean;
    notifyQldtAnnouncements: boolean;
    notifySlinkAnnouncements: boolean;
    notifyLmsAnnouncements: boolean;
    notifyClassSchedule: boolean;
    lastTestedAt: string | null;
    lastTestStatus: string | null;
    lastTestError: string | null;
  } | null;
  gradesQldt: {
    gpa4: number | null;
    gpa10: number | null;
    creditsAcc: number;
    creditsPassed: number;
    creditsReg: number;
    classification: string | null;
    totalSubjects: number;
    totalPassed: number;
    totalFailed: number;
    totalInProgress: number;
    lastPulledAt: string | null;
  } | null;
  gradesSlink: {
    gpa4: number | null;
    gpa10: number | null;
    creditsAcc: number;
    creditsPassed: number;
    creditsReg: number;
    classification: string | null;
    maKhoaNganh: string | null;
    tenKhoaNganh: string | null;
    totalSubjects: number;
    totalPassed: number;
    totalFailed: number;
    totalInProgress: number;
    lastPulledAt: string | null;
  } | null;
  timetableDetail: {
    semesterId: number | null;
    semesterName: string | null;
    totalSubjects: number;
    totalEvents: number;
    lastPulledAt: string | null;
  } | null;
  courseRegistrationDetail: {
    classCode: string;
    totalCourses: number;
    totalCredits: number;
    tuitionFee: number;
    lastPulledAt: string | null;
  } | null;
  examRecords: Array<{
    id: number;
    maMH: string | null;
    tenMH: string | null;
    ngayThi: string | null;
    gioThi: string | null;
    mapThi: string | null;
    maHTThi: string | null;
    isPostponed: boolean;
  }>;
  recentActivities: Array<{
    id: number;
    username: string | null;
    action: string;
    targetType: string | null;
    targetId: string | null;
    description: string;
    ipAddress: string | null;
    createdAt: string;
  }>;
  deleteGuard: AdminStudentDeleteGuard;
}

export interface AdminStudentsFilterState {
  search: string;
  classCode: string;
  status: string;
  gender: string;
  accountState: 'ALL' | 'HAS_ACCOUNT' | 'NO_ACCOUNT';
  accountActive: 'ALL' | 'ACTIVE' | 'LOCKED';
  passwordState: 'ALL' | 'HAS_PASSWORD' | 'NO_PASSWORD';
  role: 'ALL' | 'admin' | 'lop_truong' | 'sinh_vien_only';
  loginRecency: 'ALL' | 'LOGGED_IN' | 'NEVER' | 'LAST_7D' | 'LAST_30D';
  phoneState: 'ALL' | 'HAS' | 'MISSING';
  emailState: 'ALL' | 'HAS' | 'MISSING';
  cccdState: 'ALL' | 'HAS' | 'MISSING';
  qldttxStatus: 'ALL' | 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE';
  slinkStatus: 'ALL' | 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE';
  lmsStatus: 'ALL' | 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE';
  telegramState: 'ALL' | 'ENABLED' | 'DISABLED' | 'NONE';
  defaultPwdStatus: 'ALL' | DefaultPasswordCheckStatus;
  hasExams: 'ALL' | 'YES' | 'NO';
  hasGrades: 'ALL' | 'YES' | 'NO';
  sortBy: AdminStudentsSortBy;
  sortDir: SortDirection;
}

export interface AdminClassOption {
  classCode: string;
  count: number;
}

export interface AdminStudentsListResponse {
  success: boolean;
  activeBatchCode: string | null;
  students: AdminStudentRow[];
  classes: AdminClassOption[];
  globalStats: AdminStudentsStats;
  filteredStats: AdminStudentsStats | null;
  hasActiveFilters: boolean;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminStudentSyncTargetResult {
  target: AdminSyncTarget;
  label: string;
  status: 'SUCCESS' | 'SKIPPED' | 'ERROR';
  message: string;
  durationMs: number;
}
