import { NextRequest, NextResponse } from 'next/server';
import {
  checkIsAdmin,
  getCurrentUserFromCookie,
  verifyAuthToken,
  type AuthUser,
} from '@/src/lib/auth';

export type LecturerAuthCheckResult =
  | { ok: true; user: AuthUser }
  | { ok: false; response: NextResponse };

async function resolveRequestUser(req: NextRequest): Promise<AuthUser | null> {
  let authUser = await getCurrentUserFromCookie();
  if (!authUser) {
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      authUser = await verifyAuthToken(authHeader.substring(7));
    }
  }
  return authUser;
}

/**
 * Allows any authenticated user (Sinh viên, Lớp trưởng, Quản trị viên) to read lecturer directory.
 * Strictly blocks unauthenticated guests with 401.
 */
export async function requireAuthenticatedUser(
  req: NextRequest,
  resolver: (req: NextRequest) => Promise<AuthUser | null> = resolveRequestUser
): Promise<LecturerAuthCheckResult> {
  const user = await resolver(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Vui lòng đăng nhập để xem danh sách giảng viên.' },
        { status: 401 }
      ),
    };
  }
  return { ok: true, user };
}

/**
 * Restricts administrative lecturer mutations (backfill, manual edit, Excel export) to Admin only.
 */
export async function requireAdminLecturerUser(
  req: NextRequest,
  resolver: (req: NextRequest) => Promise<AuthUser | null> = resolveRequestUser
): Promise<LecturerAuthCheckResult> {
  const auth = await requireAuthenticatedUser(req, resolver);
  if (auth.ok === false) return auth;

  const allowedUser = (auth as Extract<typeof auth, { ok: true }>).user;
  if (!checkIsAdmin(allowedUser.role) && !allowedUser.isAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Chỉ Quản trị viên mới có quyền thực hiện thao tác này.' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: allowedUser };
}
