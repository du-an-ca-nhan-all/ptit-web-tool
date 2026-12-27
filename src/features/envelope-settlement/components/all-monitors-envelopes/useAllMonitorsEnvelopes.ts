import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { ExamRecord, LoginUser, ExamSession, isUserMonitor } from '../../../../types';
import { getEffectiveResponsibleClass } from '../../../../config/envelopeAssignmentConfig';
import { EnhancedExamSession, EnvelopeFilterStatus } from './types';
import {
  computeEnvelopeCounts,
  filterEnvelopeSessions,
  isCurrentUserTakingExamInSession,
  parseDate,
} from './utils';
import { evaluateAssigneeRoomPresence } from './assigneePresence';
import { useEnvelopeActions } from './useEnvelopeActions';

interface UseAllMonitorsEnvelopesParams {
  sessions: ExamSession[];
  records?: ExamRecord[];
  loginUsers: LoginUser[];
  currentUser?: LoginUser | null;
  isAdmin?: boolean;
}

const HIDE_WATER_FUND_STORAGE_KEY = 'envelope_all_hide_water_fund';

export function useAllMonitorsEnvelopes({
  sessions,
  records = [],
  loginUsers,
  currentUser: currentUserProp,
  isAdmin,
}: UseAllMonitorsEnvelopesParams) {
  const currentUser = currentUserProp ?? null;
  const currentUsername = (currentUser?.username || '').trim().toUpperCase();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatusState] = useState<EnvelopeFilterStatus>(() =>
    currentUser?.lop?.trim() ? 'MY_CLASS_STRICT_LARGEST' : 'ALL'
  );
  const hasAppliedDefaultFilterRef = useRef<boolean>(Boolean(currentUser?.lop?.trim()));
  const hasUserChangedFilterRef = useRef<boolean>(false);
  const [filterDate, setFilterDate] = useState<string>('ALL');
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [hideWaterFund, setHideWaterFund] = useState(false);

  const setFilterStatus = useCallback((next: EnvelopeFilterStatus) => {
    hasUserChangedFilterRef.current = true;
    setFilterStatusState(next);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HIDE_WATER_FUND_STORAGE_KEY);
      if (saved === 'true') {
        setHideWaterFund(true);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const handleToggleHideWaterFund = (checked: boolean) => {
    setHideWaterFund(checked);
    try {
      localStorage.setItem(HIDE_WATER_FUND_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage write errors
    }
  };

  const actions = useEnvelopeActions();
  const { envelopeAssignments } = actions;

  const userClass = useMemo(() => {
    if (currentUser?.lop?.trim()) return currentUser.lop.trim();
    if (currentUsername) {
      const matched = loginUsers.find(
        (u) => (u.username || '').trim().toUpperCase() === currentUsername && u.lop?.trim()
      );
      if (matched?.lop) return matched.lop.trim();
    }
    return '';
  }, [currentUser, currentUsername, loginUsers]);

  // Nếu userClass được nạp sau (từ loginUsers), tự động chọn mặc định "Lớp tôi đông nhất" 1 lần duy nhất
  useEffect(() => {
    if (
      userClass &&
      !hasAppliedDefaultFilterRef.current &&
      !hasUserChangedFilterRef.current
    ) {
      hasAppliedDefaultFilterRef.current = true;
      setFilterStatusState('MY_CLASS_STRICT_LARGEST');
    }
  }, [userClass]);

  const effectiveIsAdmin = useMemo(() => {
    if (typeof isAdmin === 'boolean') return isAdmin;
    return Boolean(
      currentUser?.isAdmin ||
        currentUser?.role === 'admin' ||
        currentUser?.activeRole === 'admin'
    );
  }, [isAdmin, currentUser]);

  const { monitorClasses, monitorByClassMap, userByUsernameMap } = useMemo(() => {
    const classSet = new Set<string>();
    const monitorMap = new Map<string, LoginUser>();
    const userMap = new Map<string, LoginUser>();

    loginUsers.forEach((u) => {
      const uname = (u.username || '').trim().toUpperCase();
      if (uname && !userMap.has(uname)) {
        userMap.set(uname, u);
      }
      if (isUserMonitor(u) && u.lop && u.lop.trim()) {
        const cls = u.lop.trim().toUpperCase();
        classSet.add(cls);
        if (!monitorMap.has(cls)) {
          monitorMap.set(cls, u);
        }
      }
    });

    return {
      monitorClasses: classSet,
      monitorByClassMap: monitorMap,
      userByUsernameMap: userMap,
    };
  }, [loginUsers]);

  // Compute responsible classes and assignee room-presence warning for each session
  const enhancedSessions = useMemo<EnhancedExamSession[]>(() => {
    return sessions.map((session) => {
      const monitoredClassesInRoom = session.classCounts.filter((c) =>
        monitorClasses.has((c.className || '').trim().toUpperCase())
      );
      const { responsibleClass, isClaimedManual, assignmentInfo } = getEffectiveResponsibleClass(
        session,
        monitoredClassesInRoom,
        envelopeAssignments
      );
      const responsibleClasses = responsibleClass ? [responsibleClass] : [];
      const assigneeRoomWarning = evaluateAssigneeRoomPresence({
        session,
        isClaimedManual,
        assignmentInfo,
        responsibleClasses,
        loginUsers,
        allRecords: records,
        monitorByClassMap,
        userByUsernameMap,
      });
      const isMyExamRoom = isCurrentUserTakingExamInSession(session, currentUsername, records);
      return {
        ...session,
        responsibleClasses,
        isClaimedManual,
        isMyExamRoom,
        assignmentInfo,
        assigneeRoomWarning,
      };
    });
  }, [
    sessions,
    records,
    currentUsername,
    monitorClasses,
    monitorByClassMap,
    userByUsernameMap,
    envelopeAssignments,
    loginUsers,
  ]);

  const availableDates = useMemo(() => {
    const datesSet = new Set<string>();
    enhancedSessions.forEach((s) => {
      if (s.date && s.date.trim()) datesSet.add(s.date.trim());
    });
    return Array.from(datesSet).sort((a, b) => parseDate(a) - parseDate(b));
  }, [enhancedSessions]);

  const availableClasses = useMemo(() => {
    const classesSet = new Set<string>();
    enhancedSessions.forEach((s) => {
      s.classCounts?.forEach((c) => {
        if (c.className && c.className.trim()) classesSet.add(c.className.trim());
      });
      s.responsibleClasses?.forEach((rc) => {
        if (rc && rc.trim()) classesSet.add(rc.trim());
      });
    });
    monitorClasses.forEach((c) => classesSet.add(c));
    return Array.from(classesSet).sort((a, b) => a.localeCompare(b));
  }, [enhancedSessions, monitorClasses]);

  const counts = useMemo(
    () => computeEnvelopeCounts(enhancedSessions, userClass),
    [enhancedSessions, userClass]
  );

  // Reset page to 1 whenever filters change
  useEffect(() => {
    setPage(1);
  }, [searchTerm, filterStatus, filterDate, filterClass]);

  const displayedSessions = useMemo(
    () =>
      filterEnvelopeSessions(enhancedSessions, {
        filterStatus,
        filterDate,
        filterClass,
        searchTerm,
        userClass,
      }),
    [enhancedSessions, filterStatus, filterDate, filterClass, searchTerm, userClass]
  );

  const totalPages = Math.max(1, Math.ceil(displayedSessions.length / pageSize));

  const paginatedSessions = useMemo(() => {
    if (pageSize >= 9999) return displayedSessions;
    const start = (page - 1) * pageSize;
    return displayedSessions.slice(start, start + pageSize);
  }, [displayedSessions, page, pageSize]);

  const isFilterActive =
    filterStatus !== 'ALL' || filterDate !== 'ALL' || filterClass !== 'ALL' || searchTerm.trim() !== '';

  const handleResetFilters = () => {
    hasUserChangedFilterRef.current = true;
    setFilterStatusState('ALL');
    setFilterDate('ALL');
    setFilterClass('ALL');
    setSearchTerm('');
    setPage(1);
  };

  const claimedCountInDisplayed = useMemo(() => {
    return displayedSessions.filter((s) => s.isClaimedManual).length;
  }, [displayedSessions]);

  return {
    ...actions,
    searchTerm,
    setSearchTerm,
    filterStatus,
    setFilterStatus,
    filterDate,
    setFilterDate,
    filterClass,
    setFilterClass,
    page,
    setPage,
    pageSize,
    setPageSize,
    hideWaterFund,
    handleToggleHideWaterFund,
    userClass,
    hasCurrentUser: Boolean(currentUsername),
    effectiveIsAdmin,
    monitorClasses,
    monitorByClassMap,
    enhancedSessions,
    availableDates,
    availableClasses,
    counts,
    displayedSessions,
    totalPages,
    paginatedSessions,
    isFilterActive,
    claimedCountInDisplayed,
    handleResetFilters,
  };
}
