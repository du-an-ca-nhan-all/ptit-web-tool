import { LoginUser } from '../../../../types';

export interface SubscriberItem {
  id: number;
  username: string;
  fullName: string;
  maLop: string;
  soDienThoai: string;
  isCustomBot: boolean;
  botToken: string;
  rawBotToken?: string;
  chatId: string;
  threadId?: string | null;
  isEnabled: boolean;
  notifyExamSchedule: boolean;
  notifyClassActivity: boolean;
  notifyQldtAnnouncements?: boolean;
  qldtCheckInterval?: number;
  lastQldtCheckedAt?: string | null;
  notifySlinkAnnouncements?: boolean;
  slinkCheckInterval?: number;
  lastSlinkCheckedAt?: string | null;
  notifyLmsAnnouncements?: boolean;
  lmsCheckInterval?: number;
  lastLmsCheckedAt?: string | null;
  notifyClassSchedule?: boolean;
  classReminderBefore?: number;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastTestError: string | null;
  botUsername: string | null;
  botFirstName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTelegramBotManagerProps {
  currentUser: LoginUser;
}

export type AdminSubTab =
  | 'CONFIG'
  | 'SUBSCRIBERS'
  | 'REMINDERS'
  | 'BROADCAST'
  | 'ADMIN_ALERTS'
  | 'QUEUE'
  | 'CHATBOT';

export type SubscriberFilterStatus = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'CUSTOM' | 'SYSTEM';

export type AdminDetectTarget = 'TEST' | 'ADMIN_ALERTS';

export const CLASS_REMINDER_DAY_OPTIONS = [7, 10, 14, 30] as const;
