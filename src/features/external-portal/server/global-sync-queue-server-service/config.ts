import { GlobalNightlySyncConfigValue } from '@/src/lib/globalConfig';
import { normalizeTodayExamsJobConfig } from '../../utils/todayExamScanWindow';

export const DEFAULT_CLASSMATE_CONTACTS_INTERVAL_DAYS = 10;
export const DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS = 50;

export function normalizeIntervalDays(value: unknown, fallback = DEFAULT_CLASSMATE_CONTACTS_INTERVAL_DAYS): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }
  return Math.min(365, Math.floor(parsed));
}

/**
 * Định dạng ngày YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
 */
export function getVietnamDateString(date: Date = new Date()): string {
  const vnDate = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
  return `${vnDate.getFullYear()}-${String(vnDate.getMonth() + 1).padStart(2, '0')}-${String(vnDate.getDate()).padStart(2, '0')}`;
}

function parseYmdToUtcMs(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

/**
 * Chuẩn hóa cấu hình Global Job Scheduler (Đảm bảo mỗi Job có cấu hình giờ chạy riêng)
 */
export function getNormalizedGlobalSyncConfig(
  rawConfig?: GlobalNightlySyncConfigValue | null
): GlobalNightlySyncConfigValue {
  const isGlobalEnabled = rawConfig?.isEnabled !== false;
  const legacyTime = rawConfig?.scheduleTime || '22:00';

  return {
    isEnabled: isGlobalEnabled,
    concurrency: rawConfig?.concurrency || 2,
    delayBetweenItemsMs: rawConfig?.delayBetweenItemsMs || 600,
    notifyAdminTelegram: rawConfig?.notifyAdminTelegram ?? true,
    timetableJob: {
      isEnabled: rawConfig?.timetableJob?.isEnabled ?? (rawConfig?.syncTimetable !== false),
      scheduleTime: rawConfig?.timetableJob?.scheduleTime || legacyTime,
      lastSyncDate: rawConfig?.timetableJob?.lastSyncDate || rawConfig?.lastSyncDate || null,
      lastSyncAt: rawConfig?.timetableJob?.lastSyncAt || null,
      lastStatus: rawConfig?.timetableJob?.lastStatus || null,
    },
    gradesJob: {
      isEnabled: rawConfig?.gradesJob?.isEnabled ?? (rawConfig?.syncGrades !== false),
      scheduleTime: rawConfig?.gradesJob?.scheduleTime || legacyTime,
      lastSyncDate: rawConfig?.gradesJob?.lastSyncDate || rawConfig?.lastSyncDate || null,
      lastSyncAt: rawConfig?.gradesJob?.lastSyncAt || null,
      lastStatus: rawConfig?.gradesJob?.lastStatus || null,
    },
    lmsJob: {
      isEnabled: rawConfig?.lmsJob?.isEnabled ?? (rawConfig?.syncLms !== false),
      scheduleTime: rawConfig?.lmsJob?.scheduleTime || legacyTime,
      lastSyncDate: rawConfig?.lmsJob?.lastSyncDate || rawConfig?.lastSyncDate || null,
      lastSyncAt: rawConfig?.lmsJob?.lastSyncAt || null,
      lastStatus: rawConfig?.lmsJob?.lastStatus || null,
    },
    examsJob: {
      isEnabled: rawConfig?.examsJob?.isEnabled ?? (rawConfig?.syncExams !== false),
      scheduleTime: rawConfig?.examsJob?.scheduleTime || '07:00', // 7h sáng hàng ngày
      lastSyncDate: rawConfig?.examsJob?.lastSyncDate || null,
      lastSyncAt: rawConfig?.examsJob?.lastSyncAt || null,
      lastStatus: rawConfig?.examsJob?.lastStatus || null,
    },
    todayExamsJob: normalizeTodayExamsJobConfig(rawConfig?.todayExamsJob),
    slinkGradesJob: {
      isEnabled: rawConfig?.slinkGradesJob?.isEnabled ?? true,
      scheduleTime: rawConfig?.slinkGradesJob?.scheduleTime || '23:00', // 23h đêm hàng ngày
      lastSyncDate: rawConfig?.slinkGradesJob?.lastSyncDate || null,
      lastSyncAt: rawConfig?.slinkGradesJob?.lastSyncAt || null,
      lastStatus: rawConfig?.slinkGradesJob?.lastStatus || null,
    },
    profileJob: {
      isEnabled: rawConfig?.profileJob?.isEnabled ?? true,
      scheduleTime: rawConfig?.profileJob?.scheduleTime || '22:30', // 22h30 đêm hàng ngày
      lastSyncDate: rawConfig?.profileJob?.lastSyncDate || null,
      lastSyncAt: rawConfig?.profileJob?.lastSyncAt || null,
      lastStatus: rawConfig?.profileJob?.lastStatus || null,
    },
    classmateContactsJob: {
      isEnabled: rawConfig?.classmateContactsJob?.isEnabled ?? true,
      scheduleTime: rawConfig?.classmateContactsJob?.scheduleTime || '02:00', // 2h sáng định kỳ
      intervalDays: normalizeIntervalDays(
        rawConfig?.classmateContactsJob?.intervalDays,
        DEFAULT_CLASSMATE_CONTACTS_INTERVAL_DAYS
      ),
      lastSyncDate: rawConfig?.classmateContactsJob?.lastSyncDate || null,
      lastSyncAt: rawConfig?.classmateContactsJob?.lastSyncAt || null,
      lastStatus: rawConfig?.classmateContactsJob?.lastStatus || null,
    },
    defaultPasswordCheckJob: {
      isEnabled: rawConfig?.defaultPasswordCheckJob?.isEnabled ?? true,
      scheduleTime: rawConfig?.defaultPasswordCheckJob?.scheduleTime || '03:00', // 3h sáng định kỳ
      intervalDays: normalizeIntervalDays(
        rawConfig?.defaultPasswordCheckJob?.intervalDays,
        DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS
      ),
      lastSyncDate: rawConfig?.defaultPasswordCheckJob?.lastSyncDate || null,
      lastSyncAt: rawConfig?.defaultPasswordCheckJob?.lastSyncAt || null,
      lastStatus: rawConfig?.defaultPasswordCheckJob?.lastStatus || null,
    },
    customJobs: rawConfig?.customJobs || {},
  };
}

export interface IsJobDueToRunParams {
  jobConfig: {
    isEnabled: boolean;
    scheduleTime: string;
    intervalDays?: number;
    lastSyncDate?: string | null;
    lastSyncAt?: string | null;
  };
  currentHour: number;
  currentMinute: number;
  currentDateStr: string;
}

/**
 * Kiểm tra xem 1 Job đã đến giờ chạy theo cấu hình riêng của nó hay chưa.
 * Hỗ trợ cả job chạy hằng ngày (intervalDays = 1) và job chạy theo chu kỳ nhiều ngày (ví dụ 10 ngày/lần).
 */
export function isJobDueToRun(params: IsJobDueToRunParams): boolean {
  const { jobConfig, currentHour, currentMinute, currentDateStr } = params;
  if (jobConfig.isEnabled === false) return false;

  const intervalDays = normalizeIntervalDays(jobConfig.intervalDays, 1);

  if (intervalDays <= 1) {
    if (jobConfig.lastSyncDate === currentDateStr) return false;
  } else {
    const resolvedLastDate =
      jobConfig.lastSyncDate ||
      (jobConfig.lastSyncAt ? getVietnamDateString(new Date(jobConfig.lastSyncAt)) : null);

    if (resolvedLastDate) {
      const currentMs = parseYmdToUtcMs(currentDateStr);
      const lastMs = parseYmdToUtcMs(resolvedLastDate);
      if (currentMs !== null && lastMs !== null) {
        const daysElapsed = Math.floor((currentMs - lastMs) / 86_400_000);
        if (daysElapsed < intervalDays) {
          return false;
        }
      } else if (resolvedLastDate === currentDateStr) {
        return false;
      }
    }
  }

  const [targetHourStr, targetMinuteStr] = (jobConfig.scheduleTime || '22:00').split(':');
  const targetHour = parseInt(targetHourStr || '22', 10);
  const targetMinute = parseInt(targetMinuteStr || '0', 10);

  return currentHour > targetHour || (currentHour === targetHour && currentMinute >= targetMinute);
}
