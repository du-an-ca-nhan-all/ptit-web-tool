'use client';

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Bell,
  ChevronDown,
  ChevronUp,
  Globe,
  GraduationCap,
  Phone,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AdminStudentsFilterState,
  AdminStudentsStats,
  StatsScope,
} from '../types/adminStudents.types';

interface AdminStudentsStatsPanelProps {
  stats: AdminStudentsStats | null;
  filters: AdminStudentsFilterState;
  hasActiveFilters: boolean;
  statsScope: StatsScope;
  onStatsScopeChange: (scope: StatsScope) => void;
  onQuickFilter: (patch: Partial<AdminStudentsFilterState>) => void;
}

function pct(part: number, total: number): string {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

interface StatPillProps {
  label: string;
  value: number;
  sub?: string;
  active?: boolean;
  tone?: 'default' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'sky';
  onClick?: () => void;
}

function StatPill({
  label,
  value,
  sub,
  active = false,
  tone = 'default',
  onClick,
}: StatPillProps) {
  const toneStyles: Record<NonNullable<StatPillProps['tone']>, string> = {
    default: 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200',
    emerald: 'bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 border-emerald-200',
    amber: 'bg-amber-50/70 hover:bg-amber-100/70 text-amber-800 border-amber-200',
    rose: 'bg-rose-50/70 hover:bg-rose-100/70 text-rose-800 border-rose-200',
    indigo: 'bg-indigo-50/70 hover:bg-indigo-100/70 text-indigo-800 border-indigo-200',
    sky: 'bg-sky-50/70 hover:bg-sky-100/70 text-sky-800 border-sky-200',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
        active
          ? 'ring-2 ring-indigo-500 border-indigo-500 bg-indigo-50 text-indigo-900 shadow-xs'
          : toneStyles[tone]
      }`}
    >
      <span className="text-[11px] font-semibold truncate">{label}</span>
      <span className="flex items-baseline gap-1 shrink-0">
        <strong className="text-xs font-black tabular-nums">{value.toLocaleString('vi-VN')}</strong>
        {sub && <span className="text-[10px] opacity-75 font-semibold">{sub}</span>}
      </span>
    </button>
  );
}

export function AdminStudentsStatsPanel({
  stats,
  filters,
  hasActiveFilters,
  statsScope,
  onStatsScopeChange,
  onQuickFilter,
}: AdminStudentsStatsPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (!stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-36 rounded-2xl bg-white border border-slate-200 animate-pulse p-4"
          />
        ))}
      </div>
    );
  }

  const total = stats.totalStudents;

  const toggleVal = <K extends keyof AdminStudentsFilterState>(
    key: K,
    target: AdminStudentsFilterState[K]
  ) => {
    onQuickFilter({
      [key]: filters[key] === target ? 'ALL' : target,
    } as Partial<AdminStudentsFilterState>);
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs p-3.5 sm:p-4 flex flex-col gap-3">
      {/* Top Bar: Scope Switch + Collapse Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-600" />
          <h2 className="text-xs sm:text-sm font-extrabold text-slate-800">
            Thống Kê Tổng Quan
          </h2>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            (Nhấn vào từng chỉ số để lọc nhanh danh sách bên dưới)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onStatsScopeChange('GLOBAL')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  statsScope === 'GLOBAL'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Toàn hệ thống
              </button>
              <button
                type="button"
                onClick={() => onStatsScopeChange('FILTERED')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  statsScope === 'FILTERED'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Theo bộ lọc hiện tại
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <span>{collapsed ? 'Mở thống kê' : 'Thu gọn'}</span>
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {/* Group 1: Sinh viên & Học vụ */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Học Vụ & Lớp</span>
              </div>
              <span className="text-sm font-black text-blue-700 tabular-nums">
                {total.toLocaleString('vi-VN')}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <StatPill
                label="Đang học"
                value={stats.byStatus.DANG_HOC}
                sub={pct(stats.byStatus.DANG_HOC, total)}
                tone="emerald"
                active={filters.status === 'DANG_HOC'}
                onClick={() => toggleVal('status', 'DANG_HOC')}
              />
              <div className="grid grid-cols-3 gap-1">
                <StatPill
                  label="BL"
                  value={stats.byStatus.BAO_LUU}
                  tone="amber"
                  active={filters.status === 'BAO_LUU'}
                  onClick={() => toggleVal('status', 'BAO_LUU')}
                />
                <StatPill
                  label="Nghỉ"
                  value={stats.byStatus.NGHI_HOC}
                  tone="rose"
                  active={filters.status === 'NGHI_HOC'}
                  onClick={() => toggleVal('status', 'NGHI_HOC')}
                />
                <StatPill
                  label="Chuyển"
                  value={stats.byStatus.CHUYEN_LOP}
                  tone="sky"
                  active={filters.status === 'CHUYEN_LOP'}
                  onClick={() => toggleVal('status', 'CHUYEN_LOP')}
                />
              </div>
              <StatPill
                label={`Nam ${stats.byGender.male} · Nữ ${stats.byGender.female}${stats.byGender.other > 0 ? ` · Khác ${stats.byGender.other}` : ''}`}
                value={stats.totalClasses}
                sub="lớp"
                active={filters.gender === 'Nữ'}
                onClick={() => toggleVal('gender', 'Nữ')}
              />
              <StatPill
                label="Chưa phân lớp"
                value={stats.unassignedClassCount}
                tone={stats.unassignedClassCount > 0 ? 'rose' : 'default'}
                active={filters.classCode === 'UNASSIGNED'}
                onClick={() => toggleVal('classCode', 'UNASSIGNED')}
              />
            </div>
          </div>

          {/* Group 2: Tài khoản hệ thống */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Shield className="w-4 h-4 text-indigo-600" />
                <span>Tài Khoản Hệ Thống</span>
              </div>
              <span className="text-[11px] font-bold text-indigo-700">
                {pct(stats.withAccount, total)}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <StatPill
                label="Có TK · Hoạt động"
                value={stats.activeAccounts}
                sub={`Chưa TK: ${stats.withoutAccount}`}
                tone="indigo"
                active={filters.accountState === 'HAS_ACCOUNT'}
                onClick={() => toggleVal('accountState', 'HAS_ACCOUNT')}
              />
              <StatPill
                label="TK bị khóa"
                value={stats.lockedAccounts}
                sub={`Có MK: ${stats.withPassword} · Chưa: ${stats.withoutPassword}`}
                tone={stats.lockedAccounts > 0 ? 'rose' : 'default'}
                active={filters.accountActive === 'LOCKED'}
                onClick={() => toggleVal('accountActive', 'LOCKED')}
              />
              <StatPill
                label={`Đã ĐN: ${stats.loggedInEver} · 7d / 30d`}
                value={stats.activeLast7Days}
                sub={`/${stats.activeLast30Days}`}
                tone="emerald"
                active={filters.loginRecency === 'LAST_7D'}
                onClick={() => toggleVal('loginRecency', 'LAST_7D')}
              />
              <StatPill
                label={`Admin ${stats.byRole.admin} · LT ${stats.byRole.monitor} · SV ${stats.byRole.studentOnly}`}
                value={stats.byRole.monitor}
                sub="LT"
                tone="sky"
                active={filters.role === 'lop_truong'}
                onClick={() => toggleVal('role', 'lop_truong')}
              />
            </div>
          </div>

          {/* Group 3: Độ đầy đủ hồ sơ & liên hệ */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Phone className="w-4 h-4 text-emerald-600" />
                <span>Liên Hệ & Định Danh</span>
              </div>
              <span className="text-[11px] font-bold text-emerald-700">
                SĐT {pct(stats.withPhone, total)}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <StatPill
                label={`Thiếu SĐT (Có ${stats.withPhone})`}
                value={stats.missingPhone}
                sub={pct(stats.missingPhone, total)}
                tone={stats.missingPhone > 0 ? 'amber' : 'emerald'}
                active={filters.phoneState === 'MISSING'}
                onClick={() => toggleVal('phoneState', 'MISSING')}
              />
              <StatPill
                label={`Thiếu Email (Có ${stats.withEmail})`}
                value={stats.missingEmail}
                sub={pct(stats.missingEmail, total)}
                tone={stats.missingEmail > 0 ? 'amber' : 'emerald'}
                active={filters.emailState === 'MISSING'}
                onClick={() => toggleVal('emailState', 'MISSING')}
              />
              <StatPill
                label={`Có CCCD (Thiếu ${stats.missingCccd})`}
                value={stats.withCccd}
                sub={pct(stats.withCccd, total)}
                tone="sky"
                active={filters.cccdState === 'HAS'}
                onClick={() => toggleVal('cccdState', 'HAS')}
              />
              <StatPill
                label="Chưa từng đăng nhập"
                value={stats.neverLoggedIn}
                sub={pct(stats.neverLoggedIn, total)}
                tone="default"
                active={filters.loginRecency === 'NEVER'}
                onClick={() => toggleVal('loginRecency', 'NEVER')}
              />
            </div>
          </div>

          {/* Group 4: Liên kết cổng trường & Telegram */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Globe className="w-4 h-4 text-sky-600" />
                <span>Cổng Trường & Bot</span>
              </div>
              {stats.portals.qldttx.error + stats.portals.slink.error + stats.portals.lms.error >
                0 && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600">
                  <AlertTriangle className="w-3 h-3" />
                  {stats.portals.qldttx.error +
                    stats.portals.slink.error +
                    stats.portals.lms.error}{' '}
                  lỗi
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <StatPill
                label="QLDTTX / QLHT"
                value={stats.portals.qldttx.connected}
                sub={stats.portals.qldttx.error > 0 ? `Lỗi ${stats.portals.qldttx.error}` : undefined}
                tone={stats.portals.qldttx.error > 0 ? 'amber' : 'emerald'}
                active={filters.qldttxStatus === 'CONNECTED' || filters.qldttxStatus === 'ERROR'}
                onClick={() =>
                  toggleVal(
                    'qldttxStatus',
                    stats.portals.qldttx.error > 0 ? 'ERROR' : 'CONNECTED'
                  )
                }
              />
              <StatPill
                label="PTIT S-Link"
                value={stats.portals.slink.connected}
                sub={stats.portals.slink.error > 0 ? `Lỗi ${stats.portals.slink.error}` : undefined}
                tone={stats.portals.slink.error > 0 ? 'amber' : 'sky'}
                active={filters.slinkStatus === 'CONNECTED' || filters.slinkStatus === 'ERROR'}
                onClick={() =>
                  toggleVal('slinkStatus', stats.portals.slink.error > 0 ? 'ERROR' : 'CONNECTED')
                }
              />
              <StatPill
                label="LMS PTTC1"
                value={stats.portals.lms.connected}
                sub={stats.portals.lms.error > 0 ? `Lỗi ${stats.portals.lms.error}` : undefined}
                tone={stats.portals.lms.error > 0 ? 'amber' : 'indigo'}
                active={filters.lmsStatus === 'CONNECTED' || filters.lmsStatus === 'ERROR'}
                onClick={() =>
                  toggleVal('lmsStatus', stats.portals.lms.error > 0 ? 'ERROR' : 'CONNECTED')
                }
              />
              <StatPill
                label="Đã bật Telegram"
                value={stats.telegram.enabled}
                sub={`Tắt: ${stats.telegram.disabled}`}
                tone="sky"
                active={filters.telegramState === 'ENABLED'}
                onClick={() => toggleVal('telegramState', 'ENABLED')}
              />
            </div>
          </div>

          {/* Group 5: Học tập & Thi cử */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <Award className="w-4 h-4 text-amber-600" />
                <span>Học Tập & Thi Cử</span>
              </div>
              <GraduationCap className="w-4 h-4 text-slate-400" />
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <StatPill
                label="Có lịch thi đợt này"
                value={stats.withExams}
                sub={pct(stats.withExams, total)}
                tone="indigo"
                active={filters.hasExams === 'YES'}
                onClick={() => toggleVal('hasExams', 'YES')}
              />
              <StatPill
                label="Có bảng điểm / GPA"
                value={stats.withGrades}
                sub={pct(stats.withGrades, total)}
                tone="emerald"
                active={filters.hasGrades === 'YES'}
                onClick={() => toggleVal('hasGrades', 'YES')}
              />
              <StatPill
                label="Có dữ liệu LMS"
                value={stats.withLms}
                sub={pct(stats.withLms, total)}
                tone="sky"
                active={filters.lmsStatus === 'CONNECTED'}
                onClick={() => toggleVal('lmsStatus', 'CONNECTED')}
              />
              <StatPill
                label="Chưa tạo tài khoản"
                value={stats.withoutAccount}
                sub={pct(stats.withoutAccount, total)}
                tone={stats.withoutAccount > 0 ? 'rose' : 'default'}
                active={filters.accountState === 'NO_ACCOUNT'}
                onClick={() => toggleVal('accountState', 'NO_ACCOUNT')}
              />
            </div>
          </div>

          {/* Group 6: Bảo mật Mật khẩu mặc định QLDTTX (Job 8) */}
          <div className="rounded-2xl border border-rose-200/70 bg-rose-50/20 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <span>MK Mặc Định QLDT</span>
              </div>
              <span className="text-[11px] font-bold text-rose-700">
                {stats.defaultPassword.checkedTotal > 0
                  ? pct(stats.defaultPassword.usingDefault, stats.defaultPassword.checkedTotal)
                  : '0%'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <StatPill
                label="Đang dùng MK mặc định"
                value={stats.defaultPassword.usingDefault}
                sub={pct(stats.defaultPassword.usingDefault, total)}
                tone={stats.defaultPassword.usingDefault > 0 ? 'rose' : 'default'}
                active={filters.defaultPwdStatus === 'USING_DEFAULT'}
                onClick={() => toggleVal('defaultPwdStatus', 'USING_DEFAULT')}
              />
              <StatPill
                label="Đã đổi mật khẩu"
                value={stats.defaultPassword.changed}
                sub={pct(stats.defaultPassword.changed, total)}
                tone="emerald"
                active={filters.defaultPwdStatus === 'CHANGED'}
                onClick={() => toggleVal('defaultPwdStatus', 'CHANGED')}
              />
              <StatPill
                label="Chưa kiểm tra"
                value={stats.defaultPassword.unchecked}
                sub={pct(stats.defaultPassword.unchecked, total)}
                tone="default"
                active={filters.defaultPwdStatus === 'UNCHECKED'}
                onClick={() => toggleVal('defaultPwdStatus', 'UNCHECKED')}
              />
              <div className="grid grid-cols-2 gap-1">
                <StatPill
                  label="Thiếu NS"
                  value={stats.defaultPassword.invalidDob}
                  tone={stats.defaultPassword.invalidDob > 0 ? 'amber' : 'default'}
                  active={filters.defaultPwdStatus === 'INVALID_DOB'}
                  onClick={() => toggleVal('defaultPwdStatus', 'INVALID_DOB')}
                />
                <StatPill
                  label="Lỗi KT"
                  value={stats.defaultPassword.error}
                  tone={stats.defaultPassword.error > 0 ? 'rose' : 'default'}
                  active={filters.defaultPwdStatus === 'ERROR'}
                  onClick={() => toggleVal('defaultPwdStatus', 'ERROR')}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
