import { NextRequest, NextResponse } from 'next/server';
import {
  runWaterSupportReminders,
  type WaterSupportReminderType,
} from '@/src/features/telegram/server/telegramDispatcher';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';

const VALID_TYPES = new Set<WaterSupportReminderType>([
  '1_DAY_BEFORE',
  'SAME_DAY_MORNING',
  'BEFORE_15M',
]);

// GET /api/cron/water-support-reminders
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const forceAll = searchParams.get('force') === 'true';
    const targetDateStr = searchParams.get('date')?.trim() || undefined;
    const batchCode = searchParams.get('batchCode')?.trim() || undefined;
    const username = searchParams.get('username')?.trim() || undefined;
    const rawType = searchParams.get('type')?.trim().toUpperCase() || '';
    const onlyType = VALID_TYPES.has(rawType as WaterSupportReminderType)
      ? (rawType as WaterSupportReminderType)
      : undefined;

    const result = await runWaterSupportReminders({
      forceAll,
      targetDateStr,
      batchCode,
      onlyType,
      username,
    });

    await logActivity({
      req,
      action: ACTIVITY_LOG_ACTIONS.CRON_WATER_SUPPORT_REMINDERS,
      targetType: 'TELEGRAM_GLOBAL_CONFIG',
      targetId: 'CRON_WATER_SUPPORT_REMINDERS',
      description: `Chạy quét nhắc hỗ trợ nước uống phòng thi (Trước 1 ngày: ${result.reminders1DaySent ?? 0}, Đầu ngày: ${result.remindersMorningSent ?? 0}, Trước 15p: ${result.reminders15mSent ?? 0})`,
      metadata: result,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('CRON water-support-reminders error:', err);
    return NextResponse.json(
      { error: err.message || 'Lỗi xử lý nhắc hỗ trợ nước phòng thi' },
      { status: 500 }
    );
  }
}

// POST /api/cron/water-support-reminders
export async function POST(req: NextRequest) {
  return GET(req);
}
