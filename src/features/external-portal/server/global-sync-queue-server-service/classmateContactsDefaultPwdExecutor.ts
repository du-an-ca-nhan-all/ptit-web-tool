/**
 * Job 7 (SYNC_CLASSMATE_CONTACTS) executor for students using default DOB passwords (`USING_DEFAULT`).
 *
 * Security & correctness guarantees:
 * - Authenticates ephemerally via `probeQldttxDefaultPasswordLogin` (`maSV` + `ddmmyyyy`)
 * - Reuses the same ephemeral session to BOTH scan classmate contacts (`persistToken: false`)
 *   AND sync full QLDTTX grades (`StudentGradeRecord`) directly by `maSV` (zero password/token
 *   persistence, zero ExternalAccount/User creation)
 * - Isolates transient TKB scan errors and transient grade sync errors so neither discards the other
 * - Auto-syncs `Student.qldttxDefaultPwdStatus` -> `'CHANGED'` when portal rejects credentials
 * - Auto-syncs `Student.qldttxDefaultPwdStatus` -> `'INVALID_DOB'` when DOB is missing/invalid
 * - Refreshes `Student.qldttxDefaultPwdCheckedAt` on valid login
 * - Isolates transient portal/network errors (NEVER marks as `'CHANGED'`) and trips the 5-error circuit breaker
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
  type Job7GradeSyncStatus,
} from '../classmateContactsSyncService';
import {
  syncStudentGradesWithEphemeralSession,
  type EphemeralQldttxGradeSyncResult,
} from '../studentGradesServerService';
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
  syncGrades: (params: {
    username: string;
    token: string;
    password?: string;
  }) => Promise<EphemeralQldttxGradeSyncResult>;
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
  syncGrades: syncStudentGradesWithEphemeralSession,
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
  passwordChangedDetected = false,
  gradeSyncStatus: Job7GradeSyncStatus = 'NOT_APPLICABLE'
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
    gradeSyncStatus,
  };
}

function formatGradeSyncMessagePart(gradeRes: EphemeralQldttxGradeSyncResult): string {
  if (gradeRes.status === 'SYNCED') {
    if (gradeRes.gpa4 !== null || gradeRes.gpa10 !== null) {
      const gpa4Str = gradeRes.gpa4 !== null ? gradeRes.gpa4.toFixed(2) : 'N/A';
      const gpa10Str = gradeRes.gpa10 !== null ? gradeRes.gpa10.toFixed(2) : 'N/A';
      return `Điểm QLDTTX: GPA4 ${gpa4Str} / GPA10 ${gpa10Str} (${gradeRes.totalPassedCredits} TC đạt)`;
    }
    return `Điểm QLDTTX: Đã đồng bộ (${gradeRes.totalSubjects} môn, chưa có GPA)`;
  }

  if (gradeRes.status === 'AUTH_REJECTED') {
    return 'Điểm QLDTTX: Bị từ chối xác thực (đã cập nhật Đã đổi MK)';
  }

  return `Điểm QLDTTX: Lỗi đồng bộ (${gradeRes.errorMessage})`;
}

function buildContactScanMessagePart(res: ClassmateContactsItemResultData): string {
  const extraParts: string[] = [];
  if (res.emptyGroupsCount > 0) extraParts.push(`${res.emptyGroupsCount} rỗng`);
  if (res.failedGroupsCount > 0) extraParts.push(`${res.failedGroupsCount} lỗi`);
  const extraStr = extraParts.length > 0 ? `, ${extraParts.join(', ')}` : '';

  return (
    `Quét ${res.scannedGroupsCount}/${res.totalCourseGroups} tổ học ` +
    `(bỏ qua ${res.skippedGroupsCount} đã quét${extraStr}) • ` +
    `Tạo mới ${res.createdStudentsCount} SV, bổ sung ${res.phonesFilledCount} SĐT & ${res.emailsFilledCount} Email`
  );
}

function sanitizeTransientError(err: unknown, secretPassword?: string): string {
  let msg = err instanceof Error && err.message ? err.message : 'Lỗi không xác định khi quét TKB';
  if (secretPassword) {
    msg = msg.split(secretPassword).join('***');
  }
  msg = msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***');
  return msg.length > 180 ? `${msg.slice(0, 177)}...` : msg;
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

  // 1. Validate DOB before any portal call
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
      resultData: JSON.stringify(buildZeroResultData(forceRescan, false, 'NOT_APPLICABLE')),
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
      resultData: JSON.stringify(buildZeroResultData(forceRescan, true, 'SKIPPED_AUTH_CHANGED')),
    });
    return { outcome: 'PASSWORD_CHANGED' };
  }

  if (probe.outcome === 'ERROR') {
    // NEVER misclassify portal/network outage as CHANGED
    await deps.updateQueueItem({
      itemId,
      status: 'FAILED',
      resultMessage: `[MK mặc định] ${probe.errorMessage}`,
      resultData: JSON.stringify(buildZeroResultData(forceRescan, false, 'NOT_APPLICABLE')),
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

  // 3. USING_DEFAULT: reset circuit breaker, refresh checkedAt, run TKB scan + QLDTTX grades sync
  // using the exact same ephemeral session.
  recordDefaultPasswordPortalOutcome(batchId, false);
  await deps.updateStudentStatus({
    studentId: student.id,
    status: 'USING_DEFAULT',
    checkedAt: now,
    error: null,
  });

  // 3a. Step A: Scan classmate contacts from TKB
  let activeEphemeralToken = probe.ephemeralToken;
  let scanRes: ClassmateContactsItemResultData | null = null;
  let tkbScanError: string | null = null;

  try {
    scanRes = await deps.scanClassmates({
      batchId,
      username: normUsername,
      extAccountId: null,
      token: activeEphemeralToken,
      extUsername: normUsername,
      extPassword: dob.password, // Ephemeral in-memory only for single mid-scan refresh
      forceRescan,
      persistToken: false, // NEVER persist token or touch ExternalAccount
      authSource: 'DEFAULT_PASSWORD',
      onEphemeralTokenRefreshed: (freshToken) => {
        activeEphemeralToken = freshToken;
      },
    });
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
        resultData: JSON.stringify(buildZeroResultData(forceRescan, true, 'SKIPPED_AUTH_CHANGED')),
      });
      return { outcome: 'PASSWORD_CHANGED' };
    }
    tkbScanError = sanitizeTransientError(err, dob.password);
  }

  // 3b. Step B: Sync QLDTTX grades using the same ephemeral token (always runs on valid login,
  // even if 0 new course groups were scanned or TKB scan had a transient non-auth error)
  let gradeRes: EphemeralQldttxGradeSyncResult;
  try {
    gradeRes = await deps.syncGrades({
      username: normUsername,
      token: activeEphemeralToken,
      password: dob.password,
    });
  } catch (err: any) {
    if (err instanceof QldttxAuthExpiredError) {
      gradeRes = {
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLDTTX bị từ chối khi đồng bộ điểm.',
      };
    } else {
      gradeRes = {
        status: 'ERROR',
        errorMessage: sanitizeTransientError(err, dob.password),
      };
    }
  }

  const baseData: ClassmateContactsItemResultData =
    scanRes || buildZeroResultData(forceRescan, false, 'NOT_APPLICABLE');

  if (gradeRes.status === 'AUTH_REJECTED') {
    await deps.updateStudentStatus({
      studentId: student.id,
      status: 'CHANGED',
      checkedAt: new Date(),
      error: null,
    });

    const hasScannedContacts =
      scanRes !== null &&
      (scanRes.scannedGroupsCount > 0 ||
        scanRes.createdStudentsCount > 0 ||
        scanRes.phonesFilledCount > 0 ||
        scanRes.emailsFilledCount > 0);

    if (hasScannedContacts && scanRes) {
      const msg = `[MK mặc định] ${buildContactScanMessagePart(scanRes)} • ${formatGradeSyncMessagePart(gradeRes)}`;
      await deps.updateQueueItem({
        itemId,
        status: 'SUCCESS',
        resultMessage: msg,
        resultData: JSON.stringify({
          ...scanRes,
          authSource: 'DEFAULT_PASSWORD',
          passwordChangedDetected: true,
          gradeSyncStatus: 'SKIPPED_AUTH_CHANGED' as Job7GradeSyncStatus,
        }),
      });
      return { outcome: 'PASSWORD_CHANGED' };
    }

    await deps.updateQueueItem({
      itemId,
      status: 'SKIPPED',
      resultMessage:
        '[MK mặc định] Bỏ qua: Phiên cổng QLDTTX bị từ chối khi đồng bộ Điểm QLDTTX (đã tự động cập nhật trạng thái Đã đổi mật khẩu).',
      resultData: JSON.stringify({
        ...baseData,
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: true,
        gradeSyncStatus: 'SKIPPED_AUTH_CHANGED' as Job7GradeSyncStatus,
        ...(tkbScanError ? { tkbScanError } : {}),
      }),
    });
    return { outcome: 'PASSWORD_CHANGED' };
  }

  const gradePayloadFields: Partial<ClassmateContactsItemResultData> =
    gradeRes.status === 'SYNCED'
      ? {
          gradeSyncStatus: 'SYNCED',
          gradeSyncGpa10: gradeRes.gpa10,
          gradeSyncGpa4: gradeRes.gpa4,
          gradeSyncPassedCredits: gradeRes.totalPassedCredits,
          gradeSyncTotalSubjects: gradeRes.totalSubjects,
          gradeSyncError: null,
        }
      : {
          gradeSyncStatus: 'FAILED',
          gradeSyncError: gradeRes.errorMessage,
        };

  const gradeMsgPart = formatGradeSyncMessagePart(gradeRes);

  // Both TKB scan and grade sync failed transiently -> mark queue item FAILED (NEVER mark CHANGED)
  if (!scanRes && gradeRes.status === 'ERROR') {
    await deps.updateQueueItem({
      itemId,
      status: 'FAILED',
      resultMessage: `[MK mặc định] Lỗi quét TKB (${tkbScanError}) • ${gradeMsgPart}`,
      resultData: JSON.stringify({
        ...baseData,
        ...gradePayloadFields,
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: false,
        tkbScanError,
      }),
    });
    return { outcome: 'ERROR', circuitBreakerTripped: false };
  }

  const tkbMsgPart = scanRes
    ? buildContactScanMessagePart(scanRes)
    : `Lỗi quét TKB (${tkbScanError})`;

  await deps.updateQueueItem({
    itemId,
    status: 'SUCCESS',
    resultMessage: `[MK mặc định] ${tkbMsgPart} • ${gradeMsgPart}`,
    resultData: JSON.stringify({
      ...baseData,
      ...gradePayloadFields,
      authSource: 'DEFAULT_PASSWORD',
      passwordChangedDetected: false,
      ...(tkbScanError ? { tkbScanError } : {}),
    }),
  });

  return { outcome: 'SCANNED' };
}
