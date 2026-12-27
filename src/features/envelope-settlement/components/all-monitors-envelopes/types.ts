import { ExamRecord, LoginUser, ExamSession } from '../../../../types';
import { getEffectiveResponsibleClass } from '../../../../config/envelopeAssignmentConfig';

export interface AllMonitorsEnvelopesProps {
  sessions?: ExamSession[];
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  currentUser?: LoginUser | null;
  isAdmin?: boolean;
  onOpenSupporters?: () => void;
  onOpenMyClassSupporters?: () => void;
}

export type EnvelopeFilterStatus =
  | 'ALL'
  | 'UNCLAIMED'
  | 'CLAIMED'
  | 'ABSENT_ASSIGNEE'
  | 'MY_EXAM_ROOMS'
  | 'MY_CLASS'
  | 'MY_CLASS_STRICT_LARGEST'
  | 'MY_CLASS_SUGGESTED'
  | 'MY_CLAIMED';

export interface AssigneeRoomWarning {
  isAbsentFromRoom: boolean;
  role: 'ASSISTANT' | 'MONITOR';
  isPostponed: boolean;
  targetId?: string;
  targetName?: string;
  warningText: string;
  detailTooltip: string;
}

export type EnhancedExamSession = ExamSession & {
  responsibleClasses: string[];
  isClaimedManual: boolean;
  isMyExamRoom: boolean;
  assignmentInfo: ReturnType<typeof getEffectiveResponsibleClass>['assignmentInfo'];
  assigneeRoomWarning: AssigneeRoomWarning | null;
};

export interface EnvelopeCounts {
  total: number;
  unclaimed: number;
  claimed: number;
  absentAssignee: number;
  myExamRooms: number;
  myClass: number;
  myClassStrictLargest: number;
  myClassSuggested: number;
  myClaimed: number;
}
