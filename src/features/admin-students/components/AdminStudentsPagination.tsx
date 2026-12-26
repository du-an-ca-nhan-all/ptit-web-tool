'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface AdminStudentsPaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalStudents: number;
  isLoading: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function AdminStudentsPagination({
  page,
  totalPages,
  pageSize,
  totalStudents,
  isLoading,
  onPageChange,
  onPageSizeChange,
}: AdminStudentsPaginationProps) {
  const startIdx = totalStudents === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalStudents, page * pageSize);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-3 text-slate-600 font-medium">
        <span>
          Hiển thị{' '}
          <strong className="text-slate-900">
            {startIdx.toLocaleString('vi-VN')}–{endIdx.toLocaleString('vi-VN')}
          </strong>{' '}
          trên <strong className="text-slate-900">{totalStudents.toLocaleString('vi-VN')}</strong> sinh viên
        </span>

        <label className="inline-flex items-center gap-1.5 text-slate-500">
          <span>Số dòng:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {[20, 50, 100, 200].map((size) => (
              <option key={size} value={size}>
                {size} / trang
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={page <= 1 || isLoading}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-700 cursor-pointer"
        >
          Đầu
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || isLoading}
          className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 cursor-pointer"
          aria-label="Trang trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold tabular-nums">
          Trang {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages || isLoading}
          className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 cursor-pointer"
          aria-label="Trang sau"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages || isLoading}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold text-slate-700 cursor-pointer"
        >
          Cuối
        </button>
      </div>
    </div>
  );
}
