import { prisma } from '@/src/lib/prisma';
import { getUserRoles } from '@/src/lib/auth';
import { hasValidQldttxLinkForAccounts } from '@/src/features/external-portal/utils/qldttxLinkEligibility';
import { CHATBOT_CALLBACK } from './constants';
import { buildStudentLookupQuickNavButtons } from './roleMenuService';
import type { ChatbotReply } from './types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function displayOrMissing(value?: string | null): string {
  const clean = (value || '').trim();
  if (!clean || clean.toLowerCase() === 'null' || clean.toLowerCase() === 'undefined') {
    return 'Chưa cập nhật';
  }
  return escapeHtml(clean);
}

/**
 * Masks sensitive national ID numbers (CCCD/CMND) so raw digits are never exposed in chat history.
 */
export function maskSensitiveIdNumber(raw?: string | null): string {
  const clean = (raw || '').trim();
  if (!clean || clean.toLowerCase() === 'null') return 'Chưa cập nhật';
  if (clean.length <= 4) return '••••••••';
  const visibleTail = clean.slice(-4);
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${visibleTail}`;
}

export function formatStudentStatusLabel(status?: string | null): string {
  switch ((status || '').trim().toUpperCase()) {
    case 'DANG_HOC':
      return 'Đang học';
    case 'BAO_LUU':
      return 'Bảo lưu';
    case 'NGHI_HOC':
      return 'Nghỉ học';
    case 'CHUYEN_LOP':
      return 'Chuyển lớp';
    default:
      return status ? escapeHtml(status) : 'Chưa cập nhật';
  }
}

export function formatRoleLabel(role?: string | null): string {
  const roles = getUserRoles(role);
  const labels: string[] = [];
  if (roles.includes('admin')) labels.push('Quản trị viên');
  if (roles.includes('lop_truong')) labels.push('Lớp trưởng');
  if (labels.length === 0 || roles.includes('sinh_vien')) labels.push('Sinh viên');
  return labels.join(' • ');
}

export interface ProfileDataRecord {
  user: {
    id: number;
    username: string;
    role: string;
    isActive: boolean;
    externalAccounts: Array<{
      systemKey: string;
      status: string;
      extUsername: string;
      extPassword: string | null;
      token: string | null;
      refreshToken: string | null;
    }>;
  } | null;
  student: {
    maSV: string;
    hoTen: string | null;
    ngaySinh: string | null;
    gioiTinh: string | null;
    maLop: string | null;
    trangThai: string | null;
    soDienThoai: string | null;
    soCMND: string | null;
    email1: string | null;
    email2: string | null;
    noiSinh: string | null;
    quocTich: string | null;
  } | null;
}

export interface ProfileFormatterDeps {
  loadUserProfile: (username: string) => Promise<ProfileDataRecord>;
  loadStudentByMaSV: (maSV: string) => Promise<ProfileDataRecord>;
}

const DEFAULT_PROFILE_DEPS: ProfileFormatterDeps = {
  loadUserProfile: async (username) => {
    const clean = username.trim();
    const user = await prisma.user.findUnique({
      where: { username: clean },
      select: {
        id: true,
        username: true,
        role: true,
        isActive: true,
        student: {
          select: {
            maSV: true,
            hoTen: true,
            ngaySinh: true,
            gioiTinh: true,
            maLop: true,
            trangThai: true,
            soDienThoai: true,
            soCMND: true,
            email1: true,
            email2: true,
            noiSinh: true,
            quocTich: true,
          },
        },
        externalAccounts: {
          select: {
            systemKey: true,
            status: true,
            extUsername: true,
            extPassword: true,
            token: true,
            refreshToken: true,
          },
        },
      },
    });
    return {
      user: user
        ? {
            id: user.id,
            username: user.username,
            role: user.role,
            isActive: user.isActive,
            externalAccounts: user.externalAccounts,
          }
        : null,
      student: user?.student || null,
    };
  },
  loadStudentByMaSV: async (maSV) => {
    const clean = maSV.trim().toUpperCase();
    const student = await prisma.student.findUnique({
      where: { maSV: clean },
      select: {
        maSV: true,
        hoTen: true,
        ngaySinh: true,
        gioiTinh: true,
        maLop: true,
        trangThai: true,
        soDienThoai: true,
        soCMND: true,
        email1: true,
        email2: true,
        noiSinh: true,
        quocTich: true,
        user: {
          select: {
            id: true,
            username: true,
            role: true,
            isActive: true,
            externalAccounts: {
              select: {
                systemKey: true,
                status: true,
                extUsername: true,
                extPassword: true,
                token: true,
                refreshToken: true,
              },
            },
          },
        },
      },
    });

    if (!student) return { user: null, student: null };
    return {
      student,
      user: student.user || null,
    };
  },
};

function formatPortalStatuses(
  externalAccounts: Array<{
    systemKey: string;
    status: string;
    extUsername: string;
    extPassword: string | null;
    token: string | null;
    refreshToken: string | null;
  }>
): string {
  const hasQldttx = hasValidQldttxLinkForAccounts(externalAccounts);
  const hasSlink = externalAccounts.some(
    (acc) => acc.systemKey === 'SLINK_PTIT' && Boolean(acc.token || acc.refreshToken)
  );
  const hasLms = externalAccounts.some(
    (acc) => acc.systemKey === 'LMS_PTTC1' && Boolean(acc.token || acc.extPassword)
  );

  return [
    `• QLDTTX: ${hasQldttx ? '✅ Đã liên kết' : '⚪ Chưa liên kết'}`,
    `• PTIT S-Link: ${hasSlink ? '✅ Đã liên kết' : '⚪ Chưa liên kết'}`,
    `• LMS PTTC1: ${hasLms ? '✅ Đã liên kết' : '⚪ Chưa liên kết'}`,
  ].join('\n');
}

function formatProfileLines(params: {
  header: string;
  username: string;
  data: ProfileDataRecord;
}): string {
  const { header, username, data } = params;
  const student = data.student;
  const user = data.user;

  if (!student) {
    // Admin or system account without linked Student record (US2/AC4)
    const lines = [
      `👤 <b>${escapeHtml(header)}</b>`,
      `• Tài khoản: <b>${escapeHtml(user?.username || username)}</b>`,
      `• Vai trò: ${formatRoleLabel(user?.role)}`,
      `• Trạng thái tài khoản: ${user?.isActive === false ? '🔒 Đã khóa' : '✅ Đang hoạt động'}`,
      `• Hồ sơ sinh viên: Chưa gắn hồ sơ sinh viên`,
    ];
    if (user?.externalAccounts) {
      lines.push('', '🔗 <b>Trạng thái liên kết cổng trường</b>', formatPortalStatuses(user.externalAccounts));
    }
    return lines.join('\n');
  }

  const emails = [student.email1, student.email2]
    .map((e) => (e || '').trim())
    .filter((e) => e && e.toLowerCase() !== 'null');
  const emailDisplay = emails.length > 0 ? escapeHtml(emails.join(' / ')) : 'Chưa cập nhật';

  const lines = [
    `👤 <b>${escapeHtml(header)}</b>`,
    `• Họ và tên: <b>${displayOrMissing(student.hoTen)}</b>`,
    `• Mã sinh viên: <code>${escapeHtml(student.maSV)}</code>`,
    `• Lớp quản lý: ${displayOrMissing(student.maLop)}`,
    `• Ngày sinh: ${displayOrMissing(student.ngaySinh)}`,
    `• Giới tính: ${displayOrMissing(student.gioiTinh)}`,
    `• Trạng thái học tập: ${formatStudentStatusLabel(student.trangThai)}`,
    `• Số điện thoại: ${displayOrMissing(student.soDienThoai)}`,
    `• Email: ${emailDisplay}`,
    `• Nơi sinh: ${displayOrMissing(student.noiSinh)}`,
    `• Số CCCD/CMND: ${maskSensitiveIdNumber(student.soCMND)}`,
    `• Vai trò hệ thống: ${user ? formatRoleLabel(user.role) : 'Chưa có tài khoản web'}`,
  ];

  lines.push(
    '',
    '🔗 <b>Trạng thái liên kết cổng trường</b>',
    formatPortalStatuses(user?.externalAccounts || [])
  );

  return lines.join('\n');
}

/**
 * Formats the authenticated user's own profile for Telegram/Zalo Bot.
 */
export async function buildSelfProfileReply(
  username: string,
  deps?: Partial<ProfileFormatterDeps>
): Promise<ChatbotReply> {
  const d: ProfileFormatterDeps = { ...DEFAULT_PROFILE_DEPS, ...(deps || {}) };
  const data = await d.loadUserProfile(username);

  if (!data.user && !data.student) {
    return {
      text: '⚠️ Không tìm thấy hồ sơ tài khoản của bạn trên hệ thống. Vui lòng thử lại hoặc kiểm tra trên trang web.',
    };
  }

  return {
    text: formatProfileLines({
      header: 'THÔNG TIN CÁ NHÂN HIỆN TẠI',
      username,
      data,
    }),
    buttons: [
      [
        { label: '📊 Xem điểm', callbackData: CHATBOT_CALLBACK.GRADES_QLDTTX, commandHint: '/diem' },
        { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
      ],
    ],
  };
}

/**
 * Admin-only: formats any student's profile by Mã sinh viên (with masked CCCD/CMND).
 */
export async function buildAdminStudentProfileReply(
  targetMaSV: string,
  deps?: Partial<ProfileFormatterDeps>
): Promise<{ found: boolean; reply: ChatbotReply }> {
  const d: ProfileFormatterDeps = { ...DEFAULT_PROFILE_DEPS, ...(deps || {}) };
  const cleanMaSV = targetMaSV.trim().toUpperCase();
  const data = await d.loadStudentByMaSV(cleanMaSV);

  if (!data.student) {
    return {
      found: false,
      reply: {
        text: `❌ Không tìm thấy hồ sơ sinh viên với Mã SV <code>${escapeHtml(cleanMaSV)}</code> trong hệ thống.`,
        buttons: [
          [
            {
              label: '🔍 Tra cứu SV khác',
              callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile`,
              commandHint: '/tim_sv',
            },
            {
              label: '🛡️ Menu Admin',
              callbackData: CHATBOT_CALLBACK.ROLE_ADMIN_MENU,
              commandHint: '/menu_admin',
            },
          ],
          [{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }],
        ],
      },
    };
  }

  return {
    found: true,
    reply: {
      text: formatProfileLines({
        header: `HỒ SƠ SINH VIÊN (TRA CỨU QUẢN TRỊ)`,
        username: cleanMaSV,
        data,
      }),
      buttons: buildStudentLookupQuickNavButtons({
        targetMaSV: cleanMaSV,
        isAdmin: true,
        isMonitor: false,
        activeSection: 'PROFILE',
      }),
    },
  };
}
