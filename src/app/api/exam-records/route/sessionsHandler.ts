import { NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { getDatabaseSchema } from '@/src/lib/databaseConfig';
import { assertSafeSqlIdentifier } from '@/src/lib/sqlSafety';
import type { ExamSession } from '@/src/types/domain';
import { compareVietnameseDateStrings } from './utils';

interface AggregatedRoomClassRow {
  room: string;
  date: string;
  time: string;
  subject: string;
  subjectCode: string;
  examFormat: string;
  batchCode: string;
  className: string;
  totalStudents: number;
  activeCount: number;
  activeStudentIds: string[] | null;
  postponedStudentIds: string[] | null;
}

interface MutableSessionAccumulator {
  session: ExamSession;
  classCountsMap: Map<string, number>;
  activeIds: Set<string>;
  postponedIds: Set<string>;
}

/**
 * Resolves the target batchCode for session aggregation:
 * - 'ACTIVE' or omitted -> current active ExamBatch
 * - 'ALL' -> all batches (null filter)
 * - explicit code -> that exact batchCode
 */
async function resolveTargetBatchCode(rawBatchCode: string | null): Promise<{
  resolvedBatchCode: string | null;
  shouldReturnEmpty: boolean;
}> {
  const trimmed = (rawBatchCode || '').trim();
  if (trimmed.toUpperCase() === 'ALL') {
    return { resolvedBatchCode: null, shouldReturnEmpty: false };
  }

  if (trimmed && trimmed.toUpperCase() !== 'ACTIVE') {
    return { resolvedBatchCode: trimmed, shouldReturnEmpty: false };
  }

  const activeBatch = await prisma.examBatch.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { code: true },
  });

  if (!activeBatch?.code) {
    return { resolvedBatchCode: null, shouldReturnEmpty: true };
  }

  return { resolvedBatchCode: activeBatch.code, shouldReturnEmpty: false };
}

/**
 * Server-aggregated exam sessions endpoint (`GET /api/exam-records?mode=sessions`).
 * Groups ExamRecord rows directly in PostgreSQL so /monitor/envelope-all only transfers
 * ~hundreds of room summaries instead of tens of thousands of raw student records.
 */
export async function handleGetExamSessions(
  searchParams: URLSearchParams
): Promise<NextResponse> {
  const { resolvedBatchCode, shouldReturnEmpty } = await resolveTargetBatchCode(
    searchParams.get('batchCode')
  );

  if (shouldReturnEmpty) {
    return NextResponse.json({
      sessions: [],
      total: 0,
      totalRecords: 0,
      batchCode: null,
    });
  }

  const safeSchema = assertSafeSqlIdentifier(getDatabaseSchema(), 'schema name');

  const baseSelect = `
    SELECT
      COALESCE(e."mapThi", '') AS "room",
      COALESCE(e."ngayThi", '') AS "date",
      COALESCE(e."gioThi", '') AS "time",
      COALESCE(e."tenMH", '') AS "subject",
      COALESCE(MIN(e."maMH"), '') AS "subjectCode",
      COALESCE(MIN(e."maHTThi"), '') AS "examFormat",
      COALESCE(MIN(e."batchCode"), '') AS "batchCode",
      COALESCE(NULLIF(s."maLop", ''), NULLIF(e."maLopMH", ''), 'Khác') AS "className",
      COUNT(*)::int AS "totalStudents",
      COUNT(*) FILTER (WHERE e."isPostponed" = false)::int AS "activeCount",
      ARRAY_AGG(DISTINCT UPPER(TRIM(e."maSV"))) FILTER (
        WHERE e."isPostponed" = false AND e."maSV" IS NOT NULL AND TRIM(e."maSV") <> ''
      ) AS "activeStudentIds",
      ARRAY_AGG(DISTINCT UPPER(TRIM(e."maSV"))) FILTER (
        WHERE e."isPostponed" = true AND e."maSV" IS NOT NULL AND TRIM(e."maSV") <> ''
      ) AS "postponedStudentIds"
    FROM "${safeSchema}"."ExamRecord" e
    LEFT JOIN "${safeSchema}"."Student" s ON s."maSV" = e."maSV"
  `;

  const groupByClause = `
    GROUP BY
      COALESCE(e."mapThi", ''),
      COALESCE(e."ngayThi", ''),
      COALESCE(e."gioThi", ''),
      COALESCE(e."tenMH", ''),
      COALESCE(NULLIF(s."maLop", ''), NULLIF(e."maLopMH", ''), 'Khác')
  `;

  const rows: AggregatedRoomClassRow[] = resolvedBatchCode
    ? await prisma.$queryRawUnsafe<AggregatedRoomClassRow[]>(
        `${baseSelect}
         WHERE e."batchCode" = $1
           AND (s."trangThai" IS NULL OR s."trangThai" = '' OR s."trangThai" = 'DANG_HOC')
         ${groupByClause}`,
        resolvedBatchCode
      )
    : await prisma.$queryRawUnsafe<AggregatedRoomClassRow[]>(
        `${baseSelect}
         WHERE (s."trangThai" IS NULL OR s."trangThai" = '' OR s."trangThai" = 'DANG_HOC')
         ${groupByClause}`
      );

  const sessionAccMap = new Map<string, MutableSessionAccumulator>();
  let totalRecords = 0;

  for (const row of rows) {
    const key = `${row.room}|${row.date}|${row.time}|${row.subject}`;
    const rowTotal = Number(row.totalStudents) || 0;
    const rowActive = Number(row.activeCount) || 0;
    totalRecords += rowTotal;

    let acc = sessionAccMap.get(key);
    if (!acc) {
      acc = {
        session: {
          id: key,
          room: row.room,
          date: row.date,
          time: row.time,
          subject: row.subject,
          subjectCode: row.subjectCode || '',
          examFormat: row.examFormat || '',
          batchCode: row.batchCode || resolvedBatchCode || '',
          classCounts: [],
          totalStudents: 0,
          records: [],
        },
        classCountsMap: new Map<string, number>(),
        activeIds: new Set<string>(),
        postponedIds: new Set<string>(),
      };
      sessionAccMap.set(key, acc);
    }

    acc.session.totalStudents += rowTotal;
    if (!acc.session.subjectCode && row.subjectCode) {
      acc.session.subjectCode = row.subjectCode;
    }
    if (!acc.session.examFormat && row.examFormat) {
      acc.session.examFormat = row.examFormat;
    }
    if (!acc.session.batchCode && row.batchCode) {
      acc.session.batchCode = row.batchCode;
    }

    const cls = row.className || 'Khác';
    acc.classCountsMap.set(cls, (acc.classCountsMap.get(cls) || 0) + rowActive);

    if (Array.isArray(row.activeStudentIds)) {
      for (const id of row.activeStudentIds) {
        if (id) acc.activeIds.add(id);
      }
    }
    if (Array.isArray(row.postponedStudentIds)) {
      for (const id of row.postponedStudentIds) {
        if (id) acc.postponedIds.add(id);
      }
    }
  }

  const sessions: ExamSession[] = Array.from(sessionAccMap.values()).map((acc) => {
    acc.session.classCounts = Array.from(acc.classCountsMap.entries())
      .map(([className, count]) => ({ className, count }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.className.localeCompare(b.className);
      });

    acc.session.activeStudentIds = Array.from(acc.activeIds);
    const strictlyPostponed: string[] = [];
    acc.postponedIds.forEach((id) => {
      if (!acc.activeIds.has(id)) {
        strictlyPostponed.push(id);
      }
    });
    if (strictlyPostponed.length > 0) {
      acc.session.postponedStudentIds = strictlyPostponed;
    }

    return acc.session;
  });

  sessions.sort((a, b) => {
    const dateCmp = compareVietnameseDateStrings(a.date, b.date);
    if (dateCmp !== 0) return dateCmp;
    const timeCmp = (a.time || '').localeCompare(b.time || '');
    if (timeCmp !== 0) return timeCmp;
    return (a.room || '').localeCompare(b.room || '');
  });

  return NextResponse.json({
    sessions,
    total: sessions.length,
    totalRecords,
    batchCode: resolvedBatchCode,
  });
}
