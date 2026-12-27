import { ExamRecord, ExamSession, LoginUser } from '../../../../types';
import { EnvelopeAssignment, SaveEnvelopeOptions } from '../../../../config/envelopeAssignmentConfig';

export type AssigneeType = 'MONITOR' | 'ASSISTANT';

export interface ClassStudentOption {
  maSV: string;
  name: string;
  className?: string;
  inRoom: boolean;
  isOwnClass: boolean;
}

export interface AssignEnvelopeConfirmResult {
  success: boolean;
  message?: string;
}

export interface AssignEnvelopeModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: ExamSession | null;
  initialClass?: string;
  userClass?: string;
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  currentAssignment?: EnvelopeAssignment;
  onConfirm: (
    sessionId: string,
    targetClass: string,
    options: SaveEnvelopeOptions
  ) => Promise<AssignEnvelopeConfirmResult | void>;
  isLoading?: boolean;
}
