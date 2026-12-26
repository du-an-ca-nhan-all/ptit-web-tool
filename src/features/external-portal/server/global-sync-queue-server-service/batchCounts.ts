import { prisma } from '@/src/lib/prisma';
import {
  getGlobalConfig,
  setGlobalConfig,
  GLOBAL_CONFIG_KEYS,
  type GlobalNightlySyncConfigValue,
} from '@/src/lib/globalConfig';
import { clearBatchCourseGroupClaimCache } from '../classmateContactsSyncService';
import { clearDefaultPasswordBatchFailureCount } from '../defaultPasswordCheckService';
import { getNormalizedGlobalSyncConfig, getVietnamDateString } from './config';

async function syncPeriodicJobScheduleOnFinish(params: {
  jobKey: 'classmateContactsJob' | 'defaultPasswordCheckJob';
  status: string;
  failedCount: number;
}) {
  try {
    const rawConfig = await getGlobalConfig<GlobalNightlySyncConfigValue>(
      GLOBAL_CONFIG_KEYS.GLOBAL_NIGHTLY_SYNC
    );
    const config = getNormalizedGlobalSyncConfig(rawConfig);
    const jobCfg = config[params.jobKey];
    if (!jobCfg) return;

    const now = new Date();
    if (params.status === 'COMPLETED') {
      // Đặt lại mốc chu kỳ ngày sau mỗi đợt chạy hoàn tất (kể cả chạy thủ công lẫn chạy tự động - FR-002)
      jobCfg.lastSyncDate = getVietnamDateString(now);
      jobCfg.lastSyncAt = now.toISOString();
      jobCfg.lastStatus = params.failedCount > 0 ? 'PARTIAL' : 'SUCCESS';
    } else if (params.status === 'FAILED') {
      jobCfg.lastStatus = 'FAILED';
    } else {
      return;
    }

    await setGlobalConfig(
      GLOBAL_CONFIG_KEYS.GLOBAL_NIGHTLY_SYNC,
      config,
      'Cấu hình lịch tự động chạy cho từng Job Global (Lịch học, Điểm, LMS, Lịch thi, S-Link, Hồ sơ SV, SĐT & Email TKB, MK mặc định QLDTTX)'
    );
  } catch (err) {
    console.warn(`[recalculateGlobalBatchCounts] Không thể cập nhật mốc chu kỳ ${params.jobKey}:`, err);
  }
}

/**
 * Tính toán lại số lượng và trạng thái của Global Batch
 */
export async function recalculateGlobalBatchCounts(batchId: string) {
  const [
    total,
    queued,
    running,
    success,
    failed,
    cancelled,
    skipped,
  ] = await Promise.all([
    prisma.globalSyncQueueItem.count({ where: { batchId } }),
    prisma.globalSyncQueueItem.count({ where: { batchId, status: 'QUEUED' } }),
    prisma.globalSyncQueueItem.count({ where: { batchId, status: 'RUNNING' } }),
    prisma.globalSyncQueueItem.count({ where: { batchId, status: 'SUCCESS' } }),
    prisma.globalSyncQueueItem.count({ where: { batchId, status: 'FAILED' } }),
    prisma.globalSyncQueueItem.count({ where: { batchId, status: 'CANCELLED' } }),
    prisma.globalSyncQueueItem.count({ where: { batchId, status: 'SKIPPED' } }),
  ]);

  let status = 'PROCESSING';
  if (queued === 0 && running === 0) {
    if (total === 0) {
      status = 'COMPLETED';
    } else if (success === total || success + skipped === total) {
      status = 'COMPLETED';
    } else if (cancelled === total) {
      status = 'CANCELLED';
    } else if (failed === total) {
      status = 'FAILED';
    } else {
      status = 'COMPLETED'; // Hoàn tất có lỗi
    }
  } else if (running === 0 && queued === total) {
    status = 'PENDING';
  }

  const isTerminal = status === 'COMPLETED' || status === 'FAILED' || status === 'CANCELLED';

  const updatedBatch = await prisma.globalSyncBatch.update({
    where: { id: batchId },
    data: {
      totalItems: total,
      pendingCount: queued,
      processingCount: running,
      successCount: success,
      failedCount: failed,
      cancelledCount: cancelled,
      skippedCount: skipped,
      status,
      ...(isTerminal ? { finishedAt: new Date() } : {}),
    },
  });

  if (isTerminal && updatedBatch.jobType === 'SYNC_CLASSMATE_CONTACTS') {
    clearBatchCourseGroupClaimCache(batchId);
    clearDefaultPasswordBatchFailureCount(batchId);
    await syncPeriodicJobScheduleOnFinish({
      jobKey: 'classmateContactsJob',
      status,
      failedCount: failed,
    });
  }

  if (isTerminal && updatedBatch.jobType === 'CHECK_DEFAULT_PASSWORD') {
    clearDefaultPasswordBatchFailureCount(batchId);
    await syncPeriodicJobScheduleOnFinish({
      jobKey: 'defaultPasswordCheckJob',
      status,
      failedCount: failed,
    });
  }

  return updatedBatch;
}
