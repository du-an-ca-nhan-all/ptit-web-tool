'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COLUMN_PRESETS,
  COLUMN_PRESET_STORAGE_KEY,
  COLUMN_VISIBILITY_STORAGE_KEY,
  DEFAULT_ADMIN_STUDENTS_FILTERS,
} from '../constants/columns';
import type {
  AdminClassOption,
  AdminStudentColumnKey,
  AdminStudentDetail,
  AdminStudentRow,
  AdminStudentsFilterState,
  AdminStudentsListResponse,
  AdminStudentsStats,
  ColumnPresetKey,
  StatsScope,
} from '../types/adminStudents.types';

export interface AdminToastMessage {
  type: 'success' | 'error';
  text: string;
}

export interface ResetPasswordTarget {
  username: string;
  fullName: string;
  lop: string;
}

export function buildAdminStudentsQueryParams(
  filters: AdminStudentsFilterState,
  options?: { page?: number; limit?: number; batchCode?: string }
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.classCode !== 'ALL') params.set('classCode', filters.classCode);
  if (filters.status !== 'ALL') params.set('status', filters.status);
  if (filters.gender !== 'ALL') params.set('gender', filters.gender);
  if (filters.accountState !== 'ALL') params.set('accountState', filters.accountState);
  if (filters.accountActive !== 'ALL') params.set('accountActive', filters.accountActive);
  if (filters.passwordState !== 'ALL') params.set('passwordState', filters.passwordState);
  if (filters.role !== 'ALL') params.set('role', filters.role);
  if (filters.loginRecency !== 'ALL') params.set('loginRecency', filters.loginRecency);
  if (filters.phoneState !== 'ALL') params.set('phoneState', filters.phoneState);
  if (filters.emailState !== 'ALL') params.set('emailState', filters.emailState);
  if (filters.cccdState !== 'ALL') params.set('cccdState', filters.cccdState);
  if (filters.qldttxStatus !== 'ALL') params.set('qldttxStatus', filters.qldttxStatus);
  if (filters.slinkStatus !== 'ALL') params.set('slinkStatus', filters.slinkStatus);
  if (filters.lmsStatus !== 'ALL') params.set('lmsStatus', filters.lmsStatus);
  if (filters.telegramState !== 'ALL') params.set('telegramState', filters.telegramState);
  if (filters.defaultPwdStatus !== 'ALL') params.set('defaultPwdStatus', filters.defaultPwdStatus);
  if (filters.hasExams !== 'ALL') params.set('hasExams', filters.hasExams);
  if (filters.hasGrades !== 'ALL') params.set('hasGrades', filters.hasGrades);
  params.set('sortBy', filters.sortBy);
  params.set('sortDir', filters.sortDir);
  if (options?.page) params.set('page', String(options.page));
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.batchCode) params.set('batchCode', options.batchCode);
  return params;
}

export function useAdminStudents(activeBatchCode?: string | null) {
  const [filters, setFilters] = useState<AdminStudentsFilterState>(DEFAULT_ADMIN_STUDENTS_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [classes, setClasses] = useState<AdminClassOption[]>([]);
  const [globalStats, setGlobalStats] = useState<AdminStudentsStats | null>(null);
  const [filteredStats, setFilteredStats] = useState<AdminStudentsStats | null>(null);
  const [hasActiveFilters, setHasActiveFilters] = useState(false);
  const [resolvedBatchCode, setResolvedBatchCode] = useState<string | null>(
    activeBatchCode || null
  );
  const [totalStudents, setTotalStudents] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statsScope, setStatsScope] = useState<StatsScope>('GLOBAL');
  const [columnPreset, setColumnPreset] = useState<ColumnPresetKey>('OVERVIEW');
  const [visibleColumns, setVisibleColumns] = useState<AdminStudentColumnKey[]>(
    COLUMN_PRESETS.OVERVIEW.columns
  );

  // Detail Drawer & Modals
  const [detailMaSV, setDetailMaSV] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<AdminStudentDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'CREATE' | 'EDIT';
    student: AdminStudentRow | null;
  }>({ open: false, mode: 'CREATE', student: null });

  const [accountModalStudent, setAccountModalStudent] = useState<AdminStudentRow | null>(null);
  const [syncModalStudent, setSyncModalStudent] = useState<AdminStudentRow | null>(null);
  const [deleteModalStudent, setDeleteModalStudent] = useState<AdminStudentRow | null>(null);
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null);
  const [checkingDefaultPwdMaSV, setCheckingDefaultPwdMaSV] = useState<string | null>(null);

  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  // Hydrate column visibility from sessionStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedPreset = sessionStorage.getItem(COLUMN_PRESET_STORAGE_KEY) as ColumnPresetKey | null;
      if (savedPreset && savedPreset in COLUMN_PRESETS) {
        setColumnPreset(savedPreset);
      }
      const savedCols = sessionStorage.getItem(COLUMN_VISIBILITY_STORAGE_KEY);
      if (savedCols) {
        const parsed = JSON.parse(savedCols);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setVisibleColumns(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  // Debounce search input into filters.search
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (prev.search === searchInput) return prev;
        setPage(1);
        return { ...prev, search: searchInput };
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset statsScope back to GLOBAL when all filters are cleared
  useEffect(() => {
    if (!hasActiveFilters && statsScope === 'FILTERED') {
      setStatsScope('GLOBAL');
    }
  }, [hasActiveFilters, statsScope]);

  const fetchStudents = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = buildAdminStudentsQueryParams(filters, {
        page,
        limit: pageSize,
        batchCode: activeBatchCode || undefined,
      });
      const res = await fetch(`/api/admin/students?${params.toString()}`, {
        cache: 'no-store',
      });
      const data: AdminStudentsListResponse & { error?: string } = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tải danh sách sinh viên quản trị');
      }
      setStudents(data.students || []);
      setClasses(data.classes || []);
      setGlobalStats(data.globalStats || null);
      setFilteredStats(data.filteredStats || null);
      setHasActiveFilters(Boolean(data.hasActiveFilters));
      setResolvedBatchCode(data.activeBatchCode || null);
      setTotalStudents(data.pagination?.total ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setLoadError(err?.message || 'Lỗi tải dữ liệu');
    } finally {
      setIsLoading(false);
    }
  }, [filters, page, pageSize, activeBatchCode]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const fetchStudentDetail = useCallback(
    async (maSV: string) => {
      setDetailMaSV(maSV);
      setIsLoadingDetail(true);
      try {
        const qs = activeBatchCode ? `?batchCode=${encodeURIComponent(activeBatchCode)}` : '';
        const res = await fetch(`/api/admin/students/${encodeURIComponent(maSV)}${qs}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Không thể tải hồ sơ chi tiết sinh viên');
        }
        setDetailData(data.detail);
      } catch (err: any) {
        showToast('error', err?.message || 'Lỗi tải hồ sơ chi tiết');
        setDetailMaSV(null);
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [activeBatchCode, showToast]
  );

  const closeDetailDrawer = useCallback(() => {
    setDetailMaSV(null);
    setDetailData(null);
  }, []);

  const updateFilter = useCallback(
    <K extends keyof AdminStudentsFilterState>(key: K, value: AdminStudentsFilterState[K]) => {
      setPage(1);
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const applyFilterPatch = useCallback((patch: Partial<AdminStudentsFilterState>) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAllFilters = useCallback(() => {
    setSearchInput('');
    setPage(1);
    setStatsScope('GLOBAL');
    setFilters(DEFAULT_ADMIN_STUDENTS_FILTERS);
  }, []);

  const applyColumnPreset = useCallback((preset: ColumnPresetKey) => {
    const nextCols = COLUMN_PRESETS[preset].columns;
    setColumnPreset(preset);
    setVisibleColumns(nextCols);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(COLUMN_PRESET_STORAGE_KEY, preset);
        sessionStorage.setItem(COLUMN_VISIBILITY_STORAGE_KEY, JSON.stringify(nextCols));
      } catch {
        // Ignore storage write errors
      }
    }
  }, []);

  const toggleColumn = useCallback((key: AdminStudentColumnKey) => {
    setVisibleColumns((prev) => {
      const exists = prev.includes(key);
      if (exists && prev.length === 1) return prev;
      const next = exists ? prev.filter((c) => c !== key) : [...prev, key];
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(COLUMN_VISIBILITY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage write errors
        }
      }
      return next;
    });
  }, []);

  const handleExportExcel = useCallback(async () => {
    setIsExporting(true);
    try {
      const params = buildAdminStudentsQueryParams(filters, {
        batchCode: activeBatchCode || undefined,
      });
      const res = await fetch(`/api/admin/students/export?${params.toString()}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Xuất tệp Excel thất bại');
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const fileMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename = fileMatch?.[1] || `danh-sach-sinh-vien-admin.xlsx`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('success', `Đã xuất tệp Excel "${filename}" thành công.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Lỗi khi xuất tệp Excel');
    } finally {
      setIsExporting(false);
    }
  }, [filters, activeBatchCode, showToast]);

  const refreshAfterMutation = useCallback(
    async (message?: string, refreshDetailForMaSV?: string | null) => {
      if (message) showToast('success', message);
      await fetchStudents();
      if (refreshDetailForMaSV && detailMaSV === refreshDetailForMaSV) {
        await fetchStudentDetail(refreshDetailForMaSV);
      }
    },
    [detailMaSV, fetchStudentDetail, fetchStudents, showToast]
  );

  const handleCheckDefaultPassword = useCallback(
    async (student: AdminStudentRow) => {
      if (checkingDefaultPwdMaSV) return;
      setCheckingDefaultPwdMaSV(student.maSV);
      try {
        const res = await fetch(
          `/api/admin/students/${encodeURIComponent(student.maSV)}/check-default-password`,
          { method: 'POST' }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Không thể kiểm tra mật khẩu mặc định QLDTTX');
        }
        await refreshAfterMutation(
          `${student.maSV}: ${data.message || 'Đã hoàn tất kiểm tra mật khẩu mặc định QLDTTX.'}`,
          student.maSV
        );
      } catch (err: any) {
        showToast('error', err?.message || 'Lỗi khi kiểm tra mật khẩu mặc định QLDTTX');
        await fetchStudents();
        if (detailMaSV === student.maSV) {
          await fetchStudentDetail(student.maSV);
        }
      } finally {
        setCheckingDefaultPwdMaSV(null);
      }
    },
    [checkingDefaultPwdMaSV, detailMaSV, fetchStudentDetail, fetchStudents, refreshAfterMutation, showToast]
  );

  const displayedStats = useMemo(() => {
    if (statsScope === 'FILTERED' && hasActiveFilters && filteredStats) {
      return filteredStats;
    }
    return globalStats;
  }, [statsScope, hasActiveFilters, filteredStats, globalStats]);

  return {
    filters,
    searchInput,
    setSearchInput,
    page,
    setPage,
    pageSize,
    setPageSize: (size: number) => {
      setPage(1);
      setPageSize(size);
    },
    students,
    classes,
    globalStats,
    filteredStats,
    displayedStats,
    statsScope,
    setStatsScope,
    hasActiveFilters,
    resolvedBatchCode,
    totalStudents,
    totalPages,
    isLoading,
    isExporting,
    loadError,
    columnPreset,
    visibleColumns,
    applyColumnPreset,
    toggleColumn,
    updateFilter,
    applyFilterPatch,
    resetAllFilters,
    fetchStudents,
    handleExportExcel,
    detailMaSV,
    detailData,
    isLoadingDetail,
    openDetailDrawer: fetchStudentDetail,
    closeDetailDrawer,
    formModalState,
    openCreateModal: () => setFormModalState({ open: true, mode: 'CREATE', student: null }),
    openEditModal: (student: AdminStudentRow) =>
      setFormModalState({ open: true, mode: 'EDIT', student }),
    closeFormModal: () => setFormModalState({ open: false, mode: 'CREATE', student: null }),
    accountModalStudent,
    setAccountModalStudent,
    syncModalStudent,
    setSyncModalStudent,
    deleteModalStudent,
    setDeleteModalStudent,
    resetTarget,
    setResetTarget,
    checkingDefaultPwdMaSV,
    handleCheckDefaultPassword,
    toast,
    showToast,
    refreshAfterMutation,
  };
}
