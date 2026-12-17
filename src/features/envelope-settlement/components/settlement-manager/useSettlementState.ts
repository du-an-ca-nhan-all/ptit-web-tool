import { useMemo, useState, useEffect, useCallback } from 'react';
import { ExamRecord, LoginUser, ExamSession, isUserMonitor } from '../../../../types';
import { fetchPricingFromBackend } from '../../../../config/pricingConfig';
import {
  getStoredEnvelopeAssignments,
  fetchEnvelopeAssignments,
  getEffectiveResponsibleClass,
  ENVELOPE_ASSIGNMENTS_CHANGED_EVENT,
  EnvelopeAssignmentsMap,
} from '../../../../config/envelopeAssignmentConfig';
import { SettlementScope } from './types';
import { computeAvailableClasses, getExclusionKey } from './utils';
import { computeSettlementData } from './settlementCalc';
import { useDetailModalState } from './useDetailModalState';
import { updateCachedRoomRecordPostponed } from '../all-monitors-envelopes/roomRecordsCache';

interface UseSettlementStateParams {
  records: ExamRecord[];
  sessions: ExamSession[];
  loginUsers: LoginUser[];
  currentUser?: LoginUser | null;
  onTogglePostpone?: (record: ExamRecord, newStatus: boolean) => Promise<void> | void;
  isAdmin?: boolean;
}

export function useSettlementState({
  records,
  sessions,
  loginUsers,
  currentUser,
  onTogglePostpone,
  isAdmin,
}: UseSettlementStateParams) {
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [expandedPairs, setExpandedPairs] = useState<Set<string>>(new Set());
  const [excludedOverrides, setExcludedOverrides] = useState<Map<string, boolean>>(new Map());
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [pricingVersion, setPricingVersion] = useState(0);
  const [envelopeAssignments, setEnvelopeAssignments] = useState<EnvelopeAssignmentsMap>(getStoredEnvelopeAssignments);
  const [settlementScope, setSettlementScope] = useState<SettlementScope>('CLAIMED_ONLY');
  const [loadedSessionRecordsMap, setLoadedSessionRecordsMap] = useState<Map<string, ExamRecord[]>>(
    () => new Map()
  );

  // Reset per-session loaded room map and local exclusion overrides only when switching exam batch
  const currentSessionsBatchKey = sessions[0]?.batchCode || '';
  useEffect(() => {
    setLoadedSessionRecordsMap(new Map());
    setExcludedOverrides(new Map());
  }, [currentSessionsBatchKey]);

  const handleRoomRecordsLoaded = useCallback((sessionId: string, loadedRecords: ExamRecord[]) => {
    setLoadedSessionRecordsMap((prev) => {
      if (prev.get(sessionId) === loadedRecords) return prev;
      const next = new Map(prev);
      next.set(sessionId, loadedRecords);
      return next;
    });
  }, []);

  // Load and listen for envelope assignments
  useEffect(() => {
    fetchEnvelopeAssignments().then((res) => {
      if (res) setEnvelopeAssignments(res);
    });

    const handler = (e: any) => {
      if (e.detail) {
        setEnvelopeAssignments(e.detail);
      } else {
        setEnvelopeAssignments(getStoredEnvelopeAssignments());
      }
    };

    window.addEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handler);
    return () => window.removeEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handler);
  }, []);

  const effectiveIsAdmin = useMemo(() => {
    if (typeof isAdmin === 'boolean') return isAdmin;
    if (currentUser) {
      return Boolean(
        currentUser.isAdmin ||
          currentUser.role === 'admin' ||
          currentUser.activeRole === 'admin'
      );
    }
    return false;
  }, [isAdmin, currentUser]);

  useEffect(() => {
    fetchPricingFromBackend().catch((err) => console.warn("[useSettlementState] Non-fatal async error:", err));
    const handler = () => setPricingVersion((v) => v + 1);
    window.addEventListener('pricing_config_changed', handler);
    return () => window.removeEventListener('pricing_config_changed', handler);
  }, []);

  const { monitorClasses, monitorByClassMap } = useMemo(() => {
    const classSet = new Set<string>();
    const monitorMap = new Map<string, LoginUser>();
    loginUsers.forEach((u) => {
      if (isUserMonitor(u) && u.lop && u.lop.trim()) {
        const trimmed = u.lop.trim();
        classSet.add(trimmed);
        const upper = trimmed.toUpperCase();
        if (!monitorMap.has(upper)) {
          monitorMap.set(upper, u);
        }
      }
    });
    return { monitorClasses: classSet, monitorByClassMap: monitorMap };
  }, [loginUsers]);

  const getMonitorUser = useCallback(
    (cls: string): LoginUser | null => {
      if (!cls) return null;
      return monitorByClassMap.get(cls.trim().toUpperCase()) || null;
    },
    [monitorByClassMap]
  );

  const getMonitorName = useCallback(
    (cls: string): string => {
      const mon = getMonitorUser(cls);
      if (mon) {
        return mon.fullName || mon.username;
      }
      return 'Chưa cập nhật';
    },
    [getMonitorUser]
  );

  const availableClasses = useMemo(
    () => computeAvailableClasses(monitorClasses, records, sessions),
    [monitorClasses, records, sessions]
  );

  // Helpers for exclusion
  const isStudentExcluded = useCallback((sessionId: string, r: ExamRecord) => {
    const key = getExclusionKey(sessionId, r.MaSV || '');
    if (excludedOverrides.has(key)) {
      return Boolean(excludedOverrides.get(key));
    }
    return Boolean(r.isPostponed);
  }, [excludedOverrides]);

  const toggleStudentExclusion = async (session: any, r: ExamRecord) => {
    const isExcluded = isStudentExcluded(session.id, r);
    const newExcluded = !isExcluded;
    const key = getExclusionKey(session.id, r.MaSV || '');

    setExcludedOverrides(prev => {
      const next = new Map(prev);
      next.set(key, newExcluded);
      return next;
    });

    updateCachedRoomRecordPostponed(session.id, r.MaSV || '', newExcluded, session.batchCode);

    if (onTogglePostpone) {
      await onTogglePostpone(r, newExcluded);
    }
  };

  const clearSessionExclusions = (session: any) => {
    const targetRecords: ExamRecord[] =
      (Array.isArray(session.records) && session.records.length > 0
        ? session.records
        : loadedSessionRecordsMap.get(session.id)) || [];

    setExcludedOverrides(prev => {
      const next = new Map(prev);
      for (const key of Array.from(next.keys())) {
        if (key.startsWith(`${session.id}||`)) next.delete(key);
      }
      return next;
    });

    targetRecords.forEach((r: ExamRecord) => {
      if (isStudentExcluded(session.id, r) || r.isPostponed) {
        updateCachedRoomRecordPostponed(session.id, r.MaSV || '', false, session.batchCode);
        if (onTogglePostpone) {
          onTogglePostpone(r, false);
        }
      }
    });
  };

  useEffect(() => {
    if (selectedClass) return;

    const userLop = currentUser?.lop?.trim();
    if (userLop && availableClasses.allClasses.includes(userLop)) {
      setSelectedClass(userLop);
      return;
    }

    if (availableClasses.monClasses.length > 0) {
      setSelectedClass(availableClasses.monClasses[0]);
    } else if (availableClasses.otherClasses.length > 0) {
      setSelectedClass(availableClasses.otherClasses[0]);
    }
  }, [availableClasses, selectedClass, currentUser?.lop]);

  const totalClaimedRoomsAll = useMemo(() => {
    return sessions.filter((s) => {
      const monitoredClassesInRoom = s.classCounts.filter((c) => monitorClasses.has(c.className));
      const { isClaimedManual } = getEffectiveResponsibleClass(s, monitoredClassesInRoom, envelopeAssignments);
      return isClaimedManual;
    }).length;
  }, [sessions, monitorClasses, envelopeAssignments]);

  const data = useMemo(
    () =>
      computeSettlementData({
        sessions,
        selectedClass,
        monitorClasses,
        availableClasses,
        getMonitorName,
        isStudentExcluded,
        envelopeAssignments,
        settlementScope,
        loadedSessionRecordsMap,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      sessions,
      selectedClass,
      monitorClasses,
      availableClasses,
      getMonitorName,
      isStudentExcluded,
      pricingVersion,
      envelopeAssignments,
      settlementScope,
      loadedSessionRecordsMap,
    ]
  );

  const toggleExpand = (partnerClass: string) => {
    setExpandedPairs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(partnerClass)) {
        newSet.delete(partnerClass);
      } else {
        newSet.add(partnerClass);
      }
      return newSet;
    });
  };

  const detailModalState = useDetailModalState({
    records,
    isStudentExcluded,
    pricingVersion,
    envelopeAssignments,
    onRoomRecordsLoaded: handleRoomRecordsLoaded,
  });

  return {
    selectedClass,
    setSelectedClass,
    expandedPairs,
    isPricingModalOpen,
    setIsPricingModalOpen,
    settlementScope,
    setSettlementScope,
    effectiveIsAdmin,
    getMonitorName,
    monitorClasses,
    availableClasses,
    isStudentExcluded,
    toggleStudentExclusion,
    clearSessionExclusions,
    totalClaimedRoomsAll,
    data,
    toggleExpand,
    ...detailModalState,
  };
}
