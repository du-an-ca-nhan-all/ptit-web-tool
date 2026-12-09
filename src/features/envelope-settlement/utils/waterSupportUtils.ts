import { EnvelopeAssignment } from '../../../config/envelopeAssignmentConfig';
import { LoginUser } from '../../../types';

export type WaterSupportRole = 'ASSISTANT' | 'MONITOR';

export interface MatchedWaterSupportAssignment extends EnvelopeAssignment {
  supportRole: WaterSupportRole;
}

export type DutyTimingStatus = 'TODAY' | 'UPCOMING' | 'PAST' | 'UNKNOWN';

export function checkUserRealRoles(
  user: LoginUser | null,
  loginUsers: LoginUser[] = []
): { isRealMonitor: boolean; isRealAdmin: boolean; userClass: string } {
  if (!user?.username) {
    return { isRealMonitor: false, isRealAdmin: false, userClass: '' };
  }

  const normUsername = user.username.trim().toUpperCase();
  const rawRole = (user.role || '').toLowerCase();
  const rolesArray = Array.isArray(user.roles)
    ? user.roles.map((r) => String(r).toLowerCase())
    : [];

  const matchedMonitorEntry = loginUsers.find(
    (u) => u.username && u.username.trim().toUpperCase() === normUsername
  );
  const monitorEntryRole = (matchedMonitorEntry?.role || '').toLowerCase();

  const isRealMonitor = Boolean(
    user.isMonitor ||
      rawRole.includes('lop_truong') ||
      rolesArray.includes('lop_truong') ||
      matchedMonitorEntry?.isMonitor ||
      monitorEntryRole.includes('lop_truong')
  );

  const isRealAdmin = Boolean(
    user.isAdmin ||
      rawRole.includes('admin') ||
      rolesArray.includes('admin') ||
      matchedMonitorEntry?.isAdmin ||
      monitorEntryRole.includes('admin')
  );

  const userClass = (user.lop || matchedMonitorEntry?.lop || '').trim().toUpperCase();

  return { isRealMonitor, isRealAdmin, userClass };
}

/**
 * Lọc các phân công hỗ trợ nước thuộc về user hiện tại (cả vai trò SV hỗ trợ lẫn Lớp trưởng trực tiếp phụ trách).
 */
export function getUserWaterSupportAssignments(
  assignments: EnvelopeAssignment[],
  user: LoginUser | null,
  loginUsers: LoginUser[] = []
): MatchedWaterSupportAssignment[] {
  if (!user?.username || !assignments.length) return [];

  const normUsername = user.username.trim().toUpperCase();
  const { isRealMonitor, isRealAdmin, userClass } = checkUserRealRoles(user, loginUsers);

  const matched: MatchedWaterSupportAssignment[] = [];

  for (const item of assignments) {
    const normAssistantId = (item.assistantStudentId || '').trim().toUpperCase();
    const normAssignedClass = (item.assignedClass || '').trim().toUpperCase();
    const normClaimedBy = (item.claimedByUsername || '').trim().toUpperCase();

    if (normAssistantId && normAssistantId === normUsername) {
      matched.push({ ...item, supportRole: 'ASSISTANT' });
      continue;
    }

    if (!normAssistantId && isRealMonitor) {
      const isMonitorOfAssignedClass = Boolean(userClass && normAssignedClass === userClass);
      const isDirectClaimByNonAdminMonitor = !isRealAdmin && normClaimedBy === normUsername;

      if (isMonitorOfAssignedClass || isDirectClaimByNonAdminMonitor) {
        matched.push({ ...item, supportRole: 'MONITOR' });
      }
    }
  }

  return matched;
}

/**
 * Parse ngày thi dạng DD/MM/YYYY (hoặc YYYY-MM-DD) và giờ thi HH:mm thành timestamp để sắp xếp.
 */
export function parseExamDateTime(dateStr?: string | null, timeStr?: string | null): Date | null {
  if (!dateStr) return null;
  const trimmedDate = dateStr.trim();

  let year = 0;
  let month = 0;
  let day = 0;

  const dmy = trimmedDate.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    day = parseInt(dmy[1], 10);
    month = parseInt(dmy[2], 10);
    year = parseInt(dmy[3], 10);
  } else {
    const ymd = trimmedDate.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymd) {
      year = parseInt(ymd[1], 10);
      month = parseInt(ymd[2], 10);
      day = parseInt(ymd[3], 10);
    } else {
      return null;
    }
  }

  let hours = 0;
  let minutes = 0;
  if (timeStr) {
    const hm = timeStr.trim().match(/(\d{1,2})[:hH](\d{1,2})/);
    if (hm) {
      hours = parseInt(hm[1], 10);
      minutes = parseInt(hm[2], 10);
    }
  }

  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function getDutyTimingStatus(dateStr?: string | null, timeStr?: string | null): DutyTimingStatus {
  const parsed = parseExamDateTime(dateStr, timeStr);
  if (!parsed) return 'UNKNOWN';

  const now = new Date();
  const isSameDay =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();

  if (isSameDay) return 'TODAY';
  return parsed.getTime() >= now.getTime() ? 'UPCOMING' : 'PAST';
}
