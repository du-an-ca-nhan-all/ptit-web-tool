import { NextRequest, NextResponse } from 'next/server';
import { getChatbotConfig } from '@/src/features/chatbot/server/chatbotConfigService';
import { handleChatbotEvent } from '@/src/features/chatbot/server/chatbotEngine';
import {
  parseZaloWebhookPayload,
  sendZaloChatbotReply,
  verifyZaloWebhookSecret,
} from '@/src/features/chatbot/server/zaloAdapter';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let secretVerified = false;
  try {
    const chatbotConfig = await getChatbotConfig();

    const secretHeader = req.headers.get('x-bot-api-secret-token');
    if (!verifyZaloWebhookSecret(secretHeader, chatbotConfig.zaloWebhookSecret)) {
      return NextResponse.json({ ok: false, error: 'Unauthorized webhook secret' }, { status: 401 });
    }
    secretVerified = true;

    const payload = await req.json().catch(() => null);
    const event = parseZaloWebhookPayload(payload);
    if (!event) {
      // Handshake ping or unsupported non-message event
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (!chatbotConfig.zaloBotToken) {
      return NextResponse.json({ ok: true, ignored: true, reason: 'NO_ZALO_BOT_TOKEN' });
    }

    const zaloToken = chatbotConfig.zaloBotToken;
    const reply = await handleChatbotEvent(event, {
      onProgress: async (progressText) => {
        await sendZaloChatbotReply({
          botToken: zaloToken,
          apiBaseUrl: chatbotConfig.zaloApiBaseUrl,
          chatId: event.chatId,
          reply: { text: progressText },
        });
      },
    });
    if (reply.suppressInGroup || !reply.text.trim()) {
      return NextResponse.json({ ok: true, suppressed: true });
    }

    const sendRes = await sendZaloChatbotReply({
      botToken: zaloToken,
      apiBaseUrl: chatbotConfig.zaloApiBaseUrl,
      chatId: event.chatId,
      reply,
    });

    if (!sendRes.ok) {
      console.warn('[Zalo Webhook] Reply delivery warning:', sendRes.error);
    }

    return NextResponse.json({ ok: true, sentCount: sendRes.sentCount });
  } catch (err: any) {
    console.error('[POST /api/chatbot/webhook/zalo] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'Internal processing error' },
      { status: secretVerified ? 200 : 500 }
    );
  }
}
