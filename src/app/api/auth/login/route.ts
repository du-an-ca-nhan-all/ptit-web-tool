import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import {
  verifyPassword,
  hashSHA512,
  createAuthToken,
  checkIsAdmin,
  checkIsMonitor,
  getUserRoles,
  AUTH_COOKIE_MAX_AGE,
} from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { loginSchema, validateZod } from '@/src/features/auth/schemas/auth.schema';
import { getClientIp, checkRateLimit, createRateLimitExceededResponse } from '@/src/lib/rate-limiter';
import { syncStudentProfileFromQLDTTX } from '@/src/features/external-portal/server/studentProfileSyncService';
import { formatStudentSessionProfile } from '@/src/features/auth/server/userSessionPayload';
import { cleanProfileString } from '@/src/features/external-portal/server/qldttx-server-service/profileSanitizer';
import { verifyQldttxCredentials } from '@/src/app/api/auth/register/route/qldttxAuth';
import { executeAutoApproveRegistration } from '@/src/app/api/auth/register/route/autoApproveRegistration';

type UserWithStudent = NonNullable<
  Awaited<
    ReturnType<
      typeof prisma.user.findUnique<{
        where: { username: string };
        include: { student: true };
      }>
    >
  >
>;

async function issueLoginSessionResponse(params: {
  req: NextRequest;
  user: UserWithStudent;
  autoActivated: boolean;
  triggerBackgroundProfileSync: boolean;
}) {
  const { req, user, autoActivated, triggerBackgroundProfileSync } = params;
  const isFirstLogin = !user.lastLogin;

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLogin: new Date() },
  });

  if (triggerBackgroundProfileSync) {
    syncStudentProfileFromQLDTTX({
      username: user.username,
      skipIfNoAccount: true,
    }).catch((syncErr) => {
      console.warn(
        `[Login] Auto sync QLHT profile failed for ${user.username}:`,
        syncErr?.message || syncErr
      );
    });
  }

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
    description: autoActivated
      ? `Người dùng ${user.username} (${authPayload.fullName}) tự động kích hoạt qua Cổng QLDTTX và đăng nhập lần đầu thành công`
      : isFirstLogin
        ? `Người dùng ${user.username} (${authPayload.fullName}) đã đăng nhập lần đầu tiên vào hệ thống`
        : `Người dùng ${user.username} (${authPayload.fullName}) đăng nhập thành công`,
    metadata: {
      username: user.username,
      fullName: authPayload.fullName,
      lop: authPayload.lop,
      role: authPayload.role,
      roles: authPayload.roles,
      isFirstLogin,
      autoActivated,
      previousLastLogin: user.lastLogin?.toISOString() || null,
    },
  });

  const token = await createAuthToken(authPayload);
  const formattedStudent = formatStudentSessionProfile(user.student);
  const response = NextResponse.json({
    success: true,
    autoActivated,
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

    // 1. Check existing User account with Student profile
    const user = await prisma.user.findUnique({
      where: { username },
      include: { student: true },
    });

    // Security guard: tài khoản đã bị Admin tạm khóa tuyệt đối không được tự kích hoạt lại
    if (user && !user.isActive) {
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

    // 2. Tài khoản đã kích hoạt mật khẩu -> xác thực bằng mật khẩu hệ thống như cũ
    if (user && user.passwordHash && user.passwordHash.trim() !== '') {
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

      return await issueLoginSessionResponse({
        req,
        user,
        autoActivated: false,
        triggerBackgroundProfileSync: true,
      });
    }

    // 3. Chưa có tài khoản User HOẶC User chưa có mật khẩu -> gộp luồng đăng ký tự động qua Cổng QLDTTX
    const student =
      user?.student ??
      (await prisma.student.findUnique({
        where: { maSV: username },
      }));

    const { token: qldtToken, errorMsg: qlhtErrorMsg, isTimeout } = await verifyQldttxCredentials(
      username,
      password
    );

    if (!qldtToken) {
      if (isTimeout) {
        return NextResponse.json(
          {
            error:
              'Không thể kết nối đến Cổng QLDTTX (QLHT) để xác thực tài khoản (quá thời gian chờ). Vui lòng thử lại sau ít phút.',
          },
          { status: 503 }
        );
      }

      await logActivity({
        req,
        userId: user?.id,
        username,
        userRole: user?.role,
        action: 'LOGIN_FAILED',
        targetType: 'AUTH',
        targetId: username,
        description: `Đăng nhập lần đầu thất bại cho ${username}: Không khớp tài khoản Cổng QLDTTX`,
        metadata: {
          reason: student ? 'QLDTTX_INVALID_PASSWORD' : 'USER_NOT_FOUND_OR_QLDTTX_FAILED',
          attemptUsername: username,
          hasStudentRecord: Boolean(student),
          detail: qlhtErrorMsg || null,
        },
      });

      return NextResponse.json(
        {
          error: student
            ? 'Tài khoản chưa kích hoạt mật khẩu và mật khẩu vừa nhập không khớp Cổng QLDTTX (QLHT). Vui lòng nhập đúng mật khẩu đang dùng trên qldttx.pttc1.edu.vn để đăng nhập.'
            : 'Tài khoản hoặc mật khẩu không chính xác. Nếu đăng nhập lần đầu, vui lòng nhập đúng Mã SV và mật khẩu Cổng QLDTTX (qldttx.pttc1.edu.vn).',
        },
        { status: 401 }
      );
    }

    const finalFullName = student
      ? String(student.hoTen || student.ten || username).trim()
      : username;
    const finalLop = student?.maLop ? String(student.maLop).trim() : null;
    const hashedPassword = hashSHA512(password);

    // Thực hiện luồng tự động duyệt đăng ký (tạo/cập nhật Student, User, ExternalAccount, RegistrationRequest APPROVED, đồng bộ QLHT, báo Telegram)
    await executeAutoApproveRegistration({
      req,
      ip,
      student,
      cleanUsername: username,
      cleanPassword: password,
      hashedPassword,
      qldtToken,
      finalFullName,
      finalLop,
      note: 'Tự động kích hoạt khi đăng nhập lần đầu qua Cổng QLDTTX',
    });

    const activatedUser = await prisma.user.findUnique({
      where: { username },
      include: { student: true },
    });

    if (!activatedUser) {
      return NextResponse.json(
        { error: 'Không thể khởi tạo phiên đăng nhập sau khi xác thực QLDTTX. Vui lòng thử lại.' },
        { status: 500 }
      );
    }

    return await issueLoginSessionResponse({
      req,
      user: activatedUser,
      autoActivated: true,
      triggerBackgroundProfileSync: false, // Đã đồng bộ hồ sơ QLHT ngay trong executeAutoApproveRegistration
    });
  } catch (error: any) {
    console.error('Login API error:', error);
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi khi đăng nhập: ' + error.message },
      { status: 500 }
    );
  }
}
