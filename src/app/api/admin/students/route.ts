import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/src/features/admin-students/server/adminAuthGuard';
import { parseAdminStudentsSearchParams } from '@/src/features/admin-students/server/adminStudentsQueryBuilder';
import { listAdminStudents } from '@/src/features/admin-students/server/adminStudentsReadService';
import {
  AdminStudentServiceError,
  createAdminStudent,
} from '@/src/features/admin-students/server/adminStudentsMutationService';
import { createAdminStudentSchema } from '@/src/features/admin-students/schemas/adminStudents.schema';
import { parseJsonBody } from '@/src/lib/requestValidation';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const parsed = parseAdminStudentsSearchParams(searchParams);
    const result = await listAdminStudents(parsed);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('[GET /api/admin/students] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi tải danh sách sinh viên quản trị' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminAuth(req);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(req, createAdminStudentSchema);
    if (!parsed.ok) return parsed.response;

    const created = await createAdminStudent(parsed.data, auth.user, req);
    return NextResponse.json(
      {
        success: true,
        message: `Đã thêm mới hồ sơ sinh viên ${created.maSV} thành công.`,
        student: created,
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error instanceof AdminStudentServiceError) {
      return NextResponse.json(
        { error: error.message, ...(error.payload || {}) },
        { status: error.status }
      );
    }
    console.error('[POST /api/admin/students] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi khi thêm mới hồ sơ sinh viên' },
      { status: 500 }
    );
  }
}
