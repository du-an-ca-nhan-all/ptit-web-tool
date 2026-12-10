import React from 'react';
import {
  ArrowDownUp,
  GraduationCap,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { SupporterRoleFilter, SupporterSortKey } from './types';

interface SupportersFilterBarProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  roleFilter: SupporterRoleFilter;
  setRoleFilter: (value: SupporterRoleFilter) => void;
  classFilter: string;
  setClassFilter: (value: string) => void;
  sortBy: SupporterSortKey;
  setSortBy: (value: SupporterSortKey) => void;
  availableClasses: string[];
  userClass: string;
  counts: {
    all: number;
    monitor: number;
    assistant: number;
  };
  isFilterActive: boolean;
  onResetFilters: () => void;
  hideClassFilter?: boolean;
}

export default function SupportersFilterBar({
  searchTerm,
  setSearchTerm,
  roleFilter,
  setRoleFilter,
  classFilter,
  setClassFilter,
  sortBy,
  setSortBy,
  availableClasses,
  userClass,
  counts,
  isFilterActive,
  onResetFilters,
  hideClassFilter = false,
}: SupportersFilterBarProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col gap-3 shrink-0">
      <div
        className={`grid grid-cols-1 ${
          hideClassFilter ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
        } gap-2.5 sm:gap-3 items-center`}
      >
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm tên, mã SV, lớp, phòng, môn..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 hover:bg-white focus:bg-white transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Class Filter */}
        {!hideClassFilter && (
          <div className="relative">
            <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 hover:bg-white cursor-pointer transition-colors"
            >
              <option value="ALL">Tất cả các lớp ({availableClasses.length} lớp)</option>
              {availableClasses.map((c) => (
                <option key={c} value={c}>
                  Lớp: {c} {userClass && c.toUpperCase() === userClass.toUpperCase() ? '(Lớp bạn)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Sort & Reset */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <ArrowDownUp className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SupporterSortKey)}
              className="w-full pl-8 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 hover:bg-white cursor-pointer transition-colors"
            >
              <option value="AMOUNT_DESC">Sắp xếp: Tiền hỗ trợ cao → thấp</option>
              <option value="ROOMS_DESC">Sắp xếp: Số phòng nhiều → ít</option>
              <option value="NAME_ASC">Sắp xếp: Tên A → Z</option>
            </select>
          </div>

          {isFilterActive && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
              title="Xóa tất cả bộ lọc"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Xóa lọc</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick role chips */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap pt-2 border-t border-slate-100 text-xs">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
          Vai trò:
        </span>
        <button
          type="button"
          onClick={() => setRoleFilter('ALL')}
          className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
            roleFilter === 'ALL'
              ? 'bg-slate-800 text-white shadow-2xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tất cả ({counts.all})
        </button>
        <button
          type="button"
          onClick={() => setRoleFilter('ASSISTANT')}
          className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            roleFilter === 'ASSISTANT'
              ? 'bg-indigo-600 text-white shadow-2xs shadow-indigo-200'
              : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
          }`}
        >
          <Users className="w-3 h-3" />
          <span>SV hỗ trợ ({counts.assistant})</span>
        </button>
        <button
          type="button"
          onClick={() => setRoleFilter('MONITOR')}
          className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            roleFilter === 'MONITOR'
              ? 'bg-emerald-600 text-white shadow-2xs shadow-emerald-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
          }`}
        >
          <UserCheck className="w-3 h-3" />
          <span>Lớp trưởng nhận ({counts.monitor})</span>
        </button>

        {!hideClassFilter &&
          userClass &&
          availableClasses.some((c) => c.toUpperCase() === userClass.toUpperCase()) && (
          <button
            type="button"
            onClick={() =>
              setClassFilter(
                classFilter.toUpperCase() === userClass.toUpperCase() ? 'ALL' : userClass
              )
            }
            className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              classFilter.toUpperCase() === userClass.toUpperCase()
                ? 'bg-blue-600 text-white shadow-2xs shadow-blue-200'
                : 'bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100'
            }`}
          >
            <GraduationCap className="w-3 h-3" />
            <span>Chỉ lớp tôi ({userClass})</span>
          </button>
        )}
      </div>
    </div>
  );
}
