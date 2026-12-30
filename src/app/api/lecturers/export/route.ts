import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { requireAdminLecturerUser } from '@/src/features/lecturers/server/lecturerAuthGuard';
import { mapLecturerDbToDto } from '@/src/features/lecturers/server/lecturerRepository';
import {
  filterAndSortLecturers,
  parseLecturerQueryParams,
} from '@/src/features/lecturers/server/lecturerQueryService';
import {
  buildLecturersExportXlsx,
  generateLecturersExportFilename,
} from '@/src/features/lecturers/server/lecturerExportService';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminLecturerUser(req);
  if (auth.ok === false) {
    return (auth as Extract<typeof auth, { ok: false }>).response;
  }
  const adminUser = (auth as Extract<typeof auth, { ok: true }>).user;

  try {
    const { searchParams } = new URL(req.url);
    const params = parseLecturerQueryParams(searchParams);
    const dbRows = await prisma.lecturer.findMany();
    const { filtered } = filterAndSortLecturers(dbRows.map(mapLecturerDbToDto), params);

    const buffer = buildLecturersExportXlsx(filtered);
    const filename = generateLecturersExportFilename();

    await logActivity({
      req,
      userId: adminUser.id,
      username: adminUser.username,
      userRole: adminUser.role,
      action: ACTIVITY_LOG_ACTIONS.EXPORT_LECTURERS_EXCEL,
      targetType: 'LECTURER',
      targetId: filename,
      description: `${adminUser.username} xuất danh sách giảng viên ra Excel (${filtered.length} giảng viên)`,
      metadata: {
        exportedCount: filtered.length,
        search: params.search || null,
        phoneFilter: params.phoneFilter,
      },
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('[GET /api/lecturers/export] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Không thể xuất file Excel danh sách giảng viên.' },
      { status: 500 }
    );
  }
}
