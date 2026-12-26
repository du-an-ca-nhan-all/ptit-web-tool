import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/src/features/admin-students/server/adminAuthGuard';
import { syncAdminStudentSchema } from '@/src/features/admin-students/schemas/adminStudents.schema';
import { syncSingleAdminStudent } from '@/src/features/admin-students/server/adminStudentSyncService';
import { AdminStudentServiceError } from '@/src/features/admin-students/server/adminStudentsMutationService';
import { parseJsonBody } from '@/src/lib/requestValidation';

type RouteContext = {
  params: Promise<{ maSV: string }>;
};

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { maSV } = await context.params;
    const parsed = await parseJsonBody(req, syncAdminStudentSchema);
    if (!parsed.ok) return parsed.response;

    const cleanMaSV = decodeURIComponent(maSV).trim().toUpperCase();
    const results = await syncSingleAdminStudent(
      cleanMaSV,
      parsed.data.targets,
      auth.user,
      req
    );

    return NextResponse.json({
      success: true,
      maSV: cleanMaSV,
      results,
    });
  } catch (error: any) {
    if (error instanceof AdminStudentServiceError) {
      return NextResponse.json(
        { error: error.message, ...(error.payload || {}) },
        { status: error.status }
      );
    }
    console.error('[POST /api/admin/students/[maSV]/sync] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi đồng bộ dữ liệu cổng trường cho sinh viên' },
      { status: 500 }
    );
  }
}
