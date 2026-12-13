import type { WaterSupportRole } from '../../utils/waterSupportUtils';

export interface WaterSupportProfile {
  maSV: string;
  hoTen: string;
  maLop: string;
  soDienThoai: string | null;
}

export interface WaterSupportRoomStudent {
  maSV: string;
  hoTen: string;
  maLop: string;
  soDienThoai: string | null;
  isPostponed: boolean;
}

export interface WaterSupportDutyItem {
  sessionId: string;
  room: string;
  date: string;
  time: string;
  subjectCode: string;
  subject: string;
  examFormat: string;
  durationMinutes: string;
  batchCode: string | null;
  assignedClass: string;
  supportRole: WaterSupportRole;
  assistantStudentId: string | null;
  assistantStudentName: string | null;
  claimedByUsername: string;
  claimedByName: string;
  claimedByPhone: string | null;
  note: string | null;
  claimedAt: string | null;
  totalStudents: number;
  classCounts: { className: string; count: number }[];
  isUserInRoom: boolean;
  roomStudents: WaterSupportRoomStudent[];
  roomPrice: number;
  defaultRoomPrice: number;
  isCustomPrice: boolean;
}

export type DutyFilterMode = 'ALL' | 'UPCOMING' | 'PAST';
