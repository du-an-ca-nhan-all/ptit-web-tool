'use client';

import React from 'react';
import {
  Bell,
  Calendar,
  Crown,
  Eye,
  KeyRound,
  Lock,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  Unlock,
  UserCheck,
} from 'lucide-react';
import {
  ADMIN_STUDENT_COLUMNS,
  DEFAULT_PASSWORD_STATUS_LABELS,
  STUDENT_STATUS_LABELS,
} from '../constants/columns';
import { hasValidDobForDefaultPassword } from '@/src/features/external-portal/utils/defaultPasswordNormalizer';
import type {
  AdminStudentColumnKey,
  AdminStudentRow,
  PortalStatusSummary,
} from '../types/adminStudents.types';

interface AdminStudentsTableProps {
  students: AdminStudentRow[];
  page: number;
  pageSize: number;
  visibleColumns: AdminStudentColumnKey[];
  currentAdminUsername?: string | null;
  onViewDetail: (maSV: string) => void;
  onEdit: (student: AdminStudentRow) => void;
  onManageAccount: (student: AdminStudentRow) => void;
  onResetPassword: (student: AdminStudentRow) => void;
  onSync: (student: AdminStudentRow) => void;
  onDelete: (student: AdminStudentRow) => void;
  onCheckDefaultPassword?: (student: AdminStudentRow) => void;
  checkingDefaultPwdMaSV?: string | null;
  onSelectStudentSchedule?: (maSV: string) => void;
  onImpersonate?: (maSV: string) => void;
  onClassClick?: (classCode: string) => void;
}

function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PortalBadge({ portal }: { portal: PortalStatusSummary }) {
  if (portal.status === 'NONE') {
    return <span className="text-[11px] text-slate-400">Chưa liên kết</span>;
  }
  const styles =
    portal.status === 'CONNECTED'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : portal.status === 'ERROR'
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-amber-50 text-amber-700 border-amber-200';
  const label =
    portal.status === 'CONNECTED'
      ? 'Kết nối'
      : portal.status === 'ERROR'
        ? 'Lỗi'
        : 'Ngắt';

  return (
    <div className="flex flex-col gap-0.5" title={portal.syncMessage || ''}>
      <span className={`inline-flex w-fit px-2 py-0.5 rounded-md text-[10px] font-bold border ${styles}`}>
        {label}
      </span>
      {portal.lastSyncAt && (
        <span className="text-[10px] text-slate-400 font-mono">
          {formatDateTimeShort(portal.lastSyncAt)}
        </span>
      )}
    </div>
  );
}

export function AdminStudentsTable({
  students,
  page,
  pageSize,
  visibleColumns,
  currentAdminUsername,
  onViewDetail,
  onEdit,
  onManageAccount,
  onResetPassword,
  onSync,
  onDelete,
  onCheckDefaultPassword,
  checkingDefaultPwdMaSV,
  onSelectStudentSchedule,
  onImpersonate,
  onClassClick,
}: AdminStudentsTableProps) {
  const activeCols = ADMIN_STUDENT_COLUMNS.filter((c) => visibleColumns.includes(c.key));

  const renderCell = (student: AdminStudentRow, key: AdminStudentColumnKey) => {
    switch (key) {
      case 'maLop':
        return student.maLop ? (
          <button
            type="button"
            onClick={() => onClassClick?.(student.maLop!)}
            className="font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
          >
            {student.maLop}
          </button>
        ) : (
          <span className="text-slate-400 italic">Chưa phân lớp</span>
        );

      case 'trangThai': {
        const info = STUDENT_STATUS_LABELS[student.trangThai] || {
          label: student.trangThai,
          colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
        };
        return (
          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${info.colorClass}`}>
            {info.label}
          </span>
        );
      }

      case 'gioiTinh':
        return student.gioiTinh ? (
          <span
            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              student.gioiTinh === 'Nữ'
                ? 'bg-rose-50 text-rose-600 border-rose-200'
                : 'bg-blue-50 text-blue-600 border-blue-200'
            }`}
          >
            {student.gioiTinh}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        );

      case 'ngaySinh':
        return <span className="font-mono text-slate-700">{student.ngaySinh || '—'}</span>;

      case 'soCMND':
        return student.soCMND ? (
          <span className="font-mono font-semibold text-slate-800 select-all">
            {student.soCMND}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        );

      case 'noiSinh':
        return <span className="text-slate-700">{student.noiSinh || '—'}</span>;

      case 'quocTich':
        return <span className="text-slate-700">{student.quocTich || '—'}</span>;

      case 'soDienThoai':
        return student.soDienThoai ? (
          <a
            href={`tel:${student.soDienThoai}`}
            className="inline-flex items-center gap-1 font-mono font-bold text-slate-700 hover:text-blue-600"
          >
            <Phone className="w-3 h-3 text-slate-400 shrink-0" />
            <span>{student.soDienThoai}</span>
          </a>
        ) : (
          <span className="text-amber-600/80 text-[11px] font-semibold">Thiếu SĐT</span>
        );

      case 'email1':
        return student.email1 ? (
          <a
            href={`mailto:${student.email1}`}
            className="inline-flex items-center gap-1 text-slate-700 hover:text-blue-600 max-w-[200px] truncate"
            title={student.email1}
          >
            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{student.email1}</span>
          </a>
        ) : (
          <span className="text-slate-400">—</span>
        );

      case 'email2':
        return student.email2 ? (
          <span className="text-slate-600 max-w-[180px] truncate block" title={student.email2}>
            {student.email2}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        );

      case 'accountStatus':
        if (!student.account.exists) {
          return (
            <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
              Chưa có TK
            </span>
          );
        }
        return (
          <div className="flex flex-wrap items-center gap-1">
            {student.account.isActive ? (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Unlock className="w-2.5 h-2.5" /> Hoạt động
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <Lock className="w-2.5 h-2.5" /> Đã khóa
              </span>
            )}
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                student.account.hasPassword
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {student.account.hasPassword ? 'Có MK' : 'Chưa MK'}
            </span>
          </div>
        );

      case 'accountRoles': {
        if (!student.account.exists) return <span className="text-slate-400">—</span>;
        const isAdm = student.account.roles.includes('admin');
        const isMon = student.account.roles.includes('lop_truong');
        return (
          <div className="flex flex-wrap gap-1">
            {isAdm && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                <Shield className="w-2.5 h-2.5" /> Admin
              </span>
            )}
            {isMon && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                <Crown className="w-2.5 h-2.5" /> Lớp trưởng
              </span>
            )}
            {!isAdm && !isMon && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                Sinh viên
              </span>
            )}
          </div>
        );
      }

      case 'lastLogin':
        return (
          <span className="font-mono text-[11px] text-slate-600">
            {student.account.lastLogin ? formatDateTimeShort(student.account.lastLogin) : 'Chưa đăng nhập'}
          </span>
        );

      case 'qldttxDefaultPwd': {
        const dp = student.defaultPasswordCheck || {
          status: 'UNCHECKED' as const,
          checkedAt: null,
          error: null,
        };
        const info = DEFAULT_PASSWORD_STATUS_LABELS[dp.status] || DEFAULT_PASSWORD_STATUS_LABELS.UNCHECKED;
        const tooltipParts = [info.label];
        if (dp.checkedAt) tooltipParts.push(`Kiểm tra: ${formatDateTimeShort(dp.checkedAt)}`);
        if (dp.error) tooltipParts.push(`Chi tiết: ${dp.error}`);
        return (
          <div className="flex flex-col gap-0.5" title={tooltipParts.join(' · ')}>
            <span
              className={`inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-md text-[10px] font-bold border ${info.colorClass}`}
            >
              {dp.status === 'USING_DEFAULT' && <ShieldAlert className="w-2.5 h-2.5 shrink-0" />}
              <span>{info.shortLabel}</span>
            </span>
            {dp.checkedAt && (
              <span className="text-[10px] text-slate-400 font-mono">
                {formatDateTimeShort(dp.checkedAt)}
              </span>
            )}
          </div>
        );
      }

      case 'portalQldttx':
        return <PortalBadge portal={student.portals.qldttx} />;
      case 'portalSlink':
        return <PortalBadge portal={student.portals.slink} />;
      case 'portalLms':
        return <PortalBadge portal={student.portals.lms} />;

      case 'telegram':
        if (student.telegram.status === 'NONE') {
          return <span className="text-[11px] text-slate-400">Chưa cấu hình</span>;
        }
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
              student.telegram.status === 'ENABLED'
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <Bell className="w-2.5 h-2.5" />
            {student.telegram.status === 'ENABLED' ? 'Đang bật' : 'Đã tắt'}
          </span>
        );

      case 'gpa':
        if (student.academic.gpa4 === null && student.academic.gpa10 === null) {
          return <span className="text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-col">
            <span className="font-extrabold text-indigo-700 tabular-nums">
              {student.academic.gpa4 !== null ? student.academic.gpa4.toFixed(2) : '—'}
              {student.academic.gpa10 !== null && (
                <span className="text-slate-400 font-medium text-[10px]">
                  {' '}
                  / {student.academic.gpa10.toFixed(2)}
                </span>
              )}
            </span>
            <span className="text-[10px] text-slate-500">
              {student.academic.creditsAcc ?? 0} TC · {student.academic.gradeSource}
            </span>
          </div>
        );

      case 'lmsProgress':
        if (student.academic.lmsEnrolled === null) {
          return <span className="text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-col">
            <span className="font-bold text-slate-800 tabular-nums">
              {student.academic.lmsCompleted ?? 0}/{student.academic.lmsEnrolled} môn
            </span>
            {(student.academic.lmsDueActivities ?? 0) > 0 && (
              <span className="text-[10px] text-amber-600 font-semibold">
                Còn {student.academic.lmsDueActivities} việc
              </span>
            )}
          </div>
        );

      case 'registeredCourses':
        if (student.academic.registeredCoursesCount === null) {
          return <span className="text-slate-400">—</span>;
        }
        return (
          <span className="font-bold text-slate-700">
            {student.academic.registeredCoursesCount} môn ({student.academic.registeredCredits ?? 0} TC)
          </span>
        );

      case 'examCount':
        return student.academic.examCount > 0 ? (
          <button
            type="button"
            onClick={() => onSelectStudentSchedule?.(student.maSV)}
            className="px-2 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold cursor-pointer"
          >
            {student.academic.examCount} môn
          </button>
        ) : (
          <span className="text-slate-400">—</span>
        );

      case 'ghiChu':
        return (
          <span className="block max-w-[180px] truncate text-slate-600" title={student.ghiChu || ''}>
            {student.ghiChu || '—'}
          </span>
        );

      case 'createdAt':
        return (
          <span className="font-mono text-[11px] text-slate-500">
            {formatDateTimeShort(student.createdAt)}
          </span>
        );

      default:
        return '—';
    }
  };

  return (
    <div className="hidden md:block bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
              <th className="py-3 px-3 text-center w-12 sticky left-0 z-20 bg-slate-50 border-r border-slate-100">
                STT
              </th>
              <th className="py-3 px-3 min-w-[220px] sticky left-12 z-20 bg-slate-50 border-r border-slate-200 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                Sinh Viên / Mã SV
              </th>
              {activeCols.map((col) => (
                <th
                  key={col.key}
                  style={{ minWidth: col.minWidth }}
                  className="py-3 px-3 whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}
              <th className="py-3 px-3 text-right min-w-[210px] sticky right-0 z-20 bg-slate-50 border-l border-slate-200 shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                Thao Tác
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {students.map((student, idx) => {
              const serial = (page - 1) * pageSize + idx + 1;
              const isSelf =
                Boolean(currentAdminUsername) &&
                currentAdminUsername!.trim().toUpperCase() === student.maSV.toUpperCase();
              const hasAnyPortal =
                student.portals.qldttx.status !== 'NONE' ||
                student.portals.slink.status !== 'NONE' ||
                student.portals.lms.status !== 'NONE';
              const hasValidDob = hasValidDobForDefaultPassword(student.ngaySinh);
              const isQldttxLinked = Boolean(student.defaultPasswordCheck?.isQldttxLinked);
              const canCheckDefaultPwd = !isQldttxLinked && hasValidDob;
              const isCheckingThisDefaultPwd = checkingDefaultPwdMaSV === student.maSV;
              const defaultPwdBtnTitle = isQldttxLinked
                ? 'Sinh viên đã liên kết cổng QLDTTX — không cần kiểm tra mật khẩu mặc định'
                : !hasValidDob
                  ? 'Thiếu hoặc sai định dạng ngày sinh (cần dd/mm/yyyy)'
                  : 'Kiểm tra mật khẩu mặc định QLDTTX ngay';

              return (
                <tr key={student.maSV} className="hover:bg-indigo-50/30 transition-colors group">
                  <td className="py-2.5 px-3 text-center font-mono text-[11px] font-bold text-slate-400 sticky left-0 z-10 bg-white group-hover:bg-indigo-50/40 border-r border-slate-100">
                    {serial}
                  </td>

                  <td className="py-2.5 px-3 sticky left-12 z-10 bg-white group-hover:bg-indigo-50/40 border-r border-slate-200 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]">
                    <button
                      type="button"
                      onClick={() => onViewDetail(student.maSV)}
                      className="text-left group/name cursor-pointer"
                    >
                      <div className="font-extrabold text-slate-800 group-hover/name:text-indigo-700 text-xs sm:text-[13px] flex items-center gap-1.5">
                        <span>{student.hoTen}</span>
                        {isSelf && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-indigo-100 text-indigo-700">
                            BẠN
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded inline-block mt-0.5">
                        {student.maSV}
                      </div>
                    </button>
                  </td>

                  {activeCols.map((col) => (
                    <td key={col.key} className="py-2.5 px-3 align-middle whitespace-nowrap">
                      {renderCell(student, col.key)}
                    </td>
                  ))}

                  <td className="py-2.5 px-3 text-right sticky right-0 z-10 bg-white group-hover:bg-indigo-50/40 border-l border-slate-200 shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.05)]">
                    <div className="inline-flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => onViewDetail(student.maSV)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                        title="Xem Hồ sơ 360°"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(student)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="Chỉnh sửa hồ sơ sinh viên"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onManageAccount(student)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
                        title="Quản lý tài khoản, khóa/mở khóa & phân quyền"
                      >
                        <Shield className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onResetPassword(student)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                        title="Đặt lại / tạo mật khẩu"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSync(student)}
                        disabled={!hasAnyPortal}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        title={
                          hasAnyPortal
                            ? 'Đồng bộ trực tiếp dữ liệu cổng trường'
                            : 'Sinh viên chưa liên kết cổng trường nào'
                        }
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      {onCheckDefaultPassword && (
                        <button
                          type="button"
                          onClick={() => onCheckDefaultPassword(student)}
                          disabled={!canCheckDefaultPwd || Boolean(checkingDefaultPwdMaSV)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                          title={defaultPwdBtnTitle}
                        >
                          <ShieldAlert
                            className={`w-3.5 h-3.5 ${isCheckingThisDefaultPwd ? 'animate-pulse text-rose-600' : ''}`}
                          />
                        </button>
                      )}
                      {onImpersonate && (
                        <button
                          type="button"
                          onClick={() => onImpersonate(student.maSV)}
                          disabled={!student.account.exists || isSelf}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                          title={
                            !student.account.exists
                              ? 'Cần tạo tài khoản trước khi đăng nhập giả lập'
                              : isSelf
                                ? 'Đang đăng nhập bằng tài khoản này'
                                : `Đăng nhập giả lập ${student.maSV}`
                          }
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onSelectStudentSchedule && (
                        <button
                          type="button"
                          onClick={() => onSelectStudentSchedule(student.maSV)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="Xem nhanh lịch thi"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDelete(student)}
                        disabled={isSelf}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        title={
                          isSelf
                            ? 'Không thể tự xóa tài khoản của chính bạn'
                            : 'Xóa vĩnh viễn hồ sơ sinh viên'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
