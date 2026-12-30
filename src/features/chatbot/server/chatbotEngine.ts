import { checkRateLimit } from '@/src/lib/rate-limiter';
import { checkIsMonitor } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import {
  CHATBOT_CALLBACK,
  CHATBOT_PLATFORM_LABELS,
  CHATBOT_RATE_LIMITS,
} from './constants';
import { containsChatbotApiKey, parseChatbotInput } from './commandParser';
import { getChatbotConfig } from './chatbotConfigService';
import {
  linkChatbotChannel,
  resolveLinkedChatbotUser,
  unlinkChatbotChannelByChat,
} from './channelLinkService';
import { buildAdminStudentProfileReply, buildSelfProfileReply } from './profileFormatter';
import { buildAdminStudentGradesReply, buildSelfGradesReply } from './gradesFormatter';
import {
  DEFAULT_ACADEMIC_HANDLER_DEPS,
  handleAcademicChatbotIntent,
  type AcademicHandlerDeps,
} from './academicHandlers';
import {
  buildLinkedMenuReply,
  buildMainMenuButtons,
  buildUnknownCommandReply,
  buildUnlinkedGuidanceReply,
  buildUnsupportedAttachmentReply,
} from './menuRenderer';
import {
  clearPendingLookup,
  getPendingLookup,
  setPendingLookup,
} from './pendingLookupStore';
import {
  buildAdminMenuReply,
  buildMonitorClassMembersReply,
  buildMonitorMenuReply,
  buildMonitorSelectedStudentReply,
  buildPendingLookupPromptReply,
  buildPendingSearchSuggestionsReply,
  searchStudentsForPendingLookup,
} from './roleMenuService';
import { escapeHtml } from './vietnamDateUtils';
import type {
  ChatbotCommandIntent,
  ChatbotConfigValue,
  ChatbotLookupScope,
  ChatbotPlatform,
  NormalizedChatbotEvent,
  ChatbotReply,
} from './types';

// Sliding-window failed API key link tracker (only increments on actual failed attempts)
const linkFailureTimestamps = new Map<string, number[]>();

export function getLinkFailureLockout(
  platform: ChatbotPlatform,
  externalUserId: string,
  nowMs = Date.now()
): { locked: boolean; retryAfterSeconds: number; attempts: number } {
  const key = `${platform}:${externalUserId}`;
  const windowMs = CHATBOT_RATE_LIMITS.LINK_FAIL_WINDOW_SECONDS * 1000;
  const recent = (linkFailureTimestamps.get(key) || []).filter((ts) => nowMs - ts < windowMs);
  if (recent.length === 0) {
    linkFailureTimestamps.delete(key);
    return { locked: false, retryAfterSeconds: 0, attempts: 0 };
  }
  linkFailureTimestamps.set(key, recent);
  if (recent.length >= CHATBOT_RATE_LIMITS.LINK_FAIL_MAX_ATTEMPTS) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    return { locked: true, retryAfterSeconds, attempts: recent.length };
  }
  return { locked: false, retryAfterSeconds: 0, attempts: recent.length };
}

export function recordLinkFailure(
  platform: ChatbotPlatform,
  externalUserId: string,
  nowMs = Date.now()
): number {
  const key = `${platform}:${externalUserId}`;
  const windowMs = CHATBOT_RATE_LIMITS.LINK_FAIL_WINDOW_SECONDS * 1000;
  const recent = (linkFailureTimestamps.get(key) || []).filter((ts) => nowMs - ts < windowMs);
  recent.push(nowMs);
  linkFailureTimestamps.set(key, recent);
  return recent.length;
}

export function clearLinkFailures(platform: ChatbotPlatform, externalUserId: string): void {
  linkFailureTimestamps.delete(`${platform}:${externalUserId}`);
}

export function resetAllLinkFailuresForTest(): void {
  linkFailureTimestamps.clear();
}

export interface ChatbotEngineDeps extends AcademicHandlerDeps {
  getConfig: () => Promise<ChatbotConfigValue>;
  linkChannel: typeof linkChatbotChannel;
  resolveUser: typeof resolveLinkedChatbotUser;
  unlinkByChat: typeof unlinkChatbotChannelByChat;
  buildSelfProfile: typeof buildSelfProfileReply;
  buildAdminProfile: typeof buildAdminStudentProfileReply;
  buildSelfGrades: typeof buildSelfGradesReply;
  buildAdminGrades: typeof buildAdminStudentGradesReply;
  buildMonitorClassMembers: typeof buildMonitorClassMembersReply;
  buildMonitorSelectedStudent: typeof buildMonitorSelectedStudentReply;
  searchStudentsForLookup: typeof searchStudentsForPendingLookup;
  nowMs: () => number;
  checkBurstLimit: (platform: ChatbotPlatform, externalUserId: string) => { success: boolean; resetSeconds: number };
}

const DEFAULT_ENGINE_DEPS: ChatbotEngineDeps = {
  ...DEFAULT_ACADEMIC_HANDLER_DEPS,
  getConfig: getChatbotConfig,
  linkChannel: linkChatbotChannel,
  resolveUser: resolveLinkedChatbotUser,
  unlinkByChat: unlinkChatbotChannelByChat,
  buildSelfProfile: buildSelfProfileReply,
  buildAdminProfile: buildAdminStudentProfileReply,
  buildSelfGrades: buildSelfGradesReply,
  buildAdminGrades: buildAdminStudentGradesReply,
  buildMonitorClassMembers: buildMonitorClassMembersReply,
  buildMonitorSelectedStudent: buildMonitorSelectedStudentReply,
  searchStudentsForLookup: searchStudentsForPendingLookup,
  nowMs: () => Date.now(),
  checkBurstLimit: (platform, externalUserId) =>
    checkRateLimit(
      `chatbot_burst:${platform}:${externalUserId}`,
      CHATBOT_RATE_LIMITS.BURST_MAX_REQUESTS,
      CHATBOT_RATE_LIMITS.BURST_WINDOW_SECONDS
    ),
  auditLog: async (params) => {
    await logActivity(params);
  },
};

/**
 * Core platform-agnostic chatbot engine handling Telegram Bot & Zalo Bot events identically.
 */
export async function handleChatbotEvent(
  event: NormalizedChatbotEvent,
  deps?: Partial<ChatbotEngineDeps>
): Promise<ChatbotReply> {
  const d: ChatbotEngineDeps = { ...DEFAULT_ENGINE_DEPS, ...(deps || {}) };
  const config = await d.getConfig();

  // 1. Maintenance mode & per-channel toggle check
  if (config.maintenanceMode) {
    return {
      text: config.maintenanceMessage || '🛠️ Chatbot hiện đang tạm ngưng bảo trì. Vui lòng thử lại sau.',
      suppressInGroup: !event.isPrivateChat,
    };
  }

  const isChannelEnabled =
    event.platform === 'TELEGRAM' ? config.telegramEnabled : config.zaloEnabled;
  if (!isChannelEnabled) {
    return {
      text: `🛠️ Kênh chatbot <b>${CHATBOT_PLATFORM_LABELS[event.platform]}</b> hiện đang tạm tắt bởi Quản trị viên. Vui lòng thử lại sau hoặc sử dụng trang web.`,
      suppressInGroup: !event.isPrivateChat,
    };
  }

  const intent = parseChatbotInput({
    messageType: event.messageType,
    text: event.text,
    callbackData: event.callbackData,
  });

  // 2. Strict Group Chat Privacy & Leaked API Key Guard (FR-010)
  if (!event.isPrivateChat) {
    if (containsChatbotApiKey(event.text) || intent.type === 'LINK') {
      await d.auditLog({
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_LINK_FAILED,
        targetType: 'CHATBOT',
        targetId: `${event.platform}:${event.externalUserId}`,
        description: `Cảnh báo: Phát hiện lệnh liên kết/API key chatbot gửi trong nhóm chat chung (${event.platform})`,
        metadata: { platform: event.platform, reason: 'GROUP_CHAT_LEAK_WARNING' },
      });

      return {
        text:
          '🚨 <b>CẢNH BÁO BẢO MẬT!</b>\n' +
          'Chatbot tuyệt đối <b>không</b> liên kết tài khoản trong nhóm chat chung.\n' +
          'Nếu bạn vừa gửi <b>API key chatbot</b> vào nhóm này, vui lòng mở trang web (<b>Hồ sơ cá nhân → Chatbot</b>) để <b>Thu hồi hoặc Tạo lại API key mới ngay lập tức</b>, sau đó nhắn tin riêng (1-1) với bot.',
      };
    }

    if (intent.type === 'UNKNOWN' || intent.type === 'UNSUPPORTED_ATTACHMENT') {
      return { text: '', suppressInGroup: true };
    }

    return {
      text:
        '🔒 Để bảo vệ quyền riêng tư, chatbot chỉ hỗ trợ liên kết tài khoản và tra cứu thông tin cá nhân, điểm, lịch thi, lịch học và tiến độ LMS trong <b>cuộc trò chuyện riêng (1-1)</b>.\n' +
        'Vui lòng mở tin nhắn riêng trực tiếp với bot để sử dụng.',
    };
  }

  // 3. Burst anti-spam throttle (private chat)
  const burst = d.checkBurstLimit(event.platform, event.externalUserId);
  if (!burst.success) {
    return {
      text: `⏳ Bạn đang gửi yêu cầu quá nhanh. Vui lòng chờ khoảng <b>${burst.resetSeconds} giây</b> rồi thử lại.`,
      callbackNotice: 'Thao tác quá nhanh, vui lòng chờ giây lát',
    };
  }

  // 4. Handle /link flow (available before or after linking)
  if (intent.type === 'LINK_MISSING_KEY') {
    return {
      text:
        '🔑 Vui lòng nhập kèm API key chatbot sau lệnh <code>/link</code>.\n' +
        'Ví dụ: <code>/link ptit_cb_xxxxxxxx...</code>\n' +
        'Bạn có thể tạo API key tại trang web → <b>Hồ sơ cá nhân → Chatbot</b>.',
    };
  }

  if (intent.type === 'LINK') {
    const lockout = getLinkFailureLockout(event.platform, event.externalUserId);
    if (lockout.locked) {
      const mins = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
      return {
        text: `🚫 Bạn đã nhập sai API key quá nhiều lần liên tiếp. Vui lòng thử lại sau khoảng <b>${mins} phút</b>.`,
      };
    }

    const linkRes = await d.linkChannel({
      platform: event.platform,
      externalUserId: event.externalUserId,
      externalChatId: event.chatId,
      externalDisplayName: event.externalDisplayName,
      rawApiKey: intent.apiKey,
    });

    if (linkRes.ok === false) {
      const failRes = linkRes as Extract<typeof linkRes, { ok: false }>;
      if (failRes.reason === 'INVALID_FORMAT' || failRes.reason === 'INVALID_OR_REVOKED_KEY') {
        const attempts = recordLinkFailure(event.platform, event.externalUserId);
        const remaining = Math.max(0, CHATBOT_RATE_LIMITS.LINK_FAIL_MAX_ATTEMPTS - attempts);

        await d.auditLog({
          action: ACTIVITY_LOG_ACTIONS.CHATBOT_LINK_FAILED,
          targetType: 'CHATBOT',
          targetId: `${event.platform}:${event.externalUserId}`,
          description: `Liên kết ${CHATBOT_PLATFORM_LABELS[event.platform]} thất bại (${failRes.reason})`,
          metadata: { platform: event.platform, reason: failRes.reason, attempts },
        });

        return {
          text:
            '❌ <b>API key không hợp lệ hoặc đã bị thu hồi.</b>\n' +
            'Vui lòng kiểm tra lại mã khóa hoặc vào trang web (<b>Hồ sơ cá nhân → Chatbot</b>) để tạo API key mới.' +
            (remaining > 0 ? `\n<i>Còn lại ${remaining} lần thử trước khi tạm khóa.</i>` : '\n<i>Bạn đã đạt giới hạn thử sai, vui lòng đợi 15 phút.</i>'),
        };
      }

      if (failRes.reason === 'USER_INACTIVE') {
        return {
          text: '🔒 Tài khoản hệ thống tương ứng với API key này hiện đang bị khóa hoặc tạm ngưng hoạt động. Vui lòng liên hệ Quản trị viên.',
        };
      }

      if (failRes.reason === 'CHAT_ALREADY_LINKED_OTHER_USER') {
        return {
          text:
            '⚠️ Tài khoản nhắn tin này hiện đang liên kết với một tài khoản hệ thống khác.\n' +
            'Vui lòng gửi lệnh <code>/unlink confirm</code> để hủy liên kết cũ trước khi liên kết sang tài khoản mới.',
        };
      }

      // PLATFORM_ALREADY_LINKED_OTHER_CHAT (strict 1-to-1 per platform FR-003)
      await d.auditLog({
        username: failRes.username || null,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_LINK_FAILED,
        targetType: 'CHATBOT',
        targetId: `${event.platform}:${event.externalUserId}`,
        description: `Từ chối liên kết trùng ${CHATBOT_PLATFORM_LABELS[event.platform]} cho tài khoản ${failRes.username || 'N/A'}`,
        metadata: { platform: event.platform, reason: failRes.reason },
      });

      return {
        text:
          `🚫 Tài khoản hệ thống này đã liên kết với một tài khoản <b>${CHATBOT_PLATFORM_LABELS[event.platform]}</b> khác.\n` +
          'Mỗi tài khoản chỉ được liên kết tối đa <b>1 Telegram</b> và <b>1 Zalo</b> cùng lúc.\n' +
          '👉 Vui lòng hủy liên kết kênh cũ (hoặc <b>Tạo lại API key</b> trên trang web → <b>Hồ sơ cá nhân → Chatbot</b>) trước khi liên kết tài khoản nhắn tin mới.',
      };
    }

    const okLink = linkRes as Extract<typeof linkRes, { ok: true }>;
    clearLinkFailures(event.platform, event.externalUserId);
    clearPendingLookup(event.platform, event.externalUserId);

    await d.auditLog({
      username: okLink.username,
      userRole: okLink.role,
      action: ACTIVITY_LOG_ACTIONS.CHATBOT_LINK_CHANNEL,
      targetType: 'CHATBOT',
      targetId: `${event.platform}:${event.externalUserId}`,
      description: `${okLink.username} liên kết thành công ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
      metadata: {
        platform: event.platform,
        alreadyLinked: okLink.alreadyLinked,
        linkId: okLink.linkId,
      },
    });

    const prefix = okLink.alreadyLinked
      ? `✅ Kênh <b>${CHATBOT_PLATFORM_LABELS[event.platform]}</b> của bạn đã được liên kết sẵn với <b>${okLink.fullName}</b> (<code>${okLink.username}</code>).`
      : `🎉 <b>Liên kết thành công!</b>\nKênh <b>${CHATBOT_PLATFORM_LABELS[event.platform]}</b> đã kết nối với tài khoản <b>${okLink.fullName}</b> (<code>${okLink.username}</code>).`;

    return buildLinkedMenuReply({
      username: okLink.username,
      isAdmin: okLink.isAdmin,
      isMonitor: checkIsMonitor(okLink.role),
      maLop: okLink.maLop ?? null,
      greetingPrefix: prefix,
    });
  }

  // 5. Resolve linked account for all remaining commands
  const resolved = await d.resolveUser(event.platform, event.externalUserId);

  if (resolved.status === 'UNLINKED') {
    clearPendingLookup(event.platform, event.externalUserId);
    return buildUnlinkedGuidanceReply(event.platform);
  }

  if (resolved.status === 'KEY_REVOKED') {
    clearPendingLookup(event.platform, event.externalUserId);
    return buildUnlinkedGuidanceReply(
      event.platform,
      '🔐 <b>API key chatbot trước đó đã bị thu hồi hoặc thay mới.</b> Vui lòng liên kết lại bằng API key mới.',
      { resetTelegramCommands: true }
    );
  }

  if (resolved.status === 'USER_INACTIVE') {
    clearPendingLookup(event.platform, event.externalUserId);
    return {
      text: '🔒 Tài khoản hệ thống của bạn hiện đang bị khóa hoặc tạm ngưng hoạt động nên không thể tra cứu dữ liệu qua chatbot. Vui lòng liên hệ Quản trị viên.',
      telegramCommandSync: { mode: 'RESET' },
    };
  }

  const user = resolved.user;
  const userRoles = {
    isAdmin: user.isAdmin,
    isMonitor: user.isMonitor,
    maLop: user.maLop,
  };

  // 5b. Pending lookup session lifecycle (FR-004, FR-007)
  let effectiveIntent: ChatbotCommandIntent = intent;

  if (effectiveIntent.type === 'UNKNOWN') {
    const pending = getPendingLookup(event.platform, event.externalUserId, d.nowMs());
    if (pending) {
      // Server-side RBAC re-verification before using pending state (FR-007)
      const requiresAdmin =
        pending.action === 'PROFILE' ||
        pending.action === 'GRADES' ||
        pending.scope === 'ADMIN';
      const canUsePending = requiresAdmin
        ? user.isAdmin
        : user.isAdmin || (user.isMonitor && Boolean(user.maLop?.trim()));

      if (!canUsePending) {
        clearPendingLookup(event.platform, event.externalUserId);
        return {
          text:
            '🚫 Quyền truy cập của tài khoản hiện tại không còn cho phép thực hiện thao tác tra cứu này.\n' +
            'Vui lòng sử dụng Menu chính theo vai trò hiện tại của bạn.',
          buttons: buildMainMenuButtons(userRoles),
          telegramCommandSync: {
            mode: 'SYNC',
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
          },
        };
      }

      const effectiveScope: ChatbotLookupScope =
        pending.scope === 'ADMIN' && user.isAdmin ? 'ADMIN' : 'MONITOR';

      const searchRes = await d.searchStudentsForLookup({
        query: effectiveIntent.rawText,
        scope: effectiveScope,
        monitorClass: user.maLop,
      });

      if (searchRes.kind === 'TOO_SHORT') {
        return {
          text:
            '⚠️ Từ khóa tìm kiếm quá ngắn (cần ít nhất <b>2 ký tự</b>).\n' +
            'Vui lòng nhập lại <b>Mã sinh viên</b> (ví dụ <code>B25DTCN001</code>) hoặc <b>họ tên sinh viên</b> rõ hơn, hoặc bấm <b>❌ Hủy</b>.',
          buttons: [
            [
              {
                label: '❌ Hủy',
                callbackData: CHATBOT_CALLBACK.CANCEL_PENDING,
                commandHint: '/huy',
              },
            ],
          ],
        };
      }

      if (searchRes.kind === 'EMPTY') {
        const emptyText =
          effectiveScope === 'ADMIN'
            ? `❌ Không tìm thấy sinh viên nào khớp với "<b>${escapeHtml(effectiveIntent.rawText)}</b>" trong hệ thống.\n` +
              'Vui lòng thử lại với Mã SV hoặc họ tên rõ hơn, hoặc bấm <b>❌ Hủy</b>.'
            : `❌ Không tìm thấy sinh viên nào thuộc lớp quản lý (<b>${escapeHtml(user.maLop || '')}</b>) khớp với "<b>${escapeHtml(effectiveIntent.rawText)}</b>".\n` +
              'Vui lòng kiểm tra lại Mã SV hoặc họ tên sinh viên trong lớp, hoặc bấm <b>❌ Hủy</b>.';
        return {
          text: emptyText,
          buttons: [
            [
              {
                label: '❌ Hủy',
                callbackData: CHATBOT_CALLBACK.CANCEL_PENDING,
                commandHint: '/huy',
              },
            ],
          ],
        };
      }

      if (searchRes.kind === 'MULTIPLE') {
        return buildPendingSearchSuggestionsReply({
          query: effectiveIntent.rawText,
          action: pending.action,
          scope: effectiveScope,
          matches: searchRes.matches,
          totalMatches: searchRes.totalMatches,
        });
      }

      // EXACT or SINGLE match -> clear pending and execute immediately
      clearPendingLookup(event.platform, event.externalUserId);
      const targetMaSV = searchRes.matches[0].maSV.trim().toUpperCase();
      switch (pending.action) {
        case 'PROFILE':
          effectiveIntent = { type: 'ADMIN_STUDENT_PROFILE', targetMaSV };
          break;
        case 'GRADES':
          effectiveIntent = { type: 'ADMIN_STUDENT_GRADES', targetMaSV };
          break;
        case 'EXAM':
          effectiveIntent = {
            type: 'LOOKUP_STUDENT_EXAM',
            targetMaSV,
            view: 'NEAREST',
            source: 'AUTO',
          };
          break;
        case 'TIMETABLE':
          effectiveIntent = {
            type: 'LOOKUP_STUDENT_TIMETABLE',
            targetMaSV,
            view: 'DEFAULT',
          };
          break;
        case 'LMS':
          effectiveIntent = {
            type: 'LOOKUP_STUDENT_LMS',
            targetMaSV,
            filter: 'ALL',
          };
          break;
      }
    }
  } else if (
    effectiveIntent.type !== 'UNSUPPORTED_ATTACHMENT' &&
    effectiveIntent.type !== 'CANCEL_PENDING'
  ) {
    // Any explicit valid command or button tap clears stale pending lookup (FR-004)
    clearPendingLookup(event.platform, event.externalUserId);
  }

  // 6. Dispatch authenticated academic extension commands (Exam, Timetable, LMS, Lookups)
  const academicReply = await handleAcademicChatbotIntent({
    intent: effectiveIntent,
    user,
    platform: event.platform,
    config,
    deps: d,
  });
  if (academicReply) {
    return academicReply;
  }

  // 7. Dispatch core & role-based menu commands
  switch (effectiveIntent.type) {
    case 'MENU':
    case 'HELP':
      return buildLinkedMenuReply({
        username: user.username,
        isAdmin: user.isAdmin,
        isMonitor: user.isMonitor,
        maLop: user.maLop,
      });

    case 'ROLE_MONITOR_MENU': {
      if (!user.isMonitor) {
        return {
          text:
            '🚫 Chỉ tài khoản có vai trò <b>Lớp trưởng</b> mới được truy cập Menu Lớp trưởng.\n' +
            'Dưới đây là Menu chính theo vai trò hiện tại của bạn:',
          buttons: buildMainMenuButtons(userRoles),
          telegramCommandSync: {
            mode: 'SYNC',
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
          },
        };
      }
      return buildMonitorMenuReply(user);
    }

    case 'ROLE_ADMIN_MENU': {
      if (!user.isAdmin) {
        return {
          text:
            '🚫 Chỉ tài khoản có vai trò <b>Quản trị viên (Admin)</b> mới được truy cập Menu Quản trị viên.\n' +
            'Dưới đây là Menu chính theo vai trò hiện tại của bạn:',
          buttons: buildMainMenuButtons(userRoles),
          telegramCommandSync: {
            mode: 'SYNC',
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
          },
        };
      }
      return buildAdminMenuReply(user);
    }

    case 'MONITOR_CLASS_MEMBERS': {
      if (!user.isMonitor) {
        return {
          text:
            '🚫 Chỉ tài khoản có vai trò <b>Lớp trưởng</b> mới được xem danh sách sinh viên trong lớp.\n' +
            'Dưới đây là Menu chính theo vai trò hiện tại của bạn:',
          buttons: buildMainMenuButtons(userRoles),
          telegramCommandSync: {
            mode: 'SYNC',
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
          },
        };
      }
      return d.buildMonitorClassMembers({ user, page: effectiveIntent.page });
    }

    case 'MONITOR_SELECT_STUDENT': {
      if (!user.isMonitor) {
        return {
          text:
            '🚫 Chỉ tài khoản có vai trò <b>Lớp trưởng</b> mới được chọn sinh viên trong lớp.\n' +
            'Dưới đây là Menu chính theo vai trò hiện tại của bạn:',
          buttons: buildMainMenuButtons(userRoles),
          telegramCommandSync: {
            mode: 'SYNC',
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
          },
        };
      }
      return d.buildMonitorSelectedStudent({
        user,
        targetMaSV: effectiveIntent.targetMaSV,
        returnPage: effectiveIntent.returnPage,
      });
    }

    case 'PROMPT_LOOKUP': {
      const isAdminOnlyAction =
        effectiveIntent.action === 'PROFILE' || effectiveIntent.action === 'GRADES';
      if (isAdminOnlyAction) {
        if (!user.isAdmin) {
          return {
            text:
              '🚫 Chỉ <b>Quản trị viên (Admin)</b> mới được phép tra cứu Hồ sơ hoặc Điểm của sinh viên khác.\n' +
              'Dưới đây là Menu chính theo vai trò hiện tại của bạn:',
            buttons: buildMainMenuButtons(userRoles),
            telegramCommandSync: {
              mode: 'SYNC',
              isAdmin: user.isAdmin,
              isMonitor: user.isMonitor,
            },
          };
        }
        setPendingLookup({
          platform: event.platform,
          externalUserId: event.externalUserId,
          action: effectiveIntent.action,
          scope: 'ADMIN',
          nowMs: d.nowMs(),
        });
        return buildPendingLookupPromptReply({
          action: effectiveIntent.action,
          scope: 'ADMIN',
        });
      }

      // Academic lookup (EXAM / TIMETABLE / LMS)
      let targetScope: ChatbotLookupScope | null = null;
      if (effectiveIntent.scope === 'ADMIN') {
        if (user.isAdmin) targetScope = 'ADMIN';
      } else {
        if (user.isMonitor) targetScope = 'MONITOR';
        else if (user.isAdmin) targetScope = 'ADMIN';
      }

      if (!targetScope) {
        return {
          text:
            '🚫 Chỉ <b>Lớp trưởng</b> hoặc <b>Quản trị viên</b> mới được tra cứu thông tin học tập của sinh viên khác.\n' +
            'Dưới đây là Menu chính theo vai trò hiện tại của bạn:',
          buttons: buildMainMenuButtons(userRoles),
          telegramCommandSync: {
            mode: 'SYNC',
            isAdmin: user.isAdmin,
            isMonitor: user.isMonitor,
          },
        };
      }

      if (targetScope === 'MONITOR' && !user.maLop?.trim()) {
        return buildMonitorMenuReply(user);
      }

      setPendingLookup({
        platform: event.platform,
        externalUserId: event.externalUserId,
        action: effectiveIntent.action,
        scope: targetScope,
        nowMs: d.nowMs(),
      });
      return buildPendingLookupPromptReply({
        action: effectiveIntent.action,
        scope: targetScope,
        maLop: user.maLop,
      });
    }

    case 'CANCEL_PENDING': {
      const hadPending = clearPendingLookup(event.platform, event.externalUserId);
      return {
        text: hadPending
          ? '✅ Đã hủy thao tác chờ nhập tra cứu sinh viên. Bạn có thể chọn chức năng khác bên dưới:'
          : 'ℹ️ Hiện không có thao tác chờ nhập nào đang mở. Bạn có thể chọn chức năng bên dưới:',
        buttons: buildMainMenuButtons(userRoles),
      };
    }

    case 'UNLINK': {
      if (!effectiveIntent.confirmed) {
        return {
          text:
            `⚠️ Bạn có chắc muốn <b>hủy liên kết ${CHATBOT_PLATFORM_LABELS[event.platform]}</b> cho tài khoản <b>${user.username}</b>?\n` +
            'Sau khi hủy, kênh này sẽ ngừng nhận dữ liệu hồ sơ và điểm (kênh còn lại nếu có vẫn hoạt động bình thường).\n\n' +
            'Gửi <code>/unlink confirm</code> hoặc bấm nút xác nhận bên dưới.',
          buttons: [
            [
              {
                label: '✅ Xác nhận hủy liên kết',
                callbackData: CHATBOT_CALLBACK.UNLINK_CONFIRM,
                commandHint: '/unlink confirm',
              },
              { label: '↩️ Quay lại Menu', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
            ],
          ],
        };
      }

      clearPendingLookup(event.platform, event.externalUserId);
      await d.unlinkByChat(event.platform, event.externalUserId);
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_UNLINK_CHANNEL,
        targetType: 'CHATBOT',
        targetId: `${event.platform}:${event.externalUserId}`,
        description: `${user.username} đã hủy liên kết ${CHATBOT_PLATFORM_LABELS[event.platform]} từ chatbot`,
        metadata: { platform: event.platform },
      });

      return {
        text:
          `🔌 Đã hủy liên kết <b>${CHATBOT_PLATFORM_LABELS[event.platform]}</b> cho tài khoản <b>${user.username}</b>.\n` +
          'Mọi yêu cầu tra cứu trên kênh này đã bị ngắt ngay lập tức. Khi cần dùng lại, bạn chỉ cần gửi <code>/link &lt;API_KEY&gt;</code>.',
        telegramCommandSync: { mode: 'RESET' },
      };
    }

    case 'PROFILE': {
      const reply = await d.buildSelfProfile(user.username);
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_PROFILE,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} tra cứu thông tin cá nhân qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: { platform: event.platform },
      });
      return reply;
    }

    case 'GRADES_OVERVIEW': {
      const { reply } = await d.buildSelfGrades({
        username: user.username,
        source: effectiveIntent.source,
        cooldownMinutes: config.gradeRefreshCooldownMinutes,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_GRADES,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem tổng quan điểm (${effectiveIntent.source}) qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: { platform: event.platform, source: effectiveIntent.source, view: 'OVERVIEW' },
      });
      return reply;
    }

    case 'GRADES_SEMESTER': {
      const { reply } = await d.buildSelfGrades({
        username: user.username,
        source: effectiveIntent.source,
        semesterIndex: effectiveIntent.semesterIndex,
        cooldownMinutes: config.gradeRefreshCooldownMinutes,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_GRADES,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem điểm HK ${effectiveIntent.semesterIndex} (${effectiveIntent.source}) qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: {
          platform: event.platform,
          source: effectiveIntent.source,
          view: 'SEMESTER',
          semesterIndex: effectiveIntent.semesterIndex,
        },
      });
      return reply;
    }

    case 'GRADES_REFRESH': {
      const { refreshed, reply } = await d.buildSelfGrades({
        username: user.username,
        source: effectiveIntent.source,
        forceRefresh: true,
        cooldownMinutes: config.gradeRefreshCooldownMinutes,
        onProgress: d.onProgress,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_REFRESH_GRADES,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} yêu cầu làm mới điểm (${effectiveIntent.source}) qua ${CHATBOT_PLATFORM_LABELS[event.platform]} (${refreshed ? 'Thành công' : 'Không làm mới'})`,
        metadata: { platform: event.platform, source: effectiveIntent.source, refreshed },
      });
      return reply;
    }

    case 'ADMIN_MISSING_MASV': {
      if (!user.isAdmin) {
        return {
          text:
            '🚫 Bạn chỉ có quyền tra cứu thông tin cá nhân và điểm của chính tài khoản đã liên kết.\n' +
            'Hãy dùng <code>/info</code> hoặc <code>/diem</code> để xem dữ liệu của bạn.',
          buttons: buildMainMenuButtons(userRoles),
        };
      }
      return {
        text:
          effectiveIntent.action === 'PROFILE'
            ? '🛡️ Vui lòng nhập kèm Mã sinh viên. Ví dụ: <code>/sv B25DTCN001</code>'
            : '🛡️ Vui lòng nhập kèm Mã sinh viên. Ví dụ: <code>/diemsv B25DTCN001</code> hoặc <code>/diemsv B25DTCN001 1</code>',
      };
    }

    case 'ADMIN_STUDENT_PROFILE': {
      if (!user.isAdmin) {
        return {
          text:
            '🚫 Chỉ Quản trị viên mới được phép tra cứu hồ sơ của sinh viên khác.\n' +
            'Bạn chỉ có thể xem thông tin của chính tài khoản đã liên kết qua <code>/info</code>.',
          buttons: buildMainMenuButtons(userRoles),
        };
      }

      const { found, reply } = await d.buildAdminProfile(effectiveIntent.targetMaSV);
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_ADMIN_LOOKUP_STUDENT,
        targetType: 'STUDENT',
        targetId: effectiveIntent.targetMaSV,
        description: `Admin ${user.username} tra cứu hồ sơ SV ${effectiveIntent.targetMaSV} qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: { platform: event.platform, lookupType: 'PROFILE', found },
      });
      return reply;
    }

    case 'ADMIN_STUDENT_GRADES': {
      if (!user.isAdmin) {
        return {
          text:
            '🚫 Chỉ Quản trị viên mới được phép tra cứu điểm của sinh viên khác.\n' +
            'Bạn chỉ có thể xem điểm của chính tài khoản đã liên kết qua <code>/diem</code>.',
          buttons: buildMainMenuButtons(userRoles),
        };
      }

      const { found, reply } = await d.buildAdminGrades({
        targetMaSV: effectiveIntent.targetMaSV,
        semesterIndex: effectiveIntent.semesterIndex,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_ADMIN_LOOKUP_STUDENT,
        targetType: 'STUDENT',
        targetId: effectiveIntent.targetMaSV,
        description: `Admin ${user.username} tra cứu điểm SV ${effectiveIntent.targetMaSV} qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: {
          platform: event.platform,
          lookupType: 'GRADES',
          semesterIndex: effectiveIntent.semesterIndex ?? null,
          found,
        },
      });
      return reply;
    }

    case 'UNSUPPORTED_ATTACHMENT':
      return buildUnsupportedAttachmentReply(userRoles);

    case 'UNKNOWN':
    default:
      return buildUnknownCommandReply(userRoles);
  }
}
