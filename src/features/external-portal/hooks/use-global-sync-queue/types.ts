import { GlobalJobType } from '../../types/globalSyncQueue.types';

export interface GlobalSyncBatchItem {
  id: string;
  jobType: string;
  title: string;
  triggeredBy: string;
  scheduledTime?: string;
  forceRescan?: boolean;
  totalItems: number;
  pendingCount: number;
  processingCount: number;
  successCount: number;
  failedCount: number;
  cancelledCount: number;
  skippedCount: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'PAUSED' | 'FAILED' | string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GlobalSyncJobItem {
  id: string;
  batchId: string;
  username: string;
  studentName?: string | null;
  jobType: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'SKIPPED' | string;
  attempts: number;
  maxAttempts: number;
  resultMessage?: string | null;
  resultData?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GlobalSyncStats {
  QUEUED: number;
  RUNNING: number;
  SUCCESS: number;
  FAILED: number;
  CANCELLED: number;
  SKIPPED: number;
}

export interface ClassmateContactsBatchSummary {
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
  createdLecturersCount?: number;
  updatedLecturersCount?: number;
  linkedAccountsProcessed?: number;
  defaultPwdAccountsProcessed?: number;
  passwordChangedDetectedCount?: number;
  gradesSyncedCount?: number;
  gradesFailedCount?: number;
  profilesSyncedCount?: number;
  profilesFailedCount?: number;
}

export interface DefaultPasswordBatchSummary {
  usingDefaultCount: number;
  changedCount: number;
  profileEnrichedCount: number;
  invalidDobCount: number;
  errorCount: number;
  skippedCount: number;
}

export interface DefaultPasswordGlobalStats {
  checkedCount: number;
  usingDefaultCount: number;
  changedCount: number;
  invalidDobCount: number;
  errorCount: number;
}

export interface EnqueueGlobalSyncJobOptions {
  jobType: GlobalJobType;
  title?: string;
  targetUsernames?: string[];
  forceRescan?: boolean;
}
