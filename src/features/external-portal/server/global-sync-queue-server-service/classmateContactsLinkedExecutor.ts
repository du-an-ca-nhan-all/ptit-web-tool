/**
 * Job 7 (SYNC_CLASSMATE_CONTACTS) executor for students with linked QLDTTX accounts (`LINKED_QLDTTX`).
 *
 * Guarantees:
 * - Reuses the active authenticated QLDTTX session (propagating tokens refreshed during TKB scan)
 *   to BOTH scan classmate contacts AND sync full Hồ Sơ SV QLHT (identical 8-field Job 6 logic)
 * - Runs QLHT profile sync even when 0 new course groups exist to scan
 * - Isolates transient TKB scan errors and transient profile sync errors:
 *   - Marks queue item SUCCESS with partial error details whenever at least one step succeeds
 *   - Marks queue item FAILED only when both steps fail (or TKB scan hits unrecoverable auth expiry)
 */

import { prisma } from '@/src/lib/prisma';
import { QldttxAuthExpiredError } from '../qldttxServerService';
import {
  syncClassmateContactsForStudentAccount,
  type ClassmateContactsItemResultData,
  type Job7ProfileSyncStatus,
} from '../classmateContactsSyncService';
import {
  collectFilledProfileFields,
  syncStudentProfileFromQLDTTX,
  type EphemeralQldttxProfileSyncResult,
  type SyncStudentProfileResult,
} from '../studentProfileSyncService';
import {
  buildContactScanMessagePart,
  formatProfileSyncMessagePart,
  sanitizeJob7ErrorMessage,
} from './classmateContactsMessageHelpers';

export interface LinkedJob7ExtAccountInput {
  id?: number;
  token: string | null;
  extUsername: string;
  extPassword: string | null;
}

export interface LinkedJob7ExecutorDeps {
  scanClassmates: typeof syncClassmateContactsForStudentAccount;
  syncProfile: (params: {
    username: string;
    token?: string | null;
    extUsername?: string;
    extPassword?: string;
  }) => Promise<SyncStudentProfileResult>;
  updateQueueItem: (params: {
    itemId: string;
    status: 'SUCCESS' | 'FAILED';
    resultMessage: string;
    resultData: string;
  }) => Promise<void>;
}

const DEFAULT_LINKED_EXECUTOR_DEPS: LinkedJob7ExecutorDeps = {
  scanClassmates: syncClassmateContactsForStudentAccount,
  syncProfile: syncStudentProfileFromQLDTTX,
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
};

function buildZeroLinkedResultData(
  forceRescan: boolean,
  profileSyncStatus: Job7ProfileSyncStatus = 'NOT_APPLICABLE'
): ClassmateContactsItemResultData {
  return {
    authSource: 'LINKED_QLDTTX',
    passwordChangedDetected: false,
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
    profileSyncStatus,
  };
}

export async function executeClassmateContactsSync(params: {
  itemId: string;
  batchId: string;
  normUsername: string;
  forceRescan: boolean;
  extAcc: LinkedJob7ExtAccountInput;
  deps?: Partial<LinkedJob7ExecutorDeps>;
}): Promise<{ outcome: 'SCANNED' | 'ERROR' }> {
  const deps: LinkedJob7ExecutorDeps = {
    ...DEFAULT_LINKED_EXECUTOR_DEPS,
    ...(params.deps || {}),
  };
  const { itemId, batchId, normUsername, forceRescan, extAcc } = params;
  const secretPassword = extAcc.extPassword || undefined;

  let activeToken: string | null = extAcc.token;
  let scanRes: ClassmateContactsItemResultData | null = null;
  let tkbScanError: string | null = null;

  // Step A: Scan classmate contacts from TKB (tracks refreshed token for Step B)
  try {
    scanRes = await deps.scanClassmates({
      batchId,
      username: normUsername,
      extAccountId: extAcc.id ?? null,
      token: activeToken,
      extUsername: extAcc.extUsername,
      extPassword: secretPassword,
      forceRescan,
      persistToken: true,
      authSource: 'LINKED_QLDTTX',
      onEphemeralTokenRefreshed: (freshToken) => {
        activeToken = freshToken;
      },
    });
  } catch (err: unknown) {
    const safeErr = sanitizeJob7ErrorMessage(
      err,
      secretPassword,
      'Lỗi không xác định khi quét SĐT & Email từ TKB'
    );
    if (err instanceof QldttxAuthExpiredError) {
      await deps.updateQueueItem({
        itemId,
        status: 'FAILED',
        resultMessage: `[TK liên kết] Lỗi xác thực cổng QLDTTX: ${safeErr}`,
        resultData: JSON.stringify({
          ...buildZeroLinkedResultData(forceRescan, 'NOT_APPLICABLE'),
          tkbScanError: safeErr,
        }),
      });
      return { outcome: 'ERROR' };
    }
    tkbScanError = safeErr;
  }

  // Step B: Sync full Hồ Sơ SV QLHT reusing activeToken (persists newToken to ExternalAccount if refreshed)
  let profileRes: EphemeralQldttxProfileSyncResult;
  try {
    const syncOutcome = await deps.syncProfile({
      username: normUsername,
      token: activeToken,
      extUsername: extAcc.extUsername,
      extPassword: secretPassword,
    });

    if (syncOutcome.synced && syncOutcome.student) {
      const filledFields = collectFilledProfileFields(syncOutcome.student);
      profileRes = {
        status: 'SYNCED',
        filledFieldsCount: filledFields.length,
        filledFields,
        student: syncOutcome.student,
      };
    } else {
      profileRes = {
        status: 'ERROR',
        errorMessage: sanitizeJob7ErrorMessage(
          syncOutcome.reason,
          secretPassword,
          'Không thể đồng bộ hồ sơ sinh viên từ QLHT'
        ),
      };
    }
  } catch (err: unknown) {
    profileRes = {
      status: 'ERROR',
      errorMessage: sanitizeJob7ErrorMessage(
        err,
        secretPassword,
        'Không thể đồng bộ hồ sơ sinh viên từ QLHT'
      ),
    };
  }

  const baseData: ClassmateContactsItemResultData =
    scanRes || buildZeroLinkedResultData(forceRescan, 'NOT_APPLICABLE');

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

  const profileMsgPart = formatProfileSyncMessagePart(profileRes);

  // Both TKB scan and QLHT profile sync failed -> mark FAILED
  if (!scanRes && profileRes.status !== 'SYNCED') {
    await deps.updateQueueItem({
      itemId,
      status: 'FAILED',
      resultMessage: `[TK liên kết] Lỗi quét TKB (${tkbScanError}) • ${profileMsgPart}`,
      resultData: JSON.stringify({
        ...baseData,
        ...profilePayloadFields,
        authSource: 'LINKED_QLDTTX',
        passwordChangedDetected: false,
        tkbScanError,
      }),
    });
    return { outcome: 'ERROR' };
  }

  const tkbMsgPart = scanRes
    ? buildContactScanMessagePart(scanRes)
    : `Lỗi quét TKB (${tkbScanError})`;

  await deps.updateQueueItem({
    itemId,
    status: 'SUCCESS',
    resultMessage: `[TK liên kết] ${tkbMsgPart} • ${profileMsgPart}`,
    resultData: JSON.stringify({
      ...baseData,
      ...profilePayloadFields,
      authSource: 'LINKED_QLDTTX',
      passwordChangedDetected: false,
      ...(tkbScanError ? { tkbScanError } : {}),
    }),
  });

  return { outcome: 'SCANNED' };
}
