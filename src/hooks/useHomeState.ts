'use client';

import { useMemo, useEffect, useCallback, useRef } from 'react';
import { ExamBatchItem, LoginUser } from '../types';
import { getInitialHomeState } from '../types/navigation';
import { fetchPricingFromBackend } from '../config/pricingConfig';
import {
  fetchEnvelopeAssignments,
  resetEnvelopeAssignmentsCache,
} from '../config/envelopeAssignmentConfig';
import {
  ENVELOPE_DATA_TABS,
  TABS_REQUIRING_EXAM_RECORDS,
} from './use-home-state/constants';
import { clearRuntimeCaches } from '../lib/browserStorageCleanup';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useExamBatches } from '../features/exam-schedule/hooks/useExamBatches';
import { useClassMonitor } from '../features/classes-monitor/hooks/useClassMonitor';
import { useExternalPortalData } from '../features/external-portal/hooks/useExternalPortalData';
import { useAnnouncements } from '../features/announcements/hooks/useAnnouncements';
import { useMyWaterSupportCount } from '../features/envelope-settlement/hooks/useMyWaterSupportCount';
import { useHomeNavigation } from './use-home-state/useHomeNavigation';
import { useHomeExamRecords } from './use-home-state/useHomeExamRecords';
import { useHomeAuthActions } from './use-home-state/useHomeAuthActions';

export function useHomeState() {
  const initialState = useMemo(getInitialHomeState, []);

  // 1. Domain sub-hooks
  const auth = useAuth();
  const batches = useExamBatches();
  const monitor = useClassMonitor(initialState.monitorClass);
  const externalPortal = useExternalPortalData();
  const { announcements, setAnnouncements } = useAnnouncements({
    enabled: Boolean(auth.currentUser),
    username: auth.currentUser?.username,
    activeRole: auth.activeRole,
  });
  const waterSupportCount = useMyWaterSupportCount(
    auth.currentUser,
    batches.activeBatch?.code
  );

  const { currentUser, setCurrentUser, applySessionUser, setAuthError } = auth;
  const { setExamBatches, activeBatch, setActiveBatch } = batches;
  const { monitorClass, setMonitorClass, setLoginUsers, fetchMonitorsData } = monitor;
  const { setCourseCompareData } = externalPortal;

  // Keep monitorClass aligned when the authenticated user changes (login / impersonate / logout)
  const previousUsernameRef = useRef<string | null>(currentUser?.username || null);
  useEffect(() => {
    const nextUsername = currentUser?.username || null;
    if (previousUsernameRef.current !== nextUsername) {
      previousUsernameRef.current = nextUsername;
      setMonitorClass(currentUser?.lop || '');
      return;
    }
    if (!monitorClass && currentUser?.lop) {
      setMonitorClass(currentUser.lop);
    }
  }, [currentUser?.username, currentUser?.lop, monitorClass, setMonitorClass]);

  // 2. Navigation, Filters, Sorting & Pagination
  const nav = useHomeNavigation({
    initialState,
    isAdmin: auth.isAdmin,
    canAccessMonitorTools: auth.canAccessMonitorTools,
    monitorClass,
    setMonitorClass,
    currentUser,
  });

  // 3. Exam Schedule & Records
  const examRecords = useHomeExamRecords({
    activeBatch,
    filters: nav.filters,
    sortConfig: nav.sortConfig,
    activeTab: nav.activeTab,
    effectiveUser: auth.effectiveUser,
    monitorClass,
    page: nav.page,
    pageSize: nav.pageSize,
  });

  const { resetExamRecords, setIsLoading } = examRecords;

  const resetSessionData = useCallback(() => {
    resetExamRecords();
    setExamBatches([]);
    setActiveBatch(null);
    setLoginUsers([]);
    setCourseCompareData(null);
    setAnnouncements([]);
    setMonitorClass('');
  }, [
    resetExamRecords,
    setExamBatches,
    setActiveBatch,
    setLoginUsers,
    setCourseCompareData,
    setAnnouncements,
    setMonitorClass,
  ]);

  // 4. Role Switching, Impersonation & Logout
  const authActions = useHomeAuthActions({
    currentUser,
    setCurrentUser,
    applySessionUser,
    activeRole: auth.activeRole,
    setActiveRole: auth.setActiveRole,
    userRoles: auth.userRoles,
    activeTab: nav.activeTab,
    handleTabChange: nav.handleTabChange,
    setMonitorClass,
    resetSessionData,
  });

  const handleLoginSuccess = useCallback(
    (user: LoginUser) => {
      setAuthError(null);
      resetEnvelopeAssignmentsCache(true);
      resetSessionData();
      void clearRuntimeCaches();
      applySessionUser(user, { resetRole: true });
      setMonitorClass(user.lop || '');
    },
    [setAuthError, resetSessionData, applySessionUser, setMonitorClass]
  );

  const { setIsMounted } = nav;

  // Mark mounted immediately
  useEffect(() => {
    setIsMounted(true);
  }, [setIsMounted]);

  // Fetch authenticated initial data only when user is logged in (keeps logged-out storage 100% clean)
  const activeUsername = currentUser?.username || null;
  const activeTabRef = useRef(nav.activeTab);
  activeTabRef.current = nav.activeTab;

  useEffect(() => {
    if (!activeUsername) {
      resetSessionData();
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    fetchPricingFromBackend().catch((err) => console.warn("[useHomeState] Non-fatal async error:", err));
    fetchMonitorsData().catch((err) => console.warn("[useHomeState] Non-fatal async error:", err));

    // Pre-fetch envelope assignments in parallel when landing on an envelope/settlement tab
    if (ENVELOPE_DATA_TABS.includes(activeTabRef.current)) {
      fetchEnvelopeAssignments().catch((err) =>
        console.warn("[useHomeState] Non-fatal async error:", err)
      );
    }

    // Fetch batches
    let hasResolvedActiveBatch = false;
    fetch('/api/exam-batches', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        if (d?.batches) {
          setExamBatches(d.batches);
          const active = d.batches.find((b: ExamBatchItem) => b.isActive);
          hasResolvedActiveBatch = Boolean(active);
          setActiveBatch(active || null);
        }
      })
      .catch((err) => console.warn("[useHomeState] Non-fatal async error:", err))
      .finally(() => {
        if (cancelled) return;
        const tabNeedsRecords = TABS_REQUIRING_EXAM_RECORDS.includes(activeTabRef.current);
        if (!hasResolvedActiveBatch || !tabNeedsRecords) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeUsername, fetchMonitorsData, setExamBatches, setActiveBatch, setIsLoading, resetSessionData]);

  const hasExamSchedule =
    batches.hasActiveBatch &&
    ((activeBatch?.totalRecords ?? 0) > 0 ||
      examRecords.totalRecords > 0 ||
      examRecords.records.length > 0);

  return {
    // Mounting & Loading
    isMounted: nav.isMounted,
    isLoading: examRecords.isLoading,
    setIsLoading: examRecords.setIsLoading,

    // Auth & Roles
    currentUser,
    setCurrentUser,
    applySessionUser,
    handleLoginSuccess,
    effectiveUser: auth.effectiveUser,
    activeRole: auth.activeRole,
    setActiveRole: auth.setActiveRole,
    userRoles: auth.userRoles,
    isAdmin: auth.isAdmin,
    isMonitor: auth.isMonitor,
    canAccessMonitorTools: auth.canAccessMonitorTools,
    canImpersonate: auth.canImpersonate,
    authError: auth.authError,
    setAuthError: auth.setAuthError,
    isVerifyingAuth: auth.isVerifyingAuth,
    ...authActions,

    // Navigation & Tabs
    activeTab: nav.activeTab,
    setActiveTab: nav.setActiveTab,
    profileSubTab: nav.profileSubTab,
    setProfileSubTab: nav.setProfileSubTab,
    isMobileMenuOpen: nav.isMobileMenuOpen,
    setIsMobileMenuOpen: nav.setIsMobileMenuOpen,
    isProfileOpen: nav.isProfileOpen,
    setIsProfileOpen: nav.setIsProfileOpen,
    profileInitialTab: nav.profileInitialTab,
    setProfileInitialTab: nav.setProfileInitialTab,
    handleTabChange: nav.handleTabChange,

    // Batches
    examBatches: batches.examBatches,
    setExamBatches,
    activeBatch,
    setActiveBatch,
    hasActiveBatch: batches.hasActiveBatch,
    hasExamSchedule,

    // Schedule & Records
    records: examRecords.records,
    setRecords: examRecords.setRecords,
    baseRecords: examRecords.records,
    filteredRecords: examRecords.records,
    sessions: examRecords.sessions,
    setSessions: examRecords.setSessions,
    page: nav.page,
    setPage: nav.setPage,
    pageSize: nav.pageSize,
    setPageSize: nav.setPageSize,
    totalRecords: examRecords.totalRecords,
    totalPages: examRecords.totalPages,
    selectedExamRoom: nav.selectedExamRoom,
    setSelectedExamRoom: nav.setSelectedExamRoom,
    loadDataFromApi: examRecords.loadDataFromApi,
    handleToggleExamPostpone: examRecords.handleToggleExamPostpone,

    // Filters & Sorting
    filters: nav.filters,
    setFilters: nav.setFilters,
    searchInput: nav.searchInput,
    setSearchInput: nav.setSearchInput,
    sortConfig: nav.sortConfig,
    setSortConfig: nav.setSortConfig,
    classes: nav.filterMeta.classes,
    subjects: nav.filterMeta.subjects,
    dates: nav.filterMeta.dates,

    // Classes & Monitor
    monitorClass,
    setMonitorClass,
    loginUsers: monitor.loginUsers,
    setLoginUsers: monitor.setLoginUsers,
    confirmStudentId: monitor.confirmStudentId,
    setConfirmStudentId: monitor.setConfirmStudentId,
    confirmClassCode: monitor.confirmClassCode,
    setConfirmClassCode: monitor.setConfirmClassCode,
    isClassGroupOpen: monitor.isClassGroupOpen,
    setIsClassGroupOpen: monitor.setIsClassGroupOpen,
    isLoadingMonitors: monitor.isLoadingMonitors,
    fetchMonitorsData,

    // External Portal & Course Compare
    courseCompareData: externalPortal.courseCompareData,
    fetchCourseCompareData: externalPortal.fetchCourseCompareData,

    // Announcements
    announcements,

    // Personal Water Support
    waterSupportCount,
  };
}
