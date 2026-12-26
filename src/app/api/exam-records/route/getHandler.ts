import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import {
  checkIsAdmin,
  checkIsMonitor,
  getCurrentUserFromCookie,
  verifyAuthToken,
} from '@/src/lib/auth';
import { enrichWithRoomClassStats } from './roomStatsService';
import { handleGetExamSessions } from './sessionsHandler';
import {
  buildExamRecordOrderBy,
  buildExamRecordWhere,
  compareVietnameseDateStrings,
  formatExamRecord,
} from './utils';

const LEAN_STUDENT_SELECT = {
  hoLot: true,
  ten: true,
  gioiTinh: true,
  ngaySinh: true,
  maLop: true,
  trangThai: true,
} as const;

const STUDENT_SELECT_WITH_PHONE = {
  ...LEAN_STUDENT_SELECT,
  soDienThoai: true,
} as const;

async function resolveAuthorizedMonitorClassKeys(req: NextRequest): Promise<Set<string> | null> {
  let authUser = await getCurrentUserFromCookie();
  if (!authUser) {
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      authUser = await verifyAuthToken(authHeader.substring(7));
    }
  }

  const isPrivileged = Boolean(
    authUser && (checkIsAdmin(authUser.role) || checkIsMonitor(authUser.role) || authUser.isAdmin)
  );
  if (!isPrivileged) {
    return null;
  }

  const monitors = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { contains: 'lop_truong', mode: 'insensitive' },
    },
    select: {
      student: {
        select: { maLop: true },
      },
    },
  });

  const keys = new Set<string>();
  for (const m of monitors) {
    const key = (m.student?.maLop || '').trim().toUpperCase();
    if (key) keys.add(key);
  }
  return keys;
}

async function fetchDistinctExamMetadata(batchCode?: string) {
  const classesRaw = await prisma.student.findMany({
    where: { maLop: { not: null } },
    distinct: ['maLop'],
    select: { maLop: true },
  });
  const classes = classesRaw.map((r) => r.maLop!).sort();

  const batchFilter = batchCode && batchCode !== 'ALL' ? { batchCode } : {};

  const subjectsRaw = await prisma.examRecord.findMany({
    where: { ...batchFilter, maMH: { not: null }, tenMH: { not: null } },
    distinct: ['maMH'],
    select: { maMH: true, tenMH: true },
  });
  const subjects = subjectsRaw
    .map((r) => ({ code: r.maMH!, name: r.tenMH! }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const datesRaw = await prisma.examRecord.findMany({
    where: { ...batchFilter, ngayThi: { not: null } },
    distinct: ['ngayThi'],
    select: { ngayThi: true },
  });
  const dates = datesRaw.map((r) => r.ngayThi!).sort(compareVietnameseDateStrings);

  return { classes, subjects, dates };
}

export async function handleGetExamRecords(req: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const all = searchParams.get('all') === 'true';
    const batchCode = searchParams.get('batchCode') || undefined;
    const includeClassmatesCount = searchParams.get('includeClassmatesCount') === 'true';
    const includeMonitorlessPhones = searchParams.get('includeMonitorlessPhones') === 'true';
    const distinct = searchParams.get('distinct');
    const mode = searchParams.get('mode');

    // Server-aggregated exam sessions (lightweight summary for envelope-all)
    if (mode === 'sessions') {
      return await handleGetExamSessions(searchParams);
    }

    // Distinct filter metadata
    if (distinct) {
      const metadata = await fetchDistinctExamMetadata(batchCode);
      return NextResponse.json(metadata);
    }

    const where = buildExamRecordWhere(searchParams);
    const orderBy = buildExamRecordOrderBy(searchParams);
    const monitorClassKeys = includeMonitorlessPhones
      ? await resolveAuthorizedMonitorClassKeys(req)
      : null;
    const studentSelect = monitorClassKeys ? STUDENT_SELECT_WITH_PHONE : LEAN_STUDENT_SELECT;

    if (all) {
      const records = await prisma.examRecord.findMany({
        where,
        include: {
          student: {
            select: studentSelect,
          },
        },
        orderBy,
      });

      const formatted = await enrichWithRoomClassStats(
        records.map((r) => formatExamRecord(r, { monitorClassKeys })),
        includeClassmatesCount
      );

      return NextResponse.json({
        records: formatted,
        total: records.length,
      });
    }

    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      prisma.examRecord.findMany({
        where,
        include: {
          student: {
            select: studentSelect,
          },
        },
        skip,
        take: limit,
        orderBy,
      }),
      prisma.examRecord.count({ where }),
    ]);

    const formatted = await enrichWithRoomClassStats(
      records.map((r) => formatExamRecord(r, { monitorClassKeys })),
      includeClassmatesCount
    );

    return NextResponse.json({
      records: formatted,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error: any) {
    console.error('Exam records API error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
