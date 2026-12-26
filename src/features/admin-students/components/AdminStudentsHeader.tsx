'use client';

import React from 'react';
import {
  Download,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';

interface AdminStudentsHeaderProps {
  totalAllStudents: number;
  filteredTotal: number;
  totalClasses: number;
  hasActiveFilters: boolean;
  activeBatchCode: string | null;
  isLoading: boolean;
  isExporting: boolean;
  onCreateStudent: () => void;
  onExportExcel: () => void;
  onRefresh: () => void;
}

export function AdminStudentsHeader({
  totalAllStudents,
  filteredTotal,
  totalClasses,
  hasActiveFilters,
  activeBatchCode,
  isLoading,
  isExporting,
  onCreateStudent,
  onExportExcel,
  onRefresh,
}: AdminStudentsHeaderProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-6 shadow-lg border border-indigo-500/20">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-indigo-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black tracking-tight">
                Quản Lý Toàn Bộ Sinh Viên
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-500/25 text-indigo-200 border border-indigo-400/30">
                <ShieldCheck className="w-3 h-3" /> Quản Trị Viên
              </span>
              {activeBatchCode && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/10 text-slate-200 border border-white/15">
                  Đợt thi: {activeBatchCode}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Trung tâm quản trị chuyên sâu toàn bộ hồ sơ sinh viên, tài khoản hệ thống, liên kết cổng trường, Telegram và kết quả học tập.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs">
              <span className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/10 font-bold">
                Toàn hệ thống: <strong className="text-indigo-200">{totalAllStudents.toLocaleString('vi-VN')}</strong> SV ·{' '}
                <strong className="text-sky-200">{totalClasses}</strong> lớp
              </span>
              {hasActiveFilters && (
                <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-100 font-bold">
                  Đang khớp bộ lọc: <strong>{filteredTotal.toLocaleString('vi-VN')}</strong> /{' '}
                  {totalAllStudents.toLocaleString('vi-VN')} SV
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCreateStudent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Thêm Sinh Viên</span>
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            disabled={isExporting || filteredTotal === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            title="Xuất toàn bộ danh sách đang khớp bộ lọc ra tệp Excel (.xlsx) đầy đủ cột"
          >
            <Download className={`w-4 h-4 ${isExporting ? 'animate-bounce' : ''}`} />
            <span>{isExporting ? 'Đang xuất...' : `Xuất Excel (${filteredTotal})`}</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white text-xs font-bold border border-white/15 transition-colors cursor-pointer"
            title="Tải lại dữ liệu và thống kê"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
        </div>
      </div>
    </div>
  );
}
