import { useEffect, useMemo, useState } from 'react';
import { ExamRecord, ExamSession, LoginUser } from '../../../../types';
import { fetchRoomRecordsOnDemand } from '../all-monitors-envelopes/roomRecordsCache';
import {
  buildMonitorClassKeys,
  computeClassBreakdown,
  extractRoomRecords,
  filterAndSortStudents,
  findMonitorsForClass,
} from './utils';

interface UseRoomStudentsModalParams {
  isOpen: boolean;
  session: ExamSession | null;
  records: ExamRecord[];
  loginUsers?: LoginUser[];
  initialClassFilter: string;
}

export function useRoomStudentsModal({
  isOpen,
  session,
  records,
  loginUsers = [],
  initialClassFilter,
}: UseRoomStudentsModalParams) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>(initialClassFilter);
  const [copiedMssv, setCopiedMssv] = useState(false);
  const [fetchedRoomRecords, setFetchedRoomRecords] = useState<ExamRecord[] | null>(null);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);

  // Sync initialClassFilter when modal opens or session changes
  useEffect(() => {
    if (isOpen) {
      setSelectedClass(initialClassFilter || 'ALL');
      setSearchQuery('');
      setCopiedMssv(false);
    }
  }, [isOpen, session, initialClassFilter]);

  // Extract all students for this room/session from local props if present
  const localRoomRecords = useMemo(
    () => extractRoomRecords(session, records),
    [session, records]
  );

  // Lazy-load students for this specific room when operating on lightweight session summaries
  useEffect(() => {
    if (!isOpen || !session || localRoomRecords.length > 0) {
      setFetchedRoomRecords(null);
      setIsLoadingStudents(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingStudents(true);
    fetchRoomRecordsOnDemand(session, controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) {
          setFetchedRoomRecords(loaded);
        }
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') {
          console.error('[useRoomStudentsModal] Failed to load room students:', err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingStudents(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, session, localRoomRecords.length]);

  const roomRecords = useMemo(
    () => (localRoomRecords.length > 0 ? localRoomRecords : fetchedRoomRecords ?? []),
    [localRoomRecords, fetchedRoomRecords]
  );

  // Class breakdown counts
  const classBreakdown = useMemo(
    () => computeClassBreakdown(roomRecords),
    [roomRecords]
  );

  // Filtered & sorted student list
  const filteredStudents = useMemo(
    () => filterAndSortStudents(roomRecords, selectedClass, searchQuery),
    [roomRecords, selectedClass, searchQuery]
  );

  // Normalized set of classes that have an assigned monitor
  const monitorClassKeys = useMemo(
    () => buildMonitorClassKeys(loginUsers),
    [loginUsers]
  );

  // Assigned monitors for the currently selected class
  const selectedClassMonitors = useMemo(
    () => findMonitorsForClass(loginUsers, selectedClass),
    [loginUsers, selectedClass]
  );

  const handleCopyAllMssv = () => {
    if (filteredStudents.length === 0) return;
    const mssvList = filteredStudents.map((s) => s.MaSV).filter(Boolean).join('\n');
    navigator.clipboard.writeText(mssvList).then(() => {
      setCopiedMssv(true);
      setTimeout(() => setCopiedMssv(false), 2000);
    });
  };

  return {
    searchQuery,
    setSearchQuery,
    selectedClass,
    setSelectedClass,
    copiedMssv,
    roomRecords,
    classBreakdown,
    filteredStudents,
    monitorClassKeys,
    selectedClassMonitors,
    isLoadingStudents,
    handleCopyAllMssv,
  };
}
