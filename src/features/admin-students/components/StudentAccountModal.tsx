'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Crown, Lock, Shield, Unlock, UserPlus, X } from 'lucide-react';
import type { AdminStudentRow } from '../types/adminStudents.types';

interface StudentAccountModalProps {
  student: AdminStudentRow | null;
  currentAdminUsername?: string | null;
  onClose: () => void;
  onSuccess: (message: string, maSV: string) => void;
}

export function StudentAccountModal({
  student,
  currentAdminUsername,
  onClose,
  onSuccess,
}: StudentAccountModalProps) {
  const [hasMonitor, setHasMonitor] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);
  const [confirmAdminRoleChange, setConfirmAdminRoleChange] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    setError(null);
    setConfirmLock(false);
    setConfirmAdminRoleChange(false);
    setHasMonitor(student.account.roles.includes('lop_truong'));
    setHasAdmin(student.account.roles.includes('admin'));
  }, [student]);

  if (!student) return null;

  const isSelf =
    Boolean(currentAdminUsername) &&
    currentAdminUsername!.trim().toUpperCase() === student.maSV.toUpperCase();
  const originallyAdmin = student.account.roles.includes('admin');
  const isAdminRoleChanging = hasAdmin !== originallyAdmin;

  const buildRoles = (): ('sinh_vien' | 'lop_truong' | 'admin')[] => {
    const roles: ('sinh_vien' | 'lop_truong' | 'admin')[] = ['sinh_vien'];
    if (hasMonitor) roles.push('lop_truong');
    if (hasAdmin) roles.push('admin');
    return roles;
  };

  const runAccountAction = async (
    action: 'CREATE_ACCOUNT' | 'LOCK' | 'UNLOCK' | 'UPDATE_ROLE'
  ) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/students/${encodeURIComponent(student.maSV)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'ACCOUNT',
          action,
          ...(action === 'CREATE_ACCOUNT' || action === 'UPDATE_ROLE'
            ? { roles: buildRoles() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật tài khoản');
      onSuccess(data.message || 'Đã cập nhật tài khoản thành công.', student.maSV);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Lỗi khi thao tác tài khoản');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-300" />
            <div>
              <h3 className="text-sm font-black">Quản Lý Tài Khoản & Phân Quyền</h3>
              <p className="text-[11px] text-slate-300">
                {student.hoTen} ({student.maSV})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isSelf && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
              Đây là tài khoản Quản trị viên bạn đang đăng nhập. Hệ thống khóa quyền tự vô hiệu hóa và tự gỡ vai trò Admin để đảm bảo an toàn.
            </div>
          )}

          {/* Role Selection */}
          <div className="rounded-2xl border border-slate-200 p-3.5 flex flex-col gap-2.5">
            <div className="font-extrabold text-slate-800">Vai trò hệ thống</div>
            <label className="flex items-center gap-2 text-slate-500">
              <input type="checkbox" checked disabled />
              <span>Sinh viên (mặc định cho mọi tài khoản)</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={hasMonitor}
                onChange={(e) => setHasMonitor(e.target.checked)}
              />
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>Lớp trưởng (Quản lý thành viên, đi phong bì, bù trừ)</span>
            </label>
            <label
              className={`flex items-center gap-2 font-semibold ${
                isSelf ? 'text-slate-400 cursor-not-allowed' : 'text-purple-800 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={hasAdmin}
                disabled={isSelf}
                onChange={(e) => {
                  setHasAdmin(e.target.checked);
                  setConfirmAdminRoleChange(false);
                }}
              />
              <Shield className="w-3.5 h-3.5 text-purple-600" />
              <span>Quản trị viên hệ thống (Toàn quyền Admin)</span>
            </label>

            {!student.account.exists ? (
              !confirmAdminRoleChange && hasAdmin ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setConfirmAdminRoleChange(true)}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Khởi Tạo Tài Khoản Kèm Quyền Admin...</span>
                </button>
              ) : confirmAdminRoleChange && hasAdmin ? (
                <div className="mt-1 p-3 rounded-xl bg-purple-50 border border-purple-200 flex flex-col gap-2">
                  <p className="text-purple-900 font-semibold">
                    Xác nhận tạo tài khoản <strong>{student.maSV}</strong> với <strong>toàn quyền Quản trị viên (Admin)</strong>?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmAdminRoleChange(false)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => runAccountAction('CREATE_ACCOUNT')}
                      className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer"
                    >
                      {isSubmitting ? 'Đang tạo...' : 'Xác Nhận Tạo Admin'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => runAccountAction('CREATE_ACCOUNT')}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{isSubmitting ? 'Đang khởi tạo...' : 'Khởi Tạo Tài Khoản Hệ Thống'}</span>
                </button>
              )
            ) : isAdminRoleChanging && !confirmAdminRoleChange ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmAdminRoleChange(true)}
                className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <span>
                  {hasAdmin ? 'Cấp Quyền Quản Trị Viên...' : 'Gỡ Quyền Quản Trị Viên...'}
                </span>
              </button>
            ) : isAdminRoleChanging && confirmAdminRoleChange ? (
              <div className="mt-1 p-3 rounded-xl bg-purple-50 border border-purple-200 flex flex-col gap-2">
                <p className="text-purple-900 font-semibold">
                  {hasAdmin
                    ? `Xác nhận cấp toàn quyền Quản trị viên (Admin) cho tài khoản ${student.maSV}?`
                    : `Xác nhận gỡ quyền Quản trị viên (Admin) khỏi tài khoản ${student.maSV}?`}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAdminRoleChange(false)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 font-bold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => runAccountAction('UPDATE_ROLE')}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer"
                  >
                    {isSubmitting ? 'Đang lưu...' : 'Xác Nhận Thay Đổi Quyền Admin'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => runAccountAction('UPDATE_ROLE')}
                className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <span>{isSubmitting ? 'Đang lưu...' : 'Lưu Cập Nhật Vai Trò'}</span>
              </button>
            )}
          </div>

          {/* Lock / Unlock Section */}
          {student.account.exists && (
            <div className="rounded-2xl border border-slate-200 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800">Trạng thái đăng nhập</span>
                <span
                  className={`px-2 py-0.5 rounded-md font-bold border ${
                    student.account.isActive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {student.account.isActive ? 'Đang hoạt động' : 'Đang bị khóa'}
                </span>
              </div>

              {student.account.isActive ? (
                !confirmLock ? (
                  <button
                    type="button"
                    disabled={isSelf || isSubmitting}
                    onClick={() => setConfirmLock(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Khóa Tài Khoản Này</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col gap-2">
                    <p className="text-rose-800 font-semibold">
                      Xác nhận khóa tài khoản <strong>{student.maSV}</strong>? Người dùng sẽ không thể đăng nhập và phiên hiện tại sẽ bị vô hiệu hóa ngay.
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmLock(false)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 font-bold cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => runAccountAction('LOCK')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        {isSubmitting ? 'Đang khóa...' : 'Xác Nhận Khóa'}
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => runAccountAction('UNLOCK')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  <span>{isSubmitting ? 'Đang mở khóa...' : 'Mở Khóa Tài Khoản'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
