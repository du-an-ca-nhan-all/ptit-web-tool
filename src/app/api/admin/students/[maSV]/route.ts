import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/src/features/admin-students/server/adminAuthGuard';
import { getAdminStudentDetail } from '@/src/features/admin-students/server/adminStudentsReadService';
import {
  AdminStudentServiceError,
  deleteAdminStudentPermanently,
  patchAdminStudent,
} from '@/src/features/admin-students/server/adminStudentsMutationService';
import {
  deleteAdminStudentSchema,
  patchAdminStudentSchema,
} from '@/src/features/admin-students/schemas/adminStudents.schema';
import { parseJsonBody } from '@/src/lib/requestValidation';

type RouteContext = {
  params: Promise<{ maSV: string }>;
};

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { maSV } = await context.params;
    const { searchParams } = new URL(req.url);
    const batchCode = searchParams.get('batchCode') || undefined;

    const detail = await getAdminStudentDetail(
      decodeURIComponent(maSV),
      auth.user.username,
      batchCode
    );

    if (!detail) {
      return NextResponse.json(
        { error: `Không tìm thấy hồ sơ sinh viên "${maSV}".` },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, detail });
  } catch (error: any) {
    console.error('[GET /api/admin/students/[maSV]] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi tải hồ sơ chi tiết sinh viên' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { maSV } = await context.params;
    const parsed = await parseJsonBody(req, patchAdminStudentSchema);
    if (!parsed.ok) return parsed.response;

    const result = await patchAdminStudent(
      decodeURIComponent(maSV),
      parsed.data,
      auth.user,
      req
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    if (error instanceof AdminStudentServiceError) {
      return NextResponse.json(
        { error: error.message, ...(error.payload || {}) },
        { status: error.status }
      );
    }
    console.error('[PATCH /api/admin/students/[maSV]] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi cập nhật thông tin sinh viên' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { maSV } = await context.params;
    const parsed = await parseJsonBody(req, deleteAdminStudentSchema);
    if (!parsed.ok) return parsed.response;

    const result = await deleteAdminStudentPermanently(
      decodeURIComponent(maSV),
      parsed.data.confirmMaSV,
      auth.user,
      req
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    if (error instanceof AdminStudentServiceError) {
      return NextResponse.json(
        { error: error.message, ...(error.payload || {}) },
        { status: error.status }
      );
    }
    console.error('[DELETE /api/admin/students/[maSV]] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi xóa hồ sơ sinh viên' },
      { status: 500 }
    );
  }
}
