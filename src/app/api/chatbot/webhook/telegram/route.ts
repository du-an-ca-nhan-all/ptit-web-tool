import { NextRequest, NextResponse } from 'next/server';
import { getSystemTelegramBotConfig } from '@/src/features/telegram/server/telegram-server-service/systemBotConfig';
import { getChatbotConfig } from '@/src/features/chatbot/server/chatbotConfigService';
import { handleChatbotEvent } from '@/src/features/chatbot/server/chatbotEngine';
import {
  parseTelegramWebhookUpdate,
  resetTelegramChatCommands,
  sendTelegramChatbotReply,
  syncTelegramChatCommands,
  verifyTelegramWebhookSecret,
} from '@/src/features/chatbot/server/telegramAdapter';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let secretVerified = false;
  try {
    const [chatbotConfig, systemBot] = await Promise.all([
      getChatbotConfig(),
      getSystemTelegramBotConfig(),
    ]);

    const secretHeader = req.headers.get('x-telegram-bot-api-secret-token');
    if (!verifyTelegramWebhookSecret(secretHeader, chatbotConfig.telegramWebhookSecret)) {
      return NextResponse.json({ ok: false, error: 'Unauthorized webhook secret' }, { status: 401 });
    }
    secretVerified = true;

    const update = await req.json().catch(() => null);
    const event = parseTelegramWebhookUpdate(update);
    if (!event) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (!systemBot?.botToken) {
      return NextResponse.json({ ok: true, ignored: true, reason: 'NO_SYSTEM_BOT_TOKEN' });
    }

    let callbackAnswered = false;
    const reply = await handleChatbotEvent(event, {
      onProgress: async (progressText) => {
        const currentCallbackId = callbackAnswered ? null : event.callbackQueryId;
        if (currentCallbackId) callbackAnswered = true;
        await sendTelegramChatbotReply({
          botToken: systemBot.botToken,
          chatId: event.chatId,
          reply: { text: progressText, callbackNotice: 'Đang cập nhật dữ liệu...' },
          callbackQueryId: currentCallbackId,
        });
      },
    });
    if (reply.suppressInGroup || !reply.text.trim()) {
      return NextResponse.json({ ok: true, suppressed: true });
    }

    if (event.isPrivateChat && reply.telegramCommandSync) {
      const syncTask =
        reply.telegramCommandSync.mode === 'SYNC'
          ? syncTelegramChatCommands({
              botToken: systemBot.botToken,
              chatId: event.chatId,
              isAdmin: reply.telegramCommandSync.isAdmin,
              isMonitor: reply.telegramCommandSync.isMonitor,
            })
          : resetTelegramChatCommands({
              botToken: systemBot.botToken,
              chatId: event.chatId,
            });
      await syncTask.catch((syncErr) => {
        console.warn('[Telegram Webhook] Non-fatal per-chat command menu sync warning:', syncErr);
      });
    }

    const sendRes = await sendTelegramChatbotReply({
      botToken: systemBot.botToken,
      chatId: event.chatId,
      reply,
      callbackQueryId: callbackAnswered ? null : event.callbackQueryId,
    });

    if (!sendRes.ok) {
      console.warn('[Telegram Webhook] Reply delivery warning:', sendRes.error);
    }

    return NextResponse.json({ ok: true, sentCount: sendRes.sentCount });
  } catch (err: any) {
    console.error('[POST /api/chatbot/webhook/telegram] Error:', err);
    // Return 200 after verified secret so Telegram does not infinitely retry failing updates
    return NextResponse.json(
      { ok: false, error: 'Internal processing error' },
      { status: secretVerified ? 200 : 500 }
    );
  }
}
