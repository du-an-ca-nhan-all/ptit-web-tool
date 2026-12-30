import type { ChatbotConfigValue } from '@/src/lib/globalConfig';

export type ChatbotPlatform = 'TELEGRAM' | 'ZALO';

export type ChatbotGradeSource = 'QLDTTX' | 'SLINK';

export interface NormalizedChatbotEvent {
  platform: ChatbotPlatform;
  chatId: string;
  externalUserId: string;
  externalDisplayName?: string | null;
  isPrivateChat: boolean;
  messageType: 'TEXT' | 'CALLBACK' | 'UNSUPPORTED';
  text: string;
  callbackData?: string | null;
  callbackQueryId?: string | null;
  messageId?: string | null;
  receivedAt: string;
}

export interface ChatbotButton {
  label: string;
  callbackData: string;
  commandHint: string;
}

export interface ChatbotReply {
  text: string;
  buttons?: ChatbotButton[][];
  parseMode?: 'HTML' | 'PLAIN';
  suppressInGroup?: boolean;
  callbackNotice?: string;
}

export type ChatbotCommandIntent =
  | { type: 'MENU' }
  | { type: 'HELP' }
  | { type: 'LINK'; apiKey: string }
  | { type: 'LINK_MISSING_KEY' }
  | { type: 'UNLINK'; confirmed: boolean }
  | { type: 'PROFILE' }
  | { type: 'GRADES_OVERVIEW'; source: ChatbotGradeSource }
  | { type: 'GRADES_SEMESTER'; source: ChatbotGradeSource; semesterIndex: number }
  | { type: 'GRADES_REFRESH'; source: ChatbotGradeSource }
  | { type: 'ADMIN_STUDENT_PROFILE'; targetMaSV: string }
  | { type: 'ADMIN_STUDENT_GRADES'; targetMaSV: string; semesterIndex?: number }
  | { type: 'ADMIN_MISSING_MASV'; action: 'PROFILE' | 'GRADES' }
  | { type: 'UNSUPPORTED_ATTACHMENT' }
  | { type: 'UNKNOWN'; rawText: string };

export interface ChatbotApiKeySummary {
  id: number;
  keyPrefix: string;
  status: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ChatbotChannelLinkSummary {
  id: number;
  platform: ChatbotPlatform;
  externalUserId: string;
  externalDisplayName: string | null;
  linkedAt: string;
  lastInteractionAt: string | null;
}

export interface ChatbotPublicBotsInfo {
  telegram: {
    enabled: boolean;
    configured: boolean;
    botUsername: string | null;
    botName: string | null;
    botUrl: string | null;
  };
  zalo: {
    enabled: boolean;
    configured: boolean;
    botName: string | null;
    botUrl: string | null;
  };
  maintenanceMode: boolean;
}

export interface ResolvedChatbotUser {
  id: number;
  username: string;
  role: string;
  isAdmin: boolean;
  isMonitor: boolean;
  isActive: boolean;
  linkId: number;
  apiKeyId: number;
}

export type { ChatbotConfigValue };
