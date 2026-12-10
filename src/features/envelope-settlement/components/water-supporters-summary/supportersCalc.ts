import { ExamRecord, ExamSession, LoginUser, isUserAdmin, isUserMonitor } from '../../../../types';
import {
  EnvelopeAssignment,
  EnvelopeAssignmentsMap,
  getEffectiveResponsibleClass,
} from '../../../../config/envelopeAssignmentConfig';
import { calculateRoomPrice, getDefaultRoomPrice } from '../../../../config/pricingConfig';
import { evaluateAssigneeRoomPresence } from '../all-monitors-envelopes/assigneePresence';
import { parseDate } from '../all-monitors-envelopes/utils';
import {
  ClassWaterCostBreakdown,
  SupporterRole,
  SupporterRoleFilter,
  SupporterRoomDetail,
  SupporterSortKey,
  SupportersAggregateStats,
  WaterSupporterItem,
} from './types';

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

function parseTimeMinutes(timeStr?: string): number {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/(\d{1,2})[:hH](\d{1,2})/);
  if (!match) return 0;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

interface ResolvedSupporterIdentity {
  key: string;
  studentId: string;
  fullName: string;
  className: string;
  phoneNumber?: string | null;
  role: SupporterRole;
}

function resolveSupporterIdentity(
  assignment: EnvelopeAssignment,
  loginUsers: LoginUser[],
  studentDirectory: Map<string, { fullName: string; className: string }>
): ResolvedSupporterIdentity {
  const assignedClass = normalizeCode(assignment.assignedClass);
  const assistantId = normalizeCode(assignment.assistantStudentId);
  const assistantName = (assignment.assistantStudentName || '').trim();

  if (assistantId || assistantName) {
    const dirStudent = assistantId ? studentDirectory.get(assistantId) : undefined;
    const matchedUser = assistantId
      ? loginUsers.find((u) => normalizeCode(u.username) === assistantId)
      : undefined;

    const resolvedName =
      (assistantName && assistantName.toUpperCase() !== assistantId ? assistantName : '') ||
      dirStudent?.fullName ||
      matchedUser?.fullName ||
      assistantName ||
      assistantId ||
      'Sinh viên hỗ trợ';

    const resolvedClass = dirStudent?.className || normalizeCode(matchedUser?.lop) || assignedClass;
    const key = assistantId ? `ID:${assistantId}` : `NAME:${normalizeName(resolvedName)}`;

    return {
      key,
      studentId: assistantId,
      fullName: resolvedName,
      className: resolvedClass,
      phoneNumber: matchedUser?.phoneNumber || null,
      role: 'ASSISTANT',
    };
  }

  const claimedByUsername = normalizeCode(assignment.claimedByUsername);
  const claimedByName = (assignment.claimedByName || '').trim();

  const monitorUser = assignedClass
    ? loginUsers.find((u) => isUserMonitor(u) && normalizeCode(u.lop) === assignedClass)
    : undefined;
  const claimerUser = claimedByUsername
    ? loginUsers.find((u) => normalizeCode(u.username) === claimedByUsername)
    : undefined;

  const claimerClass = normalizeCode(claimerUser?.lop);
  const monitorId = normalizeCode(monitorUser?.username);
  const isExternalAdmin = Boolean(
    claimerUser && isUserAdmin(claimerUser) && assignedClass && claimerClass !== assignedClass
  );
  const isUnlistedAdminWithClassMonitor = Boolean(
    !claimerUser && monitorId && claimedByUsername && claimedByUsername !== monitorId
  );

  let targetId = '';
  let targetName = '';
  let targetClass = assignedClass;
  let phoneNumber: string | null = null;

  if ((isExternalAdmin || isUnlistedAdminWithClassMonitor) && monitorUser) {
    targetId = monitorId;
    targetName = (monitorUser.fullName || monitorUser.username || '').trim();
    targetClass = normalizeCode(monitorUser.lop) || assignedClass;
    phoneNumber = monitorUser.phoneNumber || null;
  } else {
    targetId = claimedByUsername || monitorId;
    const dirStudent = targetId ? studentDirectory.get(targetId) : undefined;
    targetName =
      claimedByName ||
      claimerUser?.fullName ||
      dirStudent?.fullName ||
      monitorUser?.fullName ||
      targetId ||
      'Lớp trưởng';
    targetClass =
      normalizeCode(claimerUser?.lop) ||
      dirStudent?.className ||
      normalizeCode(monitorUser?.lop) ||
      assignedClass;
    phoneNumber = claimerUser?.phoneNumber || monitorUser?.phoneNumber || null;
  }

  const key = targetId ? `ID:${targetId}` : `NAME:${normalizeName(targetName)}|${assignedClass}`;

  return {
    key,
    studentId: targetId,
    fullName: targetName,
    className: targetClass,
    phoneNumber,
    role: 'MONITOR',
  };
}

export interface BuildWaterSupportersParams {
  sessions: ExamSession[];
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  envelopeAssignments: EnvelopeAssignmentsMap;
  /** Nếu truyền vào, chỉ lấy các phòng lớp này nhận và do lớp trưởng/thành viên lớp này đảm nhiệm */
  onlyClass?: string;
}

/**
 * Tổng hợp danh sách người đã nhận hỗ trợ nước & tổng tiền hỗ trợ theo đợt thi hiện tại (sessions).
 */
export function buildWaterSupportersList({
  sessions,
  records = [],
  loginUsers = [],
  envelopeAssignments,
  onlyClass,
}: BuildWaterSupportersParams): WaterSupporterItem[] {
  const cleanOnlyClass = normalizeCode(onlyClass);
  const studentDirectory = new Map<string, { fullName: string; className: string }>();

  const registerRecord = (rec: ExamRecord) => {
    const id = normalizeCode(rec.MaSV);
    if (!id || studentDirectory.has(id)) return;
    studentDirectory.set(id, {
      fullName: getRecordFullName(rec),
      className: normalizeCode(rec.MaLop),
    });
  };

  records.forEach(registerRecord);
  sessions.forEach((s) => s.records?.forEach(registerRecord));

  const supportersMap = new Map<
    string,
    {
      item: WaterSupporterItem;
      rolesSet: Set<SupporterRole>;
      classesSet: Set<string>;
    }
  >();

  for (const session of sessions) {
    const assignment = envelopeAssignments[session.id] || envelopeAssignments[session.id.trim()];
    if (!assignment || !assignment.assignedClass) {
      continue;
    }

    const assignedClass = assignment.assignedClass.trim().toUpperCase();
    if (cleanOnlyClass && assignedClass !== cleanOnlyClass) {
      continue;
    }

    const identity = resolveSupporterIdentity(assignment, loginUsers, studentDirectory);
    if (cleanOnlyClass && identity.className && normalizeCode(identity.className) !== cleanOnlyClass) {
      continue;
    }

    const defaultRoomPrice = getDefaultRoomPrice({
      subject: session.subject,
      subjectCode: session.subjectCode,
      room: session.room,
      examFormat: session.examFormat,
    });
    const calculatedPrice = calculateRoomPrice({
      subject: session.subject,
      subjectCode: session.subjectCode,
      room: session.room,
      examFormat: session.examFormat,
      sessionKey: session.id,
    });
    const roomPrice =
      typeof assignment.customPrice === 'number' && calculatedPrice === defaultRoomPrice
        ? assignment.customPrice
        : calculatedPrice;

    const roomWarning = evaluateAssigneeRoomPresence({
      session,
      isClaimedManual: true,
      assignmentInfo: assignment,
      responsibleClasses: [assignedClass],
      loginUsers,
      allRecords: records,
    });

    const roomDetail: SupporterRoomDetail = {
      sessionId: session.id,
      session,
      room: session.room,
      date: session.date,
      time: session.time,
      subject: session.subject,
      subjectCode: session.subjectCode,
      examFormat: session.examFormat,
      assignedClass,
      role: identity.role,
      roomPrice,
      defaultRoomPrice,
      isCustomPrice: roomPrice !== defaultRoomPrice,
      note: assignment.note,
      roomWarning,
    };

    let entry = supportersMap.get(identity.key);
    if (!entry) {
      entry = {
        item: {
          key: identity.key,
          studentId: identity.studentId,
          fullName: identity.fullName,
          className: identity.className,
          phoneNumber: identity.phoneNumber,
          roles: [],
          assignedClasses: [],
          totalRooms: 0,
          monitorRoomsCount: 0,
          assistantRoomsCount: 0,
          absentRoomsCount: 0,
          totalAmount: 0,
          rooms: [],
        },
        rolesSet: new Set<SupporterRole>(),
        classesSet: new Set<string>(),
      };
      supportersMap.set(identity.key, entry);
    }

    entry.rolesSet.add(identity.role);
    if (assignedClass) entry.classesSet.add(assignedClass);
    if (!entry.item.phoneNumber && identity.phoneNumber) {
      entry.item.phoneNumber = identity.phoneNumber;
    }

    entry.item.totalRooms += 1;
    if (identity.role === 'MONITOR') {
      entry.item.monitorRoomsCount += 1;
    } else {
      entry.item.assistantRoomsCount += 1;
    }
    if (roomWarning?.isAbsentFromRoom) {
      entry.item.absentRoomsCount += 1;
    }
    entry.item.totalAmount += roomPrice;
    entry.item.rooms.push(roomDetail);
  }

  return Array.from(supportersMap.values()).map(({ item, rolesSet, classesSet }) => {
    item.roles = Array.from(rolesSet);
    item.assignedClasses = Array.from(classesSet).sort((a, b) => a.localeCompare(b));
    item.rooms.sort((a, b) => {
      const dateDiff = parseDate(a.date) - parseDate(b.date);
      if (dateDiff !== 0) return dateDiff;
      const timeDiff = parseTimeMinutes(a.time) - parseTimeMinutes(b.time);
      if (timeDiff !== 0) return timeDiff;
      return a.room.localeCompare(b.room);
    });
    return item;
  });
}

export function filterAndSortSupporters(
  supporters: WaterSupporterItem[],
  params: {
    searchTerm: string;
    roleFilter: SupporterRoleFilter;
    classFilter: string;
    sortBy: SupporterSortKey;
  }
): WaterSupporterItem[] {
  const { searchTerm, roleFilter, classFilter, sortBy } = params;
  let result = supporters;

  if (roleFilter === 'ASSISTANT') {
    result = result.filter((s) => s.assistantRoomsCount > 0);
  } else if (roleFilter === 'MONITOR') {
    result = result.filter((s) => s.monitorRoomsCount > 0);
  }

  if (classFilter && classFilter !== 'ALL') {
    const cleanCls = normalizeCode(classFilter);
    result = result.filter(
      (s) =>
        normalizeCode(s.className) === cleanCls ||
        s.assignedClasses.some((c) => normalizeCode(c) === cleanCls)
    );
  }

  if (searchTerm.trim()) {
    const q = searchTerm.toLowerCase().trim();
    result = result.filter((s) => {
      if (
        s.fullName.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.assignedClasses.some((c) => c.toLowerCase().includes(q))
      ) {
        return true;
      }
      return s.rooms.some(
        (r) =>
          r.room.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.subjectCode.toLowerCase().includes(q) ||
          r.date.toLowerCase().includes(q)
      );
    });
  }

  return [...result].sort((a, b) => {
    if (sortBy === 'ROOMS_DESC') {
      if (b.totalRooms !== a.totalRooms) return b.totalRooms - a.totalRooms;
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      return a.fullName.localeCompare(b.fullName, 'vi');
    }
    if (sortBy === 'NAME_ASC') {
      return a.fullName.localeCompare(b.fullName, 'vi');
    }
    if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
    if (b.totalRooms !== a.totalRooms) return b.totalRooms - a.totalRooms;
    return a.fullName.localeCompare(b.fullName, 'vi');
  });
}

export function computeSupportersStats(supporters: WaterSupporterItem[]): SupportersAggregateStats {
  return supporters.reduce<SupportersAggregateStats>(
    (acc, s) => {
      acc.totalSupporters += 1;
      acc.totalClaimedRooms += s.totalRooms;
      acc.totalAmount += s.totalAmount;
      if (s.assistantRoomsCount > 0) acc.totalAssistantSupporters += 1;
      if (s.monitorRoomsCount > 0) acc.totalMonitorSupporters += 1;
      acc.totalAbsentRooms += s.absentRoomsCount;
      return acc;
    },
    {
      totalSupporters: 0,
      totalClaimedRooms: 0,
      totalAmount: 0,
      totalAssistantSupporters: 0,
      totalMonitorSupporters: 0,
      totalAbsentRooms: 0,
    }
  );
}

export function computeClassCostBreakdown(params: {
  supporters: WaterSupporterItem[];
  sessions: ExamSession[];
  targetClass: string;
  envelopeAssignments: EnvelopeAssignmentsMap;
  loginUsers?: LoginUser[];
}): ClassWaterCostBreakdown {
  const { supporters, sessions, targetClass, envelopeAssignments, loginUsers = [] } = params;
  const cleanTargetClass = normalizeCode(targetClass);

  let totalClaimedRooms = 0;
  let totalClaimedAmount = 0;
  let monitorRoomsCount = 0;
  let monitorTotalAmount = 0;
  let monitorSupportersCount = 0;
  let assistantRoomsCount = 0;
  let assistantTotalAmount = 0;
  let assistantSupportersCount = 0;
  let totalAbsentRooms = 0;

  for (const supporter of supporters) {
    if (supporter.monitorRoomsCount > 0) monitorSupportersCount += 1;
    if (supporter.assistantRoomsCount > 0) assistantSupportersCount += 1;
    totalAbsentRooms += supporter.absentRoomsCount;

    for (const room of supporter.rooms) {
      totalClaimedRooms += 1;
      totalClaimedAmount += room.roomPrice;
      if (room.role === 'MONITOR') {
        monitorRoomsCount += 1;
        monitorTotalAmount += room.roomPrice;
      } else {
        assistantRoomsCount += 1;
        assistantTotalAmount += room.roomPrice;
      }
    }
  }

  let unclaimedSuggestedRoomsCount = 0;
  let unclaimedSuggestedAmount = 0;

  if (cleanTargetClass) {
    const monitorClasses = new Set<string>();
    loginUsers.forEach((u) => {
      if (isUserMonitor(u) && u.lop && u.lop.trim()) {
        monitorClasses.add(u.lop.trim());
      }
    });

    for (const session of sessions) {
      const monitoredClassesInRoom = session.classCounts.filter((c) => monitorClasses.has(c.className));
      const { responsibleClass, isClaimedManual } = getEffectiveResponsibleClass(
        session,
        monitoredClassesInRoom,
        envelopeAssignments
      );

      if (!isClaimedManual && normalizeCode(responsibleClass) === cleanTargetClass) {
        unclaimedSuggestedRoomsCount += 1;
        unclaimedSuggestedAmount += calculateRoomPrice({
          subject: session.subject,
          subjectCode: session.subjectCode,
          room: session.room,
          examFormat: session.examFormat,
          sessionKey: session.id,
        });
      }
    }
  }

  return {
    totalClaimedRooms,
    totalClaimedAmount,
    monitorRoomsCount,
    monitorTotalAmount,
    monitorSupportersCount,
    assistantRoomsCount,
    assistantTotalAmount,
    assistantSupportersCount,
    unclaimedSuggestedRoomsCount,
    unclaimedSuggestedAmount,
    totalAbsentRooms,
  };
}
