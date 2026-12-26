import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/src/features/admin-students/server/adminAuthGuard';
import { checkSingleAdminStudentDefaultPassword } from '@/src/features/admin-students/server/adminStudentDefaultPwdService';
import { AdminStudentServiceError } from '@/src/features/admin-students/server/adminStudentsMutationService';

type RouteContext = {
  params: Promise<{ maSV: string }>;
};

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { maSV } = await context.params;
    const cleanMaSV = decodeURIComponent(maSV).trim().toUpperCase();

    const outcome = await checkSingleAdminStudentDefaultPassword(cleanMaSV, auth.user, req);

    return NextResponse.json({
      success: true,
      maSV: outcome.maSV,
      status: outcome.status,
      checkedAt: outcome.checkedAt,
      error: outcome.error,
      profileEnriched: outcome.profileEnriched,
      enrichedFields: outcome.enrichedFields,
      message: outcome.message,
    });
  } catch (error: any) {
    if (error instanceof AdminStudentServiceError) {
      return NextResponse.json(
        { error: error.message, ...(error.payload || {}) },
        { status: error.status }
      );
    }
    console.error('[POST /api/admin/students/[maSV]/check-default-password] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi kiểm tra mật khẩu mặc định QLDTTX cho sinh viên' },
      { status: 500 }
    );
  }
}
