import { ExamBatchItem, ExamRecord, ExamSession, LoginUser } from '../../../../types';
import { AssigneeRoomWarning } from '../all-monitors-envelopes/types';

export type SupporterRole = 'ASSISTANT' | 'MONITOR';

export type SupporterRoleFilter = 'ALL' | 'ASSISTANT' | 'MONITOR';

export type SupporterSortKey = 'AMOUNT_DESC' | 'ROOMS_DESC' | 'NAME_ASC';

export interface WaterSupportersSummaryProps {
  sessions?: ExamSession[];
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  currentUser?: LoginUser | null;
  activeBatch?: ExamBatchItem | null;
  onBack?: () => void;
}

export interface MyClassWaterSummaryProps {
  sessions?: ExamSession[];
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  currentUser?: LoginUser | null;
  activeBatch?: ExamBatchItem | null;
  onBack?: () => void;
}

export interface SupporterRoomDetail {
  sessionId: string;
  session: ExamSession;
  room: string;
  date: string;
  time: string;
  subject: string;
  subjectCode: string;
  examFormat: string;
  assignedClass: string;
  role: SupporterRole;
  roomPrice: number;
  defaultRoomPrice: number;
  isCustomPrice: boolean;
  note?: string;
  roomWarning: AssigneeRoomWarning | null;
}

export interface WaterSupporterItem {
  key: string;
  studentId: string;
  fullName: string;
  className: string;
  phoneNumber?: string | null;
  roles: SupporterRole[];
  assignedClasses: string[];
  totalRooms: number;
  monitorRoomsCount: number;
  assistantRoomsCount: number;
  absentRoomsCount: number;
  totalAmount: number;
  rooms: SupporterRoomDetail[];
}

export interface SupportersAggregateStats {
  totalSupporters: number;
  totalClaimedRooms: number;
  totalAmount: number;
  totalAssistantSupporters: number;
  totalMonitorSupporters: number;
  totalAbsentRooms: number;
}

export interface ClassWaterCostBreakdown {
  totalClaimedRooms: number;
  totalClaimedAmount: number;
  monitorRoomsCount: number;
  monitorTotalAmount: number;
  monitorSupportersCount: number;
  assistantRoomsCount: number;
  assistantTotalAmount: number;
  assistantSupportersCount: number;
  unclaimedSuggestedRoomsCount: number;
  unclaimedSuggestedAmount: number;
  totalAbsentRooms: number;
}

export interface EnvelopeDenominationBucket {
  denomination: number;
  count: number;
  totalAmount: number;
}

export interface EnvelopeBreakdownSummary {
  totalEnvelopes: number;
  totalAmount: number;
  buckets: EnvelopeDenominationBucket[];
}
