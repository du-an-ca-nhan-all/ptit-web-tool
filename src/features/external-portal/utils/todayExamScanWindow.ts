import type { TodayExamsSyncWindowConfig } from '@/src/lib/globalConfig';

export const DEFAULT_TODAY_EXAMS_START_TIME = '07:00';
export const DEFAULT_TODAY_EXAMS_END_TIME = '20:00';

export const DEFAULT_TODAY_EXAMS_WINDOW_CONFIG: TodayExamsSyncWindowConfig = {
  isEnabled: true,
  startTime: DEFAULT_TODAY_EXAMS_START_TIME,
  endTime: DEFAULT_TODAY_EXAMS_END_TIME,
};

const STRICT_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type TodayExamsWindowValidationResult =
  | {
      valid: true;
      startTime: string;
      endTime: string;
      startMinutes: number;
      endMinutes: number;
      error?: undefined;
    }
  | {
      valid: false;
      error: string;
      startTime?: undefined;
      endTime?: undefined;
      startMinutes?: undefined;
      endMinutes?: undefined;
    };

export type TodayExamsSyncSkipReason = 'DISABLED' | 'OUTSIDE_WINDOW';

export type TodayExamsSyncGuardResult =
  | {
      allowed: true;
      config: TodayExamsSyncWindowConfig;
      reason?: undefined;
    }
  | {
      allowed: false;
      reason: TodayExamsSyncSkipReason;
      config: TodayExamsSyncWindowConfig;
    };

/**
 * Chuyển chuỗi giờ HH:mm (00:00–23:59) thành tổng số phút tính từ 00:00.
 * Trả về null nếu định dạng không hợp lệ.
 */
export function parseTimeToMinutes(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = STRICT_HH_MM_REGEX.exec(trimmed);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour * 60 + minute;
}

/**
 * Xác thực cặp giờ bắt đầu / giờ kết thúc của tác vụ Quét biến động ca thi hôm nay.
 * Yêu cầu định dạng HH:mm hợp lệ (00:00–23:59) và giờ bắt đầu < giờ kết thúc trong cùng ngày.
 */
export function validateTodayExamsWindow(params: {
  startTime: unknown;
  endTime: unknown;
}): TodayExamsWindowValidationResult {
  const startRaw = typeof params.startTime === 'string' ? params.startTime.trim() : '';
  const endRaw = typeof params.endTime === 'string' ? params.endTime.trim() : '';

  const startMinutes = parseTimeToMinutes(startRaw);
  if (startMinutes === null) {
    return {
      valid: false,
      error:
        'Giờ bắt đầu của Quét biến động ca thi hôm nay phải đúng định dạng HH:mm (00:00–23:59).',
    };
  }

  const endMinutes = parseTimeToMinutes(endRaw);
  if (endMinutes === null) {
    return {
      valid: false,
      error:
        'Giờ kết thúc của Quét biến động ca thi hôm nay phải đúng định dạng HH:mm (00:00–23:59).',
    };
  }

  if (startMinutes >= endMinutes) {
    return {
      valid: false,
      error:
        'Giờ bắt đầu phải nhỏ hơn giờ kết thúc cho tác vụ Quét biến động ca thi hôm nay.',
    };
  }

  return {
    valid: true,
    startTime: startRaw,
    endTime: endRaw,
    startMinutes,
    endMinutes,
  };
}

/**
 * Chuẩn hóa cấu hình todayExamsJob tương thích ngược với dữ liệu cũ.
 * Mặc định: bật (true), 07:00–20:00.
 */
export function normalizeTodayExamsJobConfig(
  raw?: Partial<TodayExamsSyncWindowConfig> | null
): TodayExamsSyncWindowConfig {
  const isEnabled = raw?.isEnabled !== false;
  const validated = validateTodayExamsWindow({
    startTime: raw?.startTime,
    endTime: raw?.endTime,
  });

  if (validated.valid) {
    return {
      isEnabled,
      startTime: validated.startTime,
      endTime: validated.endTime,
    };
  }

  return {
    isEnabled,
    startTime: DEFAULT_TODAY_EXAMS_START_TIME,
    endTime: DEFAULT_TODAY_EXAMS_END_TIME,
  };
}

/**
 * Trích xuất giờ/phút theo múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7) từ một Date bất kỳ,
 * độc lập hoàn toàn với múi giờ hệ điều hành của máy chủ.
 */
export function getVietnamTimeParts(date: Date): {
  hour: number;
  minute: number;
  totalMinutes: number;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  let hour = 0;
  let minute = 0;

  for (const part of formatter.formatToParts(date)) {
    if (part.type === 'hour') {
      const parsed = Number(part.value);
      hour = parsed === 24 ? 0 : parsed;
    } else if (part.type === 'minute') {
      minute = Number(part.value);
    }
  }

  return {
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

/**
 * Kiểm tra tổng số phút hiện tại có nằm trong đoạn kín [startTime, endTime] hay không.
 */
export function isWithinTodayExamsWindowAtMinutes(params: {
  currentMinutes: number;
  startTime?: string;
  endTime?: string;
}): boolean {
  const normalized = normalizeTodayExamsJobConfig({
    isEnabled: true,
    startTime: params.startTime,
    endTime: params.endTime,
  });
  const startMinutes = parseTimeToMinutes(normalized.startTime) ?? 420;
  const endMinutes = parseTimeToMinutes(normalized.endTime) ?? 1200;

  return params.currentMinutes >= startMinutes && params.currentMinutes <= endMinutes;
}

/**
 * Kiểm tra Date đã chuyển sang giờ tường Việt Nam (nowVN từ scheduler) có nằm trong khung giờ hay không.
 */
export function isWithinTodayExamsWindow(params: {
  nowVN: Date;
  startTime?: string;
  endTime?: string;
}): boolean {
  const currentMinutes = params.nowVN.getHours() * 60 + params.nowVN.getMinutes();
  return isWithinTodayExamsWindowAtMinutes({
    currentMinutes,
    startTime: params.startTime,
    endTime: params.endTime,
  });
}

/**
 * Kiểm tra một thời điểm Date (UTC/epoch bất kỳ) theo giờ Việt Nam (UTC+7) có nằm trong khung giờ hay không.
 */
export function isDateWithinTodayExamsWindowVN(params: {
  date: Date;
  startTime?: string;
  endTime?: string;
}): boolean {
  const { totalMinutes } = getVietnamTimeParts(params.date);
  return isWithinTodayExamsWindowAtMinutes({
    currentMinutes: totalMinutes,
    startTime: params.startTime,
    endTime: params.endTime,
  });
}

/**
 * Đánh giá điều kiện cho phép chạy tác vụ tự động Quét biến động ca thi hôm nay.
 */
export function evaluateTodayExamsSyncGuard(params: {
  nowVN: Date;
  windowConfig?: Partial<TodayExamsSyncWindowConfig> | null;
}): TodayExamsSyncGuardResult {
  const config = normalizeTodayExamsJobConfig(params.windowConfig);

  if (!config.isEnabled) {
    return {
      allowed: false,
      reason: 'DISABLED',
      config,
    };
  }

  const inWindow = isWithinTodayExamsWindow({
    nowVN: params.nowVN,
    startTime: config.startTime,
    endTime: config.endTime,
  });

  if (!inWindow) {
    return {
      allowed: false,
      reason: 'OUTSIDE_WINDOW',
      config,
    };
  }

  return {
    allowed: true,
    config,
  };
}

/**
 * Định dạng chuỗi mô tả ngắn về khung giờ Quét biến động ca thi hôm nay cho giao diện quản trị.
 */
export function formatTodayExamsWindowRange(
  windowConfig?: Partial<TodayExamsSyncWindowConfig> | null
): string {
  const config = normalizeTodayExamsJobConfig(windowConfig);
  return `${config.startTime}–${config.endTime}`;
}

export function formatTodayExamsJobSummaryText(
  windowConfig?: Partial<TodayExamsSyncWindowConfig> | null
): string {
  const config = normalizeTodayExamsJobConfig(windowConfig);
  const range = `${config.startTime}–${config.endTime}`;
  if (!config.isEnabled) {
    return `Tự động quét biến động ca thi hôm nay đang tắt (${range}).`;
  }
  return `Tự động quét biến động 20–30p/lần (${range}) nếu có ca thi hôm nay.`;
}
