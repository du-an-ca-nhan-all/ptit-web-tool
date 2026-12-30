import { prisma } from './prisma';

export interface TelegramBotConfigValue {
  botToken: string;
  botUsername?: string | null;
  botFirstName?: string | null;
  botId?: string | null;
  isActive: boolean;
  description?: string | null;
  lastTestedAt?: string | null;
  lastTestStatus?: 'SUCCESS' | 'FAILED' | null;
  lastTestError?: string | null;
}

export interface TelegramAdminConfigValue {
  isEnabled: boolean;
  chatId: string; // Chat ID / Group ID / Channel ID nhận thông báo của Admin
  threadId?: string | null; // Topic ID (nếu là Forum topic)
  botToken?: string | null; // Bot token riêng (nếu rỗng sẽ dùng System Bot)
  // Các cấu hình riêng cho từng loại notice:
  notifyOnNewUser: boolean; // Thông báo khi có thành viên / người đăng ký mới (Mặc định: true)
  notifyOnExamBatchImport?: boolean; // Thông báo khi Import đợt thi mới (Mặc định: true)
  lastTestedAt?: string | null;
  lastTestStatus?: 'SUCCESS' | 'FAILED' | null;
  lastTestError?: string | null;
}

export interface SingleJobScheduleConfig {
  isEnabled: boolean; // Bật/Tắt tự động chạy cho riêng job này
  scheduleTime: string; // Giờ chạy (Ví dụ: '22:00' cho 22h đêm)
  intervalDays?: number; // Chu kỳ lặp theo ngày (mặc định 1 cho job hằng ngày, 10 cho classmateContactsJob)
  lastSyncDate?: string | null; // Ngày chạy gần nhất YYYY-MM-DD
  lastSyncAt?: string | null; // Thời điểm ISO chạy gần nhất
  lastStatus?: 'SUCCESS' | 'PARTIAL' | 'FAILED' | null;
}

export interface TodayExamsSyncWindowConfig {
  isEnabled: boolean; // Bật/Tắt độc lập cho tác vụ Quét biến động ca thi hôm nay (Mặc định: true)
  startTime: string; // Giờ bắt đầu theo giờ Việt Nam HH:mm (Mặc định: '07:00')
  endTime: string; // Giờ kết thúc theo giờ Việt Nam HH:mm (Mặc định: '20:00')
}

export interface GlobalNightlySyncConfigValue {
  isEnabled: boolean; // Công tắc tổng toàn hệ thống
  concurrency?: number; // Số luồng xử lý đồng thời (Mặc định: 2)
  delayBetweenItemsMs?: number; // Delay giữa các request (ms) (Mặc định: 600)
  notifyAdminTelegram?: boolean; // Gửi thông báo tóm tắt qua Telegram sau khi hoàn tất

  // Cấu hình giờ chạy và trạng thái riêng biệt cho từng Job:
  timetableJob?: SingleJobScheduleConfig; // Job 1: Đồng bộ Lịch học & TKB (QLHT)
  gradesJob?: SingleJobScheduleConfig; // Job 2: Đồng bộ Điểm & GPA (QLHT)
  lmsJob?: SingleJobScheduleConfig; // Job 3: Đồng bộ Khóa học & Tiến độ (LMS)
  examsJob?: SingleJobScheduleConfig; // Job 4: Đồng bộ Lịch thi cá nhân (QLHT - Mặc định 07:00)
  todayExamsJob?: TodayExamsSyncWindowConfig; // Quét biến động ca thi hôm nay (20-30p/lần, mặc định 07:00–20:00 VN)
  slinkGradesJob?: SingleJobScheduleConfig; // Job 5: Đồng bộ Kết quả học tập PTIT S-Link (Mặc định 23:00)
  profileJob?: SingleJobScheduleConfig; // Job 6: Đồng bộ Thông tin cá nhân sinh viên từ QLHT (Mặc định 22:30)
  classmateContactsJob?: SingleJobScheduleConfig; // Job 7: Thu thập SĐT & Email SV từ tổ học TKB (Mặc định 02:00, chu kỳ 10 ngày/lần)
  defaultPasswordCheckJob?: SingleJobScheduleConfig; // Job 8: Kiểm tra MK mặc định QLDTTX theo ngày sinh (Mặc định 03:00, chu kỳ 50 ngày/lần)

  // Trường mở rộng cho các Job tiếp theo trong tương lai:
  customJobs?: Record<string, SingleJobScheduleConfig>;

  // Legacy fallback fields
  scheduleTime?: string;
  syncTimetable?: boolean;
  syncGrades?: boolean;
  syncLms?: boolean;
  syncExams?: boolean;
  lastSyncDate?: string | null;
}

export interface ChatbotConfigValue {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  gradeRefreshCooldownMinutes: number;

  telegramEnabled: boolean;
  telegramWebhookSecret: string | null;
  telegramWebhookUrl: string | null;
  telegramWebhookUpdatedAt: string | null;

  zaloEnabled: boolean;
  zaloBotToken: string | null;
  zaloBotId: string | null;
  zaloBotName: string | null;
  zaloBotUrl: string | null;
  zaloApiBaseUrl: string;
  zaloWebhookSecret: string | null;
  zaloWebhookUrl: string | null;
  zaloWebhookUpdatedAt: string | null;
  zaloLastTestedAt: string | null;
  zaloLastTestStatus: 'SUCCESS' | 'FAILED' | null;
  zaloLastTestError: string | null;
}

export const GLOBAL_CONFIG_KEYS = {
  TELEGRAM_BOT: 'telegram_bot',
  TELEGRAM_ADMIN: 'telegram_admin',
  GLOBAL_NIGHTLY_SYNC: 'global_nightly_sync',
  CHATBOT_CONFIG: 'chatbot_config',
} as const;

/**
 * Lấy cấu hình toàn cục theo key và tự động parse JSON
 */
export async function getGlobalConfig<T = any>(key: string, defaultValue?: T): Promise<T | null> {
  try {
    const record = await prisma.globalConfig.findUnique({
      where: { key },
    });
    if (!record || !record.value) {
      return defaultValue ?? null;
    }
    try {
      return JSON.parse(record.value) as T;
    } catch {
      return record.value as unknown as T;
    }
  } catch (err) {
    console.error(`[GlobalConfig] Lỗi khi đọc key "${key}":`, err);
    return defaultValue ?? null;
  }
}

/**
 * Lưu hoặc cập nhật cấu hình toàn cục dưới dạng JSON
 */
export async function setGlobalConfig<T = any>(
  key: string,
  value: T,
  description?: string
): Promise<{ id: number; key: string; value: string; description: string | null; updatedAt: Date }> {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);

  const existing = await prisma.globalConfig.findUnique({
    where: { key },
  });

  if (existing) {
    return await prisma.globalConfig.update({
      where: { key },
      data: {
        value: serialized,
        description: description !== undefined ? description : existing.description,
      },
    });
  }

  return await prisma.globalConfig.create({
    data: {
      key,
      value: serialized,
      description: description || null,
    },
  });
}

/**
 * Xoá một cấu hình toàn cục theo key
 */
export async function deleteGlobalConfig(key: string): Promise<boolean> {
  try {
    await prisma.globalConfig.delete({
      where: { key },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Lấy toàn bộ danh sách cấu hình toàn cục (hỗ trợ hiển thị và mở rộng cấu hình)
 */
export async function getAllGlobalConfigs(): Promise<
  Array<{
    id: number;
    key: string;
    value: any;
    rawValue: string;
    description: string | null;
    createdAt: string;
    updatedAt: string;
  }>
> {
  const list = await prisma.globalConfig.findMany({
    orderBy: { key: 'asc' },
  });

  return list.map((item) => {
    let parsed: any = item.value;
    try {
      parsed = JSON.parse(item.value);
    } catch (caughtError) {
      console.warn(`[globalConfig] Non-fatal error:`, caughtError);
    }

    return {
      id: item.id,
      key: item.key,
      value: parsed,
      rawValue: item.value,
      description: item.description,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  });
}

/**
 * Lấy cấu hình kênh thông báo quản trị (telegram_admin)
 */
export async function getTelegramAdminConfig(): Promise<TelegramAdminConfigValue | null> {
  return await getGlobalConfig<TelegramAdminConfigValue>(GLOBAL_CONFIG_KEYS.TELEGRAM_ADMIN);
}

/**
 * Lưu cấu hình kênh thông báo quản trị (telegram_admin)
 */
export async function saveTelegramAdminConfig(params: {
  chatId: string;
  threadId?: string | null;
  botToken?: string | null;
  isEnabled?: boolean;
  notifyOnNewUser?: boolean;
  notifyOnExamBatchImport?: boolean;
}): Promise<TelegramAdminConfigValue> {
  const {
    chatId,
    threadId,
    botToken,
    isEnabled = true,
    notifyOnNewUser = true,
    notifyOnExamBatchImport = true,
  } = params;

  if (!chatId || !chatId.trim()) {
    throw new Error('Vui lòng nhập Chat ID hoặc Group/Channel ID của Admin');
  }

  const existing = await getGlobalConfig<TelegramAdminConfigValue>(GLOBAL_CONFIG_KEYS.TELEGRAM_ADMIN);

  const newConfig: TelegramAdminConfigValue = {
    isEnabled: Boolean(isEnabled),
    chatId: chatId.trim(),
    threadId: threadId ? String(threadId).trim() : null,
    botToken: botToken ? botToken.trim() : (existing?.botToken || null),
    notifyOnNewUser: Boolean(notifyOnNewUser),
    notifyOnExamBatchImport: Boolean(notifyOnExamBatchImport),
    lastTestedAt: existing?.lastTestedAt || null,
    lastTestStatus: existing?.lastTestStatus || null,
    lastTestError: existing?.lastTestError || null,
  };

  await setGlobalConfig(
    GLOBAL_CONFIG_KEYS.TELEGRAM_ADMIN,
    newConfig,
    'Cấu hình kênh nhận thông báo quản trị viên toàn hệ thống (telegram_admin)'
  );

  return newConfig;
}

