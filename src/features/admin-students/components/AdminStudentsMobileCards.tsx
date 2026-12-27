'use client';

import React from 'react';
import {
  Calendar,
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
  UserCheck,
} from 'lucide-react';
import { DEFAULT_PASSWORD_STATUS_LABELS, STUDENT_STATUS_LABELS } from '../constants/columns';
import { hasValidDobForDefaultPassword } from '@/src/features/external-portal/utils/defaultPasswordNormalizer';
import type { AdminStudentRow } from '../types/adminStudents.types';

interface AdminStudentsMobileCardsProps {
  students: AdminStudentRow[];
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
}

export function AdminStudentsMobileCards({
  students,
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
}: AdminStudentsMobileCardsProps) {
  return (
    <div className="md:hidden flex flex-col gap-3">
      {students.map((student) => {
        const statusInfo = STUDENT_STATUS_LABELS[student.trangThai] || {
          label: student.trangThai,
          colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
        };
        const isSelf =
          Boolean(currentAdminUsername) &&
          currentAdminUsername!.trim().toUpperCase() === student.maSV.toUpperCase();
        const hasAnyPortal =
          student.portals.qldttx.status !== 'NONE' ||
          student.portals.slink.status !== 'NONE' ||
          student.portals.lms.status !== 'NONE';
        const dpStatus = student.defaultPasswordCheck?.status || 'UNCHECKED';
        const dpInfo =
          DEFAULT_PASSWORD_STATUS_LABELS[dpStatus] || DEFAULT_PASSWORD_STATUS_LABELS.UNCHECKED;
        const hasValidDob = hasValidDobForDefaultPassword(student.ngaySinh);
        const isQldttxLinked = Boolean(student.defaultPasswordCheck?.isQldttxLinked);
        const canCheckDefaultPwd = !isQldttxLinked && hasValidDob;
        const isCheckingThis = checkingDefaultPwdMaSV === student.maSV;
        const defaultPwdBtnTitle = isQldttxLinked
          ? 'Sinh viên đã liên kết cổng QLDTTX — không cần kiểm tra MK mặc định'
          : !hasValidDob
            ? 'Thiếu hoặc sai định dạng ngày sinh'
            : 'Kiểm tra MK mặc định QLDTTX ngay';

        return (
          <div
            key={student.maSV}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex flex-col gap-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onViewDetail(student.maSV)}
                className="text-left"
              >
                <div className="font-extrabold text-slate-900 text-sm">{student.hoTen}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="font-mono text-[11px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                    {student.maSV}
                  </span>
                  <span className="text-[11px] font-bold text-blue-600">
                    {student.maLop || 'Chưa phân lớp'}
                  </span>
                </div>
              </button>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusInfo.colorClass}`}>
                {statusInfo.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1 truncate">
                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="font-mono font-semibold truncate">
                  {student.soDienThoai || 'Thiếu SĐT'}
                </span>
              </div>
              <div className="flex items-center gap-1 truncate">
                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{student.email1 || 'Thiếu email'}</span>
              </div>
              <div>
                CCCD: <strong className="font-mono text-slate-800">{student.soCMND || '—'}</strong>
              </div>
              <div>
                Tài khoản:{' '}
                {!student.account.exists ? (
                  <span className="text-slate-400 font-semibold">Chưa có</span>
                ) : student.account.isActive ? (
                  <span className="text-emerald-700 font-bold">Hoạt động</span>
                ) : (
                  <span className="text-rose-700 font-bold inline-flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" /> Đã khóa
                  </span>
                )}
              </div>
              <div>
                GPA:{' '}
                <strong>
                  {student.academic.gpa4 !== null ? student.academic.gpa4.toFixed(2) : '—'}
                </strong>{' '}
                · Môn thi: <strong>{student.academic.examCount}</strong>
              </div>
              <div>
                Cổng:{' '}
                <strong>
                  {[
                    student.portals.qldttx.status !== 'NONE' && 'QLDT',
                    student.portals.slink.status !== 'NONE' && 'SLink',
                    student.portals.lms.status !== 'NONE' && 'LMS',
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Chưa'}
                </strong>
              </div>
              <div className="col-span-2 flex items-center gap-1.5 pt-0.5">
                <span className="text-slate-500">MK mặc định QLDT:</span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${dpInfo.colorClass}`}
                >
                  {dpStatus === 'USING_DEFAULT' && <ShieldAlert className="w-2.5 h-2.5" />}
                  {dpInfo.shortLabel}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onViewDetail(student.maSV)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold"
              >
                <Eye className="w-3 h-3" /> 360°
              </button>
              <button
                type="button"
                onClick={() => onEdit(student)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-700"
                title="Sửa hồ sơ"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onManageAccount(student)}
                className="p-1.5 rounded-lg bg-slate-100 text-amber-700"
                title="Tài khoản & quyền"
              >
                <Shield className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onResetPassword(student)}
                className="p-1.5 rounded-lg bg-slate-100 text-emerald-700"
                title="Đặt lại mật khẩu"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSync(student)}
                disabled={!hasAnyPortal}
                className="p-1.5 rounded-lg bg-slate-100 text-sky-700 disabled:opacity-30"
                title="Đồng bộ cổng trường"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              {onCheckDefaultPassword && (
                <button
                  type="button"
                  onClick={() => onCheckDefaultPassword(student)}
                  disabled={!canCheckDefaultPwd || Boolean(checkingDefaultPwdMaSV)}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-700 disabled:opacity-30"
                  title={defaultPwdBtnTitle}
                >
                  <ShieldAlert className={`w-3.5 h-3.5 ${isCheckingThis ? 'animate-pulse' : ''}`} />
                </button>
              )}
              {onImpersonate && (
                <button
                  type="button"
                  onClick={() => onImpersonate(student.maSV)}
                  disabled={!student.account.exists || isSelf}
                  className="p-1.5 rounded-lg bg-slate-100 text-purple-700 disabled:opacity-30"
                  title="Đăng nhập giả lập"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                </button>
              )}
              {onSelectStudentSchedule && (
                <button
                  type="button"
                  onClick={() => onSelectStudentSchedule(student.maSV)}
                  className="p-1.5 rounded-lg bg-slate-100 text-blue-700"
                  title="Lịch thi"
                >
                  <Calendar className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onDelete(student)}
                disabled={isSelf}
                className="p-1.5 rounded-lg bg-rose-50 text-rose-700 disabled:opacity-30"
                title="Xóa vĩnh viễn"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
