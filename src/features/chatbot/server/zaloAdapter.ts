import { cleanHtml } from '@/src/lib/htmlUtils';
import { DEFAULT_ZALO_API_BASE_URL } from './constants';
import { splitMessageText } from './messageChunker';
import { timingSafeSecretMatch } from './telegramAdapter';
import type { ChatbotButton, ChatbotReply, NormalizedChatbotEvent } from './types';

function buildZaloMethodUrl(botToken: string, method: string, apiBaseUrl?: string | null): string {
  const base = (apiBaseUrl || DEFAULT_ZALO_API_BASE_URL).trim().replace(/\/+$/, '');
  return `${base}/bot${botToken.trim()}/${method}`;
}

/**
 * Verifies X-Bot-Api-Secret-Token header from Zalo Bot Platform using constant-time comparison.
 */
export function verifyZaloWebhookSecret(
  headerValue: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  return timingSafeSecretMatch(headerValue, expectedSecret);
}

/**
 * Normalizes a Zalo Bot Platform webhook payload (bot-api.zapps.me) into a NormalizedChatbotEvent.
 * Supports both top-level `{ event_name, message }` and `{ result: { event_name, message } }`.
 */
export function parseZaloWebhookPayload(payload: any): NormalizedChatbotEvent | null {
  if (!payload || typeof payload !== 'object') return null;

  const container =
    payload.result && typeof payload.result === 'object' && payload.result.message
      ? payload.result
      : payload;

  const eventName = String(container.event_name || payload.event_name || '').trim().toLowerCase();
  const msg = container.message || payload.message;
  if (!msg || typeof msg !== 'object') return null;

  if (msg.from?.is_bot === true) return null;

  const chatId = msg.chat?.id ?? msg.chat_id ?? msg.from?.id;
  const externalUserId = msg.from?.id ?? msg.sender?.id ?? msg.chat?.id;
  if (!chatId || !externalUserId) return null;

  const rawChatType = String(msg.chat?.chat_type || msg.chat?.type || 'PRIVATE').toUpperCase();
  const isPrivateChat = rawChatType === 'PRIVATE';

  const displayName =
    msg.from?.display_name ||
    msg.from?.name ||
    msg.from?.username ||
    null;

  const text = typeof msg.text === 'string' ? msg.text.trim() : '';
  const isTextEvent =
    text.length > 0 && (!eventName || eventName === 'message.text.received' || eventName === 'message');

  return {
    platform: 'ZALO',
    chatId: String(chatId),
    externalUserId: String(externalUserId),
    externalDisplayName: displayName ? String(displayName) : null,
    isPrivateChat,
    messageType: isTextEvent ? 'TEXT' : 'UNSUPPORTED',
    text: isTextEvent ? text : '',
    messageId: msg.message_id ? String(msg.message_id) : null,
    receivedAt: msg.date ? new Date(Number(msg.date)).toISOString() : new Date().toISOString(),
  };
}

/**
 * Formats a ChatbotReply into clean plain text suitable for Zalo Bot Platform,
 * appending concise quick-command hints for interactive menu buttons.
 */
export function formatZaloReplyText(reply: ChatbotReply): string {
  const baseText = cleanHtml(reply.text || '').trim();
  if (!reply.buttons || reply.buttons.length === 0) {
    return baseText;
  }

  const hints: string[] = [];
  const seen = new Set<string>();
  for (const row of reply.buttons) {
    for (const btn of row) {
      const hint = `${btn.label}: ${btn.commandHint}`;
      if (!seen.has(hint)) {
        seen.add(hint);
        hints.push(`• ${hint}`);
      }
    }
  }

  if (hints.length === 0) return baseText;
  return `${baseText}\n\n⚡ Lệnh nhanh:\n${hints.join('\n')}`;
}

export async function sendZaloChatbotReply(params: {
  botToken: string;
  apiBaseUrl?: string | null;
  chatId: string;
  reply: ChatbotReply;
}): Promise<{ ok: boolean; sentCount: number; error?: string }> {
  const plainText = formatZaloReplyText(params.reply);
  const chunks = splitMessageText(plainText, 'ZALO');
  if (chunks.length === 0) {
    return { ok: true, sentCount: 0 };
  }

  const url = buildZaloMethodUrl(params.botToken, 'sendMessage', params.apiBaseUrl);
  let sentCount = 0;

  for (const chunk of chunks) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: params.chatId,
        text: chunk,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      return {
        ok: false,
        sentCount,
        error: data?.description || data?.message || `Zalo Bot sendMessage failed (${res.status})`,
      };
    }
    sentCount++;
  }

  return { ok: true, sentCount };
}

export async function verifyZaloBot(params: {
  botToken: string;
  apiBaseUrl?: string | null;
}): Promise<{
  ok: boolean;
  botInfo?: { id: string; name: string; accountName?: string | null };
  error?: string;
}> {
  const token = params.botToken?.trim();
  if (!token) return { ok: false, error: 'Vui lòng nhập Zalo Bot Token' };

  try {
    const url = buildZaloMethodUrl(token, 'getMe', params.apiBaseUrl);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data?.ok && data?.result) {
      return {
        ok: true,
        botInfo: {
          id: String(data.result.id || ''),
          name: String(data.result.account_name || data.result.name || 'Zalo Bot'),
          accountName: data.result.account_name || data.result.name || null,
        },
      };
    }

    return {
      ok: false,
      error: data?.description || data?.message || 'Không thể xác thực Zalo Bot Token',
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `Không thể kết nối Zalo Bot Platform: ${err?.message || 'Lỗi mạng'}`,
    };
  }
}

export async function registerZaloWebhook(params: {
  botToken: string;
  apiBaseUrl?: string | null;
  webhookUrl: string;
  secretToken: string;
}): Promise<{ ok: boolean; description?: string; result?: any }> {
  const url = buildZaloMethodUrl(params.botToken, 'setWebhook', params.apiBaseUrl);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: params.webhookUrl,
      secret_token: params.secretToken,
    }),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: Boolean(res.ok && data?.ok),
    result: data?.result,
    description: data?.description || data?.message,
  };
}

export async function deleteZaloWebhook(params: {
  botToken: string;
  apiBaseUrl?: string | null;
}): Promise<{ ok: boolean; description?: string }> {
  const url = buildZaloMethodUrl(params.botToken, 'deleteWebhook', params.apiBaseUrl);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: Boolean(res.ok && data?.ok),
    description: data?.description || data?.message,
  };
}

export async function getZaloWebhookInfo(params: {
  botToken: string;
  apiBaseUrl?: string | null;
}): Promise<{ ok: boolean; result?: any; description?: string }> {
  const url = buildZaloMethodUrl(params.botToken, 'getWebhookInfo', params.apiBaseUrl);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: Boolean(res.ok && data?.ok),
    result: data?.result,
    description: data?.description || data?.message,
  };
}
