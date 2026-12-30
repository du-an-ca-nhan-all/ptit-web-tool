import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseJsonBody } from '@/src/lib/requestValidation';
import { requireAdminLecturerUser } from '@/src/features/lecturers/server/lecturerAuthGuard';
import { updateLecturerById } from '@/src/features/lecturers/server/lecturerRepository';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';

export const dynamic = 'force-dynamic';

const updateLecturerSchema = z.object({
  maGV: z.string().trim().max(40).nullish(),
  hoTen: z.string().trim().min(2, 'Vui lòng nhập họ và tên giảng viên').max(150),
  soDienThoai: z.string().trim().max(30).nullish(),
  ghiChu: z.string().trim().max(500).nullish(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminLecturerUser(req);
  if (auth.ok === false) {
    return (auth as Extract<typeof auth, { ok: false }>).response;
  }
  const adminUser = (auth as Extract<typeof auth, { ok: true }>).user;

  const { id: rawId } = await context.params;
  const lecturerId = Number.parseInt(rawId, 10);
  if (!Number.isInteger(lecturerId) || lecturerId <= 0) {
    return NextResponse.json({ error: 'ID giảng viên không hợp lệ.' }, { status: 400 });
  }

  const parsed = await parseJsonBody(req, updateLecturerSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await updateLecturerById({
      id: lecturerId,
      input: {
        maGV: parsed.data.maGV,
        hoTen: parsed.data.hoTen,
        soDienThoai: parsed.data.soDienThoai,
        ghiChu: parsed.data.ghiChu,
      },
      adminUsername: adminUser.username,
    });

    if (result.ok === false) {
      const fail = result as Extract<typeof result, { ok: false }>;
      return NextResponse.json({ error: fail.error }, { status: fail.status });
    }

    const updated = (result as Extract<typeof result, { ok: true }>).item;
    await logActivity({
      req,
      userId: adminUser.id,
      username: adminUser.username,
      userRole: adminUser.role,
      action: ACTIVITY_LOG_ACTIONS.UPDATE_LECTURER_INFO,
      targetType: 'LECTURER',
      targetId: updated.maGV || String(updated.id),
      description: `${adminUser.username} cập nhật thông tin giảng viên ${updated.hoTen} (${updated.maGV || 'Chưa có mã'})`,
      metadata: {
        lecturerId: updated.id,
        maGV: updated.maGV,
        hasPhone: Boolean(updated.soDienThoai),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Đã cập nhật thông tin giảng viên thành công.',
      item: updated,
    });
  } catch (err: any) {
    console.error('[PATCH /api/lecturers/[id]] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Không thể cập nhật thông tin giảng viên.' },
      { status: 500 }
    );
  }
}
