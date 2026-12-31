/**
 * Job 7 (SYNC_CLASSMATE_CONTACTS) executor for students using default DOB passwords (`USING_DEFAULT`).
 *
 * Security & correctness guarantees:
 * - Authenticates ephemerally via `probeQldttxDefaultPasswordLogin` (`maSV` + `ddmmyyyy`)
 * - Reuses the same ephemeral session to:
 *   (A) scan classmate contacts (`persistToken: false`),
 *   (B) sync full QLDTTX grades (`StudentGradeRecord`) directly by `maSV`, and
 *   (C) sync full Hồ Sơ SV QLHT (`Student` 8 fields + hoTen/maLop) with Job 6 merge semantics
 *   (zero password/token persistence, zero ExternalAccount/User creation)
 * - Isolates transient errors across all 3 steps (marks SUCCESS if ≥1 step succeeds; FAILED only if all 3 fail)
 * - Auto-syncs `Student.qldttxDefaultPwdStatus` -> `'CHANGED'` when portal confirms credential rejection
 * - Auto-syncs `Student.qldttxDefaultPwdStatus` -> `'INVALID_DOB'` when DOB is missing/invalid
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
  type Job7ProfileSyncStatus,
} from '../classmateContactsSyncService';
import {
  syncStudentGradesWithEphemeralSession,
  type EphemeralQldttxGradeSyncResult,
} from '../studentGradesServerService';
import {
  syncStudentProfileWithEphemeralSession,
  type EphemeralQldttxProfileSyncResult,
} from '../studentProfileSyncService';
import {
  clearDefaultPasswordBatchFailureCount,
  recordDefaultPasswordPortalOutcome,
} from '../defaultPasswordCheckService';
import { normalizeDobToDefaultPassword } from '../../utils/defaultPasswordNormalizer';
import {
  buildContactScanMessagePart,
  formatGradeSyncMessagePart,
  formatProfileSyncMessagePart,
  sanitizeJob7ErrorMessage,
} from './classmateContactsMessageHelpers';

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
  syncProfile: (params: {
    username: string;
    token: string;
    password?: string;
  }) => Promise<EphemeralQldttxProfileSyncResult>;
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
  syncProfile: syncStudentProfileWithEphemeralSession,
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
  gradeSyncStatus: Job7GradeSyncStatus = 'NOT_APPLICABLE',
  profileSyncStatus: Job7ProfileSyncStatus = 'NOT_APPLICABLE'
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
    profileSyncStatus,
  };
}

function hasCollectedContactsData(scanRes: ClassmateContactsItemResultData | null): boolean {
  return (
    scanRes !== null &&
    (scanRes.scannedGroupsCount > 0 ||
      scanRes.createdStudentsCount > 0 ||
      scanRes.phonesFilledCount > 0 ||
      scanRes.emailsFilledCount > 0)
  );
}

export async function executeClassmateContactsWithDefaultPassword(params: {
  itemId: string;
  batchId: string;
  normUsername: string;
  forceRescan: boolean;
  student: DefaultPwdJob7StudentInput;
  deps?: Partial<DefaultPwdJob7ExecutorDeps>;
}): Promise<{
  outcome: 'SCANNED' | 'PASSWORD_CHANGED' | 'INVALID_DOB' | 'ERROR';
  circuitBreakerTripped?: boolean;
}> {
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
      resultData: JSON.stringify(
        buildZeroResultData(forceRescan, false, 'NOT_APPLICABLE', 'NOT_APPLICABLE')
      ),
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
      resultData: JSON.stringify(
        buildZeroResultData(forceRescan, true, 'SKIPPED_AUTH_CHANGED', 'SKIPPED_AUTH_CHANGED')
      ),
    });
    return { outcome: 'PASSWORD_CHANGED' };
  }

  if (probe.outcome === 'ERROR') {
    // NEVER misclassify portal/network outage as CHANGED
    await deps.updateQueueItem({
      itemId,
      status: 'FAILED',
      resultMessage: `[MK mặc định] ${probe.errorMessage}`,
      resultData: JSON.stringify(
        buildZeroResultData(forceRescan, false, 'NOT_APPLICABLE', 'NOT_APPLICABLE')
      ),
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

  // 3. USING_DEFAULT: reset circuit breaker, refresh checkedAt, run Steps A + B + C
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
  } catch (err: unknown) {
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
        resultData: JSON.stringify(
          buildZeroResultData(forceRescan, true, 'SKIPPED_AUTH_CHANGED', 'SKIPPED_AUTH_CHANGED')
        ),
      });
      return { outcome: 'PASSWORD_CHANGED' };
    }
    tkbScanError = sanitizeJob7ErrorMessage(err, dob.password, 'Lỗi không xác định khi quét TKB');
  }

  // 3b. Step B: Sync QLDTTX grades using the same ephemeral token
  let gradeRes: EphemeralQldttxGradeSyncResult;
  try {
    gradeRes = await deps.syncGrades({
      username: normUsername,
      token: activeEphemeralToken,
      password: dob.password,
    });
  } catch (err: unknown) {
    if (err instanceof QldttxAuthExpiredError) {
      gradeRes = {
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLDTTX bị từ chối khi đồng bộ điểm.',
      };
    } else {
      gradeRes = {
        status: 'ERROR',
        errorMessage: sanitizeJob7ErrorMessage(
          err,
          dob.password,
          'Lỗi không xác định khi đồng bộ điểm QLDTTX'
        ),
      };
    }
  }

  const baseData: ClassmateContactsItemResultData =
    scanRes || buildZeroResultData(forceRescan, false, 'NOT_APPLICABLE', 'NOT_APPLICABLE');

  if (gradeRes.status === 'AUTH_REJECTED') {
    await deps.updateStudentStatus({
      studentId: student.id,
      status: 'CHANGED',
      checkedAt: new Date(),
      error: null,
    });

    if (hasCollectedContactsData(scanRes) && scanRes) {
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
          profileSyncStatus: 'SKIPPED_AUTH_CHANGED' as Job7ProfileSyncStatus,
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
        profileSyncStatus: 'SKIPPED_AUTH_CHANGED' as Job7ProfileSyncStatus,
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

  // 3c. Step C: Sync full Hồ Sơ SV QLHT using the same ephemeral session (always runs on valid login,
  // even if 0 new course groups were scanned or Steps A/B had transient non-auth errors)
  let profileRes: EphemeralQldttxProfileSyncResult;
  try {
    profileRes = await deps.syncProfile({
      username: normUsername,
      token: activeEphemeralToken,
      password: dob.password,
    });
  } catch (err: unknown) {
    if (err instanceof QldttxAuthExpiredError) {
      profileRes = {
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLHT bị từ chối khi đồng bộ hồ sơ sinh viên.',
      };
    } else {
      profileRes = {
        status: 'ERROR',
        errorMessage: sanitizeJob7ErrorMessage(
          err,
          dob.password,
          'Lỗi không xác định khi đồng bộ hồ sơ QLHT'
        ),
      };
    }
  }

  const profileMsgPart = formatProfileSyncMessagePart(profileRes);

  if (profileRes.status === 'AUTH_REJECTED') {
    await deps.updateStudentStatus({
      studentId: student.id,
      status: 'CHANGED',
      checkedAt: new Date(),
      error: null,
    });

    const hasPriorSuccess = hasCollectedContactsData(scanRes) || gradeRes.status === 'SYNCED';
    if (hasPriorSuccess) {
      const tkbMsgPart = scanRes
        ? buildContactScanMessagePart(scanRes)
        : `Lỗi quét TKB (${tkbScanError})`;
      await deps.updateQueueItem({
        itemId,
        status: 'SUCCESS',
        resultMessage: `[MK mặc định] ${tkbMsgPart} • ${gradeMsgPart} • ${profileMsgPart}`,
        resultData: JSON.stringify({
          ...baseData,
          ...gradePayloadFields,
          authSource: 'DEFAULT_PASSWORD',
          passwordChangedDetected: true,
          profileSyncStatus: 'SKIPPED_AUTH_CHANGED' as Job7ProfileSyncStatus,
          ...(tkbScanError ? { tkbScanError } : {}),
        }),
      });
      return { outcome: 'PASSWORD_CHANGED' };
    }

    await deps.updateQueueItem({
      itemId,
      status: 'SKIPPED',
      resultMessage:
        '[MK mặc định] Bỏ qua: Phiên cổng QLHT bị từ chối khi đồng bộ Hồ sơ SV (đã tự động cập nhật trạng thái Đã đổi mật khẩu).',
      resultData: JSON.stringify({
        ...baseData,
        ...gradePayloadFields,
        authSource: 'DEFAULT_PASSWORD',
        passwordChangedDetected: true,
        profileSyncStatus: 'SKIPPED_AUTH_CHANGED' as Job7ProfileSyncStatus,
        ...(tkbScanError ? { tkbScanError } : {}),
      }),
    });
    return { outcome: 'PASSWORD_CHANGED' };
  }

  const profilePayloadFields: Partial<ClassmateContactsItemResultData> =
    profileRes.status === 'SYNCED'
      ? {
          profileSyncStatus: 'SYNCED',
          profileSyncFieldsCount: profileRes.filledFieldsCount,
          profileSyncFields: profileRes.filledFields,
          profileSyncError: null,
        }
      : {
          profileSyncStatus: 'FAILED',
          profileSyncError: profileRes.errorMessage,
        };

  // All 3 steps failed transiently -> mark queue item FAILED (NEVER mark CHANGED)
  const hasAnySuccess =
    scanRes !== null || gradeRes.status === 'SYNCED' || profileRes.status === 'SYNCED';

  if (!hasAnySuccess) {
    await deps.updateQueueItem({
      itemId,
      status: 'FAILED',
      resultMessage: `[MK mặc định] Lỗi quét TKB (${tkbScanError}) • ${gradeMsgPart} • ${profileMsgPart}`,
      resultData: JSON.stringify({
        ...baseData,
        ...gradePayloadFields,
        ...profilePayloadFields,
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
    resultMessage: `[MK mặc định] ${tkbMsgPart} • ${gradeMsgPart} • ${profileMsgPart}`,
    resultData: JSON.stringify({
      ...baseData,
      ...gradePayloadFields,
      ...profilePayloadFields,
      authSource: 'DEFAULT_PASSWORD',
      passwordChangedDetected: false,
      ...(tkbScanError ? { tkbScanError } : {}),
    }),
  });

  return { outcome: 'SCANNED' };
}
