import type { ChatbotConfigValue, ChatbotPlatform } from './types';

export const CHATBOT_API_KEY_PREFIX = 'ptit_cb_';
export const CHATBOT_API_KEY_BYTE_LENGTH = 24; // 48 hex chars => 192 bits entropy

export const CHATBOT_MESSAGE_MAX_LENGTH: Record<ChatbotPlatform, number> = {
  TELEGRAM: 3800, // Telegram hard cap is 4096
  ZALO: 1800, // Zalo Bot Platform hard cap is ~2000
};

export const CHATBOT_RATE_LIMITS = {
  LINK_FAIL_MAX_ATTEMPTS: 5,
  LINK_FAIL_WINDOW_SECONDS: 15 * 60, // 15 minutes
  BURST_MAX_REQUESTS: 20,
  BURST_WINDOW_SECONDS: 60, // 1 minute
  DEFAULT_REFRESH_COOLDOWN_MINUTES: 5,
  MIN_REFRESH_COOLDOWN_MINUTES: 1,
  MAX_REFRESH_COOLDOWN_MINUTES: 60,
} as const;

export const DEFAULT_ZALO_API_BASE_URL = 'https://bot-api.zapps.me';

export const DEFAULT_CHATBOT_CONFIG: ChatbotConfigValue = {
  maintenanceMode: false,
  maintenanceMessage:
    '🛠️ Chatbot PTIT EduSync hiện đang tạm ngưng để bảo trì. Vui lòng thử lại sau ít phút hoặc tra cứu trực tiếp trên trang web.',
  gradeRefreshCooldownMinutes: CHATBOT_RATE_LIMITS.DEFAULT_REFRESH_COOLDOWN_MINUTES,

  telegramEnabled: true,
  telegramWebhookSecret: null,
  telegramWebhookUrl: null,
  telegramWebhookUpdatedAt: null,

  zaloEnabled: true,
  zaloBotToken: null,
  zaloBotId: null,
  zaloBotName: null,
  zaloBotUrl: null,
  zaloApiBaseUrl: DEFAULT_ZALO_API_BASE_URL,
  zaloWebhookSecret: null,
  zaloWebhookUrl: null,
  zaloWebhookUpdatedAt: null,
  zaloLastTestedAt: null,
  zaloLastTestStatus: null,
  zaloLastTestError: null,
};

export const CHATBOT_CALLBACK = {
  MENU: 'cb:menu',
  HELP: 'cb:help',
  PROFILE: 'cb:profile',
  UNLINK: 'cb:unlink',
  UNLINK_CONFIRM: 'cb:unlink_confirm',
  GRADES_QLDTTX: 'cb:grades:qldttx',
  GRADES_SLINK: 'cb:grades:slink',
  REFRESH_QLDTTX: 'cb:refresh:qldttx',
  REFRESH_SLINK: 'cb:refresh:slink',
  SEM_PREFIX: 'cb:sem:', // cb:sem:<qldttx|slink>:<index>
  ADMIN_SV_PREFIX: 'cb:admin_sv:', // cb:admin_sv:<maSV>
  ADMIN_GRADES_PREFIX: 'cb:admin_grades:', // cb:admin_grades:<maSV>:<index?>
} as const;

export const CHATBOT_PLATFORM_LABELS: Record<ChatbotPlatform, string> = {
  TELEGRAM: 'Telegram Bot',
  ZALO: 'Zalo Bot',
};
