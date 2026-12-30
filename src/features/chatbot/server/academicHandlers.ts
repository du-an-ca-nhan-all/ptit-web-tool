import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import { CHATBOT_PLATFORM_LABELS } from './constants';
import { authorizeAcademicLookup } from './accessScopeService';
import { buildLookupStudentExamReply, buildSelfExamScheduleReply } from './examScheduleFormatter';
import { buildLookupStudentLmsReply, buildSelfLmsProgressReply } from './lmsProgressFormatter';
import { buildMainMenuButtons } from './menuRenderer';
import { buildLookupStudentTimetableReply, buildSelfTimetableReply } from './timetableFormatter';
import type {
  ChatbotCommandIntent,
  ChatbotConfigValue,
  ChatbotPlatform,
  ChatbotReply,
  ResolvedChatbotUser,
} from './types';

export interface AcademicHandlerDeps {
  buildSelfExamSchedule: typeof buildSelfExamScheduleReply;
  buildLookupExam: typeof buildLookupStudentExamReply;
  buildSelfTimetable: typeof buildSelfTimetableReply;
  buildLookupTimetable: typeof buildLookupStudentTimetableReply;
  buildSelfLms: typeof buildSelfLmsProgressReply;
  buildLookupLms: typeof buildLookupStudentLmsReply;
  authorizeLookup: typeof authorizeAcademicLookup;
  onProgress?: (text: string) => Promise<void>;
  auditLog: (params: {
    userId?: number | null;
    username?: string | null;
    userRole?: string | null;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    description: string;
    metadata?: Record<string, unknown>;
  }) => Promise<void>;
}

export const DEFAULT_ACADEMIC_HANDLER_DEPS: Omit<AcademicHandlerDeps, 'auditLog' | 'onProgress'> = {
  buildSelfExamSchedule: buildSelfExamScheduleReply,
  buildLookupExam: buildLookupStudentExamReply,
  buildSelfTimetable: buildSelfTimetableReply,
  buildLookupTimetable: buildLookupStudentTimetableReply,
  buildSelfLms: buildSelfLmsProgressReply,
  buildLookupLms: buildLookupStudentLmsReply,
  authorizeLookup: authorizeAcademicLookup,
};

/**
 * Handles Exam Schedule, Timetable & Class Schedule, LMS Progress,
 * live portal refreshes, and Admin / Class Monitor lookups by MaSV.
 * Returns null if the intent does not belong to the academic extension set.
 */
export async function handleAcademicChatbotIntent(params: {
  intent: ChatbotCommandIntent;
  user: ResolvedChatbotUser;
  platform: ChatbotPlatform;
  config: ChatbotConfigValue;
  deps: AcademicHandlerDeps;
}): Promise<ChatbotReply | null> {
  const { intent, user, platform, config, deps } = params;
  const platformLabel = CHATBOT_PLATFORM_LABELS[platform];
  const cooldownMinutes = config.gradeRefreshCooldownMinutes;

  switch (intent.type) {
    case 'EXAM_SCHEDULE': {
      const { resolvedSource, reply } = await deps.buildSelfExamSchedule({
        username: user.username,
        view: intent.view,
        source: intent.source,
        isAdmin: user.isAdmin,
        cooldownMinutes,
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_EXAM_SCHEDULE,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem lịch thi (${intent.view}/${resolvedSource}) qua ${platformLabel}`,
        metadata: {
          platform,
          view: intent.view,
          requestedSource: intent.source,
          resolvedSource,
        },
      });
      return reply;
    }

    case 'EXAM_REFRESH': {
      const { refreshed, reply } = await deps.buildSelfExamSchedule({
        username: user.username,
        view: 'NEAREST',
        source: 'QLDTTX',
        isAdmin: user.isAdmin,
        forceRefresh: true,
        cooldownMinutes,
        onProgress: deps.onProgress,
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_REFRESH_EXAM_SCHEDULE,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} yêu cầu làm mới lịch thi QLDTTX qua ${platformLabel} (${refreshed ? 'Thành công' : 'Không làm mới'})`,
        metadata: { platform, refreshed },
      });
      return reply;
    }

    case 'TIMETABLE': {
      const { reply } = await deps.buildSelfTimetable({
        username: user.username,
        view: intent.view,
        isAdmin: user.isAdmin,
        cooldownMinutes,
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_TIMETABLE,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem thời khóa biểu (${intent.view}) qua ${platformLabel}`,
        metadata: { platform, view: intent.view },
      });
      return reply;
    }

    case 'TIMETABLE_REFRESH': {
      const { refreshed, reply } = await deps.buildSelfTimetable({
        username: user.username,
        view: 'DEFAULT',
        isAdmin: user.isAdmin,
        forceRefresh: true,
        cooldownMinutes,
        onProgress: deps.onProgress,
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_REFRESH_TIMETABLE,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} yêu cầu làm mới thời khóa biểu QLDTTX qua ${platformLabel} (${refreshed ? 'Thành công' : 'Không làm mới'})`,
        metadata: { platform, refreshed },
      });
      return reply;
    }

    case 'LMS_PROGRESS': {
      const { reply } = await deps.buildSelfLms({
        username: user.username,
        filter: intent.filter,
        isAdmin: user.isAdmin,
        cooldownMinutes,
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_LMS_PROGRESS,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem tiến độ LMS (${intent.filter}) qua ${platformLabel}`,
        metadata: { platform, filter: intent.filter },
      });
      return reply;
    }

    case 'LMS_REFRESH': {
      const { refreshed, reply } = await deps.buildSelfLms({
        username: user.username,
        filter: 'ALL',
        isAdmin: user.isAdmin,
        forceRefresh: true,
        cooldownMinutes,
        onProgress: deps.onProgress,
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_REFRESH_LMS_PROGRESS,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} yêu cầu làm mới tiến độ LMS qua ${platformLabel} (${refreshed ? 'Thành công' : 'Không làm mới'})`,
        metadata: { platform, refreshed },
      });
      return reply;
    }

    case 'LOOKUP_MISSING_MASV': {
      if (!user.isAdmin && !user.isMonitor) {
        return {
          text:
            '🚫 Bạn chỉ có quyền tra cứu Lịch thi, Thời khóa biểu và Tiến độ LMS của chính tài khoản đã liên kết.\n' +
            'Hãy dùng <code>/lichthi</code>, <code>/tkb</code> hoặc <code>/lms</code> để xem dữ liệu của bạn.',
          buttons: buildMainMenuButtons({
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
            maLop: user.maLop,
          }),
        };
      }
      const usageMap = {
        EXAM: '📋 Vui lòng nhập kèm Mã sinh viên. Ví dụ: <code>/lichthisv B25DTCN001</code> hoặc <code>/lichthisv B25DTCN001 all</code>',
        TIMETABLE:
          '📋 Vui lòng nhập kèm Mã sinh viên. Ví dụ: <code>/tkbsv B25DTCN001</code> hoặc <code>/tkbsv B25DTCN001 tuannay</code>',
        LMS: '📋 Vui lòng nhập kèm Mã sinh viên. Ví dụ: <code>/lmssv B25DTCN001</code> hoặc <code>/lmssv B25DTCN001 chuaxong</code>',
      };
      return { text: usageMap[intent.action] };
    }

    case 'LOOKUP_STUDENT_EXAM': {
      const auth = await deps.authorizeLookup({ caller: user, targetMaSV: intent.targetMaSV });
      if (auth.allowed === false) {
        return (auth as Extract<typeof auth, { allowed: false }>).reply;
      }
      const allowedAuth = auth as Extract<typeof auth, { allowed: true }>;
      const { foundData, reply } = await deps.buildLookupExam({
        targetMaSV: allowedAuth.targetStudent.maSV,
        targetName: allowedAuth.targetStudent.hoTen,
        targetClass: allowedAuth.targetStudent.maLop,
        view: intent.view,
        source: intent.source,
        callerRoles: { isAdmin: user.isAdmin, isMonitor: user.isMonitor },
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_LOOKUP_STUDENT_ACADEMIC,
        targetType: 'STUDENT',
        targetId: allowedAuth.targetStudent.maSV,
        description: `${allowedAuth.callerRole} ${user.username} tra cứu lịch thi SV ${allowedAuth.targetStudent.maSV} qua ${platformLabel}`,
        metadata: {
          platform,
          lookupType: 'EXAM',
          callerRole: allowedAuth.callerRole,
          view: intent.view,
          source: intent.source,
          found: foundData,
        },
      });
      return reply;
    }

    case 'LOOKUP_STUDENT_TIMETABLE': {
      const auth = await deps.authorizeLookup({ caller: user, targetMaSV: intent.targetMaSV });
      if (auth.allowed === false) {
        return (auth as Extract<typeof auth, { allowed: false }>).reply;
      }
      const allowedAuth = auth as Extract<typeof auth, { allowed: true }>;
      const { foundData, reply } = await deps.buildLookupTimetable({
        targetMaSV: allowedAuth.targetStudent.maSV,
        targetName: allowedAuth.targetStudent.hoTen,
        targetClass: allowedAuth.targetStudent.maLop,
        view: intent.view,
        callerRoles: { isAdmin: user.isAdmin, isMonitor: user.isMonitor },
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_LOOKUP_STUDENT_ACADEMIC,
        targetType: 'STUDENT',
        targetId: allowedAuth.targetStudent.maSV,
        description: `${allowedAuth.callerRole} ${user.username} tra cứu thời khóa biểu SV ${allowedAuth.targetStudent.maSV} qua ${platformLabel}`,
        metadata: {
          platform,
          lookupType: 'TIMETABLE',
          callerRole: allowedAuth.callerRole,
          view: intent.view,
          found: foundData,
        },
      });
      return reply;
    }

    case 'LOOKUP_STUDENT_LMS': {
      const auth = await deps.authorizeLookup({ caller: user, targetMaSV: intent.targetMaSV });
      if (auth.allowed === false) {
        return (auth as Extract<typeof auth, { allowed: false }>).reply;
      }
      const allowedAuth = auth as Extract<typeof auth, { allowed: true }>;
      const { foundData, reply } = await deps.buildLookupLms({
        targetMaSV: allowedAuth.targetStudent.maSV,
        targetName: allowedAuth.targetStudent.hoTen,
        targetClass: allowedAuth.targetStudent.maLop,
        filter: intent.filter,
        callerRoles: { isAdmin: user.isAdmin, isMonitor: user.isMonitor },
      });
      await deps.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_LOOKUP_STUDENT_ACADEMIC,
        targetType: 'STUDENT',
        targetId: allowedAuth.targetStudent.maSV,
        description: `${allowedAuth.callerRole} ${user.username} tra cứu tiến độ LMS SV ${allowedAuth.targetStudent.maSV} qua ${platformLabel}`,
        metadata: {
          platform,
          lookupType: 'LMS',
          callerRole: allowedAuth.callerRole,
          filter: intent.filter,
          found: foundData,
        },
      });
      return reply;
    }

    default:
      return null;
  }
}
