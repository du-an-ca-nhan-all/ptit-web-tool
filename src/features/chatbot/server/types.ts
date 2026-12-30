import type { ChatbotConfigValue } from '@/src/lib/globalConfig';

export type ChatbotPlatform = 'TELEGRAM' | 'ZALO';

export type ChatbotGradeSource = 'QLDTTX' | 'SLINK';

export type ChatbotExamSource = 'AUTO' | 'QLDTTX' | 'SYSTEM';

export type ChatbotExamResolvedSource = 'QLDTTX' | 'SYSTEM';

export type ChatbotExamView = 'NEAREST' | 'ALL';

export type ChatbotTimetableView = 'DEFAULT' | 'TODAY' | 'WEEK' | 'NEXT_WEEK' | 'SUBJECTS';

export type ChatbotLmsFilter = 'ALL' | 'INCOMPLETE';

export type ChatbotRefreshResource =
  | 'GRADES_QLDTTX'
  | 'GRADES_SLINK'
  | 'EXAM_QLDTTX'
  | 'TIMETABLE_QLDTTX'
  | 'LMS';

export type ChatbotAcademicLookupKind = 'EXAM' | 'TIMETABLE' | 'LMS';

export type ChatbotPendingLookupAction = 'PROFILE' | 'GRADES' | 'EXAM' | 'TIMETABLE' | 'LMS';

export type ChatbotLookupScope = 'ADMIN' | 'MONITOR';

export interface ChatbotRoleContext {
  isAdmin: boolean;
  isMonitor: boolean;
  maLop?: string | null;
}

export type ChatbotTelegramCommandSync =
  | { mode: 'SYNC'; isAdmin: boolean; isMonitor: boolean }
  | { mode: 'RESET' };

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
  telegramCommandSync?: ChatbotTelegramCommandSync;
}

export type ChatbotCommandIntent =
  | { type: 'MENU' }
  | { type: 'HELP' }
  | { type: 'ROLE_MONITOR_MENU' }
  | { type: 'ROLE_ADMIN_MENU' }
  | { type: 'MONITOR_CLASS_MEMBERS'; page: number }
  | { type: 'MONITOR_SELECT_STUDENT'; targetMaSV: string; returnPage: number }
  | { type: 'PROMPT_LOOKUP'; scope: ChatbotLookupScope; action: ChatbotPendingLookupAction }
  | { type: 'CANCEL_PENDING' }
  | { type: 'LINK'; apiKey: string }
  | { type: 'LINK_MISSING_KEY' }
  | { type: 'UNLINK'; confirmed: boolean }
  | { type: 'PROFILE' }
  | { type: 'GRADES_OVERVIEW'; source: ChatbotGradeSource }
  | { type: 'GRADES_SEMESTER'; source: ChatbotGradeSource; semesterIndex: number }
  | { type: 'GRADES_REFRESH'; source: ChatbotGradeSource }
  | { type: 'EXAM_SCHEDULE'; view: ChatbotExamView; source: ChatbotExamSource }
  | { type: 'EXAM_REFRESH' }
  | { type: 'TIMETABLE'; view: ChatbotTimetableView }
  | { type: 'TIMETABLE_REFRESH' }
  | { type: 'LMS_PROGRESS'; filter: ChatbotLmsFilter }
  | { type: 'LMS_REFRESH' }
  | { type: 'ADMIN_STUDENT_PROFILE'; targetMaSV: string }
  | { type: 'ADMIN_STUDENT_GRADES'; targetMaSV: string; semesterIndex?: number }
  | { type: 'ADMIN_MISSING_MASV'; action: 'PROFILE' | 'GRADES' }
  | {
      type: 'LOOKUP_STUDENT_EXAM';
      targetMaSV: string;
      view: ChatbotExamView;
      source: ChatbotExamSource;
    }
  | {
      type: 'LOOKUP_STUDENT_TIMETABLE';
      targetMaSV: string;
      view: ChatbotTimetableView;
    }
  | {
      type: 'LOOKUP_STUDENT_LMS';
      targetMaSV: string;
      filter: ChatbotLmsFilter;
    }
  | { type: 'LOOKUP_MISSING_MASV'; action: ChatbotAcademicLookupKind }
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
  maLop?: string | null;
  isActive: boolean;
  linkId: number;
  apiKeyId: number;
}

export type { ChatbotConfigValue };
