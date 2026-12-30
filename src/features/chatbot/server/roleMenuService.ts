import { prisma } from '@/src/lib/prisma';
import { CHATBOT_CALLBACK, CHATBOT_ROLE_MENU_LIMITS } from './constants';
import { escapeHtml } from './vietnamDateUtils';
import type {
  ChatbotButton,
  ChatbotLookupScope,
  ChatbotPendingLookupAction,
  ChatbotReply,
  ResolvedChatbotUser,
} from './types';

export interface RoleStudentCandidate {
  maSV: string;
  hoTen: string | null;
  maLop: string | null;
  trangThai?: string | null;
}

export interface RoleMenuServiceDeps {
  findActiveClassMembers: (maLop: string) => Promise<RoleStudentCandidate[]>;
  findStudentByMaSV: (maSV: string) => Promise<RoleStudentCandidate | null>;
  listStudentsInScope: (params: {
    scope: ChatbotLookupScope;
    monitorClass?: string | null;
  }) => Promise<RoleStudentCandidate[]>;
}

const DEFAULT_ROLE_MENU_DEPS: RoleMenuServiceDeps = {
  findActiveClassMembers: (maLop) =>
    prisma.student.findMany({
      where: {
        maLop: maLop.trim(),
        trangThai: 'DANG_HOC',
      },
      select: { maSV: true, hoTen: true, maLop: true, trangThai: true },
    }),
  findStudentByMaSV: (maSV) =>
    prisma.student.findUnique({
      where: { maSV: maSV.trim().toUpperCase() },
      select: { maSV: true, hoTen: true, maLop: true, trangThai: true },
    }),
  listStudentsInScope: async ({ scope, monitorClass }) => {
    if (scope === 'MONITOR') {
      const cleanClass = (monitorClass || '').trim();
      if (!cleanClass) return [];
      return prisma.student.findMany({
        where: { maLop: cleanClass },
        select: { maSV: true, hoTen: true, maLop: true, trangThai: true },
      });
    }
    return prisma.student.findMany({
      select: { maSV: true, hoTen: true, maLop: true, trangThai: true },
    });
  },
};

export function normalizeVietnameseSearchText(input: string): string {
  return (input || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

function compareStudentsVietnameseAZ(a: RoleStudentCandidate, b: RoleStudentCandidate): number {
  const nameA = (a.hoTen || a.maSV || '').trim();
  const nameB = (b.hoTen || b.maSV || '').trim();
  const byName = nameA.localeCompare(nameB, 'vi', { sensitivity: 'base' });
  if (byName !== 0) return byName;
  return a.maSV.localeCompare(b.maSV, 'en', { sensitivity: 'base' });
}

function getActionSlug(action: ChatbotPendingLookupAction): string {
  switch (action) {
    case 'PROFILE':
      return 'profile';
    case 'GRADES':
      return 'grades';
    case 'EXAM':
      return 'exam';
    case 'TIMETABLE':
      return 'tkb';
    case 'LMS':
      return 'lms';
  }
}

function getActionCommandHint(action: ChatbotPendingLookupAction, scope: ChatbotLookupScope): string {
  switch (action) {
    case 'PROFILE':
      return '/tim_sv';
    case 'GRADES':
      return '/tim_diem';
    case 'EXAM':
      return scope === 'ADMIN' ? '/tim_lichthi admin' : '/tim_lichthi';
    case 'TIMETABLE':
      return scope === 'ADMIN' ? '/tim_tkb admin' : '/tim_tkb';
    case 'LMS':
      return scope === 'ADMIN' ? '/tim_lms admin' : '/tim_lms';
  }
}

export function getPendingActionTitle(action: ChatbotPendingLookupAction): string {
  switch (action) {
    case 'PROFILE':
      return 'Hồ sơ sinh viên';
    case 'GRADES':
      return 'Điểm học tập sinh viên';
    case 'EXAM':
      return 'Lịch thi sinh viên';
    case 'TIMETABLE':
      return 'Thời khóa biểu sinh viên';
    case 'LMS':
      return 'Tiến độ học tập LMS sinh viên';
  }
}

function buildLookupButtonForStudent(
  action: ChatbotPendingLookupAction,
  targetMaSV: string,
  label: string
): ChatbotButton {
  const cleanMaSV = targetMaSV.trim().toUpperCase();
  switch (action) {
    case 'PROFILE':
      return {
        label,
        callbackData: `${CHATBOT_CALLBACK.ADMIN_SV_PREFIX}${cleanMaSV}`,
        commandHint: `/sv ${cleanMaSV}`,
      };
    case 'GRADES':
      return {
        label,
        callbackData: `${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}${cleanMaSV}`,
        commandHint: `/diemsv ${cleanMaSV}`,
      };
    case 'EXAM':
      return {
        label,
        callbackData: `${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}${cleanMaSV}:nearest:auto`,
        commandHint: `/lichthisv ${cleanMaSV}`,
      };
    case 'TIMETABLE':
      return {
        label,
        callbackData: `${CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX}${cleanMaSV}:default`,
        commandHint: `/tkbsv ${cleanMaSV}`,
      };
    case 'LMS':
      return {
        label,
        callbackData: `${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}${cleanMaSV}:all`,
        commandHint: `/lmssv ${cleanMaSV}`,
      };
  }
}

/**
 * Shared 1-tap cross-navigation rows attached to every student lookup result (FR-006):
 * - Admin sees all other 4 sections (Hồ sơ, Điểm, Lịch thi, TKB, LMS).
 * - Class Monitor only sees the other 2 permitted sections (Lịch thi, TKB, LMS).
 * - Plus "Tra cứu SV khác", Role Sub-Menu shortcut, and Main Menu.
 */
export function buildStudentLookupQuickNavButtons(params: {
  targetMaSV: string;
  isAdmin: boolean;
  isMonitor: boolean;
  activeSection: ChatbotPendingLookupAction;
}): ChatbotButton[][] {
  const cleanMaSV = params.targetMaSV.trim().toUpperCase();
  const scope: ChatbotLookupScope = params.isAdmin ? 'ADMIN' : 'MONITOR';
  const scopeSlug = scope === 'ADMIN' ? 'adm' : 'mon';

  const allAdminSections: Array<{ action: ChatbotPendingLookupAction; label: string }> = [
    { action: 'PROFILE', label: '👤 Hồ sơ SV' },
    { action: 'GRADES', label: '📊 Điểm SV' },
    { action: 'EXAM', label: '📝 Lịch thi SV' },
    { action: 'TIMETABLE', label: '📅 TKB SV' },
    { action: 'LMS', label: '🎓 Tiến độ LMS' },
  ];

  const monitorSections: Array<{ action: ChatbotPendingLookupAction; label: string }> = [
    { action: 'EXAM', label: '📝 Lịch thi SV' },
    { action: 'TIMETABLE', label: '📅 TKB SV' },
    { action: 'LMS', label: '🎓 Tiến độ LMS' },
  ];

  const allowedSections = params.isAdmin ? allAdminSections : params.isMonitor ? monitorSections : [];
  const otherSections = allowedSections.filter((item) => item.action !== params.activeSection);

  const rows: ChatbotButton[][] = [];
  for (let i = 0; i < otherSections.length; i += 2) {
    const chunk = otherSections.slice(i, i + 2);
    rows.push(
      chunk.map((item) => buildLookupButtonForStudent(item.action, cleanMaSV, item.label))
    );
  }

  const navRow: ChatbotButton[] = [];
  if (params.isAdmin || params.isMonitor) {
    const promptAction: ChatbotPendingLookupAction =
      !params.isAdmin && (params.activeSection === 'PROFILE' || params.activeSection === 'GRADES')
        ? 'EXAM'
        : params.activeSection;
    navRow.push({
      label: '🔍 Tra cứu SV khác',
      callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}${scopeSlug}:${getActionSlug(promptAction)}`,
      commandHint: getActionCommandHint(promptAction, scope),
    });
    navRow.push(
      params.isAdmin
        ? {
            label: '🛡️ Menu Admin',
            callbackData: CHATBOT_CALLBACK.ROLE_ADMIN_MENU,
            commandHint: '/menu_admin',
          }
        : {
            label: '📋 Menu Lớp trưởng',
            callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
            commandHint: '/menu_loptruong',
          }
    );
    rows.push(navRow);
  }

  rows.push([
    { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
  ]);

  return rows;
}

/**
 * Admin Sub-Menu (FR-002): all 5 Admin student lookup buttons + Back to Main Menu.
 */
export function buildAdminMenuReply(user: ResolvedChatbotUser): ChatbotReply {
  return {
    text: [
      '🛡️ <b>MENU QUẢN TRỊ VIÊN (ADMIN)</b>',
      `👤 Tài khoản: <b>${escapeHtml(user.username)}</b>`,
      '',
      'Chọn nghiệp vụ tra cứu sinh viên bên dưới — sau đó bạn chỉ cần nhập trực tiếp <b>Mã SV</b> (ví dụ <code>B25DTCN001</code>) hoặc <b>họ tên sinh viên</b> mà không cần gõ lệnh <code>/</code>.',
    ].join('\n'),
    buttons: [
      [
        {
          label: '🔍 Tra cứu hồ sơ SV',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile`,
          commandHint: '/tim_sv',
        },
        {
          label: '📊 Tra cứu điểm SV',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:grades`,
          commandHint: '/tim_diem',
        },
      ],
      [
        {
          label: '📝 Tra cứu lịch thi SV',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:exam`,
          commandHint: '/tim_lichthi admin',
        },
        {
          label: '📅 Tra cứu TKB SV',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:tkb`,
          commandHint: '/tim_tkb admin',
        },
      ],
      [
        {
          label: '🎓 Tra cứu tiến độ LMS SV',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:lms`,
          commandHint: '/tim_lms admin',
        },
      ],
      [
        {
          label: '↩️ Quay lại Menu chính',
          callbackData: CHATBOT_CALLBACK.MENU,
          commandHint: '/menu',
        },
      ],
    ],
    telegramCommandSync: {
      mode: 'SYNC',
      isAdmin: user.isAdmin,
      isMonitor: user.isMonitor,
    },
  };
}

/**
 * Class Monitor Sub-Menu (FR-003): managed class name + class picker + 3 permitted lookups.
 * Never includes Admin-only Profile or Grades buttons.
 */
export function buildMonitorMenuReply(user: ResolvedChatbotUser): ChatbotReply {
  const maLop = (user.maLop || '').trim();
  if (!maLop) {
    return {
      text: [
        '📋 <b>MENU LỚP TRƯỞNG</b>',
        '',
        '⚠️ Tài khoản Lớp trưởng của bạn hiện <b>chưa được gắn Mã lớp quản lý</b> trên hệ thống nên chưa thể xem danh sách hoặc tra cứu thành viên lớp.',
        '👉 Vui lòng liên hệ Quản trị viên để cập nhật mã lớp quản lý cho tài khoản.',
      ].join('\n'),
      buttons: [
        [
          {
            label: '↩️ Quay lại Menu chính',
            callbackData: CHATBOT_CALLBACK.MENU,
            commandHint: '/menu',
          },
        ],
      ],
      telegramCommandSync: {
        mode: 'SYNC',
        isAdmin: user.isAdmin,
        isMonitor: user.isMonitor,
      },
    };
  }

  return {
    text: [
      `📋 <b>MENU LỚP TRƯỞNG — LỚP ${escapeHtml(maLop)}</b>`,
      `👤 Tài khoản: <b>${escapeHtml(user.username)}</b>`,
      '',
      'Bạn có thể bấm <b>👥 Chọn sinh viên trong lớp</b> để chạm trực tiếp vào tên bạn cùng lớp, hoặc bấm một mục tra cứu rồi nhập <b>Mã SV / họ tên</b> (chỉ áp dụng cho sinh viên trong lớp quản lý).',
    ].join('\n'),
    buttons: [
      [
        {
          label: '👥 Chọn sinh viên trong lớp',
          callbackData: `${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}1`,
          commandHint: '/lop_sv',
        },
      ],
      [
        {
          label: '📝 Tra cứu lịch thi SV lớp',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:exam`,
          commandHint: '/tim_lichthi',
        },
      ],
      [
        {
          label: '📅 Tra cứu TKB SV lớp',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:tkb`,
          commandHint: '/tim_tkb',
        },
        {
          label: '🎓 Tra cứu tiến độ LMS SV lớp',
          callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:lms`,
          commandHint: '/tim_lms',
        },
      ],
      [
        {
          label: '↩️ Quay lại Menu chính',
          callbackData: CHATBOT_CALLBACK.MENU,
          commandHint: '/menu',
        },
      ],
    ],
    telegramCommandSync: {
      mode: 'SYNC',
      isAdmin: user.isAdmin,
      isMonitor: user.isMonitor,
    },
  };
}

/**
 * Prompt reply when entering pending lookup input state (FR-004, Q3).
 */
export function buildPendingLookupPromptReply(params: {
  action: ChatbotPendingLookupAction;
  scope: ChatbotLookupScope;
  maLop?: string | null;
}): ChatbotReply {
  const actionTitle = getPendingActionTitle(params.action);
  const scopeNote =
    params.scope === 'ADMIN'
      ? 'Phạm vi: <b>Toàn hệ thống (Quản trị viên)</b>'
      : `Phạm vi: <b>Lớp ${escapeHtml((params.maLop || '').trim())} (Lớp trưởng)</b>`;

  const backButton: ChatbotButton =
    params.scope === 'ADMIN'
      ? {
          label: '🛡️ Menu Quản trị viên',
          callbackData: CHATBOT_CALLBACK.ROLE_ADMIN_MENU,
          commandHint: '/menu_admin',
        }
      : {
          label: '📋 Menu Lớp trưởng',
          callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
          commandHint: '/menu_loptruong',
        };

  return {
    text: [
      `🔎 <b>TRA CỨU: ${escapeHtml(actionTitle.toUpperCase())}</b>`,
      scopeNote,
      '',
      '👉 Vui lòng nhập trực tiếp <b>Mã sinh viên</b> (ví dụ: <code>B25DTCN001</code>) hoặc <b>họ tên sinh viên</b> (có dấu hoặc không dấu, ví dụ: <code>Nguyen Van An</code>) — không cần gõ lệnh <code>/</code>.',
      '<i>Trạng thái chờ tự động hủy sau 5 phút, hoặc bấm ❌ Hủy bất cứ lúc nào.</i>',
    ].join('\n'),
    buttons: [
      [
        {
          label: '❌ Hủy',
          callbackData: CHATBOT_CALLBACK.CANCEL_PENDING,
          commandHint: '/huy',
        },
        backButton,
      ],
    ],
  };
}

/**
 * Paginated Class Member Picker for Class Monitors (FR-005).
 * Lists active (DANG_HOC) students in the monitor's managed class, sorted A->Z, 8 per page.
 */
export async function buildMonitorClassMembersReply(params: {
  user: ResolvedChatbotUser;
  page: number;
  deps?: Partial<RoleMenuServiceDeps>;
}): Promise<ChatbotReply> {
  const d: RoleMenuServiceDeps = { ...DEFAULT_ROLE_MENU_DEPS, ...(params.deps || {}) };
  const maLop = (params.user.maLop || '').trim();

  if (!maLop) {
    return buildMonitorMenuReply(params.user);
  }

  const members = await d.findActiveClassMembers(maLop);
  const sorted = [...members].sort(compareStudentsVietnameseAZ);

  if (sorted.length === 0) {
    return {
      text: [
        `👥 <b>DANH SÁCH SINH VIÊN LỚP ${escapeHtml(maLop)}</b>`,
        '',
        'ℹ️ Hiện chưa có sinh viên đang học nào thuộc lớp này trên hệ thống.',
      ].join('\n'),
      buttons: [
        [
          {
            label: '📋 Menu Lớp trưởng',
            callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
            commandHint: '/menu_loptruong',
          },
          {
            label: '🏠 Menu chính',
            callbackData: CHATBOT_CALLBACK.MENU,
            commandHint: '/menu',
          },
        ],
      ],
    };
  }

  const pageSize = CHATBOT_ROLE_MENU_LIMITS.CLASS_PICKER_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(Math.max(1, Math.floor(params.page || 1)), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = sorted.slice(startIdx, startIdx + pageSize);

  const rows: ChatbotButton[][] = pageItems.map((student) => {
    const displayName = (student.hoTen || student.maSV).trim();
    return [
      {
        label: `👤 ${displayName} (${student.maSV})`,
        callbackData: `${CHATBOT_CALLBACK.MONITOR_PICK_SV_PREFIX}${student.maSV}:${safePage}`,
        commandHint: `/chon_sv ${student.maSV}`,
      },
    ];
  });

  if (totalPages > 1) {
    const navRow: ChatbotButton[] = [];
    if (safePage > 1) {
      navRow.push({
        label: '⬅️ Trang trước',
        callbackData: `${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}${safePage - 1}`,
        commandHint: `/lop_sv ${safePage - 1}`,
      });
    }
    if (safePage < totalPages) {
      navRow.push({
        label: '➡️ Trang sau',
        callbackData: `${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}${safePage + 1}`,
        commandHint: `/lop_sv ${safePage + 1}`,
      });
    }
    if (navRow.length > 0) {
      rows.push(navRow);
    }
  }

  rows.push([
    {
      label: '📋 Menu Lớp trưởng',
      callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
      commandHint: '/menu_loptruong',
    },
    {
      label: '🏠 Menu chính',
      callbackData: CHATBOT_CALLBACK.MENU,
      commandHint: '/menu',
    },
  ]);

  return {
    text: [
      `👥 <b>DANH SÁCH SINH VIÊN LỚP ${escapeHtml(maLop)}</b>`,
      `📄 Trang <b>${safePage}/${totalPages}</b> • Tổng <b>${sorted.length}</b> sinh viên đang học`,
      '',
      'Chạm vào một sinh viên bên dưới để xem ngay <b>Lịch thi</b>, <b>Thời khóa biểu</b> hoặc <b>Tiến độ LMS</b>:',
    ].join('\n'),
    buttons: rows,
  };
}

/**
 * Displays immediate 1-tap academic view choices after a Class Monitor selects a student
 * from the class member list (FR-005).
 */
export async function buildMonitorSelectedStudentReply(params: {
  user: ResolvedChatbotUser;
  targetMaSV: string;
  returnPage: number;
  deps?: Partial<RoleMenuServiceDeps>;
}): Promise<ChatbotReply> {
  const d: RoleMenuServiceDeps = { ...DEFAULT_ROLE_MENU_DEPS, ...(params.deps || {}) };
  const cleanMaSV = params.targetMaSV.trim().toUpperCase();
  const monitorClass = (params.user.maLop || '').trim().toUpperCase();

  if (!monitorClass) {
    return buildMonitorMenuReply(params.user);
  }

  const student = await d.findStudentByMaSV(cleanMaSV);
  const studentClass = (student?.maLop || '').trim().toUpperCase();

  // Strict class boundary check (never leaks out-of-class existence to Monitor)
  if (!student || (!params.user.isAdmin && studentClass !== monitorClass)) {
    return {
      text:
        `🚫 Lớp trưởng chỉ được chọn và tra cứu sinh viên thuộc lớp quản lý (<b>${escapeHtml(monitorClass)}</b>).\n` +
        'Vui lòng chọn lại sinh viên trong danh sách lớp.',
      buttons: [
        [
          {
            label: '👥 Danh sách lớp',
            callbackData: `${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}1`,
            commandHint: '/lop_sv',
          },
          {
            label: '🏠 Menu chính',
            callbackData: CHATBOT_CALLBACK.MENU,
            commandHint: '/menu',
          },
        ],
      ],
    };
  }

  const displayName = (student.hoTen || student.maSV).trim();
  const rows: ChatbotButton[][] = [
    [
      buildLookupButtonForStudent('EXAM', student.maSV, '📝 Lịch thi'),
      buildLookupButtonForStudent('TIMETABLE', student.maSV, '📅 Thời khóa biểu'),
    ],
    [buildLookupButtonForStudent('LMS', student.maSV, '🎓 Tiến độ LMS')],
  ];

  // Combined Admin + Class Monitor also gets direct Admin Hồ sơ & Điểm shortcuts (FR-005)
  if (params.user.isAdmin) {
    rows.push([
      buildLookupButtonForStudent('PROFILE', student.maSV, '🔍 Hồ sơ SV (Admin)'),
      buildLookupButtonForStudent('GRADES', student.maSV, '📊 Bảng điểm SV (Admin)'),
    ]);
  }

  const safeReturnPage = Math.max(1, Math.floor(params.returnPage || 1));
  rows.push([
    {
      label: '👥 Quay lại danh sách lớp',
      callbackData: `${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}${safeReturnPage}`,
      commandHint: `/lop_sv ${safeReturnPage}`,
    },
    {
      label: '📋 Menu Lớp trưởng',
      callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
      commandHint: '/menu_loptruong',
    },
  ]);

  return {
    text: [
      `👤 <b>SINH VIÊN ĐÃ CHỌN</b>`,
      `• Họ và tên: <b>${escapeHtml(displayName)}</b>`,
      `• Mã sinh viên: <code>${escapeHtml(student.maSV)}</code>`,
      `• Lớp quản lý: <b>${escapeHtml(student.maLop || monitorClass)}</b>`,
      '',
      'Chọn mục thông tin muốn xem bên dưới:',
    ].join('\n'),
    buttons: rows,
  };
}

export interface StudentSearchResult {
  kind: 'TOO_SHORT' | 'EXACT' | 'SINGLE' | 'MULTIPLE' | 'EMPTY';
  matches: RoleStudentCandidate[];
  totalMatches: number;
}

/**
 * Searches students within the caller's strictly allowed RBAC scope (FR-004, Q3):
 * - Accepts exact Mã SV (case-insensitive) OR Vietnamese accent-insensitive name / partial Mã SV.
 * - Monitor scope ONLY queries students inside monitorClass (zero existence leakage).
 */
export async function searchStudentsForPendingLookup(params: {
  query: string;
  scope: ChatbotLookupScope;
  monitorClass?: string | null;
  deps?: Partial<RoleMenuServiceDeps>;
}): Promise<StudentSearchResult> {
  const d: RoleMenuServiceDeps = { ...DEFAULT_ROLE_MENU_DEPS, ...(params.deps || {}) };
  const rawTrimmed = (params.query || '').trim();
  const normalizedQuery = normalizeVietnameseSearchText(rawTrimmed);

  if (normalizedQuery.length < CHATBOT_ROLE_MENU_LIMITS.MIN_SEARCH_QUERY_LENGTH) {
    return { kind: 'TOO_SHORT', matches: [], totalMatches: 0 };
  }

  const candidates = await d.listStudentsInScope({
    scope: params.scope,
    monitorClass: params.monitorClass,
  });

  // Extra defense-in-depth class filter for MONITOR scope
  const monitorUpper = (params.monitorClass || '').trim().toUpperCase();
  const scopedCandidates =
    params.scope === 'MONITOR'
      ? candidates.filter((s) => (s.maLop || '').trim().toUpperCase() === monitorUpper && monitorUpper.length > 0)
      : candidates;

  const upperQuery = rawTrimmed.toUpperCase();
  const exactMatch = scopedCandidates.find((s) => s.maSV.trim().toUpperCase() === upperQuery);
  if (exactMatch) {
    return { kind: 'EXACT', matches: [exactMatch], totalMatches: 1 };
  }

  const matched = scopedCandidates
    .filter((s) => {
      const normMaSV = normalizeVietnameseSearchText(s.maSV);
      const normName = normalizeVietnameseSearchText(s.hoTen || '');
      return normMaSV.includes(normalizedQuery) || normName.includes(normalizedQuery);
    })
    .sort(compareStudentsVietnameseAZ);

  if (matched.length === 0) {
    return { kind: 'EMPTY', matches: [], totalMatches: 0 };
  }
  if (matched.length === 1) {
    return { kind: 'SINGLE', matches: [matched[0]], totalMatches: 1 };
  }

  return {
    kind: 'MULTIPLE',
    matches: matched.slice(0, CHATBOT_ROLE_MENU_LIMITS.MAX_SEARCH_SUGGESTIONS),
    totalMatches: matched.length,
  };
}

/**
 * Renders up to 8 clickable student suggestion buttons when quick search matches multiple students (Q3).
 */
export function buildPendingSearchSuggestionsReply(params: {
  query: string;
  action: ChatbotPendingLookupAction;
  scope: ChatbotLookupScope;
  matches: RoleStudentCandidate[];
  totalMatches: number;
}): ChatbotReply {
  const actionTitle = getPendingActionTitle(params.action);
  const limited = params.matches.slice(0, CHATBOT_ROLE_MENU_LIMITS.MAX_SEARCH_SUGGESTIONS);

  const rows: ChatbotButton[][] = limited.map((student) => {
    const name = (student.hoTen || student.maSV).trim();
    const classPart = params.scope === 'ADMIN' && student.maLop ? ` • ${student.maLop}` : '';
    const label = `👤 ${name} (${student.maSV}${classPart})`;
    return [buildLookupButtonForStudent(params.action, student.maSV, label)];
  });

  rows.push([
    {
      label: '❌ Hủy tra cứu',
      callbackData: CHATBOT_CALLBACK.CANCEL_PENDING,
      commandHint: '/huy',
    },
    params.scope === 'ADMIN'
      ? {
          label: '🛡️ Menu Admin',
          callbackData: CHATBOT_CALLBACK.ROLE_ADMIN_MENU,
          commandHint: '/menu_admin',
        }
      : {
          label: '📋 Menu Lớp trưởng',
          callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
          commandHint: '/menu_loptruong',
        },
  ]);

  const overflowNote =
    params.totalMatches > limited.length
      ? `\n<i>Đang hiển thị ${limited.length}/${params.totalMatches} kết quả đầu tiên. Bạn có thể nhập thêm tên hoặc Mã SV để thu hẹp.</i>`
      : '';

  return {
    text:
      `🔎 <b>TÌM THẤY ${params.totalMatches} SINH VIÊN KHỚP "${escapeHtml(params.query)}"</b>\n` +
      `📌 Chức năng: <b>${escapeHtml(actionTitle)}</b>\n\n` +
      'Chạm vào sinh viên bạn muốn xem kết quả ngay (hoặc nhập tiếp từ khóa chi tiết hơn):' +
      overflowNote,
    buttons: rows,
  };
}
