import { NextRequest, NextResponse } from 'next/server';
import { requireAdminLecturerUser } from '@/src/features/lecturers/server/lecturerAuthGuard';
import { syncLecturersFromStoredTimetables } from '@/src/features/lecturers/server/lecturerRepository';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAdminLecturerUser(req);
  if (auth.ok === false) {
    return (auth as Extract<typeof auth, { ok: false }>).response;
  }
  const adminUser = (auth as Extract<typeof auth, { ok: true }>).user;

  try {
    const result = await syncLecturersFromStoredTimetables();

    await logActivity({
      req,
      userId: adminUser.id,
      username: adminUser.username,
      userRole: adminUser.role,
      action: ACTIVITY_LOG_ACTIONS.SYNC_LECTURERS_FROM_TIMETABLE,
      targetType: 'LECTURER',
      targetId: 'STORED_TIMETABLES',
      description: `${adminUser.username} đồng bộ giảng viên từ dữ liệu TKB đã lưu (tạo mới ${result.createdCount}, cập nhật ${result.updatedCount})`,
      metadata: result as unknown as Record<string, unknown>,
    });

    return NextResponse.json({
      success: true,
      message: `Đã đồng bộ từ ${result.scannedTimetables} TKB & ${result.scannedCourseRegistrations} ĐKMH đã lưu: thêm mới ${result.createdCount}, cập nhật ${result.updatedCount} giảng viên.`,
      ...result,
    });
  } catch (err: any) {
    console.error('[POST /api/lecturers/sync-from-timetable] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Lỗi khi đồng bộ giảng viên từ dữ liệu TKB đã lưu.' },
      { status: 500 }
    );
  }
}
