import { ExamRecord, ExamSession, LoginUser, isUserAdmin, isUserMonitor } from '../../../../types';
import { EnvelopeAssignment } from '../../../../config/envelopeAssignmentConfig';
import { isActiveClassMember } from '../../../../utils/dataModel';
import { AssigneeRoomWarning } from './types';

function normalizeCode(value?: string | null): string {
  return (value || '').trim().toUpperCase();
}

function normalizeName(value?: string | null): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getRecordFullName(record: ExamRecord): string {
  const hoLot = String(record.HoLotSV || record.HoDem || '').trim();
  const ten = String(record.TenSV || record.Ten || '').trim();
  const combined = `${hoLot} ${ten}`.trim();
  if (combined) return combined;

  const fallback = String(record.HoTen || record.hoTen || '').trim();
  return fallback || record.MaSV || '';
}

function getActiveRoomRecords(session: ExamSession, allRecords?: ExamRecord[]): ExamRecord[] {
  if (session.records && session.records.length > 0) {
    return session.records.filter(isActiveClassMember);
  }

  if (allRecords && allRecords.length > 0) {
    return allRecords.filter(
      (r) =>
        isActiveClassMember(r) &&
        r.MAPTHI === session.room &&
        r.NgayThi === session.date &&
        r.GioThi === session.time &&
        r.TenMH === session.subject
    );
  }

  return [];
}

function findMatchingRecordsInRoom(
  roomRecords: ExamRecord[],
  targetId: string,
  targetName: string
): ExamRecord[] {
  if (targetId) {
    return roomRecords.filter((r) => normalizeCode(r.MaSV) === targetId);
  }

  const cleanTargetName = normalizeName(targetName);
  if (cleanTargetName) {
    return roomRecords.filter((r) => normalizeName(getRecordFullName(r)) === cleanTargetName);
  }

  return [];
}

function formatDisplayTarget(targetName: string, targetId: string): string {
  if (targetName && targetId && targetName.toUpperCase() !== targetId) {
    return `${targetName} (${targetId})`;
  }
  return targetName || targetId || '';
}

type PresenceCheckResult =
  | { status: 'PRESENT' }
  | { status: 'POSTPONED' }
  | { status: 'ABSENT' }
  | { status: 'UNKNOWN' };

function checkTargetPresence(
  session: ExamSession,
  roomRecords: ExamRecord[],
  hasLightweightIds: boolean,
  targetId: string,
  targetName: string
): PresenceCheckResult {
  if (roomRecords.length > 0) {
    const matches = findMatchingRecordsInRoom(roomRecords, targetId, targetName);
    if (matches.some((r) => !r.isPostponed)) {
      return { status: 'PRESENT' };
    }
    if (matches.length > 0 && matches.every((r) => Boolean(r.isPostponed))) {
      return { status: 'POSTPONED' };
    }
    return { status: 'ABSENT' };
  }

  if (hasLightweightIds) {
    if (!targetId) {
      return { status: 'UNKNOWN' };
    }
    if (session.activeStudentIds?.includes(targetId)) {
      return { status: 'PRESENT' };
    }
    if (session.postponedStudentIds?.includes(targetId)) {
      return { status: 'POSTPONED' };
    }
    return { status: 'ABSENT' };
  }

  return { status: 'UNKNOWN' };
}

export interface EvaluateAssigneeRoomPresenceParams {
  session: ExamSession;
  isClaimedManual: boolean;
  assignmentInfo?: EnvelopeAssignment;
  responsibleClasses: string[];
  loginUsers: LoginUser[];
  allRecords?: ExamRecord[];
  monitorByClassMap?: Map<string, LoginUser>;
  userByUsernameMap?: Map<string, LoginUser>;
}

/**
 * Kiểm tra người nhận hoặc SV được gán hỗ trợ chuẩn bị nước có thực sự nằm trong phòng thi đó hay không.
 * Hỗ trợ cả session đầy đủ (session.records) lẫn session tóm tắt từ server (activeStudentIds / postponedStudentIds).
 */
export function evaluateAssigneeRoomPresence({
  session,
  isClaimedManual,
  assignmentInfo,
  responsibleClasses,
  loginUsers,
  allRecords,
  monitorByClassMap,
  userByUsernameMap,
}: EvaluateAssigneeRoomPresenceParams): AssigneeRoomWarning | null {
  if (!isClaimedManual || !assignmentInfo) {
    return null;
  }

  const roomRecords = getActiveRoomRecords(session, allRecords);
  const hasLightweightIds =
    roomRecords.length === 0 &&
    Array.isArray(session.activeStudentIds) &&
    (session.totalStudents > 0 ||
      session.activeStudentIds.length > 0 ||
      (session.postponedStudentIds?.length ?? 0) > 0);

  if (roomRecords.length === 0 && !hasLightweightIds) {
    return null;
  }

  const assistantId = normalizeCode(assignmentInfo.assistantStudentId);
  const assistantName = (assignmentInfo.assistantStudentName || '').trim();
  const hasAssistant = Boolean(assistantId || assistantName);

  if (hasAssistant) {
    const presence = checkTargetPresence(
      session,
      roomRecords,
      hasLightweightIds,
      assistantId,
      assistantName
    );
    if (presence.status === 'PRESENT' || presence.status === 'UNKNOWN') {
      return null;
    }

    const isPostponed = presence.status === 'POSTPONED';
    const displayTarget = formatDisplayTarget(assistantName, assistantId);
    const warningText = isPostponed
      ? 'SV hỗ trợ đã hoãn thi (không có mặt trong phòng này)'
      : 'SV hỗ trợ không có trong phòng thi này';
    const detailTooltip = isPostponed
      ? `SV hỗ trợ ${displayTarget} đã hoãn thi tại phòng ${session.room}. Vui lòng kiểm tra hoặc đổi người phụ trách.`
      : `SV hỗ trợ ${displayTarget} không có trong danh sách thí sinh phòng ${session.room}. Vui lòng kiểm tra hoặc đổi người phụ trách.`;

    return {
      isAbsentFromRoom: true,
      role: 'ASSISTANT',
      isPostponed,
      targetId: assistantId || undefined,
      targetName: assistantName || undefined,
      warningText,
      detailTooltip,
    };
  }

  const assignedClass = normalizeCode(assignmentInfo.assignedClass || responsibleClasses[0]);
  const claimedByUsername = normalizeCode(assignmentInfo.claimedByUsername);
  const claimedByName = (assignmentInfo.claimedByName || '').trim();

  const monitorUser = assignedClass
    ? monitorByClassMap
      ? monitorByClassMap.get(assignedClass)
      : loginUsers.find((u) => isUserMonitor(u) && normalizeCode(u.lop) === assignedClass)
    : undefined;
  const claimerUser = claimedByUsername
    ? userByUsernameMap
      ? userByUsernameMap.get(claimedByUsername)
      : loginUsers.find((u) => normalizeCode(u.username) === claimedByUsername)
    : undefined;

  const claimerClass = normalizeCode(claimerUser?.lop);
  const isExternalAdmin = Boolean(
    claimerUser && isUserAdmin(claimerUser) && assignedClass && claimerClass !== assignedClass
  );
  const monitorId = normalizeCode(monitorUser?.username);
  const isUnlistedAdminWithClassMonitor = Boolean(
    !claimerUser && monitorId && claimedByUsername && claimedByUsername !== monitorId
  );

  let targetId = '';
  let targetName = '';
  let labelPrefix = 'Người nhận';

  if ((isExternalAdmin || isUnlistedAdminWithClassMonitor) && monitorId) {
    targetId = monitorId;
    targetName = (monitorUser?.fullName || monitorUser?.username || '').trim();
    labelPrefix = 'LT phụ trách';
  } else {
    targetId = claimedByUsername || monitorId;
    targetName = claimedByName || (monitorUser?.fullName || monitorUser?.username || '').trim();
    labelPrefix = 'Người nhận';
  }

  if (!targetId && !targetName) {
    return null;
  }

  const presence = checkTargetPresence(
    session,
    roomRecords,
    hasLightweightIds,
    targetId,
    targetName
  );
  if (presence.status === 'PRESENT' || presence.status === 'UNKNOWN') {
    return null;
  }

  const isPostponed = presence.status === 'POSTPONED';
  const displayTarget = formatDisplayTarget(targetName, targetId);
  const warningText = isPostponed
    ? `${labelPrefix} đã hoãn thi (không có mặt trong phòng này)`
    : `${labelPrefix} không có trong phòng thi này`;
  const detailTooltip = isPostponed
    ? `${labelPrefix} ${displayTarget} đã hoãn thi tại phòng ${session.room}. Vui lòng kiểm tra hoặc gán SV hỗ trợ trong phòng.`
    : `${labelPrefix} ${displayTarget} không có trong danh sách thí sinh phòng ${session.room}. Vui lòng kiểm tra hoặc gán SV hỗ trợ trong phòng.`;

  return {
    isAbsentFromRoom: true,
    role: 'MONITOR',
    isPostponed,
    targetId: targetId || undefined,
    targetName: targetName || undefined,
    warningText,
    detailTooltip,
  };
}
