import { checkRateLimit } from '@/src/lib/rate-limiter';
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
import type {
  ChatbotButton,
  ChatbotConfigValue,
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

export interface ChatbotEngineDeps {
  getConfig: () => Promise<ChatbotConfigValue>;
  linkChannel: typeof linkChatbotChannel;
  resolveUser: typeof resolveLinkedChatbotUser;
  unlinkByChat: typeof unlinkChatbotChannelByChat;
  buildSelfProfile: typeof buildSelfProfileReply;
  buildAdminProfile: typeof buildAdminStudentProfileReply;
  buildSelfGrades: typeof buildSelfGradesReply;
  buildAdminGrades: typeof buildAdminStudentGradesReply;
  checkBurstLimit: (platform: ChatbotPlatform, externalUserId: string) => { success: boolean; resetSeconds: number };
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

const DEFAULT_ENGINE_DEPS: ChatbotEngineDeps = {
  getConfig: getChatbotConfig,
  linkChannel: linkChatbotChannel,
  resolveUser: resolveLinkedChatbotUser,
  unlinkByChat: unlinkChatbotChannelByChat,
  buildSelfProfile: buildSelfProfileReply,
  buildAdminProfile: buildAdminStudentProfileReply,
  buildSelfGrades: buildSelfGradesReply,
  buildAdminGrades: buildAdminStudentGradesReply,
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

function buildMainMenuButtons(): ChatbotButton[][] {
  return [
    [
      { label: '👤 Thông tin cá nhân', callbackData: CHATBOT_CALLBACK.PROFILE, commandHint: '/info' },
      { label: '📊 Xem điểm', callbackData: CHATBOT_CALLBACK.GRADES_QLDTTX, commandHint: '/diem' },
    ],
    [
      { label: '❓ Trợ giúp', callbackData: CHATBOT_CALLBACK.HELP, commandHint: '/help' },
      { label: '🔌 Hủy liên kết', callbackData: CHATBOT_CALLBACK.UNLINK, commandHint: '/unlink' },
    ],
  ];
}

function buildUnlinkedGuidanceReply(platform: ChatbotPlatform, extraNotice?: string): ChatbotReply {
  const platformLabel = CHATBOT_PLATFORM_LABELS[platform];
  const lines = [];
  if (extraNotice) {
    lines.push(extraNotice, '');
  }
  lines.push(
    `👋 <b>Chào mừng đến với Chatbot PTIT EduSync (${platformLabel})!</b>`,
    '',
    '🔒 Tài khoản nhắn tin này <b>chưa được liên kết</b> với tài khoản hệ thống.',
    '',
    '📌 <b>Cách liên kết nhanh bằng API key chatbot:</b>',
    '1. Đăng nhập trang web PTIT EduSync → vào <b>Hồ sơ cá nhân → Chatbot</b>.',
    '2. Bấm <b>Tạo API Key Chatbot</b> và sao chép mã khóa (<code>ptit_cb_...</code>).',
    '3. Gửi lệnh vào khung chat riêng (1-1) này:',
    '   <code>/link &lt;API_KEY_CỦA_BẠN&gt;</code>',
    '',
    '✨ <b>Tính năng hiện hỗ trợ:</b>',
    '• Kiểm tra thông tin cá nhân hiện tại (<code>/info</code>)',
    '• Kiểm tra điểm học tập & danh sách điểm theo học kỳ (<code>/diem</code>)',
    '• Cập nhật điểm mới từ cổng trường (<code>/refresh</code>)',
    '',
    '⚠️ <i>Tuyệt đối không gửi API key vào nhóm chat chung.</i>'
  );
  return { text: lines.join('\n') };
}

function buildLinkedMenuReply(username: string, isAdmin: boolean, greetingPrefix?: string): ChatbotReply {
  const lines: string[] = [];
  if (greetingPrefix) {
    lines.push(greetingPrefix, '');
  }
  lines.push(
    `🤖 <b>MENU CHÍNH — CHATBOT PTIT EDUSYNC</b>`,
    `👤 Tài khoản đang liên kết: <b>${username}</b>`,
    '',
    'Chọn nút bên dưới hoặc gửi lệnh nhanh:',
    '• <code>/info</code> (hoặc <code>1</code>) — Xem thông tin cá nhân hiện tại',
    '• <code>/diem</code> (hoặc <code>2</code>) — Xem tổng quan điểm & danh sách học kỳ',
    '• <code>/diem 1</code> — Xem điểm chi tiết học kỳ số 1',
    '• <code>/diem_slink</code> — Xem điểm từ cổng PTIT S-Link (nếu đã liên kết)',
    '• <code>/refresh</code> — Cập nhật điểm mới nhất từ cổng trường',
    '• <code>/unlink</code> — Hủy liên kết kênh chatbot này',
    '• <code>/help</code> — Xem hướng dẫn sử dụng'
  );

  if (isAdmin) {
    lines.push(
      '',
      '🛡️ <b>Lệnh Quản trị viên (chỉ chat riêng 1-1):</b>',
      '• <code>/sv &lt;MãSV&gt;</code> — Tra cứu hồ sơ sinh viên theo Mã SV',
      '• <code>/diemsv &lt;MãSV&gt; [số_HK]</code> — Tra cứu điểm đã đồng bộ theo Mã SV'
    );
  }

  return {
    text: lines.join('\n'),
    buttons: buildMainMenuButtons(),
  };
}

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
        '🔒 Để bảo vệ quyền riêng tư, chatbot chỉ hỗ trợ liên kết tài khoản và tra cứu thông tin cá nhân/điểm trong <b>cuộc trò chuyện riêng (1-1)</b>.\n' +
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

    return buildLinkedMenuReply(okLink.username, okLink.isAdmin, prefix);
  }

  // 5. Resolve linked account for all remaining commands
  const resolved = await d.resolveUser(event.platform, event.externalUserId);

  if (resolved.status === 'UNLINKED') {
    return buildUnlinkedGuidanceReply(event.platform);
  }

  if (resolved.status === 'KEY_REVOKED') {
    return buildUnlinkedGuidanceReply(
      event.platform,
      '🔐 <b>API key chatbot trước đó đã bị thu hồi hoặc thay mới.</b> Vui lòng liên kết lại bằng API key mới.'
    );
  }

  if (resolved.status === 'USER_INACTIVE') {
    return {
      text: '🔒 Tài khoản hệ thống của bạn hiện đang bị khóa hoặc tạm ngưng hoạt động nên không thể tra cứu dữ liệu qua chatbot. Vui lòng liên hệ Quản trị viên.',
    };
  }

  const user = resolved.user;

  // 6. Dispatch authenticated commands
  switch (intent.type) {
    case 'MENU':
    case 'HELP':
      return buildLinkedMenuReply(user.username, user.isAdmin);

    case 'UNLINK': {
      if (!intent.confirmed) {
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
        source: intent.source,
        cooldownMinutes: config.gradeRefreshCooldownMinutes,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_GRADES,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem tổng quan điểm (${intent.source}) qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: { platform: event.platform, source: intent.source, view: 'OVERVIEW' },
      });
      return reply;
    }

    case 'GRADES_SEMESTER': {
      const { reply } = await d.buildSelfGrades({
        username: user.username,
        source: intent.source,
        semesterIndex: intent.semesterIndex,
        cooldownMinutes: config.gradeRefreshCooldownMinutes,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_QUERY_GRADES,
        targetType: 'CHATBOT',
        targetId: user.username,
        description: `${user.username} xem điểm HK ${intent.semesterIndex} (${intent.source}) qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: {
          platform: event.platform,
          source: intent.source,
          view: 'SEMESTER',
          semesterIndex: intent.semesterIndex,
        },
      });
      return reply;
    }

    case 'GRADES_REFRESH': {
      const { refreshed, reply } = await d.buildSelfGrades({
        username: user.username,
        source: intent.source,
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
        description: `${user.username} yêu cầu làm mới điểm (${intent.source}) qua ${CHATBOT_PLATFORM_LABELS[event.platform]} (${refreshed ? 'Thành công' : 'Không làm mới'})`,
        metadata: { platform: event.platform, source: intent.source, refreshed },
      });
      return reply;
    }

    case 'ADMIN_MISSING_MASV': {
      if (!user.isAdmin) {
        return {
          text:
            '🚫 Bạn chỉ có quyền tra cứu thông tin cá nhân và điểm của chính tài khoản đã liên kết.\n' +
            'Hãy dùng <code>/info</code> hoặc <code>/diem</code> để xem dữ liệu của bạn.',
          buttons: buildMainMenuButtons(),
        };
      }
      return {
        text:
          intent.action === 'PROFILE'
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
          buttons: buildMainMenuButtons(),
        };
      }

      const { found, reply } = await d.buildAdminProfile(intent.targetMaSV);
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_ADMIN_LOOKUP_STUDENT,
        targetType: 'STUDENT',
        targetId: intent.targetMaSV,
        description: `Admin ${user.username} tra cứu hồ sơ SV ${intent.targetMaSV} qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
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
          buttons: buildMainMenuButtons(),
        };
      }

      const { found, reply } = await d.buildAdminGrades({
        targetMaSV: intent.targetMaSV,
        semesterIndex: intent.semesterIndex,
      });
      await d.auditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_ADMIN_LOOKUP_STUDENT,
        targetType: 'STUDENT',
        targetId: intent.targetMaSV,
        description: `Admin ${user.username} tra cứu điểm SV ${intent.targetMaSV} qua ${CHATBOT_PLATFORM_LABELS[event.platform]}`,
        metadata: {
          platform: event.platform,
          lookupType: 'GRADES',
          semesterIndex: intent.semesterIndex ?? null,
          found,
        },
      });
      return reply;
    }

    case 'UNSUPPORTED_ATTACHMENT':
      return {
        text:
          'ℹ️ Chatbot hiện chỉ hỗ trợ tin nhắn văn bản, nút bấm nhanh và các lệnh cố định (chưa xử lý hình ảnh, nhãn dán hay tệp đính kèm).\n' +
          'Hiện tại chatbot hỗ trợ kiểm tra <b>thông tin cá nhân</b> (<code>/info</code>) và <b>điểm học tập</b> (<code>/diem</code>).',
        buttons: buildMainMenuButtons(),
      };

    case 'UNKNOWN':
    default:
      return {
        text:
          'ℹ️ Xin lỗi, chatbot hiện tại chỉ hỗ trợ tra cứu <b>thông tin cá nhân hiện tại</b> và <b>điểm học tập</b> thông qua menu nút bấm và các lệnh cố định.\n' +
          'Vui lòng chọn chức năng bên dưới hoặc gửi <code>/help</code> để xem danh sách lệnh.',
        buttons: buildMainMenuButtons(),
      };
  }
}
