import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { verifyPassword, createAuthToken, checkIsAdmin, checkIsMonitor, getUserRoles, AUTH_COOKIE_MAX_AGE } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { loginSchema, validateZod } from '@/src/features/auth/schemas/auth.schema';
import { getClientIp, checkRateLimit, createRateLimitExceededResponse } from '@/src/lib/rate-limiter';
import { syncStudentProfileFromQLDTTX } from '@/src/features/external-portal/server/studentProfileSyncService';
import { formatStudentSessionProfile } from '@/src/features/auth/server/userSessionPayload';
import { cleanProfileString } from '@/src/features/external-portal/server/qldttx-server-service/profileSanitizer';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    
    // Rate limit: 15 attempts per minute per IP
    const rateLimit = checkRateLimit(`login:${ip}`, 15, 60);
    if (!rateLimit.success) {
      return createRateLimitExceededResponse(
        'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi 1 phút trước khi thử lại.',
        rateLimit.resetSeconds
      );
    }

    const body = await req.json();
    const validation = validateZod(loginSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error, fieldErrors: validation.fieldErrors },
        { status: 400 }
      );
    }

    const { username, password } = validation.data;

    // 1. Check in User table with Student profile
    const user = await prisma.user.findUnique({
      where: { username },
      include: { student: true },
    });

    if (user) {
      if (!user.passwordHash || user.passwordHash.trim() === '') {
        return NextResponse.json(
          { error: 'Tài khoản chưa được kích hoạt mật khẩu. Vui lòng bấm "Đăng Ký Tài Khoản" để tạo mật khẩu và gửi yêu cầu kích hoạt.' },
          { status: 401 }
        );
      }

      const isValid = await verifyPassword(password, user.passwordHash, user.username);
      if (!isValid) {
        await logActivity({
          req,
          userId: user.id,
          username: user.username,
          userRole: user.role,
          action: 'LOGIN_FAILED',
          targetType: 'AUTH',
          targetId: user.username,
          description: `Đăng nhập thất bại cho tài khoản ${user.username}: Sai mật khẩu`,
          metadata: {
            reason: 'INVALID_PASSWORD',
            attemptUsername: user.username,
            role: user.role,
            userFullName: user.student?.hoTen || user.student?.ten,
            lop: user.student?.maLop,
          },
        });
        return NextResponse.json(
          { error: 'Tài khoản hoặc mật khẩu không chính xác' },
          { status: 401 }
        );
      }

      if (!user.isActive) {
        await logActivity({
          req,
          userId: user.id,
          username: user.username,
          userRole: user.role,
          action: 'LOGIN_FAILED',
          targetType: 'AUTH',
          targetId: user.username,
          description: `Đăng nhập thất bại: Tài khoản ${user.username} đang bị tạm khóa`,
          metadata: {
            reason: 'ACCOUNT_LOCKED',
            attemptUsername: user.username,
            role: user.role,
            userFullName: user.student?.hoTen || user.student?.ten,
            lop: user.student?.maLop,
          },
        });
        return NextResponse.json(
          { error: 'Tài khoản của bạn đang bị tạm khoá. Vui lòng liên hệ Quản trị viên.' },
          { status: 403 }
        );
      }

      const isFirstLogin = !user.lastLogin;

      // Update last login
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLogin: new Date() },
      });

      // Tự động đồng bộ thông tin sinh viên từ QLHT sau khi đăng nhập (không chặn luồng đăng nhập)
      syncStudentProfileFromQLDTTX({
        username: user.username,
        skipIfNoAccount: true,
      }).catch((syncErr) => {
        console.warn(`[Login] Auto sync QLHT profile failed for ${user.username}:`, syncErr?.message || syncErr);
      });

      const isAdmin = checkIsAdmin(user.role);
      const isMonitor = checkIsMonitor(user.role);
      const roles = getUserRoles(user.role);

      const authPayload = {
        id: user.id,
        username: user.username,
        role: user.role,
        roles,
        isAdmin,
        isMonitor,
        fullName: user.student?.hoTen || user.student?.ten || user.username,
        phoneNumber: cleanProfileString(user.student?.soDienThoai),
        lop: cleanProfileString(user.student?.maLop),
      };

      await logActivity({
        req,
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: isFirstLogin ? 'LOGIN_FIRST_TIME' : 'LOGIN',
        targetType: 'AUTH',
        targetId: user.username,
        description: isFirstLogin
          ? `Người dùng ${user.username} (${authPayload.fullName}) đã đăng nhập lần đầu tiên vào hệ thống`
          : `Người dùng ${user.username} (${authPayload.fullName}) đăng nhập thành công`,
        metadata: {
          username: user.username,
          fullName: authPayload.fullName,
          lop: authPayload.lop,
          role: authPayload.role,
          roles: authPayload.roles,
          isFirstLogin,
          previousLastLogin: user.lastLogin?.toISOString() || null,
        },
      });

      const token = await createAuthToken(authPayload);
      const formattedStudent = formatStudentSessionProfile(user.student);
      const response = NextResponse.json({
        success: true,
        user: {
          ...authPayload,
          student: formattedStudent,
        },
        token,
      });

      response.cookies.set('auth_token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: AUTH_COOKIE_MAX_AGE,
        path: '/',
      });

      return response;
    }

    // 2. Check if student exists in Student database
    const student = await prisma.student.findUnique({
      where: { maSV: username },
    });

    if (student) {
      return NextResponse.json(
        { error: 'Tài khoản sinh viên chưa được đăng ký mật khẩu. Vui lòng bấm "Đăng Ký Tài Khoản" để khởi tạo.' },
        { status: 401 }
      );
    }

    await logActivity({
      req,
      username,
      action: 'LOGIN_FAILED',
      targetType: 'AUTH',
      targetId: username,
      description: `Đăng nhập thất bại: Không tìm thấy tài khoản hoặc sinh viên ${username}`,
      metadata: {
        reason: 'USER_NOT_FOUND',
        attemptUsername: username,
      },
    });

    return NextResponse.json(
      { error: 'Tài khoản hoặc mật khẩu không chính xác' },
      { status: 401 }
    );
  } catch (error: any) {
    console.error('Login API error:', error);
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi khi đăng nhập: ' + error.message },
      { status: 500 }
    );
  }
}
