import crypto from 'crypto';
import { cleanHtml } from '@/src/lib/htmlUtils';
import {
  isTelegramDryRunEnabled,
  logDryRunTelegramCallbackAnswer,
  logDryRunTelegramMessage,
} from '@/src/features/telegram/server/telegram-server-service/dryRun';
import { splitMessageText } from './messageChunker';
import type { ChatbotButton, ChatbotReply, NormalizedChatbotEvent } from './types';

export function timingSafeSecretMatch(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies X-Telegram-Bot-Api-Secret-Token header using constant-time comparison.
 */
export function verifyTelegramWebhookSecret(
  headerValue: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  return timingSafeSecretMatch(headerValue, expectedSecret);
}

/**
 * Normalizes an incoming Telegram Bot API Update payload into a platform-agnostic event.
 */
export function parseTelegramWebhookUpdate(update: any): NormalizedChatbotEvent | null {
  if (!update || typeof update !== 'object') return null;

  // 1. Inline keyboard callback query
  if (update.callback_query) {
    const cq = update.callback_query;
    const msg = cq.message;
    const from = cq.from;
    const chatId = msg?.chat?.id ?? from?.id;
    const externalUserId = from?.id ?? msg?.chat?.id;
    if (!chatId || !externalUserId) return null;

    const chatType = msg?.chat?.type || 'private';
    const displayName =
      (from?.username ? `@${from.username}` : null) ||
      [from?.first_name, from?.last_name].filter(Boolean).join(' ') ||
      null;

    return {
      platform: 'TELEGRAM',
      chatId: String(chatId),
      externalUserId: String(externalUserId),
      externalDisplayName: displayName,
      isPrivateChat: chatType === 'private',
      messageType: 'CALLBACK',
      text: '',
      callbackData: typeof cq.data === 'string' ? cq.data : '',
      callbackQueryId: cq.id ? String(cq.id) : null,
      messageId: msg?.message_id ? String(msg.message_id) : null,
      receivedAt: new Date().toISOString(),
    };
  }

  // 2. Standard message
  const msg = update.message;
  if (!msg || !msg.chat || !msg.from) return null;
  if (msg.from.is_bot) return null;

  const chatType = msg.chat.type || 'private';
  const displayName =
    (msg.from.username ? `@${msg.from.username}` : null) ||
    [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') ||
    null;

  const hasText = typeof msg.text === 'string' && msg.text.trim().length > 0;

  return {
    platform: 'TELEGRAM',
    chatId: String(msg.chat.id),
    externalUserId: String(msg.from.id),
    externalDisplayName: displayName,
    isPrivateChat: chatType === 'private',
    messageType: hasText ? 'TEXT' : 'UNSUPPORTED',
    text: hasText ? msg.text : '',
    messageId: msg.message_id ? String(msg.message_id) : null,
    receivedAt: msg.date ? new Date(msg.date * 1000).toISOString() : new Date().toISOString(),
  };
}

export function buildTelegramInlineKeyboard(buttons?: ChatbotButton[][]) {
  if (!buttons || buttons.length === 0) return undefined;
  return {
    inline_keyboard: buttons.map((row) =>
      row.map((btn) => ({
        text: btn.label,
        callback_data: btn.callbackData,
      }))
    ),
  };
}

export async function answerTelegramCallbackQuery(params: {
  botToken: string;
  callbackQueryId: string;
  text?: string;
}): Promise<void> {
  if (isTelegramDryRunEnabled()) {
    logDryRunTelegramCallbackAnswer({
      botToken: params.botToken,
      callbackQueryId: params.callbackQueryId,
      text: params.text,
    });
    return;
  }

  try {
    await fetch(`https://api.telegram.org/bot${params.botToken}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: params.callbackQueryId,
        text: params.text ? params.text.slice(0, 180) : undefined,
      }),
    });
  } catch (err) {
    console.warn('[telegramAdapter] Non-fatal answerCallbackQuery error:', err);
  }
}

/**
 * Sends a ChatbotReply to Telegram with safe chunking and inline keyboard attached to the final chunk.
 */
export async function sendTelegramChatbotReply(params: {
  botToken: string;
  chatId: string;
  reply: ChatbotReply;
  callbackQueryId?: string | null;
}): Promise<{ ok: boolean; sentCount: number; error?: string }> {
  const { botToken, chatId, reply, callbackQueryId } = params;

  if (callbackQueryId) {
    await answerTelegramCallbackQuery({
      botToken,
      callbackQueryId,
      text: reply.callbackNotice,
    });
  }

  const chunks = splitMessageText(reply.text, 'TELEGRAM');
  if (chunks.length === 0) {
    return { ok: true, sentCount: 0 };
  }

  const replyMarkup = buildTelegramInlineKeyboard(reply.buttons);

  if (isTelegramDryRunEnabled()) {
    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1;
      logDryRunTelegramMessage({
        source: 'chatbot',
        botToken,
        chatId,
        text: chunks[i],
        parseMode: reply.parseMode === 'PLAIN' ? 'PLAIN' : 'HTML',
        disableWebPagePreview: true,
        chunkIndex: i,
        chunkTotal: chunks.length,
        replyMarkup: isLast ? replyMarkup : undefined,
      });
    }
    return { ok: true, sentCount: chunks.length };
  }

  let sentCount = 0;

  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text: chunks[i],
      disable_web_page_preview: true,
    };

    if (reply.parseMode !== 'PLAIN') {
      payload.parse_mode = 'HTML';
    }
    if (isLast && replyMarkup) {
      payload.reply_markup = replyMarkup;
    }

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data?.ok) {
      sentCount++;
      continue;
    }

    // Fallback to plain text if Telegram HTML entity parsing fails
    if (payload.parse_mode && typeof data?.description === 'string') {
      const retryPayload: Record<string, unknown> = {
        ...payload,
        text: cleanHtml(chunks[i]),
      };
      delete retryPayload.parse_mode;

      const retryRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(retryPayload),
      });
      const retryData = await retryRes.json().catch(() => ({}));
      if (retryRes.ok && retryData?.ok) {
        sentCount++;
        continue;
      }
      return { ok: false, sentCount, error: retryData?.description || 'Telegram sendMessage failed' };
    }

    return { ok: false, sentCount, error: data?.description || 'Telegram sendMessage failed' };
  }

  return { ok: true, sentCount };
}

export interface TelegramBotCommand {
  command: string;
  description: string;
}

/**
 * Builds the per-chat Telegram `/` command menu according to the user's actual roles (FR-001, Q2).
 */
export function buildTelegramCommandsForRole(params: {
  isAdmin: boolean;
  isMonitor: boolean;
}): TelegramBotCommand[] {
  const commands: TelegramBotCommand[] = [
    { command: 'menu', description: 'Mở menu chính chatbot' },
    { command: 'info', description: 'Xem thông tin cá nhân hiện tại' },
    { command: 'diem', description: 'Xem bảng điểm & GPA học tập' },
    { command: 'lichthi', description: 'Xem lịch thi sắp tới & hiện tại' },
    { command: 'tkb', description: 'Xem thời khóa biểu & lịch học' },
    { command: 'lms', description: 'Xem tiến độ học tập LMS' },
  ];

  if (params.isMonitor) {
    commands.push(
      { command: 'menu_loptruong', description: 'Mở menu nút bấm Lớp trưởng' },
      { command: 'lop_sv', description: 'Chọn sinh viên trong lớp quản lý' }
    );
  }

  if (params.isAdmin) {
    commands.push(
      { command: 'menu_admin', description: 'Mở menu nút bấm Quản trị viên' },
      { command: 'sv', description: 'Tra cứu hồ sơ sinh viên (Admin)' },
      { command: 'diemsv', description: 'Tra cứu điểm sinh viên (Admin)' }
    );
  }

  if (params.isMonitor || params.isAdmin) {
    commands.push(
      { command: 'lichthisv', description: 'Tra cứu lịch thi sinh viên' },
      { command: 'tkbsv', description: 'Tra cứu thời khóa biểu sinh viên' },
      { command: 'lmssv', description: 'Tra cứu tiến độ LMS sinh viên' }
    );
  }

  commands.push(
    { command: 'unlink', description: 'Hủy liên kết Telegram' },
    { command: 'help', description: 'Hướng dẫn sử dụng chatbot' }
  );

  return commands;
}

function parseTelegramNumericChatId(chatId: string): number | string {
  const trimmed = chatId.trim();
  if (/^-?\d+$/.test(trimmed)) {
    const asNum = Number(trimmed);
    if (Number.isSafeInteger(asNum)) return asNum;
  }
  return trimmed;
}

/**
 * Synchronizes the bottom-left `/` command menu for a specific private Telegram chat
 * based on the user's current roles (best-effort, non-fatal).
 */
export async function syncTelegramChatCommands(params: {
  botToken: string;
  chatId: string;
  isAdmin: boolean;
  isMonitor: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; error?: string }> {
  const fetcher = params.fetchImpl ?? fetch;
  try {
    const res = await fetcher(`https://api.telegram.org/bot${params.botToken}/setMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope: {
          type: 'chat',
          chat_id: parseTelegramNumericChatId(params.chatId),
        },
        commands: buildTelegramCommandsForRole({
          isAdmin: params.isAdmin,
          isMonitor: params.isMonitor,
        }),
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(res.ok && data?.ok),
      error: data?.description,
    };
  } catch (err: any) {
    console.warn('[telegramAdapter] Non-fatal syncTelegramChatCommands error:', err);
    return { ok: false, error: err?.message || 'Network error' };
  }
}

/**
 * Resets the per-chat `/` command menu back to the bot default scope
 * (triggered on /unlink, API key revocation, or inactive account).
 */
export async function resetTelegramChatCommands(params: {
  botToken: string;
  chatId: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; error?: string }> {
  const fetcher = params.fetchImpl ?? fetch;
  try {
    const res = await fetcher(`https://api.telegram.org/bot${params.botToken}/deleteMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope: {
          type: 'chat',
          chat_id: parseTelegramNumericChatId(params.chatId),
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(res.ok && data?.ok),
      error: data?.description,
    };
  } catch (err: any) {
    console.warn('[telegramAdapter] Non-fatal resetTelegramChatCommands error:', err);
    return { ok: false, error: err?.message || 'Network error' };
  }
}

export async function registerTelegramWebhook(params: {
  botToken: string;
  webhookUrl: string;
  secretToken: string;
}): Promise<{ ok: boolean; description?: string }> {
  const res = await fetch(`https://api.telegram.org/bot${params.botToken}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: params.webhookUrl,
      secret_token: params.secretToken,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false,
    }),
  });
  const data = await res.json().catch(() => ({}));

  if (res.ok && data?.ok) {
    // Register slash commands menu in Telegram client (best-effort)
    await fetch(`https://api.telegram.org/bot${params.botToken}/setMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commands: [
          { command: 'menu', description: 'Mở menu chính chatbot' },
          { command: 'info', description: 'Xem thông tin cá nhân hiện tại' },
          { command: 'diem', description: 'Xem bảng điểm & GPA học tập' },
          { command: 'lichthi', description: 'Xem lịch thi sắp tới & lịch thi hiện tại' },
          { command: 'tkb', description: 'Xem thời khóa biểu & lịch học' },
          { command: 'lms', description: 'Xem tiến độ học tập LMS' },
          { command: 'link', description: 'Liên kết tài khoản bằng API key' },
          { command: 'unlink', description: 'Hủy liên kết Telegram' },
          { command: 'help', description: 'Hướng dẫn sử dụng chatbot' },
        ],
      }),
    }).catch(() => undefined);
  }

  return {
    ok: Boolean(res.ok && data?.ok),
    description: data?.description,
  };
}

export async function deleteTelegramWebhook(botToken: string): Promise<{ ok: boolean; description?: string }> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/deleteWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ drop_pending_updates: false }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: Boolean(res.ok && data?.ok), description: data?.description };
}

export async function getTelegramWebhookInfo(botToken: string): Promise<{
  ok: boolean;
  result?: any;
  description?: string;
}> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: Boolean(res.ok && data?.ok),
    result: data?.result,
    description: data?.description,
  };
}
