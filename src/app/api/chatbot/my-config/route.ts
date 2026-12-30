import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserFromCookie, verifyAuthToken } from '@/src/lib/auth';
import { parseJsonBody } from '@/src/lib/requestValidation';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import {
  createOrRotateChatbotApiKey,
  getUserChatbotStatus,
  revokeChatbotApiKey,
} from '@/src/features/chatbot/server/apiKeyService';
import { unlinkChatbotChannelByUser } from '@/src/features/chatbot/server/channelLinkService';
import { getChatbotPublicBotsInfo } from '@/src/features/chatbot/server/chatbotConfigService';

export const dynamic = 'force-dynamic';

const myConfigActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('GENERATE_KEY') }),
  z.object({ action: z.literal('REVOKE_KEY') }),
  z.object({
    action: z.literal('UNLINK_CHANNEL'),
    platform: z.enum(['TELEGRAM', 'ZALO']),
  }),
]);

async function resolveAuthenticatedUser(req: NextRequest) {
  let authUser = await getCurrentUserFromCookie();
  if (!authUser) {
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      authUser = await verifyAuthToken(authHeader.substring(7));
    }
  }
  return authUser;
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập lại.' }, { status: 401 });
    }

    const [status, bots] = await Promise.all([
      getUserChatbotStatus(authUser.username),
      getChatbotPublicBotsInfo(),
    ]);

    return NextResponse.json({
      success: true,
      apiKey: status.apiKey,
      channels: status.channels,
      bots,
      isAdmin: authUser.isAdmin,
      isMonitor: authUser.isMonitor,
    });
  } catch (err: any) {
    console.error('[GET /api/chatbot/my-config] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Không thể tải cấu hình chatbot cá nhân.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập lại.' }, { status: 401 });
    }

    const parsed = await parseJsonBody(req, myConfigActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.action === 'GENERATE_KEY') {
      const created = await createOrRotateChatbotApiKey(authUser.username);

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_GENERATE_API_KEY,
        targetType: 'CHATBOT',
        targetId: authUser.username,
        description: created.rotated
          ? `${authUser.username} đã tạo lại API key chatbot mới (${created.apiKey.keyPrefix}) và ngắt ${created.deactivatedChannelsCount} kênh cũ`
          : `${authUser.username} đã tạo API key chatbot cá nhân (${created.apiKey.keyPrefix})`,
        metadata: {
          rotated: created.rotated,
          deactivatedChannelsCount: created.deactivatedChannelsCount,
          keyPrefix: created.apiKey.keyPrefix,
        },
      });

      const status = await getUserChatbotStatus(authUser.username);
      return NextResponse.json({
        success: true,
        message: created.rotated
          ? 'Đã tạo lại API key chatbot mới! Khóa cũ và các kênh đang gắn khóa cũ đã bị ngắt hiệu lực ngay lập tức.'
          : 'Đã tạo API key chatbot thành công! Hãy sao chép ngay vì khóa chỉ hiển thị đầy đủ một lần duy nhất.',
        rawApiKey: created.rawApiKey,
        rotated: created.rotated,
        deactivatedChannelsCount: created.deactivatedChannelsCount,
        apiKey: status.apiKey,
        channels: status.channels,
      });
    }

    if (body.action === 'REVOKE_KEY') {
      const revoked = await revokeChatbotApiKey(authUser.username);

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: ACTIVITY_LOG_ACTIONS.CHATBOT_REVOKE_API_KEY,
        targetType: 'CHATBOT',
        targetId: authUser.username,
        description: `${authUser.username} đã thu hồi API key chatbot (ngắt ${revoked.deactivatedChannelsCount} kênh liên kết)`,
        metadata: revoked,
      });

      const status = await getUserChatbotStatus(authUser.username);
      return NextResponse.json({
        success: true,
        message: 'Đã thu hồi API key chatbot và ngắt toàn bộ kênh đang liên kết.',
        revokedKeyCount: revoked.revokedKeyCount,
        deactivatedChannelsCount: revoked.deactivatedChannelsCount,
        apiKey: status.apiKey,
        channels: status.channels,
      });
    }

    // UNLINK_CHANNEL
    const count = await unlinkChatbotChannelByUser(authUser.username, body.platform);

    await logActivity({
      req,
      userId: authUser.id,
      username: authUser.username,
      userRole: authUser.role,
      action: ACTIVITY_LOG_ACTIONS.CHATBOT_UNLINK_CHANNEL,
      targetType: 'CHATBOT',
      targetId: `${body.platform}:${authUser.username}`,
      description: `${authUser.username} đã hủy liên kết kênh ${body.platform} trên trang web`,
      metadata: { platform: body.platform, unlinkedCount: count },
    });

    const status = await getUserChatbotStatus(authUser.username);
    return NextResponse.json({
      success: true,
      message:
        count > 0
          ? `Đã hủy liên kết kênh ${body.platform === 'TELEGRAM' ? 'Telegram Bot' : 'Zalo Bot'} thành công.`
          : 'Kênh này hiện chưa được liên kết.',
      apiKey: status.apiKey,
      channels: status.channels,
    });
  } catch (err: any) {
    console.error('[POST /api/chatbot/my-config] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Thao tác cấu hình chatbot thất bại.' },
      { status: 500 }
    );
  }
}
