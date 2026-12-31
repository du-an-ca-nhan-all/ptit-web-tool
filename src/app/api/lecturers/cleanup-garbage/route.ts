import { NextRequest, NextResponse } from 'next/server';
import { requireAdminLecturerUser } from '@/src/features/lecturers/server/lecturerAuthGuard';
import { cleanupGarbageLecturers } from '@/src/features/lecturers/server/lecturerRepository';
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
    const result = await cleanupGarbageLecturers();

    await logActivity({
      req,
      userId: adminUser.id,
      username: adminUser.username,
      userRole: adminUser.role,
      action: ACTIVITY_LOG_ACTIONS.CLEANUP_GARBAGE_LECTURERS,
      targetType: 'LECTURER',
      targetId: 'CLEANUP_GARBAGE',
      description: `${adminUser.username} dọn ${result.deletedCount} bản ghi rác giảng viên (còn lại ${result.remainingCount} giảng viên)`,
      metadata: result as unknown as Record<string, unknown>,
    });

    const message =
      result.deletedCount > 0
        ? `Đã dọn sạch ${result.deletedCount} bản ghi rác chỉ chứa mã giảng viên. Còn lại ${result.remainingCount} giảng viên hợp lệ.`
        : 'Không có bản ghi rác nào cần dọn dẹp.';

    return NextResponse.json({
      success: true,
      message,
      ...result,
    });
  } catch (err: any) {
    console.error('[POST /api/lecturers/cleanup-garbage] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Lỗi khi dọn bản ghi rác giảng viên.' },
      { status: 500 }
    );
  }
}
