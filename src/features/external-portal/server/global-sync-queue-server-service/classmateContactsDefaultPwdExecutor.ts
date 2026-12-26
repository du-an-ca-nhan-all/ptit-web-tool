/**
 * Job 7 (SYNC_CLASSMATE_CONTACTS) executor for students using default DOB passwords (`USING_DEFAULT`).
 *
 * Security & correctness guarantees:
 * - Authenticates ephemerally via `probeQldttxDefaultPasswordLogin` (`maSV` + `ddmmyyyy`)
 * - Scans classmate contacts with `persistToken: false` (zero password/token persistence, zero ExternalAccount/User creation)
 * - Auto-syncs `Student.qldttxDefaultPwdStatus` -> `'CHANGED'` when portal rejects credentials (FR-006)
 * - Auto-syncs `Student.qldttxDefaultPwdStatus` -> `'INVALID_DOB'` when DOB is missing/invalid (FR-008)
 * - Refreshes `Student.qldttxDefaultPwdCheckedAt` on valid login (FR-011)
 * - Isolates transient portal/network errors (NEVER marks as `'CHANGED'`) and trips the 5-error circuit breaker (FR-007)
 */

import { prisma } from '@/src/lib/prisma';
import {
  probeQldttxDefaultPasswordLogin,
  QldttxAuthExpiredError,
  type QldttxDefaultPasswordProbeResult,
} from '../qldttxServerService';
import {
  syncClassmateContactsForStudentAccount,
  type ClassmateContactsItemResultData,
} from '../classmateContactsSyncService';
import {
  clearDefaultPasswordBatchFailureCount,
  recordDefaultPasswordPortalOutcome,
} from '../defaultPasswordCheckService';
import { normalizeDobToDefaultPassword } from '../../utils/defaultPasswordNormalizer';

export interface DefaultPwdJob7StudentInput {
  id: number;
  maSV: string;
  ngaySinh: string | null;
}

export interface DefaultPwdJob7ExecutorDeps {
  probeLogin: (params: {
    username: string;
    password: string;
  }) => Promise<QldttxDefaultPasswordProbeResult>;
  scanClassmates: typeof syncClassmateContactsForStudentAccount;
  updateStudentStatus: (params: {
    studentId: number;
    status?: 'USING_DEFAULT' | 'CHANGED' | 'INVALID_DOB';
    checkedAt: Date;
    error: string | null;
  }) => Promise<void>;
  updateQueueItem: (params: {
    itemId: string;
    status: 'SUCCESS' | 'SKIPPED' | 'FAILED';
    resultMessage: string;
    resultData: string;
  }) => Promise<void>;
  cancelRemainingBatchItems: (batchId: string, reason: string) => Promise<void>;
}

const DEFAULT_EXECUTOR_DEPS: DefaultPwdJob7ExecutorDeps = {
  probeLogin: probeQldttxDefaultPasswordLogin,
  scanClassmates: syncClassmateContactsForStudentAccount,
  updateStudentStatus: async ({ studentId, status, checkedAt, error }) => {
    await prisma.student.update({
      where: { id: studentId },
      data: {
        ...(status ? { qldttxDefaultPwdStatus: status } : {}),
        qldttxDefaultPwdCheckedAt: checkedAt,
        qldttxDefaultPwdError: error,
      },
    });
  },
  updateQueueItem: async ({ itemId, status, resultMessage, resultData }) => {
    await prisma.globalSyncQueueItem.update({
      where: { id: itemId },
      data: {
        status,
        resultMessage,
        resultData,
        finishedAt: new Date(),
      },
    });
  },
  cancelRemainingBatchItems: async (batchId, reason) => {
    await prisma.globalSyncQueueItem.updateMany({
      where: { batchId, status: 'QUEUED' },
      data: {
        status: 'CANCELLED',
        resultMessage: reason,
        finishedAt: new Date(),
      },
    });
  },
};

function buildZeroResultData(
  forceRescan: boolean,
  passwordChangedDetected = false
): ClassmateContactsItemResultData {
  return {
    authSource: 'DEFAULT_PASSWORD',
    passwordChangedDetected,
    forceRescan,
    totalSemesters: 0,
    totalCourseGroups: 0,
    scannedGroupsCount: 0,
    skippedGroupsCount: 0,
    emptyGroupsCount: 0,
    failedGroupsCount: 0,
    totalClassmatesSeen: 0,
    createdStudentsCount: 0,
    updatedStudentsCount: 0,
    phonesFilledCount: 0,
    emailsFilledCount: 0,
    groupErrors: [],
  };
}

export async function executeClassmateContactsWithDefaultPassword(params: {
  itemId: string;
  batchId: string;
  normUsername: string;
  forceRescan: boolean;
  student: DefaultPwdJob7StudentInput;
  deps?: Partial<DefaultPwdJob7ExecutorDeps>;
}): Promise<{ outcome: 'SCANNED' | 'PASSWORD_CHANGED' | 'INVALID_DOB' | 'ERROR'; circuitBreakerTripped?: boolean }> {
  const deps: DefaultPwdJob7ExecutorDeps = {
    ...DEFAULT_EXECUTOR_DEPS,
    ...(params.deps || {}),
  };
  const { itemId, batchId, normUsername, forceRescan, student } = params;
  const now = new Date();

  // 1. Validate DOB before any portal call (FR-008)
  const dob = normalizeDobToDefaultPassword(student.ngaySinh);
  if (!dob.valid || !dob.password) {
    const reason = dob.reason || 'Ngày sinh không hợp lệ';
    await deps.updateStudentStatus({
      studentId: student.id,
      status: 'INVALID_DOB',
      checkedAt: now,
      error: reason,
    });
    await deps.updateQueueItem({
      itemId,
      status: 'SKIPPED',
      resultMessage: `[MK mặc định] Bỏ qua: ${reason}`,
      resultData: JSON.stringify(buildZeroResultData(forceRescan, false)),
    });
    return { outcome: 'INVALID_DOB' };
  }

  // 2. Ephemeral login probe on QLDTTX (password never persisted or logged)
  const probe = await deps.probeLogin({
    username: normUsername,
    password: dob.password,
  });

  if (probe.outcome === 'CHANGED') {
    recordDefaultPasswordPortalOutcome(batchId, false);
    await deps.updateStudentStatus({
      studentId: student.id,
      status: 'CHANGED',
      checkedAt: now,
      error: null,
    });
    await deps.updateQueueItem({
      itemId,
      status: 'SKIPPED',
      resultMessage:
        '[MK mặc định] Bỏ qua: Sinh viên đã đổi mật khẩu cổng QLDTTX (đã tự động cập nhật trạng thái).',
      resultData: JSON.stringify(buildZeroResultData(forceRescan, true)),
    });
    return { outcome: 'PASSWORD_CHANGED' };
  }

  if (probe.outcome === 'ERROR') {
    // FR-007: NEVER misclassify portal/network outage as CHANGED
    await deps.updateQueueItem({
      itemId,
      status: 'FAILED',
      resultMessage: `[MK mặc định] ${probe.errorMessage}`,
      resultData: JSON.stringify(buildZeroResultData(forceRescan, false)),
    });

    if (probe.isPortalOutage) {
      const breaker = recordDefaultPasswordPortalOutcome(batchId, true);
      if (breaker.shouldTripCircuitBreaker) {
        await deps.cancelRemainingBatchItems(
          batchId,
          `Tự động dừng sớm đợt quét do cổng QLDTTX gặp lỗi gián đoạn/giới hạn truy cập liên tiếp (${breaker.consecutiveErrors} lần). Vui lòng thử lại sau.`
        );
        clearDefaultPasswordBatchFailureCount(batchId);
        return { outcome: 'ERROR', circuitBreakerTripped: true };
      }
    }

    return { outcome: 'ERROR', circuitBreakerTripped: false };
  }

  // 3. USING_DEFAULT: reset circuit breaker, refresh checkedAt (FR-011), scan classmates with ephemeral token
  recordDefaultPasswordPortalOutcome(batchId, false);
  await deps.updateStudentStatus({
    studentId: student.id,
    status: 'USING_DEFAULT',
    checkedAt: now,
    error: null,
  });

  try {
    const res = await deps.scanClassmates({
      batchId,
      username: normUsername,
      extAccountId: null,
      token: probe.ephemeralToken,
      extUsername: normUsername,
      extPassword: dob.password, // Ephemeral in-memory only for single mid-scan refresh
      forceRescan,
      persistToken: false, // FR-005: NEVER persist token or touch ExternalAccount
      authSource: 'DEFAULT_PASSWORD',
    });

    const extraParts: string[] = [];
    if (res.emptyGroupsCount > 0) extraParts.push(`${res.emptyGroupsCount} rỗng`);
    if (res.failedGroupsCount > 0) extraParts.push(`${res.failedGroupsCount} lỗi`);
    const extraStr = extraParts.length > 0 ? `, ${extraParts.join(', ')}` : '';

    const msg =
      `[MK mặc định] Quét ${res.scannedGroupsCount}/${res.totalCourseGroups} tổ học ` +
      `(bỏ qua ${res.skippedGroupsCount} đã quét${extraStr}) • ` +
      `Tạo mới ${res.createdStudentsCount} SV, bổ sung ${res.phonesFilledCount} SĐT & ${res.emailsFilledCount} Email`;

    await deps.updateQueueItem({
      itemId,
      status: 'SUCCESS',
      resultMessage: msg,
      resultData: JSON.stringify({
        ...res,
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
      }),
    });

    return { outcome: 'SCANNED' };
  } catch (err: any) {
    if (err instanceof QldttxAuthExpiredError) {
      await deps.updateStudentStatus({
        studentId: student.id,
        status: 'CHANGED',
        checkedAt: new Date(),
        error: null,
      });
      await deps.updateQueueItem({
        itemId,
        status: 'SKIPPED',
        resultMessage:
          '[MK mặc định] Bỏ qua: Phiên cổng QLDTTX bị từ chối trong lúc quét (đã tự động cập nhật trạng thái Đã đổi mật khẩu).',
        resultData: JSON.stringify(buildZeroResultData(forceRescan, true)),
      });
      return { outcome: 'PASSWORD_CHANGED' };
    }
    throw err;
  }
}
