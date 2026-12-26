'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert, Trash2, X } from 'lucide-react';
import type {
  AdminStudentDeleteGuard,
  AdminStudentRow,
} from '../types/adminStudents.types';

interface StudentDeleteModalProps {
  student: AdminStudentRow | null;
  onClose: () => void;
  onDeleted: (message: string, maSV: string) => void;
}

export function StudentDeleteModal({
  student,
  onClose,
  onDeleted,
}: StudentDeleteModalProps) {
  const [guard, setGuard] = useState<AdminStudentDeleteGuard | null>(null);
  const [isLoadingGuard, setIsLoadingGuard] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    setConfirmInput('');
    setError(null);
    setGuard(null);
    setIsLoadingGuard(true);

    fetch(`/api/admin/students/${encodeURIComponent(student.maSV)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !data.detail?.deleteGuard) {
          throw new Error(data.error || 'Không thể kiểm tra ràng buộc dữ liệu trước khi xóa');
        }
        setGuard(data.detail.deleteGuard);
      })
      .catch((err: any) => {
        setError(err?.message || 'Lỗi kiểm tra ràng buộc xóa');
      })
      .finally(() => setIsLoadingGuard(false));
  }, [student]);

  if (!student) return null;

  const isConfirmMatch =
    confirmInput.trim().toUpperCase() === student.maSV.trim().toUpperCase();

  const handleConfirmDelete = async () => {
    if (!guard?.canDelete || !isConfirmMatch) return;
    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/students/${encodeURIComponent(student.maSV)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmMaSV: confirmInput.trim().toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.deleteGuard) setGuard(data.deleteGuard);
        throw new Error(data.error || 'Xóa vĩnh viễn sinh viên thất bại');
      }
      onDeleted(data.message || `Đã xóa vĩnh viễn ${student.maSV}.`, student.maSV);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Lỗi khi xóa sinh viên');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-rose-200">
        <div className="px-5 py-4 bg-rose-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trash2 className="w-5 h-5" />
            <div>
              <h3 className="text-sm font-black">Xóa Vĩnh Viễn Hồ Sơ Sinh Viên</h3>
              <p className="text-[11px] text-rose-100">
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
          {isLoadingGuard ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin text-rose-500" />
              <span>Đang kiểm tra ràng buộc dữ liệu liên quan...</span>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                  {error}
                </div>
              )}

              {guard && (
                <>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="font-extrabold text-slate-800 mb-2">
                      Tóm tắt dữ liệu liên quan của {student.maSV}:
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div>
                        Lịch thi: <strong className={guard.counts.examRecords > 0 ? 'text-rose-600' : 'text-slate-800'}>{guard.counts.examRecords} bản ghi</strong>
                      </div>
                      <div>
                        Đối soát phong bì: <strong className={guard.counts.envelopeConfirmations > 0 ? 'text-rose-600' : 'text-slate-800'}>{guard.counts.envelopeConfirmations} bản ghi</strong>
                      </div>
                      <div>
                        Tài khoản đăng nhập: <strong>{guard.counts.hasUserAccount ? 'Có' : 'Không'}</strong>
                      </div>
                      <div>
                        Cổng trường liên kết: <strong>{guard.counts.externalAccounts} cổng</strong>
                      </div>
                      <div>
                        Cấu hình Telegram: <strong>{guard.counts.hasTelegram ? 'Có' : 'Không'}</strong>
                      </div>
                      <div>
                        Học tập (Điểm/TKB/LMS):{' '}
                        <strong>
                          {[
                            guard.counts.hasGrades && 'Điểm',
                            guard.counts.hasTimetable && 'TKB',
                            guard.counts.hasLms && 'LMS',
                          ]
                            .filter(Boolean)
                            .join(', ') || 'Không'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {!guard.canDelete ? (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 flex flex-col gap-1.5">
                      <div className="font-black flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>KHÔNG THỂ XÓA VĨNH VIỄN</span>
                      </div>
                      {guard.blockReasons.map((reason, idx) => (
                        <p key={idx} className="leading-relaxed">
                          • {reason}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <p>
                          Hành động này <strong>không thể hoàn tác</strong>. Hồ sơ sinh viên cùng tài khoản đăng nhập, liên kết cổng ngoài, cấu hình Telegram và dữ liệu học tập cá nhân đi kèm sẽ bị xóa đồng bộ.
                        </p>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Nhập chính xác Mã SV{' '}
                          <span className="font-mono text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                            {student.maSV}
                          </span>{' '}
                          để xác nhận:
                        </label>
                        <input
                          type="text"
                          value={confirmInput}
                          onChange={(e) => setConfirmInput(e.target.value)}
                          placeholder={student.maSV}
                          className="w-full rounded-xl border border-rose-300 px-3 py-2 font-mono uppercase text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-600 cursor-pointer"
            >
              Đóng
            </button>
            {guard?.canDelete && (
              <button
                type="button"
                disabled={!isConfirmMatch || isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                {isDeleting ? 'Đang xóa...' : 'Xác Nhận Xóa Vĩnh Viễn'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
