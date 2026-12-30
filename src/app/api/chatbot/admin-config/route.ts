import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/src/lib/prisma';
import { getCurrentUserFromCookie, verifyAuthToken } from '@/src/lib/auth';
import { parseJsonBody } from '@/src/lib/requestValidation';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import {
  getSystemTelegramBotConfig,
  getSystemTelegramBotPublicInfo,
} from '@/src/features/telegram/server/telegram-server-service/systemBotConfig';
import {
  ensureWebhookSecret,
  getChatbotConfig,
  maskSecretToken,
  updateChatbotConfig,
} from '@/src/features/chatbot/server/chatbotConfigService';
import {
  deleteTelegramWebhook,
  getTelegramWebhookInfo,
  registerTelegramWebhook,
} from '@/src/features/chatbot/server/telegramAdapter';
import {
  deleteZaloWebhook,
  getZaloWebhookInfo,
  registerZaloWebhook,
  verifyZaloBot,
} from '@/src/features/chatbot/server/zaloAdapter';

export const dynamic = 'force-dynamic';

const adminConfigActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SAVE_SETTINGS'),
    telegramEnabled: z.boolean().optional(),
    zaloEnabled: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    maintenanceMessage: z.string().max(500).optional(),
    gradeRefreshCooldownMinutes: z.number().int().min(1).max(60).optional(),
    zaloBotUrl: z.string().max(300).nullish(),
    zaloApiBaseUrl: z.string().max(300).optional(),
  }),
  z.object({
    action: z.literal('SAVE_ZALO_BOT'),
    zaloBotToken: z.string().min(8),
    zaloBotUrl: z.string().max(300).nullish(),
    zaloApiBaseUrl: z.string().max(300).optional(),
  }),
  z.object({
    action: z.literal('REGISTER_TELEGRAM_WEBHOOK'),
    webhookUrl: z.string().url(),
  }),
  z.object({ action: z.literal('DELETE_TELEGRAM_WEBHOOK') }),
  z.object({ action: z.literal('CHECK_TELEGRAM_WEBHOOK') }),
  z.object({
    action: z.literal('REGISTER_ZALO_WEBHOOK'),
    webhookUrl: z.string().url(),
  }),
  z.object({ action: z.literal('DELETE_ZALO_WEBHOOK') }),
  z.object({ action: z.literal('CHECK_ZALO_WEBHOOK') }),
]);

async function resolveAdminUser(req: NextRequest) {
  let authUser = await getCurrentUserFromCookie();
  if (!authUser) {
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      authUser = await verifyAuthToken(authHeader.substring(7));
    }
  }
  return authUser;
}

async function buildAdminPayload() {
  const [config, telegramPublic, activeApiKeysCount, linkedTelegramCount, linkedZaloCount] =
    await Promise.all([
      getChatbotConfig(),
      getSystemTelegramBotPublicInfo(),
      prisma.chatbotApiKey.count({ where: { status: 'ACTIVE' } }),
      prisma.chatbotChannelLink.count({ where: { platform: 'TELEGRAM', isActive: true } }),
      prisma.chatbotChannelLink.count({ where: { platform: 'ZALO', isActive: true } }),
    ]);

  return {
    config: {
      maintenanceMode: config.maintenanceMode,
      maintenanceMessage: config.maintenanceMessage,
      gradeRefreshCooldownMinutes: config.gradeRefreshCooldownMinutes,

      telegramEnabled: config.telegramEnabled,
      telegramWebhookUrl: config.telegramWebhookUrl,
      telegramWebhookUpdatedAt: config.telegramWebhookUpdatedAt,
      hasTelegramWebhookSecret: Boolean(config.telegramWebhookSecret),
      telegramWebhookSecretMasked: maskSecretToken(config.telegramWebhookSecret),

      zaloEnabled: config.zaloEnabled,
      hasZaloBotToken: Boolean(config.zaloBotToken),
      zaloBotTokenMasked: maskSecretToken(config.zaloBotToken),
      zaloBotId: config.zaloBotId,
      zaloBotName: config.zaloBotName,
      zaloBotUrl: config.zaloBotUrl,
      zaloApiBaseUrl: config.zaloApiBaseUrl,
      zaloWebhookUrl: config.zaloWebhookUrl,
      zaloWebhookUpdatedAt: config.zaloWebhookUpdatedAt,
      hasZaloWebhookSecret: Boolean(config.zaloWebhookSecret),
      zaloWebhookSecretMasked: maskSecretToken(config.zaloWebhookSecret),
      zaloLastTestedAt: config.zaloLastTestedAt,
      zaloLastTestStatus: config.zaloLastTestStatus,
      zaloLastTestError: config.zaloLastTestError,
    },
    systemTelegramBot: telegramPublic,
    stats: {
      activeApiKeysCount,
      linkedTelegramCount,
      linkedZaloCount,
    },
  };
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await resolveAdminUser(req);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!authUser.isAdmin) {
      return NextResponse.json({ error: 'Chỉ Quản trị viên mới có quyền truy cập.' }, { status: 403 });
    }

    const payload = await buildAdminPayload();
    return NextResponse.json({ success: true, ...payload });
  } catch (err: any) {
    console.error('[GET /api/chatbot/admin-config] Error:', err);
    return NextResponse.json({ error: err?.message || 'Lỗi tải cấu hình Chatbot Admin.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await resolveAdminUser(req);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!authUser.isAdmin) {
      return NextResponse.json({ error: 'Chỉ Quản trị viên mới có quyền thực hiện.' }, { status: 403 });
    }

    const parsed = await parseJsonBody(req, adminConfigActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.action === 'SAVE_SETTINGS') {
      await updateChatbotConfig({
        ...(body.telegramEnabled !== undefined ? { telegramEnabled: body.telegramEnabled } : {}),
        ...(body.zaloEnabled !== undefined ? { zaloEnabled: body.zaloEnabled } : {}),
        ...(body.maintenanceMode !== undefined ? { maintenanceMode: body.maintenanceMode } : {}),
        ...(body.maintenanceMessage !== undefined ? { maintenanceMessage: body.maintenanceMessage.trim() } : {}),
        ...(body.gradeRefreshCooldownMinutes !== undefined
          ? { gradeRefreshCooldownMinutes: body.gradeRefreshCooldownMinutes }
          : {}),
        ...(body.zaloBotUrl !== undefined ? { zaloBotUrl: body.zaloBotUrl?.trim() || null } : {}),
        ...(body.zaloApiBaseUrl !== undefined ? { zaloApiBaseUrl: body.zaloApiBaseUrl } : {}),
      });

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_SAVE_ADMIN_CONFIG,
        targetType: 'CHATBOT_GLOBAL_CONFIG',
        targetId: 'chatbot_config',
        description: `Admin ${authUser.username} cập nhật cài đặt Chatbot Telegram & Zalo`,
        metadata: {
          telegramEnabled: body.telegramEnabled,
          zaloEnabled: body.zaloEnabled,
          maintenanceMode: body.maintenanceMode,
          gradeRefreshCooldownMinutes: body.gradeRefreshCooldownMinutes,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Đã lưu cấu hình Chatbot thành công!',
        ...(await buildAdminPayload()),
      });
    }

    if (body.action === 'SAVE_ZALO_BOT') {
      const verify = await verifyZaloBot({
        botToken: body.zaloBotToken.trim(),
        apiBaseUrl: body.zaloApiBaseUrl,
      });

      if (!verify.ok || !verify.botInfo) {
        return NextResponse.json(
          { error: verify.error || 'Zalo Bot Token không hợp lệ.' },
          { status: 400 }
        );
      }

      await updateChatbotConfig({
        zaloBotToken: body.zaloBotToken.trim(),
        zaloBotId: verify.botInfo.id,
        zaloBotName: verify.botInfo.name,
        zaloBotUrl: body.zaloBotUrl?.trim() || null,
        ...(body.zaloApiBaseUrl ? { zaloApiBaseUrl: body.zaloApiBaseUrl } : {}),
        zaloEnabled: true,
        zaloLastTestedAt: new Date().toISOString(),
        zaloLastTestStatus: 'SUCCESS',
        zaloLastTestError: null,
      });

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_SAVE_ADMIN_CONFIG,
        targetType: 'CHATBOT_GLOBAL_CONFIG',
        targetId: 'zalo_bot',
        description: `Admin ${authUser.username} cấu hình Zalo Bot (${verify.botInfo.name})`,
        metadata: { zaloBotId: verify.botInfo.id, zaloBotName: verify.botInfo.name },
      });

      return NextResponse.json({
        success: true,
        message: `Đã xác thực và lưu Zalo Bot thành công: ${verify.botInfo.name}`,
        botInfo: verify.botInfo,
        ...(await buildAdminPayload()),
      });
    }

    if (body.action === 'REGISTER_TELEGRAM_WEBHOOK') {
      const systemBot = await getSystemTelegramBotConfig();
      if (!systemBot?.botToken) {
        return NextResponse.json(
          { error: 'Chưa cấu hình Bot Telegram hệ thống (Tab 1). Vui lòng thiết lập Bot hệ thống trước.' },
          { status: 400 }
        );
      }
      if (!body.webhookUrl.startsWith('https://')) {
        return NextResponse.json({ error: 'Telegram Webhook URL phải bắt đầu bằng https://' }, { status: 400 });
      }

      const secret = await ensureWebhookSecret('TELEGRAM');
      const res = await registerTelegramWebhook({
        botToken: systemBot.botToken,
        webhookUrl: body.webhookUrl.trim(),
        secretToken: secret,
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: res.description || 'Đăng ký Webhook Telegram thất bại.' },
          { status: 400 }
        );
      }

      await updateChatbotConfig({
        telegramWebhookUrl: body.webhookUrl.trim(),
        telegramWebhookUpdatedAt: new Date().toISOString(),
      });

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_WEBHOOK_UPDATE,
        targetType: 'CHATBOT_GLOBAL_CONFIG',
        targetId: 'telegram_webhook',
        description: `Admin ${authUser.username} đăng ký Webhook Telegram Chatbot`,
        metadata: { webhookUrl: body.webhookUrl.trim() },
      });

      return NextResponse.json({
        success: true,
        message: 'Đã đăng ký Webhook Telegram Chatbot và đồng bộ danh sách lệnh thành công!',
        ...(await buildAdminPayload()),
      });
    }

    if (body.action === 'DELETE_TELEGRAM_WEBHOOK') {
      const systemBot = await getSystemTelegramBotConfig();
      if (!systemBot?.botToken) {
        return NextResponse.json({ error: 'Chưa cấu hình Bot Telegram hệ thống.' }, { status: 400 });
      }
      const res = await deleteTelegramWebhook(systemBot.botToken);
      if (!res.ok) {
        return NextResponse.json({ error: res.description || 'Hủy Webhook Telegram thất bại.' }, { status: 400 });
      }
      await updateChatbotConfig({
        telegramWebhookUrl: null,
        telegramWebhookUpdatedAt: new Date().toISOString(),
      });
      return NextResponse.json({
        success: true,
        message: 'Đã hủy Webhook Telegram Chatbot.',
        ...(await buildAdminPayload()),
      });
    }

    if (body.action === 'CHECK_TELEGRAM_WEBHOOK') {
      const systemBot = await getSystemTelegramBotConfig();
      if (!systemBot?.botToken) {
        return NextResponse.json({ error: 'Chưa cấu hình Bot Telegram hệ thống.' }, { status: 400 });
      }
      const info = await getTelegramWebhookInfo(systemBot.botToken);
      if (!info.ok) {
        return NextResponse.json({ error: info.description || 'Không thể kiểm tra Webhook Telegram.' }, { status: 400 });
      }
      return NextResponse.json({ success: true, webhookInfo: info.result });
    }

    if (body.action === 'REGISTER_ZALO_WEBHOOK') {
      const config = await getChatbotConfig();
      if (!config.zaloBotToken) {
        return NextResponse.json({ error: 'Vui lòng lưu Zalo Bot Token trước khi đăng ký Webhook.' }, { status: 400 });
      }
      if (!body.webhookUrl.startsWith('https://')) {
        return NextResponse.json({ error: 'Zalo Webhook URL phải bắt đầu bằng https://' }, { status: 400 });
      }
      const secret = await ensureWebhookSecret('ZALO');
      const res = await registerZaloWebhook({
        botToken: config.zaloBotToken,
        apiBaseUrl: config.zaloApiBaseUrl,
        webhookUrl: body.webhookUrl.trim(),
        secretToken: secret,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.description || 'Đăng ký Webhook Zalo Bot thất bại.' }, { status: 400 });
      }

      await updateChatbotConfig({
        zaloWebhookUrl: body.webhookUrl.trim(),
        zaloWebhookUpdatedAt: new Date().toISOString(),
      });

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_WEBHOOK_UPDATE,
        targetType: 'CHATBOT_GLOBAL_CONFIG',
        targetId: 'zalo_webhook',
        description: `Admin ${authUser.username} đăng ký Webhook Zalo Bot`,
        metadata: { webhookUrl: body.webhookUrl.trim() },
      });

      return NextResponse.json({
        success: true,
        message: 'Đã đăng ký Webhook Zalo Bot thành công!',
        ...(await buildAdminPayload()),
      });
    }

    if (body.action === 'DELETE_ZALO_WEBHOOK') {
      const config = await getChatbotConfig();
      if (!config.zaloBotToken) {
        return NextResponse.json({ error: 'Chưa cấu hình Zalo Bot Token.' }, { status: 400 });
      }
      const res = await deleteZaloWebhook({
        botToken: config.zaloBotToken,
        apiBaseUrl: config.zaloApiBaseUrl,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.description || 'Hủy Webhook Zalo Bot thất bại.' }, { status: 400 });
      }
      await updateChatbotConfig({
        zaloWebhookUrl: null,
        zaloWebhookUpdatedAt: new Date().toISOString(),
      });
      return NextResponse.json({
        success: true,
        message: 'Đã hủy Webhook Zalo Bot.',
        ...(await buildAdminPayload()),
      });
    }

    // CHECK_ZALO_WEBHOOK
    const config = await getChatbotConfig();
    if (!config.zaloBotToken) {
      return NextResponse.json({ error: 'Chưa cấu hình Zalo Bot Token.' }, { status: 400 });
    }
    const info = await getZaloWebhookInfo({
      botToken: config.zaloBotToken,
      apiBaseUrl: config.zaloApiBaseUrl,
    });
    if (!info.ok) {
      return NextResponse.json({ error: info.description || 'Không thể kiểm tra Webhook Zalo Bot.' }, { status: 400 });
    }
    return NextResponse.json({ success: true, webhookInfo: info.result });
  } catch (err: any) {
    console.error('[POST /api/chatbot/admin-config] Error:', err);
    return NextResponse.json({ error: err?.message || 'Lỗi xử lý cấu hình Chatbot Admin.' }, { status: 500 });
  }
}
