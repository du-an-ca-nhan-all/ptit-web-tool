import { ExamBatchItem, LoginUser } from '../../types/exam.types';
import type {
  ExamBatchReimportApplySummary,
  ExamBatchReimportPreview,
  ExamImportMode,
  ExamOperationalRoomWarning,
} from '../../server/exam-batch-reimport/types';

export interface ExamBatchManagementProps {
  currentUser: LoginUser;
  initialBatches?: ExamBatchItem[];
  initialActiveBatch?: ExamBatchItem | null;
  onBatchChanged?: (activeBatch: ExamBatchItem) => void;
}

export interface BatchToast {
  text: string;
  type: 'success' | 'error';
}

export interface BatchFormData {
  code: string;
  name: string;
  description: string;
  isActive: boolean;
}

export type ImportMode = ExamImportMode;

export type PreviewDiffTab = 'updates' | 'inserts' | 'unchanged' | 'warnings';

export type { ExamBatchReimportPreview, ExamBatchReimportApplySummary, ExamOperationalRoomWarning };

export const EMPTY_BATCH_FORM_DATA: BatchFormData = {
  code: '',
  name: '',
  description: '',
  isActive: true,
};
