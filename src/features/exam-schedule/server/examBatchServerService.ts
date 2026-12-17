import { unstable_cache } from 'next/cache';
import { prisma } from '@/src/lib/prisma';
import { getDatabaseSchema } from '@/src/lib/databaseConfig';
import { assertSafeSqlIdentifier } from '@/src/lib/sqlSafety';
import { ExamBatchItem } from '../types/exam.types';

interface BatchAggregateRow {
  batchCode: string;
  totalRecords: number;
  totalStudents: number;
  totalRooms: number;
}

async function fetchBatchesRaw(): Promise<ExamBatchItem[]> {
  const safeSchema = assertSafeSqlIdentifier(getDatabaseSchema(), 'schema name');

  const [batches, aggregateRows] = await Promise.all([
    prisma.examBatch.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.$queryRawUnsafe<BatchAggregateRow[]>(`
      SELECT
        "batchCode",
        COUNT(*)::int AS "totalRecords",
        COUNT(DISTINCT "maSV")::int AS "totalStudents",
        COUNT(DISTINCT "mapThi") FILTER (WHERE "mapThi" IS NOT NULL)::int AS "totalRooms"
      FROM "${safeSchema}"."ExamRecord"
      WHERE "batchCode" IS NOT NULL
      GROUP BY "batchCode"
    `),
  ]);

  const statsMap = new Map<string, BatchAggregateRow>();
  for (const row of aggregateRows) {
    if (row.batchCode) {
      statsMap.set(row.batchCode, row);
    }
  }

  return batches.map((b) => {
    const stats = statsMap.get(b.code);
    return {
      id: b.id,
      code: b.code,
      name: b.name,
      semester: b.semester,
      academicYear: b.academicYear,
      startDate: b.startDate,
      endDate: b.endDate,
      isActive: b.isActive,
      description: b.description,
      totalRecords: Number(stats?.totalRecords) || 0,
      totalStudents: Number(stats?.totalStudents) || 0,
      totalRooms: Number(stats?.totalRooms) || 0,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    };
  });
}

const getCachedBatches = unstable_cache(
  fetchBatchesRaw,
  ['exam-batches-list'],
  {
    revalidate: 3600,
    tags: ['exam-batches'],
  }
);

export const examBatchService = {
  /**
   * Get all exam batches with counts (Cached with Next.js Cache)
   */
  async getBatches(): Promise<ExamBatchItem[]> {
    return getCachedBatches();
  },

  /**
   * Set an active batch (and deactivate others)
   */
  async setActiveBatch(batchId: number) {
    const target = await prisma.examBatch.findUnique({
      where: { id: batchId },
    });
    if (!target) {
      throw new Error('Không tìm thấy đợt thi');
    }

    await prisma.$transaction([
      prisma.examBatch.updateMany({
        data: { isActive: false },
      }),
      prisma.examBatch.update({
        where: { id: batchId },
        data: { isActive: true },
      }),
    ]);

    return target;
  },
};
