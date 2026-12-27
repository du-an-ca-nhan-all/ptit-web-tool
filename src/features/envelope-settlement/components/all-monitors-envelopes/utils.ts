import { ExamRecord, ExamSession } from '../../../../types';
import { isActiveClassMember } from '../../../../utils/dataModel';
import { EnhancedExamSession, EnvelopeCounts, EnvelopeFilterStatus } from './types';

export function isCurrentUserTakingExamInSession(
  s: Pick<ExamSession, 'records' | 'activeStudentIds' | 'room' | 'date' | 'time' | 'subject'>,
  currentUsername: string,
  allRecords?: ExamRecord[]
): boolean {
  const cleanUsername = (currentUsername || '').trim().toUpperCase();
  if (!cleanUsername) return false;

  if (
    Array.isArray(s.activeStudentIds) &&
    s.activeStudentIds.some((id) => (id || '').trim().toUpperCase() === cleanUsername)
  ) {
    return true;
  }

  if (Array.isArray(s.records) && s.records.length > 0) {
    return s.records.some(
      (r) =>
        isActiveClassMember(r) &&
        !r.isPostponed &&
        (r.MaSV || '').trim().toUpperCase() === cleanUsername
    );
  }

  if (Array.isArray(allRecords) && allRecords.length > 0) {
    return allRecords.some(
      (r) =>
        isActiveClassMember(r) &&
        !r.isPostponed &&
        (r.MaSV || '').trim().toUpperCase() === cleanUsername &&
        ((r.MAPTHI || r.MaPThi || '').trim() === (s.room || '').trim()) &&
        (r.NgayThi || '').trim() === (s.date || '').trim() &&
        (r.GioThi || '').trim() === (s.time || '').trim() &&
        (r.TenMH || '').trim() === (s.subject || '').trim()
    );
  }

  return false;
}

export function parseDate(dStr: string): number {
  if (!dStr) return 0;
  const parts = dStr.split(/[\/\-]/);
  if (parts.length >= 3) {
    const d = parseInt(parts[0], 10) || 1;
    const m = parseInt(parts[1], 10) || 1;
    const y = parseInt(parts[2], 10) || 1970;
    return new Date(y, m - 1, d).getTime();
  }
  return 0;
}

// Check if user's class has the absolute highest number of students in the room (including classes without a monitor)
export function isUserClassStrictLargestInSession(
  s: { classCounts: { className: string; count: number }[] },
  uClass: string
): boolean {
  if (!uClass) return false;
  const cleanUClass = uClass.trim().toUpperCase();
  const userCount = s.classCounts.find((c) => c.className.trim().toUpperCase() === cleanUClass)?.count || 0;
  if (userCount <= 0) return false;
  const maxCount = Math.max(...s.classCounts.map((c) => c.count));
  return userCount === maxCount;
}

// Check if user's class is suggested by the system (prioritizing classes with a monitor)
export function isUserClassSuggestedInSession(
  s: { responsibleClasses: string[] },
  uClass: string
): boolean {
  if (!uClass) return false;
  const cleanUClass = uClass.trim().toUpperCase();
  return s.responsibleClasses.some((rc) => rc.trim().toUpperCase() === cleanUClass);
}

export function computeEnvelopeCounts(
  enhancedSessions: EnhancedExamSession[],
  userClass: string
): EnvelopeCounts {
  const cleanUserClass = userClass ? userClass.trim().toUpperCase() : '';
  let total = 0;
  let unclaimed = 0;
  let claimed = 0;
  let absentAssignee = 0;
  let myExamRooms = 0;
  let myClass = 0;
  let myClassStrictLargest = 0;
  let myClassSuggested = 0;
  let myClaimed = 0;

  for (const s of enhancedSessions) {
    const hasResponsible = s.responsibleClasses.length > 0;
    const isResponsibleForUser =
      Boolean(cleanUserClass) &&
      s.responsibleClasses.some((rc) => rc.trim().toUpperCase() === cleanUserClass);

    if (isResponsibleForUser && s.isClaimedManual) {
      myClaimed++;
    }

    if (!hasResponsible) continue;

    total++;
    if (s.isClaimedManual) {
      claimed++;
    } else {
      unclaimed++;
    }

    if (s.assigneeRoomWarning?.isAbsentFromRoom) {
      absentAssignee++;
    }

    if (s.isMyExamRoom) {
      myExamRooms++;
    }

    if (cleanUserClass) {
      let userCount = 0;
      let maxCount = 0;
      let hasUserInRoom = false;

      for (const c of s.classCounts) {
        if (c.count > maxCount) maxCount = c.count;
        if (c.className.trim().toUpperCase() === cleanUserClass) {
          hasUserInRoom = true;
          userCount = c.count;
        }
      }

      if (hasUserInRoom || isResponsibleForUser) {
        myClass++;
      }
      if (userCount > 0 && userCount === maxCount) {
        myClassStrictLargest++;
      }
      if (isResponsibleForUser) {
        myClassSuggested++;
      }
    }
  }

  return {
    total,
    unclaimed,
    claimed,
    absentAssignee,
    myExamRooms,
    myClass,
    myClassStrictLargest,
    myClassSuggested,
    myClaimed,
  };
}

export function filterEnvelopeSessions(
  enhancedSessions: EnhancedExamSession[],
  params: {
    filterStatus: EnvelopeFilterStatus;
    filterDate: string;
    filterClass: string;
    searchTerm: string;
    userClass: string;
  }
): EnhancedExamSession[] {
  const { filterStatus, filterDate, filterClass, searchTerm, userClass } = params;
  let filtered = enhancedSessions.filter((s) => s.responsibleClasses.length > 0);

  if (filterStatus === 'UNCLAIMED') {
    filtered = filtered.filter((s) => !s.isClaimedManual);
  } else if (filterStatus === 'CLAIMED') {
    filtered = filtered.filter((s) => s.isClaimedManual);
  } else if (filterStatus === 'ABSENT_ASSIGNEE') {
    filtered = filtered.filter((s) => Boolean(s.assigneeRoomWarning?.isAbsentFromRoom));
  } else if (filterStatus === 'MY_EXAM_ROOMS') {
    filtered = filtered.filter((s) => s.isMyExamRoom);
  } else if (filterStatus === 'MY_CLASS' && userClass) {
    const cleanUClass = userClass.trim().toUpperCase();
    filtered = filtered.filter(
      (s) =>
        s.classCounts.some((c) => c.className.trim().toUpperCase() === cleanUClass) ||
        s.responsibleClasses.some((rc) => rc.trim().toUpperCase() === cleanUClass)
    );
  } else if (filterStatus === 'MY_CLASS_STRICT_LARGEST' && userClass) {
    filtered = filtered.filter((s) => isUserClassStrictLargestInSession(s, userClass));
  } else if (filterStatus === 'MY_CLASS_SUGGESTED' && userClass) {
    filtered = filtered.filter((s) => isUserClassSuggestedInSession(s, userClass));
  } else if (filterStatus === 'MY_CLAIMED' && userClass) {
    const cleanUClass = userClass.trim().toUpperCase();
    filtered = filtered.filter(
      (s) => s.responsibleClasses.some((rc) => rc.trim().toUpperCase() === cleanUClass) && s.isClaimedManual
    );
  }

  if (filterDate && filterDate !== 'ALL') {
    filtered = filtered.filter((s) => s.date === filterDate);
  }

  if (filterClass && filterClass !== 'ALL') {
    filtered = filtered.filter(
      (s) => s.classCounts.some((c) => c.className === filterClass) || s.responsibleClasses.includes(filterClass)
    );
  }

  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase().trim();
    filtered = filtered.filter((s) => {
      const matchBasic =
        s.subject.toLowerCase().includes(term) ||
        s.subjectCode.toLowerCase().includes(term) ||
        s.room.toLowerCase().includes(term) ||
        (s.examFormat && s.examFormat.toLowerCase().includes(term)) ||
        s.responsibleClasses.some((c) => c.toLowerCase().includes(term)) ||
        s.classCounts.some((c) => c.className.toLowerCase().includes(term));

      if (matchBasic) return true;

      if (s.assignmentInfo) {
        const asstName = s.assignmentInfo.assistantStudentName?.toLowerCase() || '';
        const asstId = s.assignmentInfo.assistantStudentId?.toLowerCase() || '';
        const claimedBy = s.assignmentInfo.claimedByName?.toLowerCase() || '';
        const note = s.assignmentInfo.note?.toLowerCase() || '';
        if (asstName.includes(term) || asstId.includes(term) || claimedBy.includes(term) || note.includes(term)) {
          return true;
        }
      }
      return false;
    });
  }

  return filtered;
}
