import crypto from 'crypto';
import {
  getGlobalConfig,
  setGlobalConfig,
  GLOBAL_CONFIG_KEYS,
  type ChatbotConfigValue,
} from '@/src/lib/globalConfig';
import { getSystemTelegramBotPublicInfo } from '@/src/features/telegram/server/telegram-server-service/systemBotConfig';
import {
  CHATBOT_RATE_LIMITS,
  DEFAULT_CHATBOT_CONFIG,
  DEFAULT_ZALO_API_BASE_URL,
} from './constants';
import type { ChatbotPublicBotsInfo } from './types';

function clampCooldownMinutes(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return CHATBOT_RATE_LIMITS.DEFAULT_REFRESH_COOLDOWN_MINUTES;
  return Math.min(
    CHATBOT_RATE_LIMITS.MAX_REFRESH_COOLDOWN_MINUTES,
    Math.max(CHATBOT_RATE_LIMITS.MIN_REFRESH_COOLDOWN_MINUTES, Math.round(num))
  );
}

export function normalizeZaloApiBaseUrl(raw?: string | null): string {
  const cleaned = (raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return DEFAULT_ZALO_API_BASE_URL;
  if (!/^https?:\/\//i.test(cleaned)) return DEFAULT_ZALO_API_BASE_URL;
  return cleaned;
}

export function generateWebhookSecret(): string {
  // 48 hex chars (alphanumeric, valid for both Telegram & Zalo Bot secret_token rules 8..256 chars)
  return crypto.randomBytes(24).toString('hex');
}

export function maskSecretToken(secret?: string | null): string | null {
  if (!secret || !secret.trim()) return null;
  const s = secret.trim();
  if (s.length <= 10) return `${s.slice(0, 2)}***${s.slice(-2)}`;
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

export async function getChatbotConfig(): Promise<ChatbotConfigValue> {
  const stored = await getGlobalConfig<Partial<ChatbotConfigValue>>(
    GLOBAL_CONFIG_KEYS.CHATBOT_CONFIG
  );

  return {
    ...DEFAULT_CHATBOT_CONFIG,
    ...(stored || {}),
    gradeRefreshCooldownMinutes: clampCooldownMinutes(
      stored?.gradeRefreshCooldownMinutes ?? DEFAULT_CHATBOT_CONFIG.gradeRefreshCooldownMinutes
    ),
    zaloApiBaseUrl: normalizeZaloApiBaseUrl(
      stored?.zaloApiBaseUrl ?? process.env.ZALO_BOT_API_BASE_URL ?? DEFAULT_ZALO_API_BASE_URL
    ),
    zaloBotToken: stored?.zaloBotToken || process.env.ZALO_BOT_TOKEN?.trim() || null,
  };
}

export async function updateChatbotConfig(
  patch: Partial<ChatbotConfigValue>
): Promise<ChatbotConfigValue> {
  const current = await getChatbotConfig();
  const next: ChatbotConfigValue = {
    ...current,
    ...patch,
    gradeRefreshCooldownMinutes: clampCooldownMinutes(
      patch.gradeRefreshCooldownMinutes ?? current.gradeRefreshCooldownMinutes
    ),
    zaloApiBaseUrl: normalizeZaloApiBaseUrl(patch.zaloApiBaseUrl ?? current.zaloApiBaseUrl),
  };

  await setGlobalConfig(
    GLOBAL_CONFIG_KEYS.CHATBOT_CONFIG,
    next,
    'Cấu hình dịch vụ Chatbot 2 chiều trên Telegram Bot và Zalo Bot Platform'
  );

  return next;
}

export async function ensureWebhookSecret(platform: 'TELEGRAM' | 'ZALO'): Promise<string> {
  const current = await getChatbotConfig();
  if (platform === 'TELEGRAM') {
    if (current.telegramWebhookSecret && current.telegramWebhookSecret.trim().length >= 8) {
      return current.telegramWebhookSecret.trim();
    }
    const secret = generateWebhookSecret();
    await updateChatbotConfig({ telegramWebhookSecret: secret });
    return secret;
  }

  if (current.zaloWebhookSecret && current.zaloWebhookSecret.trim().length >= 8) {
    return current.zaloWebhookSecret.trim();
  }
  const secret = generateWebhookSecret();
  await updateChatbotConfig({ zaloWebhookSecret: secret });
  return secret;
}

/**
 * Returns non-sensitive public bot metadata safe to expose to authenticated end-users.
 */
export async function getChatbotPublicBotsInfo(): Promise<ChatbotPublicBotsInfo> {
  const [config, telegramPublic] = await Promise.all([
    getChatbotConfig(),
    getSystemTelegramBotPublicInfo(),
  ]);

  return {
    telegram: {
      enabled: Boolean(config.telegramEnabled),
      configured: Boolean(telegramPublic.isConfigured),
      botUsername: telegramPublic.botUsername,
      botName: telegramPublic.botFirstName,
      botUrl: telegramPublic.botUrl,
    },
    zalo: {
      enabled: Boolean(config.zaloEnabled),
      configured: Boolean(config.zaloBotToken && config.zaloBotToken.trim().length > 0),
      botName: config.zaloBotName || 'Zalo Bot PTIT EduSync',
      botUrl: config.zaloBotUrl || null,
    },
    maintenanceMode: Boolean(config.maintenanceMode),
  };
}
