import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (authUser) {
      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: 'LOGOUT',
        targetType: 'AUTH',
        targetId: authUser.username,
        description: `Người dùng ${authUser.username} (${authUser.fullName || ''}) đăng xuất khỏi hệ thống`,
        metadata: {
          username: authUser.username,
          fullName: authUser.fullName,
          role: authUser.role,
          lop: authUser.lop,
        },
      });
    }
  } catch (caughtError) {
    console.warn(`[route] Non-fatal error:`, caughtError);
  }

  const response = NextResponse.json({ success: true, message: 'Đăng xuất thành công' });
  const isProd = process.env.NODE_ENV === 'production';

  // Expire every cookie sent with the request
  for (const cookie of req.cookies.getAll()) {
    response.cookies.set(cookie.name, '', {
      expires: new Date(0),
      maxAge: 0,
      path: '/',
    });
  }

  // Explicitly expire auth_token with the exact attributes used at login
  response.cookies.set('auth_token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: new Date(0),
    maxAge: 0,
    path: '/',
  });

  // Instruct secure browsers to wipe HTTP cache, cookies, and site storage for this origin
  response.headers.set('Clear-Site-Data', '"cache", "cookies", "storage"');
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');

  return response;
}
