import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/src/features/admin-students/server/adminAuthGuard';
import {
  hasActiveAdminStudentFilters,
  parseAdminStudentsSearchParams,
} from '@/src/features/admin-students/server/adminStudentsQueryBuilder';
import { listAllFilteredAdminStudentsForExport } from '@/src/features/admin-students/server/adminStudentsReadService';
import {
  buildAdminStudentsExportXlsx,
  generateExportFilename,
} from '@/src/features/admin-students/server/adminStudentsExportService';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const parsed = parseAdminStudentsSearchParams(searchParams);
    const { students } = await listAllFilteredAdminStudentsForExport(parsed);

    const xlsxBuffer = buildAdminStudentsExportXlsx(students);
    const filename = generateExportFilename();

    await logActivity({
      req,
      userId: auth.user.id,
      username: auth.user.username,
      userRole: auth.user.role,
      action: ACTIVITY_LOG_ACTIONS.ADMIN_EXPORT_STUDENTS,
      targetType: 'STUDENT',
      targetId: 'EXPORT_XLSX',
      description: `Admin ${auth.user.username} đã xuất Excel (.xlsx) danh sách ${students.length} sinh viên${hasActiveAdminStudentFilters(parsed.filters) ? ' (theo bộ lọc)' : ' (toàn hệ thống)'}`,
      metadata: {
        exportedCount: students.length,
        hasActiveFilters: hasActiveAdminStudentFilters(parsed.filters),
        filters: parsed.filters,
        filename,
      },
    });

    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('[GET /api/admin/students/export] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi xuất tệp Excel danh sách sinh viên' },
      { status: 500 }
    );
  }
}
