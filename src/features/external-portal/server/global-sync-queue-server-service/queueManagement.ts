import { prisma } from '@/src/lib/prisma';
import {
  getGlobalConfig,
  GlobalNightlySyncConfigValue,
  GLOBAL_CONFIG_KEYS,
} from '@/src/lib/globalConfig';
import { getNormalizedGlobalSyncConfig } from './config';
import { recalculateGlobalBatchCounts } from './batchCounts';
import {
  getIsGlobalSyncWorkerRunning,
  recoverStuckGlobalSyncQueueItems,
  processGlobalSyncQueue,
} from './worker';

export interface ClassmateContactsBatchSummary {
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
}

export function aggregateClassmateContactsSummaryFromRows(
  rows: Array<{ resultData: string | null }>
): ClassmateContactsBatchSummary {
  const totals: ClassmateContactsBatchSummary = {
    scannedGroupsCount: 0,
    skippedGroupsCount: 0,
    emptyGroupsCount: 0,
    failedGroupsCount: 0,
    createdStudentsCount: 0,
    updatedStudentsCount: 0,
    phonesFilledCount: 0,
    emailsFilledCount: 0,
  };

  for (const row of rows) {
    if (!row.resultData) continue;
    try {
      const parsed = JSON.parse(row.resultData);
      totals.scannedGroupsCount += Number(parsed?.scannedGroupsCount) || 0;
      totals.skippedGroupsCount += Number(parsed?.skippedGroupsCount) || 0;
      totals.emptyGroupsCount += Number(parsed?.emptyGroupsCount) || 0;
      totals.failedGroupsCount += Number(parsed?.failedGroupsCount) || 0;
      totals.createdStudentsCount += Number(parsed?.createdStudentsCount) || 0;
      totals.updatedStudentsCount += Number(parsed?.updatedStudentsCount) || 0;
      totals.phonesFilledCount += Number(parsed?.phonesFilledCount) || 0;
      totals.emailsFilledCount += Number(parsed?.emailsFilledCount) || 0;
    } catch {
      // Ignore unparseable resultData rows
    }
  }

  return totals;
}

/**
 * Lấy trạng thái hàng đợi và danh sách batches gần nhất
 */
export async function getGlobalSyncQueueStatus(options?: {
  batchId?: string;
  jobType?: string;
  limit?: number;
}) {
  const limit = options?.limit || 20;

  // Nếu worker không chạy nhưng có item RUNNING hoặc QUEUED, tự động khôi phục và tiếp tục chạy worker
  if (!getIsGlobalSyncWorkerRunning()) {
    const activeCount = await prisma.globalSyncQueueItem.count({
      where: {
        ...(options?.batchId ? { batchId: options.batchId } : {}),
        status: { in: ['RUNNING', 'QUEUED'] },
      },
    });
    if (activeCount > 0) {
      await recoverStuckGlobalSyncQueueItems({
        batchId: options?.batchId,
        autoResumeWorker: true,
      });
    }
  }

  const [batches, activeBatch, queueItems, totalStats, scannedCourseGroupsCount] = await Promise.all([
    prisma.globalSyncBatch.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      ...(options?.jobType ? { where: { jobType: options.jobType } } : {}),
    }),
    options?.batchId
      ? prisma.globalSyncBatch.findUnique({ where: { id: options.batchId } })
      : prisma.globalSyncBatch.findFirst({ orderBy: { createdAt: 'desc' } }),
    prisma.globalSyncQueueItem.findMany({
      where: {
        ...(options?.batchId ? { batchId: options.batchId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.globalSyncQueueItem.groupBy({
      by: ['status'],
      _count: { id: true },
    }),
    prisma.scannedCourseGroup.count().catch(() => 0),
  ]);

  const statsMap: Record<string, number> = {
    QUEUED: 0,
    RUNNING: 0,
    SUCCESS: 0,
    FAILED: 0,
    CANCELLED: 0,
    SKIPPED: 0,
  };

  totalStats.forEach((st) => {
    statsMap[st.status] = st._count.id;
  });

  const rawConfig = await getGlobalConfig<GlobalNightlySyncConfigValue>(GLOBAL_CONFIG_KEYS.GLOBAL_NIGHTLY_SYNC);
  const config = getNormalizedGlobalSyncConfig(rawConfig);

  let activeBatchContactsSummary: ClassmateContactsBatchSummary | null = null;
  if (activeBatch && activeBatch.jobType === 'SYNC_CLASSMATE_CONTACTS') {
    const contactRows = await prisma.globalSyncQueueItem.findMany({
      where: {
        batchId: activeBatch.id,
        resultData: { not: null },
      },
      select: { resultData: true },
    });
    activeBatchContactsSummary = aggregateClassmateContactsSummaryFromRows(contactRows);
  }

  return {
    batches,
    activeBatch,
    activeBatchContactsSummary,
    queueItems,
    stats: statsMap,
    isWorkerRunning: getIsGlobalSyncWorkerRunning(),
    scannedCourseGroupsCount,
    config,
  };
}

/**
 * Hủy các tác vụ đang chờ hoặc đang chạy trong Queue
 */
export async function cancelPendingGlobalQueue(batchId?: string) {
  const whereClause = {
    status: { in: ['QUEUED', 'RUNNING'] },
    ...(batchId ? { batchId } : {}),
  };

  const pendingItems = await prisma.globalSyncQueueItem.findMany({
    where: whereClause,
    select: { id: true, batchId: true },
  });

  if (pendingItems.length === 0) {
    return { cancelledCount: 0 };
  }

  const ids = pendingItems.map((i) => i.id);
  await prisma.globalSyncQueueItem.updateMany({
    where: { id: { in: ids } },
    data: {
      status: 'CANCELLED',
      resultMessage: 'Đã hủy theo yêu cầu của Quản trị viên',
      finishedAt: new Date(),
    },
  });

  const affectedBatchIds = [...new Set(pendingItems.map((i) => i.batchId))];
  for (const bId of affectedBatchIds) {
    await recalculateGlobalBatchCounts(bId);
  }

  return { cancelledCount: pendingItems.length };
}

/**
 * Thử lại các tác vụ bị lỗi trong Queue
 */
export async function retryFailedGlobalQueue(batchId?: string) {
  const whereClause = {
    status: { in: ['FAILED', 'CANCELLED'] },
    ...(batchId ? { batchId } : {}),
  };

  const failedItems = await prisma.globalSyncQueueItem.findMany({
    where: whereClause,
    select: { id: true, batchId: true },
  });

  if (failedItems.length === 0) {
    return { retriedCount: 0 };
  }

  const ids = failedItems.map((i) => i.id);
  await prisma.globalSyncQueueItem.updateMany({
    where: { id: { in: ids } },
    data: {
      status: 'QUEUED',
      resultMessage: 'Đang chờ thử lại trong hàng đợi...',
      finishedAt: null,
    },
  });

  const affectedBatchIds = [...new Set(failedItems.map((i) => i.batchId))];
  for (const bId of affectedBatchIds) {
    await recalculateGlobalBatchCounts(bId);
  }

  // Kích hoạt lại worker
  setImmediate(() => {
    processGlobalSyncQueue().catch(console.error);
  });

  return { retriedCount: failedItems.length };
}

/**
 * Xóa các batch đã hoàn thành
 */
export async function clearCompletedGlobalBatches() {
  const completedBatches = await prisma.globalSyncBatch.findMany({
    where: {
      status: { in: ['COMPLETED', 'CANCELLED', 'FAILED'] },
    },
    select: { id: true },
  });

  if (completedBatches.length === 0) {
    return { deletedCount: 0 };
  }

  const batchIds = completedBatches.map((b) => b.id);
  await prisma.globalSyncBatch.deleteMany({
    where: { id: { in: batchIds } },
  });

  return { deletedCount: batchIds.length };
}
