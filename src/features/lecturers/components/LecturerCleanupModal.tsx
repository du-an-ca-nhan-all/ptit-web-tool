'use client';

import React from 'react';
import { AlertTriangle, ShieldCheck, Trash2, X } from 'lucide-react';

interface LecturerCleanupModalProps {
  garbageCount: number;
  isCleaning: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function LecturerCleanupModal({
  garbageCount,
  isCleaning,
  onClose,
  onConfirm,
}: LecturerCleanupModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-rose-950 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black">Dọn Bản Ghi Giảng Viên Rác</h3>
              <p className="text-[11px] text-rose-200/80 mt-0.5">
                Thao tác quản trị — có ghi nhận nhật ký hoạt động
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isCleaning}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition disabled:opacity-40"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-slate-700 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              {garbageCount > 0 ? (
                <>
                  Hệ thống phát hiện <b>{garbageCount} bản ghi rác</b> (cột Họ và tên chỉ chứa 1
                  từ dạng mã giảng viên như <code className="font-mono">KVT100285</code>,{' '}
                  <code className="font-mono">GV/N-20311</code>, trống Mã GV và trống SĐT).
                </>
              ) : (
                <>
                  Hiện không phát hiện bản ghi rác nào trong danh bạ. Bạn vẫn có thể bấm xác nhận
                  để hệ thống quét kiểm tra lại một lần nữa.
                </>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <b>An toàn dữ liệu:</b> Chỉ xóa các bản ghi lỗi chưa từng chỉnh sửa thủ công, trống
              Mã GV và trống SĐT. Toàn bộ giảng viên thật và các bản ghi Quản trị viên đã chỉnh
              sửa thủ công được bảo vệ tuyệt đối.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isCleaning}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isCleaning}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isCleaning ? 'Đang dọn dẹp...' : 'Xác nhận dọn dẹp'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
