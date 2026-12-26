import { NextRequest, NextResponse } from 'next/server';
import {
  AuthUser,
  checkIsAdmin,
  getCurrentUserFromCookie,
  verifyAuthToken,
} from '@/src/lib/auth';

export type AdminAuthResult =
  | { ok: true; user: AuthUser; response?: never }
  | { ok: false; user?: never; response: NextResponse };

export async function requireAdminAuth(req: NextRequest): Promise<AdminAuthResult> {
  let authUser = await getCurrentUserFromCookie();
  if (!authUser) {
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      authUser = await verifyAuthToken(token);
    }
  }

  if (!authUser) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Vui lòng đăng nhập để truy cập chức năng quản trị' },
        { status: 401 }
      ),
    };
  }

  const isAdmin = Boolean(
    checkIsAdmin(authUser.role) || authUser.isAdmin || authUser.activeRole === 'admin'
  );

  if (!isAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Chỉ Quản trị viên hệ thống mới có quyền truy cập chức năng này' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: authUser };
}

export function isSameUsername(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

export function checkSelfAccountGuard(params: {
  actorUsername: string;
  targetUsername: string;
  action: 'LOCK' | 'UNLOCK' | 'UPDATE_ROLE' | 'CREATE_ACCOUNT' | 'DELETE';
  nextRoles?: string[];
}): { allowed: boolean; error?: string } {
  const isSelf = isSameUsername(params.actorUsername, params.targetUsername);
  if (!isSelf) {
    return { allowed: true };
  }

  if (params.action === 'LOCK') {
    return {
      allowed: false,
      error: 'Không thể tự khóa tài khoản quản trị viên đang đăng nhập của chính bạn.',
    };
  }

  if (params.action === 'DELETE') {
    return {
      allowed: false,
      error: 'Không thể tự xóa vĩnh viễn tài khoản quản trị viên đang đăng nhập của chính bạn.',
    };
  }

  if (params.action === 'UPDATE_ROLE') {
    const hasAdmin = (params.nextRoles || []).some(
      (r) => r.trim().toLowerCase() === 'admin'
    );
    if (!hasAdmin) {
      return {
        allowed: false,
        error: 'Không thể tự gỡ vai trò Quản trị viên (Admin) khỏi chính tài khoản của bạn.',
      };
    }
  }

  return { allowed: true };
}
