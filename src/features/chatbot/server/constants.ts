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
  PENDING_LOOKUP_TTL_MS: 5 * 60 * 1000, // 5 minutes
} as const;

export const CHATBOT_ROLE_MENU_LIMITS = {
  CLASS_PICKER_PAGE_SIZE: 8,
  MAX_SEARCH_SUGGESTIONS: 8,
  MIN_SEARCH_QUERY_LENGTH: 2,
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
  EXAM_PREFIX: 'cb:exam:', // cb:exam:<nearest|all>:<auto|qldttx|system>
  EXAM_NEAREST_AUTO: 'cb:exam:nearest:auto',
  EXAM_ALL_AUTO: 'cb:exam:all:auto',
  REFRESH_EXAM: 'cb:refresh:exam',
  TKB_PREFIX: 'cb:tkb:', // cb:tkb:<default|today|week|next_week|subjects>
  TKB_DEFAULT: 'cb:tkb:default',
  TKB_TODAY: 'cb:tkb:today',
  TKB_WEEK: 'cb:tkb:week',
  TKB_NEXT_WEEK: 'cb:tkb:next_week',
  TKB_SUBJECTS: 'cb:tkb:subjects',
  REFRESH_TKB: 'cb:refresh:tkb',
  LMS_ALL: 'cb:lms:all',
  LMS_INCOMPLETE: 'cb:lms:incomplete',
  REFRESH_LMS: 'cb:refresh:lms',
  ADMIN_SV_PREFIX: 'cb:admin_sv:', // cb:admin_sv:<maSV>
  ADMIN_GRADES_PREFIX: 'cb:admin_grades:', // cb:admin_grades:<maSV>:<index?>
  LOOKUP_EXAM_PREFIX: 'cb:lookup_exam:', // cb:lookup_exam:<maSV>:<nearest|all>:<auto|qldttx|system>
  LOOKUP_TKB_PREFIX: 'cb:lookup_tkb:', // cb:lookup_tkb:<maSV>:<default|today|week|next_week|subjects>
  LOOKUP_LMS_PREFIX: 'cb:lookup_lms:', // cb:lookup_lms:<maSV>:<all|incomplete>
  ROLE_MONITOR_MENU: 'cb:role:monitor',
  ROLE_ADMIN_MENU: 'cb:role:admin',
  MONITOR_CLASS_PAGE_PREFIX: 'cb:mon_class:', // cb:mon_class:<page>
  MONITOR_PICK_SV_PREFIX: 'cb:mon_pick:', // cb:mon_pick:<maSV>:<page>
  PROMPT_LOOKUP_PREFIX: 'cb:prompt:', // cb:prompt:<adm|mon>:<profile|grades|exam|tkb|lms>
  CANCEL_PENDING: 'cb:cancel_pending',
} as const;

export const CHATBOT_PLATFORM_LABELS: Record<ChatbotPlatform, string> = {
  TELEGRAM: 'Telegram Bot',
  ZALO: 'Zalo Bot',
};
