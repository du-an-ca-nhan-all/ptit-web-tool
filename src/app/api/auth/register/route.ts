import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';

// GET /api/auth/register?username=K25DTCN402
// Lookup student existence, name, and class for registration auto-display
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawUsername = searchParams.get('username');
    const username = rawUsername ? rawUsername.trim().toUpperCase() : '';

    if (!username || username.length < 3) {
      return NextResponse.json({ found: false, error: 'Mã sinh viên không hợp lệ' }, { status: 400 });
    }

    const student = await prisma.student.findUnique({
      where: { maSV: username },
      include: {
        user: {
          select: {
            passwordHash: true,
            isActive: true,
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({
        found: false,
        canAutoSyncFromQlht: true,
        error: `Mã sinh viên "${username}" chưa tồn tại trên hệ thống.`,
      });
    }

    const hasPassword = Boolean(
      student.user?.passwordHash && student.user.passwordHash.trim() !== ''
    );

    return NextResponse.json({
      found: true,
      student: {
        maSV: student.maSV,
        hoTen: student.hoTen || student.ten || student.maSV,
        maLop: student.maLop,
        hasPassword,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/auth/register
// Đã gộp vào POST /api/auth/login (nhập đúng MSV + mật khẩu QLDTTX sẽ tự động kích hoạt và đăng nhập ngay)
export async function POST() {
  return NextResponse.json(
    {
      error:
        'Chức năng đăng ký riêng đã được gộp vào màn hình Đăng nhập. Bạn chỉ cần nhập Mã sinh viên và mật khẩu Cổng QLDTTX (qldttx.pttc1.edu.vn) tại màn hình Đăng nhập để tự động kích hoạt và vào hệ thống.',
    },
    { status: 410 }
  );
}
