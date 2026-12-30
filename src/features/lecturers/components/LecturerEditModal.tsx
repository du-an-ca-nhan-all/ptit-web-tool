'use client';

import React, { useState } from 'react';
import { AlertCircle, Save, X } from 'lucide-react';
import type { LecturerRowDto } from '../types/lecturer.types';

interface LecturerEditModalProps {
  lecturer: LecturerRowDto;
  onClose: () => void;
  onSaved: (updated: LecturerRowDto) => void;
}

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function LecturerEditModal({ lecturer, onClose, onSaved }: LecturerEditModalProps) {
  const [maGV, setMaGV] = useState(lecturer.maGV || '');
  const [hoTen, setHoTen] = useState(lecturer.hoTen || '');
  const [soDienThoai, setSoDienThoai] = useState(lecturer.soDienThoai || '');
  const [ghiChu, setGhiChu] = useState(lecturer.ghiChu || '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (hoTen.trim().length < 2) {
      setErrorMsg('Vui lòng nhập họ và tên giảng viên (tối thiểu 2 ký tự).');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(`/api/lecturers/${lecturer.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          maGV: maGV.trim() || null,
          hoTen: hoTen.trim(),
          soDienThoai: soDienThoai.trim() || null,
          ghiChu: ghiChu.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể cập nhật thông tin giảng viên.');
      }
      onSaved(data.item);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi lưu thay đổi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div>
            <h3 className="text-sm sm:text-base font-black">Chỉnh Sửa Thông Tin Giảng Viên</h3>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Thông tin chỉnh sửa thủ công sẽ được bảo vệ khỏi bị Job 7 ghi đè ngược.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mã giảng viên (tùy chọn)
              </label>
              <input
                type="text"
                value={maGV}
                onChange={(e) => setMaGV(e.target.value)}
                placeholder="VD: GV001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Số điện thoại
              </label>
              <input
                type="text"
                value={soDienThoai}
                onChange={(e) => setSoDienThoai(e.target.value)}
                placeholder="VD: 0912345678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Họ và tên giảng viên <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              placeholder="Nhập họ và tên giảng viên"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Ghi chú (tùy chọn)
            </label>
            <textarea
              rows={3}
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
              placeholder="VD: Giảng viên bộ môn Khoa học máy tính, liên hệ giờ hành chính..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
