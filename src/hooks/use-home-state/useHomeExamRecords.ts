'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { ExamRecord, ExamSession } from '../../types';
import { buildSessions } from '../../utils/dataModel';
import { clearEnvelopeRoomCaches } from '../../features/envelope-settlement/components/all-monitors-envelopes/roomRecordsCache';
import {
  TABS_REQUIRING_EXAM_RECORDS,
  TABS_USING_SESSION_SUMMARY,
} from './constants';
import { UseHomeExamRecordsParams } from './types';

export function useHomeExamRecords({
  activeBatch,
  filters,
  sortConfig,
  activeTab,
  effectiveUser,
  monitorClass,
  page,
  pageSize,
}: UseHomeExamRecordsParams) {
  const [records, setRecords] = useState<ExamRecord[]>([]);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const abortControllerRef = useRef<AbortController | null>(null);
  const loadedSessionsBatchRef = useRef<string | null>(null);
  const inFlightSessionsBatchRef = useRef<string | null>(null);

  // Primitive / scoped dependencies so unrelated state updates (like /api/auth/me returning
  // a fresh object for the same username, or monitorClass changing on envelope_all) never
  // abort and re-fetch exam data.
  const effectiveUsername = effectiveUser?.username || '';
  const activeBatchCode = activeBatch?.code || '';
  const isActiveBatchFlag = Boolean(activeBatch?.isActive);
  const isSessionSummaryTab = TABS_USING_SESSION_SUMMARY.includes(activeTab);
  const isPagedTab = activeTab === 'schedule' || activeTab === 'personal_schedule';
  const effectiveMonitorClass =
    activeTab === 'members' || activeTab === 'monitor' ? monitorClass : '';

  const effectiveSearch = isSessionSummaryTab ? '' : filters.search;
  const effectiveClassCode = isSessionSummaryTab ? '' : filters.classCode;
  const effectiveSubjectCode = isSessionSummaryTab ? '' : filters.subjectCode;
  const effectiveDate = isSessionSummaryTab ? '' : filters.date;
  const effectiveSortKey = isSessionSummaryTab ? '' : sortConfig?.key || '';
  const effectiveSortDir = isSessionSummaryTab ? 'asc' : sortConfig?.direction || 'asc';
  const effectivePage = isPagedTab ? page : 1;
  const effectivePageSize = isPagedTab ? pageSize : 25;

  const resetExamRecords = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    loadedSessionsBatchRef.current = null;
    inFlightSessionsBatchRef.current = null;
    clearEnvelopeRoomCaches();
    setRecords([]);
    setSessions([]);
    setTotalRecords(0);
    setTotalPages(1);
  }, []);

  // Load data from API for active batch (force = true bypasses session-summary deduplication)
  const loadDataFromApi = useCallback(
    async (batchCodeArg?: string, options?: { force?: boolean }) => {
      if (!effectiveUsername || !TABS_REQUIRING_EXAM_RECORDS.includes(activeTab)) {
        setIsLoading(false);
        return;
      }

      const forceReload = options?.force ?? Boolean(batchCodeArg);
      const currentBatchCode = batchCodeArg || activeBatchCode;

      if (isSessionSummaryTab) {
        const targetBatchParam = currentBatchCode || 'ACTIVE';

        if (!forceReload) {
          if (
            currentBatchCode &&
            loadedSessionsBatchRef.current === currentBatchCode
          ) {
            setIsLoading(false);
            return;
          }

          if (
            (currentBatchCode && inFlightSessionsBatchRef.current === currentBatchCode) ||
            (inFlightSessionsBatchRef.current === 'ACTIVE' &&
              currentBatchCode &&
              isActiveBatchFlag)
          ) {
            return;
          }
        }

        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        inFlightSessionsBatchRef.current = targetBatchParam;
        setIsLoading(true);

        try {
          const params = new URLSearchParams();
          params.set('mode', 'sessions');
          if (targetBatchParam !== 'ALL') {
            params.set('batchCode', targetBatchParam);
          }

          const res = await fetch(`/api/exam-records?${params.toString()}`, {
            cache: 'no-store',
            signal: controller.signal,
          });

          if (res.ok && !controller.signal.aborted) {
            const data = await res.json();
            if (controller.signal.aborted) return;

            const fetchedSessions: ExamSession[] = Array.isArray(data.sessions)
              ? data.sessions
              : [];
            loadedSessionsBatchRef.current = data.batchCode || targetBatchParam;
            setRecords([]);
            setSessions(fetchedSessions);
            setTotalRecords(Number(data.totalRecords) || 0);
            setTotalPages(1);
          }
        } catch (err: any) {
          if (err?.name !== 'AbortError') {
            console.error('Error loading exam sessions:', err);
          }
        } finally {
          if (inFlightSessionsBatchRef.current === targetBatchParam) {
            inFlightSessionsBatchRef.current = null;
          }
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
        return;
      }

      // Full / paged ExamRecord fetch for non-summary tabs
      loadedSessionsBatchRef.current = null;
      inFlightSessionsBatchRef.current = null;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (currentBatchCode && currentBatchCode !== 'ALL') {
          params.set('batchCode', currentBatchCode);
        }
        if (effectiveSearch) params.set('search', effectiveSearch);
        if (effectiveClassCode && effectiveClassCode !== 'ALL') {
          params.set('classCode', effectiveClassCode);
        }
        if (effectiveSubjectCode && effectiveSubjectCode !== 'ALL') {
          params.set('subjectCode', effectiveSubjectCode);
        }
        if (effectiveDate && effectiveDate !== 'ALL') {
          params.set('date', effectiveDate);
        }

        if (effectiveSortKey) {
          params.set('sortKey', effectiveSortKey);
          params.set('sortDir', effectiveSortDir);
        }

        if (activeTab === 'personal_schedule' && effectiveUsername) {
          params.set('maSV', effectiveUsername);
          params.set('includeClassmatesCount', 'true');
        } else if (
          (activeTab === 'members' || activeTab === 'monitor') &&
          effectiveMonitorClass &&
          effectiveMonitorClass !== 'ALL'
        ) {
          params.set('classCode', effectiveMonitorClass);
        }

        if (isPagedTab) {
          params.set('page', String(effectivePage));
          params.set('limit', String(effectivePageSize));
        } else {
          params.set('all', 'true');
        }

        const res = await fetch(`/api/exam-records?${params.toString()}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (res.ok && !controller.signal.aborted) {
          const data = await res.json();
          if (controller.signal.aborted) return;
          const rawRecords: ExamRecord[] = data.records || [];
          setRecords(rawRecords);
          setTotalRecords(data.total || rawRecords.length);
          setTotalPages(data.totalPages || 1);
          setSessions(buildSessions(rawRecords));
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error('Error loading exam records:', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [
      activeBatchCode,
      isActiveBatchFlag,
      isSessionSummaryTab,
      isPagedTab,
      effectiveSearch,
      effectiveClassCode,
      effectiveSubjectCode,
      effectiveDate,
      effectiveSortKey,
      effectiveSortDir,
      activeTab,
      effectiveUsername,
      effectiveMonitorClass,
      effectivePage,
      effectivePageSize,
    ]
  );

  // Clear exam records when user logs out
  useEffect(() => {
    if (!effectiveUsername) {
      resetExamRecords();
    }
  }, [effectiveUsername, resetExamRecords]);

  // Toggle postponement
  const handleToggleExamPostpone = useCallback(
    async (record: ExamRecord, newStatus: boolean) => {
      try {
        const token =
          typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
        const res = await fetch('/api/exam-records', {
          method: 'PATCH',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            id: record.id,
            maSV: record.MaSV,
            maMH: record.MaMH,
            mapThi: record.MAPTHI,
            ngayThi: record.NgayThi,
            gioThi: record.GioThi,
            isPostponed: newStatus,
          }),
        });

        if (res.ok) {
          setRecords((prev) =>
            prev.map((r) => {
              if (
                (record.id && r.id === record.id) ||
                (r.MaSV === record.MaSV &&
                  r.MaMH === record.MaMH &&
                  r.MAPTHI === record.MAPTHI &&
                  r.NgayThi === record.NgayThi &&
                  r.GioThi === record.GioThi)
              ) {
                return { ...r, isPostponed: newStatus };
              }
              return r;
            })
          );
        }
      } catch (err) {
        console.error('Error toggling postponement:', err);
      }
    },
    []
  );

  // Load records/sessions when active batch, tab, or relevant query criteria change.
  // For session-summary tabs (envelope_all / envelope), kick off immediately with batchCode=ACTIVE
  // even before /api/exam-batches resolves so there is zero waterfall delay.
  useEffect(() => {
    if (!effectiveUsername || !TABS_REQUIRING_EXAM_RECORDS.includes(activeTab)) {
      abortControllerRef.current?.abort();
      inFlightSessionsBatchRef.current = null;
      return;
    }

    if (isSessionSummaryTab) {
      loadDataFromApi(undefined, { force: false });
      return () => {
        // Keep an in-flight ACTIVE or matching batch request alive when activeBatch updates
        if (
          inFlightSessionsBatchRef.current !== 'ACTIVE' &&
          inFlightSessionsBatchRef.current !== activeBatchCode
        ) {
          abortControllerRef.current?.abort();
        }
      };
    }

    if (activeBatchCode) {
      loadDataFromApi(undefined, { force: true });
    }

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [effectiveUsername, activeBatchCode, activeTab, isSessionSummaryTab, loadDataFromApi]);

  const refreshData = useCallback(
    (batchCodeArg?: string) => {
      clearEnvelopeRoomCaches();
      return loadDataFromApi(batchCodeArg, { force: true });
    },
    [loadDataFromApi]
  );

  return {
    records,
    setRecords,
    sessions,
    setSessions,
    isLoading,
    setIsLoading,
    totalRecords,
    totalPages,
    loadDataFromApi: refreshData,
    handleToggleExamPostpone,
    resetExamRecords,
  };
}
