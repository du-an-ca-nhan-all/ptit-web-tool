import { prisma } from '@/src/lib/prisma';
import { CHATBOT_CALLBACK } from './constants';
import { escapeHtml } from './vietnamDateUtils';
import type { ChatbotReply, ResolvedChatbotUser } from './types';

export interface TargetStudentIdentity {
  maSV: string;
  hoTen: string | null;
  maLop: string | null;
}

export interface AccessScopeDeps {
  findStudentByMaSV: (maSV: string) => Promise<TargetStudentIdentity | null>;
}

const DEFAULT_ACCESS_SCOPE_DEPS: AccessScopeDeps = {
  findStudentByMaSV: (maSV) =>
    prisma.student.findUnique({
      where: { maSV: maSV.trim().toUpperCase() },
      select: { maSV: true, hoTen: true, maLop: true },
    }),
};

export type AcademicLookupAuthResult =
  | {
      allowed: true;
      callerRole: 'ADMIN' | 'MONITOR';
      targetStudent: TargetStudentIdentity;
    }
  | {
      allowed: false;
      reason: 'FORBIDDEN_STUDENT' | 'FORBIDDEN_OUT_OF_CLASS' | 'NOT_FOUND';
      reply: ChatbotReply;
    };

/**
 * Enforces RBAC for Admin (any student) and Class Monitor (same managed maLop only)
 * read-only academic lookups (Exam Schedule, Timetable, LMS Progress) in private 1-1 chat.
 * Never reveals whether an out-of-class or unauthorized student ID exists (FR-013, SC-005).
 */
export async function authorizeAcademicLookup(params: {
  caller: ResolvedChatbotUser;
  targetMaSV: string;
  deps?: Partial<AccessScopeDeps>;
}): Promise<AcademicLookupAuthResult> {
  const { caller } = params;
  const cleanTarget = params.targetMaSV.trim().toUpperCase();
  const d: AccessScopeDeps = { ...DEFAULT_ACCESS_SCOPE_DEPS, ...(params.deps || {}) };

  const menuButtonRow = [
    [{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }],
  ];

  // 1. Regular Student: strictly self-only without querying target student
  if (!caller.isAdmin && !caller.isMonitor) {
    return {
      allowed: false,
      reason: 'FORBIDDEN_STUDENT',
      reply: {
        text:
          '🚫 Bạn chỉ có quyền tra cứu Lịch thi, Thời khóa biểu và Tiến độ LMS của chính tài khoản đã liên kết.\n' +
          'Hãy dùng <code>/lichthi</code>, <code>/tkb</code> hoặc <code>/lms</code> để xem dữ liệu của bạn.',
        buttons: menuButtonRow,
      },
    };
  }

  // 2. Admin: allowed to look up any existing student
  if (caller.isAdmin) {
    const student = await d.findStudentByMaSV(cleanTarget);
    if (!student) {
      return {
        allowed: false,
        reason: 'NOT_FOUND',
        reply: {
          text: `❌ Không tìm thấy hồ sơ sinh viên với Mã SV <code>${escapeHtml(cleanTarget)}</code> trong hệ thống.`,
          buttons: menuButtonRow,
        },
      };
    }

    return {
      allowed: true,
      callerRole: 'ADMIN',
      targetStudent: student,
    };
  }

  // 3. Class Monitor: strictly same managed class (maLop) only — uniform denial for missing/out-of-class
  const monitorClass = (caller.maLop || '').trim().toUpperCase();
  if (!monitorClass) {
    return {
      allowed: false,
      reason: 'FORBIDDEN_OUT_OF_CLASS',
      reply: {
        text:
          '🚫 Tài khoản Lớp trưởng của bạn chưa gắn mã lớp quản lý nên không thể tra cứu sinh viên khác.\n' +
          'Vui lòng liên hệ Quản trị viên để cập nhật lớp quản lý.',
        buttons: menuButtonRow,
      },
    };
  }

  const student = await d.findStudentByMaSV(cleanTarget);
  const targetClass = (student?.maLop || '').trim().toUpperCase();

  if (!student || !targetClass || targetClass !== monitorClass) {
    return {
      allowed: false,
      reason: 'FORBIDDEN_OUT_OF_CLASS',
      reply: {
        text:
          `🚫 Lớp trưởng chỉ được tra cứu Lịch thi, Thời khóa biểu và Tiến độ LMS của các sinh viên thuộc lớp quản lý (<b>${escapeHtml(monitorClass)}</b>).\n` +
          'Yêu cầu tra cứu sinh viên ngoài lớp không được phép.',
        buttons: menuButtonRow,
      },
    };
  }

  return {
    allowed: true,
    callerRole: 'MONITOR',
    targetStudent: student,
  };
}
