'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Columns3,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ADMIN_STUDENT_COLUMNS,
  COLUMN_PRESETS,
  DEFAULT_ADMIN_STUDENTS_FILTERS,
  DEFAULT_PASSWORD_STATUS_LABELS,
  STUDENT_STATUS_LABELS,
} from '../constants/columns';
import type {
  AdminClassOption,
  AdminStudentColumnKey,
  AdminStudentsFilterState,
  AdminStudentsSortBy,
  ColumnPresetKey,
} from '../types/adminStudents.types';

interface AdminStudentsFiltersBarProps {
  filters: AdminStudentsFilterState;
  searchInput: string;
  classes: AdminClassOption[];
  hasActiveFilters: boolean;
  columnPreset: ColumnPresetKey;
  visibleColumns: AdminStudentColumnKey[];
  onSearchInputChange: (val: string) => void;
  onUpdateFilter: <K extends keyof AdminStudentsFilterState>(
    key: K,
    val: AdminStudentsFilterState[K]
  ) => void;
  onResetAll: () => void;
  onApplyPreset: (preset: ColumnPresetKey) => void;
  onToggleColumn: (key: AdminStudentColumnKey) => void;
}

const SELECT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500';

export function AdminStudentsFiltersBar({
  filters,
  searchInput,
  classes,
  hasActiveFilters,
  columnPreset,
  visibleColumns,
  onSearchInputChange,
  onUpdateFilter,
  onResetAll,
  onApplyPreset,
  onToggleColumn,
}: AdminStudentsFiltersBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showColumnsPopover, setShowColumnsPopover] = useState(false);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: keyof AdminStudentsFilterState; label: string }> = [];
    if (filters.search) chips.push({ key: 'search', label: `Từ khóa: "${filters.search}"` });
    if (filters.classCode !== 'ALL') {
      chips.push({
        key: 'classCode',
        label: filters.classCode === 'UNASSIGNED' ? 'Lớp: Chưa phân lớp' : `Lớp: ${filters.classCode}`,
      });
    }
    if (filters.status !== 'ALL') {
      chips.push({
        key: 'status',
        label: `Trạng thái: ${STUDENT_STATUS_LABELS[filters.status]?.label || filters.status}`,
      });
    }
    if (filters.gender !== 'ALL') {
      chips.push({
        key: 'gender',
        label: `Giới tính: ${filters.gender === 'UNKNOWN' ? 'Chưa rõ' : filters.gender}`,
      });
    }
    if (filters.accountState !== 'ALL') {
      chips.push({
        key: 'accountState',
        label: filters.accountState === 'HAS_ACCOUNT' ? 'Đã có tài khoản' : 'Chưa có tài khoản',
      });
    }
    if (filters.accountActive !== 'ALL') {
      chips.push({
        key: 'accountActive',
        label: filters.accountActive === 'ACTIVE' ? 'TK: Hoạt động' : 'TK: Bị khóa',
      });
    }
    if (filters.passwordState !== 'ALL') {
      chips.push({
        key: 'passwordState',
        label: filters.passwordState === 'HAS_PASSWORD' ? 'Đã đặt MK' : 'Chưa đặt MK',
      });
    }
    if (filters.role !== 'ALL') {
      const roleMap = {
        admin: 'Vai trò: Admin',
        lop_truong: 'Vai trò: Lớp trưởng',
        sinh_vien_only: 'Vai trò: Chỉ Sinh viên',
      };
      chips.push({ key: 'role', label: roleMap[filters.role] });
    }
    if (filters.loginRecency !== 'ALL') {
      const loginMap = {
        LOGGED_IN: 'Đã từng đăng nhập',
        NEVER: 'Chưa từng đăng nhập',
        LAST_7D: 'Đăng nhập 7 ngày qua',
        LAST_30D: 'Đăng nhập 30 ngày qua',
      };
      chips.push({ key: 'loginRecency', label: loginMap[filters.loginRecency] });
    }
    if (filters.phoneState !== 'ALL') {
      chips.push({
        key: 'phoneState',
        label: filters.phoneState === 'HAS' ? 'Có SĐT' : 'Thiếu SĐT',
      });
    }
    if (filters.emailState !== 'ALL') {
      chips.push({
        key: 'emailState',
        label: filters.emailState === 'HAS' ? 'Có Email' : 'Thiếu Email',
      });
    }
    if (filters.cccdState !== 'ALL') {
      chips.push({
        key: 'cccdState',
        label: filters.cccdState === 'HAS' ? 'Có CMND/CCCD' : 'Thiếu CMND/CCCD',
      });
    }
    if (filters.qldttxStatus !== 'ALL') {
      chips.push({ key: 'qldttxStatus', label: `QLDTTX: ${filters.qldttxStatus}` });
    }
    if (filters.slinkStatus !== 'ALL') {
      chips.push({ key: 'slinkStatus', label: `S-Link: ${filters.slinkStatus}` });
    }
    if (filters.lmsStatus !== 'ALL') {
      chips.push({ key: 'lmsStatus', label: `LMS: ${filters.lmsStatus}` });
    }
    if (filters.telegramState !== 'ALL') {
      const tgMap = {
        ENABLED: 'Telegram: Đang bật',
        DISABLED: 'Telegram: Đã tắt',
        NONE: 'Telegram: Chưa cấu hình',
      };
      chips.push({ key: 'telegramState', label: tgMap[filters.telegramState] });
    }
    if (filters.defaultPwdStatus !== 'ALL') {
      const dpLabel =
        DEFAULT_PASSWORD_STATUS_LABELS[filters.defaultPwdStatus]?.label ||
        filters.defaultPwdStatus;
      chips.push({ key: 'defaultPwdStatus', label: `MK mặc định QLDT: ${dpLabel}` });
    }
    if (filters.hasExams !== 'ALL') {
      chips.push({
        key: 'hasExams',
        label: filters.hasExams === 'YES' ? 'Có lịch thi' : 'Không có lịch thi',
      });
    }
    if (filters.hasGrades !== 'ALL') {
      chips.push({
        key: 'hasGrades',
        label: filters.hasGrades === 'YES' ? 'Có bảng điểm' : 'Chưa có bảng điểm',
      });
    }
    return chips;
  }, [filters]);

  const removeChip = (key: keyof AdminStudentsFilterState) => {
    if (key === 'search') {
      onSearchInputChange('');
    }
    onUpdateFilter(key, DEFAULT_ADMIN_STUDENTS_FILTERS[key]);
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs p-3.5 sm:p-4 flex flex-col gap-3">
      {/* Row 1: Search + Core Filters + Sort + Advanced + Columns */}
      <div className="flex flex-col xl:flex-row gap-2.5">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Tìm theo Mã SV, Họ tên, SĐT, Email, CMND/CCCD, Lớp, Ghi chú..."
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs sm:text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchInputChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Xóa từ khóa"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:flex xl:items-center gap-2">
          <select
            value={filters.classCode}
            onChange={(e) => onUpdateFilter('classCode', e.target.value)}
            className={`${SELECT_CLASS} xl:w-44`}
            aria-label="Lọc theo lớp"
          >
            <option value="ALL">Tất cả lớp ({classes.length})</option>
            <option value="UNASSIGNED">— Chưa phân lớp —</option>
            {classes.map((c) => (
              <option key={c.classCode} value={c.classCode}>
                {c.classCode} ({c.count})
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => onUpdateFilter('status', e.target.value)}
            className={`${SELECT_CLASS} xl:w-36`}
            aria-label="Lọc theo trạng thái học tập"
          >
            <option value="ALL">Mọi trạng thái</option>
            <option value="DANG_HOC">Đang học</option>
            <option value="BAO_LUU">Bảo lưu</option>
            <option value="NGHI_HOC">Nghỉ học</option>
            <option value="CHUYEN_LOP">Chuyển lớp</option>
          </select>

          <div className="flex items-center gap-1">
            <select
              value={filters.sortBy}
              onChange={(e) => onUpdateFilter('sortBy', e.target.value as AdminStudentsSortBy)}
              className={`${SELECT_CLASS} xl:w-36`}
              aria-label="Tiêu chí sắp xếp"
            >
              <option value="maLop">Sắp xếp: Lớp</option>
              <option value="maSV">Sắp xếp: Mã SV</option>
              <option value="ten">Sắp xếp: Tên</option>
              <option value="lastLogin">Sắp xếp: Đăng nhập cuối</option>
              <option value="gpa">Sắp xếp: GPA</option>
              <option value="createdAt">Sắp xếp: Ngày tạo</option>
            </select>
            <button
              type="button"
              onClick={() =>
                onUpdateFilter('sortDir', filters.sortDir === 'asc' ? 'desc' : 'asc')
              }
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer shrink-0"
              title={filters.sortDir === 'asc' ? 'Đang tăng dần — bấm để đổi' : 'Đang giảm dần — bấm để đổi'}
            >
              {filters.sortDir === 'asc' ? (
                <ArrowUpNarrowWide className="w-4 h-4" />
              ) : (
                <ArrowDownWideNarrow className="w-4 h-4" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              showAdvanced
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Bộ Lọc Sâu</span>
            {activeChips.length > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  showAdvanced ? 'bg-white/25 text-white' : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                {activeChips.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Column Presets + Column Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
            Nhóm cột:
          </span>
          {(Object.keys(COLUMN_PRESETS) as ColumnPresetKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onApplyPreset(key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                columnPreset === key
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {COLUMN_PRESETS[key].label}
            </button>
          ))}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowColumnsPopover((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
          >
            <Columns3 className="w-3.5 h-3.5 text-indigo-600" />
            <span>Tùy chỉnh cột ({visibleColumns.length}/{ADMIN_STUDENT_COLUMNS.length})</span>
          </button>

          {showColumnsPopover && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-30">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold text-slate-800">Chọn cột hiển thị</span>
                <button
                  type="button"
                  onClick={() => setShowColumnsPopover(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {ADMIN_STUDENT_COLUMNS.map((col) => {
                  const checked = visibleColumns.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleColumn(col.key)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Multi-Dimensional Advanced Filter Panel */}
      {showAdvanced && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 bg-slate-50/50 -mx-3.5 sm:-mx-4 px-3.5 sm:px-4 pb-1 rounded-b-2xl">
          {/* Account Filters */}
          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-extrabold text-indigo-700 uppercase tracking-wider flex items-center gap-1">
              <Filter className="w-3 h-3" /> Tài Khoản & Quyền
            </div>
            <select
              value={filters.accountState}
              onChange={(e) => onUpdateFilter('accountState', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Tài khoản: Tất cả</option>
              <option value="HAS_ACCOUNT">Đã có tài khoản</option>
              <option value="NO_ACCOUNT">Chưa có tài khoản</option>
            </select>
            <select
              value={filters.accountActive}
              onChange={(e) => onUpdateFilter('accountActive', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Trạng thái TK: Tất cả</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đang bị khóa</option>
            </select>
            <select
              value={filters.passwordState}
              onChange={(e) => onUpdateFilter('passwordState', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Mật khẩu: Tất cả</option>
              <option value="HAS_PASSWORD">Đã đặt mật khẩu</option>
              <option value="NO_PASSWORD">Chưa đặt mật khẩu</option>
            </select>
            <select
              value={filters.role}
              onChange={(e) => onUpdateFilter('role', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Vai trò: Tất cả</option>
              <option value="admin">Quản trị viên (Admin)</option>
              <option value="lop_truong">Lớp trưởng</option>
              <option value="sinh_vien_only">Chỉ Sinh viên</option>
            </select>
            <select
              value={filters.loginRecency}
              onChange={(e) => onUpdateFilter('loginRecency', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Đăng nhập: Tất cả</option>
              <option value="LOGGED_IN">Đã từng đăng nhập</option>
              <option value="NEVER">Chưa từng đăng nhập</option>
              <option value="LAST_7D">Hoạt động 7 ngày qua</option>
              <option value="LAST_30D">Hoạt động 30 ngày qua</option>
            </select>
            <select
              value={filters.defaultPwdStatus}
              onChange={(e) => onUpdateFilter('defaultPwdStatus', e.target.value as any)}
              className={SELECT_CLASS}
              aria-label="Lọc theo trạng thái mật khẩu mặc định QLDTTX"
            >
              <option value="ALL">MK mặc định QLDTTX: Tất cả</option>
              <option value="USING_DEFAULT">Đang dùng MK mặc định</option>
              <option value="CHANGED">Đã đổi mật khẩu</option>
              <option value="UNCHECKED">Chưa kiểm tra</option>
              <option value="INVALID_DOB">Thiếu/Sai ngày sinh</option>
              <option value="ERROR">Lỗi kiểm tra</option>
            </select>
          </div>

          {/* Profile & Contact Completeness */}
          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider">
              Hồ Sơ & Liên Hệ
            </div>
            <select
              value={filters.gender}
              onChange={(e) => onUpdateFilter('gender', e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Giới tính: Tất cả</option>
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
              <option value="UNKNOWN">Chưa rõ</option>
            </select>
            <select
              value={filters.phoneState}
              onChange={(e) => onUpdateFilter('phoneState', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Số điện thoại: Tất cả</option>
              <option value="HAS">Đã có SĐT</option>
              <option value="MISSING">Thiếu SĐT</option>
            </select>
            <select
              value={filters.emailState}
              onChange={(e) => onUpdateFilter('emailState', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Email: Tất cả</option>
              <option value="HAS">Đã có Email</option>
              <option value="MISSING">Thiếu Email</option>
            </select>
            <select
              value={filters.cccdState}
              onChange={(e) => onUpdateFilter('cccdState', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">CMND/CCCD: Tất cả</option>
              <option value="HAS">Đã có CMND/CCCD</option>
              <option value="MISSING">Thiếu CMND/CCCD</option>
            </select>
          </div>

          {/* External Portals */}
          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-extrabold text-sky-700 uppercase tracking-wider">
              Cổng Trường & Telegram
            </div>
            <select
              value={filters.qldttxStatus}
              onChange={(e) => onUpdateFilter('qldttxStatus', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">QLDTTX / QLHT: Tất cả</option>
              <option value="CONNECTED">QLDTTX: Đã kết nối</option>
              <option value="ERROR">QLDTTX: Đang lỗi</option>
              <option value="DISCONNECTED">QLDTTX: Ngắt kết nối</option>
              <option value="NONE">QLDTTX: Chưa liên kết</option>
            </select>
            <select
              value={filters.slinkStatus}
              onChange={(e) => onUpdateFilter('slinkStatus', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">S-Link: Tất cả</option>
              <option value="CONNECTED">S-Link: Đã kết nối</option>
              <option value="ERROR">S-Link: Đang lỗi</option>
              <option value="DISCONNECTED">S-Link: Ngắt kết nối</option>
              <option value="NONE">S-Link: Chưa liên kết</option>
            </select>
            <select
              value={filters.lmsStatus}
              onChange={(e) => onUpdateFilter('lmsStatus', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">LMS PTTC1: Tất cả</option>
              <option value="CONNECTED">LMS: Đã kết nối</option>
              <option value="ERROR">LMS: Đang lỗi</option>
              <option value="DISCONNECTED">LMS: Ngắt kết nối</option>
              <option value="NONE">LMS: Chưa liên kết</option>
            </select>
            <select
              value={filters.telegramState}
              onChange={(e) => onUpdateFilter('telegramState', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Telegram: Tất cả</option>
              <option value="ENABLED">Telegram: Đang bật</option>
              <option value="DISABLED">Telegram: Đã tắt</option>
              <option value="NONE">Telegram: Chưa cấu hình</option>
            </select>
          </div>

          {/* Academic & Exam */}
          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-extrabold text-amber-700 uppercase tracking-wider">
              Học Tập & Thi Cử
            </div>
            <select
              value={filters.hasExams}
              onChange={(e) => onUpdateFilter('hasExams', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Lịch thi đợt hiện tại: Tất cả</option>
              <option value="YES">Có lịch thi</option>
              <option value="NO">Không có lịch thi</option>
            </select>
            <select
              value={filters.hasGrades}
              onChange={(e) => onUpdateFilter('hasGrades', e.target.value as any)}
              className={SELECT_CLASS}
            >
              <option value="ALL">Bảng điểm / GPA: Tất cả</option>
              <option value="YES">Đã có bảng điểm</option>
              <option value="NO">Chưa có bảng điểm</option>
            </select>
          </div>
        </div>
      )}

      {/* Active Filter Chips */}
      {hasActiveFilters && activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-400">Đang lọc:</span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={() => removeChip(chip.key)}
                className="hover:text-indigo-950 cursor-pointer"
                aria-label={`Bỏ lọc ${chip.label}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold ml-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Xóa tất cả bộ lọc</span>
          </button>
        </div>
      )}
    </div>
  );
}
