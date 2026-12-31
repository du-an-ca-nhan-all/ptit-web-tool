'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  DatabaseZap,
  Download,
  Pencil,
  Phone,
  PhoneOff,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  LecturerDirectoryStats,
  LecturerPhoneFilter,
  LecturerRowDto,
  LecturerSortBy,
  LecturerSortDir,
} from '../types/lecturer.types';
import { LecturerEditModal } from './LecturerEditModal';
import { LecturerCleanupModal } from './LecturerCleanupModal';

interface LecturersDirectoryScreenProps {
  isAdmin: boolean;
  onOpenGlobalJobs?: () => void;
}

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatDateTimeVn(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function LecturersDirectoryScreen({
  isAdmin,
  onOpenGlobalJobs,
}: LecturersDirectoryScreenProps) {
  const [items, setItems] = useState<LecturerRowDto[]>([]);
  const [stats, setStats] = useState<LecturerDirectoryStats>({
    total: 0,
    withPhone: 0,
    withoutPhone: 0,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const pageSize = 25;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [phoneFilter, setPhoneFilter] = useState<LecturerPhoneFilter>('all');
  const [sortBy, setSortBy] = useState<LecturerSortBy>('hoTen');
  const [sortDir, setSortDir] = useState<LecturerSortDir>('asc');

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncingBackfill, setIsSyncingBackfill] = useState(false);
  const [isCleaningGarbage, setIsCleaningGarbage] = useState(false);
  const [showCleanupModal, setShowCleanupModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [editingLecturer, setEditingLecturer] = useState<LecturerRowDto | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchLecturers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({
        search: debouncedSearch,
        phoneFilter,
        sortBy,
        sortDir,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/lecturers?${qs.toString()}`, {
        cache: 'no-store',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tải danh sách giảng viên.');

      setItems(Array.isArray(data.items) ? data.items : []);
      setStats(data.stats || { total: 0, withPhone: 0, withoutPhone: 0 });
      setTotalFiltered(data.pagination?.totalFiltered ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi tải danh sách giảng viên.');
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, phoneFilter, sortBy, sortDir, page]);

  useEffect(() => {
    fetchLecturers();
  }, [fetchLecturers]);

  const handleCopyPhone = (lec: LecturerRowDto) => {
    if (!lec.soDienThoai) return;
    navigator.clipboard?.writeText(lec.soDienThoai);
    setCopiedId(lec.id);
    setTimeout(() => setCopiedId((prev) => (prev === lec.id ? null : prev)), 1800);
  };

  const handleBackfillFromTimetable = async () => {
    setIsSyncingBackfill(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/lecturers/sync-from-timetable', {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Đồng bộ thất bại.');
      setSuccessMsg(data.message || 'Đã đồng bộ danh sách giảng viên từ TKB đã lưu.');
      await fetchLecturers();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi đồng bộ từ dữ liệu TKB đã lưu.');
    } finally {
      setIsSyncingBackfill(false);
    }
  };

  const handleCleanupGarbage = async () => {
    setIsCleaningGarbage(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/lecturers/cleanup-garbage', {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Dọn bản ghi rác thất bại.');
      setShowCleanupModal(false);
      setSuccessMsg(data.message || 'Đã dọn sạch các bản ghi rác giảng viên.');
      await fetchLecturers();
    } catch (err: any) {
      setShowCleanupModal(false);
      setErrorMsg(err?.message || 'Lỗi khi dọn bản ghi rác giảng viên.');
    } finally {
      setIsCleaningGarbage(false);
    }
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({
        search: debouncedSearch,
        phoneFilter,
        sortBy,
        sortDir,
      });
      const res = await fetch(`/api/lecturers/export?${qs.toString()}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Xuất file Excel thất bại.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const disp = res.headers.get('content-disposition') || '';
      const nameMatch = disp.match(/filename="([^"]+)"/);
      a.href = url;
      a.download = nameMatch?.[1] || 'danh-sach-giang-vien.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setSuccessMsg('Đã xuất danh sách giảng viên ra file Excel thành công!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi xuất file Excel.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-sky-950 rounded-3xl p-5 sm:p-6 text-white shadow-lg relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-cyan-400/15 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-cyan-300 text-[11px] font-bold mb-2">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Danh Bạ Giảng Viên PTIT • Tự động tổng hợp từ Job 7 & TKB</span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black tracking-tight">Danh Sách Giảng Viên</h1>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Tra cứu nhanh <b>Mã giảng viên</b>, <b>Họ và tên</b>, <b>Số điện thoại</b> và{' '}
              <b>Môn giảng dạy</b> được hệ thống thu thập tự động từ dữ liệu Thời khóa biểu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchLecturers}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={handleBackfillFromTimetable}
                  disabled={isSyncingBackfill}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                >
                  <DatabaseZap className={`w-3.5 h-3.5 ${isSyncingBackfill ? 'animate-pulse' : ''}`} />
                  <span>{isSyncingBackfill ? 'Đang đồng bộ...' : 'Đồng bộ từ TKB đã lưu'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCleanupModal(true)}
                  disabled={isCleaningGarbage}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/90 hover:bg-rose-400 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Dọn bản ghi rác</span>
                  {(stats.garbageCount ?? 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono font-black">
                      {stats.garbageCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={isExporting || stats.total === 0}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? 'Đang xuất...' : 'Xuất Excel'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Tổng số giảng viên</div>
            <div className="text-xl font-black text-slate-900 font-mono">{stats.total}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-emerald-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Có số điện thoại</div>
            <div className="text-xl font-black text-emerald-700 font-mono">{stats.withPhone}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <PhoneOff className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Chưa có SĐT</div>
            <div className="text-xl font-black text-amber-700 font-mono">{stats.withoutPhone}</div>
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo mã GV, họ tên (có/không dấu), SĐT hoặc môn giảng dạy..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'has_phone', label: 'Có SĐT' },
                { id: 'missing_phone', label: 'Chưa có SĐT' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPhoneFilter(opt.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                  phoneFilter === opt.id
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [by, dir] = e.target.value.split(':') as [LecturerSortBy, LecturerSortDir];
              setSortBy(by);
              setSortDir(dir);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="hoTen:asc">Họ và tên (A → Z)</option>
            <option value="hoTen:desc">Họ và tên (Z → A)</option>
            <option value="maGV:asc">Mã giảng viên (A → Z)</option>
            <option value="maGV:desc">Mã giảng viên (Z → A)</option>
            <option value="updatedAt:desc">Cập nhật mới nhất</option>
          </select>
        </div>
      </div>

      {/* Directory Content */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <RefreshCw className="w-7 h-7 animate-spin text-indigo-500" />
            <span className="text-xs font-semibold">Đang tải danh sách giảng viên...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <div className="text-sm font-black text-slate-800">
              {stats.total === 0
                ? 'Chưa có dữ liệu giảng viên trong hệ thống'
                : 'Không tìm thấy giảng viên nào khớp điều kiện lọc'}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              {stats.total === 0
                ? isAdmin
                  ? 'Hãy bấm "Đồng bộ từ TKB đã lưu" ở trên để trích xuất ngay từ thời khóa biểu có sẵn, hoặc chạy Job 7: SĐT & Email TKB để thu thập đầy đủ.'
                  : 'Danh sách giảng viên sẽ tự động hiển thị sau khi hệ thống hoàn tất đồng bộ dữ liệu Thời khóa biểu.'
                : 'Thử xóa từ khóa tìm kiếm hoặc chuyển bộ lọc số điện thoại về Tất cả.'}
            </p>
            {stats.total === 0 && isAdmin && onOpenGlobalJobs && (
              <button
                type="button"
                onClick={onOpenGlobalJobs}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Mở Job Global / Chạy Job 7</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-12 text-center">STT</th>
                    <th className="py-3.5 px-4 w-36">Mã giảng viên</th>
                    <th className="py-3.5 px-4">Họ và tên</th>
                    <th className="py-3.5 px-4 w-48">Số điện thoại</th>
                    <th className="py-3.5 px-4">Môn giảng dạy</th>
                    <th className="py-3.5 px-4 w-44">Cập nhật gần nhất</th>
                    {isAdmin && <th className="py-3.5 px-4 w-24 text-right">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {items.map((lec, idx) => {
                    const rowNumber = (page - 1) * pageSize + idx + 1;
                    return (
                      <tr key={lec.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 text-center font-mono text-slate-400">
                          {rowNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          {lec.maGV ? (
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/80 font-mono font-bold text-[11px]">
                              {lec.maGV}
                            </span>
                          ) : (
                            <span className="text-[11px] italic text-slate-400">Chưa có mã</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{lec.hoTen}</div>
                          {lec.ghiChu && (
                            <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                              📝 {lec.ghiChu}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {lec.soDienThoai ? (
                            <div className="flex items-center gap-1.5">
                              <a
                                href={`tel:${lec.soDienThoai}`}
                                className="font-mono font-bold text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-1"
                              >
                                <Phone className="w-3.5 h-3.5 shrink-0" />
                                <span>{lec.soDienThoai}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => handleCopyPhone(lec)}
                                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer transition"
                                title="Sao chép SĐT"
                              >
                                {copiedId === lec.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] italic text-slate-400">Chưa cập nhật</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {lec.subjects.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {lec.subjects.slice(0, 3).map((subj) => (
                                <span
                                  key={subj}
                                  className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200/70 text-[11px] font-medium"
                                >
                                  {subj}
                                </span>
                              ))}
                              {lec.subjects.length > 3 && (
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                                  +{lec.subjects.length - 3} môn
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-slate-500 font-mono">
                          {formatDateTimeVn(lec.updatedAt || lec.lastSyncedAt)}
                        </td>
                        {isAdmin && (
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setEditingLecturer(lec)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Sửa</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {items.map((lec, idx) => {
                const rowNumber = (page - 1) * pageSize + idx + 1;
                return (
                  <div key={lec.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400">#{rowNumber}</span>
                          {lec.maGV ? (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono font-bold text-[11px]">
                              {lec.maGV}
                            </span>
                          ) : (
                            <span className="text-[11px] italic text-slate-400">Chưa có mã</span>
                          )}
                        </div>
                        <div className="text-sm font-black text-slate-900 mt-1">{lec.hoTen}</div>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingLecturer(lec)}
                          className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Sửa</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      {lec.soDienThoai ? (
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${lec.soDienThoai}`}
                            className="font-mono font-bold text-emerald-700 inline-flex items-center gap-1"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{lec.soDienThoai}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyPhone(lec)}
                            className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === lec.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Chép</span>
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs italic text-slate-400">SĐT: Chưa cập nhật</span>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatDateTimeVn(lec.updatedAt || lec.lastSyncedAt)}
                      </span>
                    </div>

                    {lec.subjects.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        <BookOpen className="w-3.5 h-3.5 text-sky-500 mt-0.5 shrink-0" />
                        {lec.subjects.slice(0, 4).map((subj) => (
                          <span
                            key={subj}
                            className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200/70 text-[11px]"
                          >
                            {subj}
                          </span>
                        ))}
                        {lec.subjects.length > 4 && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                            +{lec.subjects.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    {lec.ghiChu && (
                      <div className="text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                        📝 {lec.ghiChu}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
              <div>
                Hiển thị <b>{items.length}</b> / <b>{totalFiltered}</b> giảng viên khớp bộ lọc
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Trước</span>
                </button>
                <span className="font-mono font-bold px-2">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <span>Sau</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Admin Manual Edit Modal */}
      {editingLecturer && isAdmin && (
        <LecturerEditModal
          lecturer={editingLecturer}
          onClose={() => setEditingLecturer(null)}
          onSaved={(updated) => {
            setEditingLecturer(null);
            setSuccessMsg(`Đã cập nhật thông tin giảng viên "${updated.hoTen}".`);
            fetchLecturers();
          }}
        />
      )}

      {/* Admin Garbage Cleanup Confirmation Modal */}
      {showCleanupModal && isAdmin && (
        <LecturerCleanupModal
          garbageCount={stats.garbageCount ?? 0}
          isCleaning={isCleaningGarbage}
          onClose={() => setShowCleanupModal(false)}
          onConfirm={handleCleanupGarbage}
        />
      )}
    </div>
  );
}
