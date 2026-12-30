import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/features/lecturers/server/lecturerAuthGuard';
import {
  parseLecturerQueryParams,
  queryLecturersDirectory,
} from '@/src/features/lecturers/server/lecturerQueryService';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.ok === false) {
    return (auth as Extract<typeof auth, { ok: false }>).response;
  }

  try {
    const { searchParams } = new URL(req.url);
    const params = parseLecturerQueryParams(searchParams);
    const result = await queryLecturersDirectory(params);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[GET /api/lecturers] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Không thể tải danh sách giảng viên.' },
      { status: 500 }
    );
  }
}
