import React, { useEffect, useMemo, useState } from 'react';
import { ExamRecord } from '../../../../types';
import { EnvelopeAssignmentsMap } from '../../../../config/envelopeAssignmentConfig';
import { fetchRoomRecordsOnDemand } from '../all-monitors-envelopes/roomRecordsCache';
import { DebtDetail } from './types';
import {
  computeActiveDetailCalc,
  computeModalClassCounts,
  computeRoomRecords,
  filterStudentRecords,
} from './utils';

interface UseDetailModalStateParams {
  records: ExamRecord[];
  isStudentExcluded: (sessionId: string, r: ExamRecord) => boolean;
  pricingVersion: number;
  envelopeAssignments: EnvelopeAssignmentsMap;
  onRoomRecordsLoaded?: (sessionId: string, loadedRecords: ExamRecord[]) => void;
}

export function useDetailModalState({
  records,
  isStudentExcluded,
  pricingVersion,
  envelopeAssignments,
  onRoomRecordsLoaded,
}: UseDetailModalStateParams) {
  const [selectedDetail, setSelectedDetail] = useState<DebtDetail | null>(null);
  const [showStudentList, setShowStudentList] = useState<boolean>(false);
  const [studentClassFilter, setStudentClassFilter] = useState<string>('ALL');
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
  const [fetchedRoomRecords, setFetchedRoomRecords] = useState<ExamRecord[] | null>(null);
  const [isLoadingRoomRecords, setIsLoadingRoomRecords] = useState<boolean>(false);
  const studentListRef = React.useRef<HTMLDivElement>(null);

  const handleOpenStudentListForClass = (clsName: string) => {
    setStudentClassFilter(clsName);
    setShowStudentList(true);
    setTimeout(() => {
      studentListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
  };

  const handleToggleStudentList = () => {
    const nextState = !showStudentList;
    setShowStudentList(nextState);
    if (nextState) {
      setStudentClassFilter('ALL');
      setTimeout(() => {
        studentListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    }
  };

  const handleCloseDetailModal = () => {
    setSelectedDetail(null);
    setShowStudentList(false);
    setStudentClassFilter('ALL');
    setStudentSearchQuery('');
    setFetchedRoomRecords(null);
    setIsLoadingRoomRecords(false);
  };

  const localRoomRecords = useMemo(
    () => computeRoomRecords(selectedDetail, records),
    [selectedDetail, records]
  );

  // Lazy-load students for the opened room when operating on lightweight session summaries
  useEffect(() => {
    const session = selectedDetail?.session;
    if (!session || localRoomRecords.length > 0) {
      setFetchedRoomRecords(null);
      setIsLoadingRoomRecords(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingRoomRecords(true);
    fetchRoomRecordsOnDemand(session, controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) {
          setFetchedRoomRecords(loaded);
          onRoomRecordsLoaded?.(session.id, loaded);
        }
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') {
          console.error('[useDetailModalState] Failed to load room students:', err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRoomRecords(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedDetail?.session, localRoomRecords.length, onRoomRecordsLoaded]);

  const currentRoomRecords = useMemo(
    () => (localRoomRecords.length > 0 ? localRoomRecords : fetchedRoomRecords ?? []),
    [localRoomRecords, fetchedRoomRecords]
  );

  const filteredStudentRecords = useMemo(
    () => filterStudentRecords(currentRoomRecords, studentClassFilter, studentSearchQuery),
    [currentRoomRecords, studentClassFilter, studentSearchQuery]
  );

  const modalClassCounts = useMemo(
    () => computeModalClassCounts(selectedDetail, currentRoomRecords),
    [selectedDetail, currentRoomRecords]
  );

  // Compute effective class counts for the detail modal (accounting for exclusions, with instant fallback to session.classCounts while loading)
  const effectiveClassCountsForModal = useMemo(() => {
    if (!selectedDetail) return new Map<string, number>();
    const map = new Map<string, number>();
    if (currentRoomRecords.length > 0) {
      currentRoomRecords.forEach((r: ExamRecord) => {
        const isExcluded = isStudentExcluded(selectedDetail.session.id, r);
        if (!isExcluded) {
          const cls = r.MaLop || 'Khác';
          map.set(cls, (map.get(cls) || 0) + 1);
        }
      });
    } else if (Array.isArray(selectedDetail.session?.classCounts)) {
      selectedDetail.session.classCounts.forEach((c: { className: string; count: number }) => {
        if (c.count > 0) {
          map.set(c.className || 'Khác', c.count);
        }
      });
    }
    return map;
  }, [selectedDetail, currentRoomRecords, isStudentExcluded]);

  // Count excluded students for the current session in modal
  const excludedCountForModal = useMemo(() => {
    if (!selectedDetail) return 0;
    return currentRoomRecords.filter((r: ExamRecord) =>
      isStudentExcluded(selectedDetail.session.id, r)
    ).length;
  }, [selectedDetail, currentRoomRecords, isStudentExcluded]);

  // Dynamic live calculation for the modal when students are toggled
  const activeDetailCalc = useMemo(
    () => computeActiveDetailCalc(selectedDetail, effectiveClassCountsForModal),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDetail, effectiveClassCountsForModal, pricingVersion, envelopeAssignments]
  );

  return {
    selectedDetail,
    setSelectedDetail,
    showStudentList,
    studentClassFilter,
    setStudentClassFilter,
    studentSearchQuery,
    setStudentSearchQuery,
    studentListRef,
    handleOpenStudentListForClass,
    handleToggleStudentList,
    handleCloseDetailModal,
    currentRoomRecords,
    filteredStudentRecords,
    modalClassCounts,
    effectiveClassCountsForModal,
    excludedCountForModal,
    activeDetailCalc,
    isLoadingRoomRecords,
  };
}
