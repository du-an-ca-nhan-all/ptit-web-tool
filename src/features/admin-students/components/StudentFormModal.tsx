'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Save, UserPlus, X } from 'lucide-react';
import type { AdminClassOption, AdminStudentRow } from '../types/adminStudents.types';

interface StudentFormModalProps {
  isOpen: boolean;
  mode: 'CREATE' | 'EDIT';
  student: AdminStudentRow | null;
  classes: AdminClassOption[];
  onClose: () => void;
  onSuccess: (message: string, maSV: string) => void;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500';

export function StudentFormModal({
  isOpen,
  mode,
  student,
  classes,
  onClose,
  onSuccess,
}: StudentFormModalProps) {
  const [maSV, setMaSV] = useState('');
  const [hoLot, setHoLot] = useState('');
  const [ten, setTen] = useState('');
  const [hoTen, setHoTen] = useState('');
  const [gioiTinh, setGioiTinh] = useState('Nam');
  const [ngaySinh, setNgaySinh] = useState('');
  const [noiSinh, setNoiSinh] = useState('');
  const [quocTich, setQuocTich] = useState('Việt Nam');
  const [soCMND, setSoCMND] = useState('');
  const [maLop, setMaLop] = useState('');
  const [trangThai, setTrangThai] = useState('DANG_HOC');
  const [soDienThoai, setSoDienThoai] = useState('');
  const [email1, setEmail1] = useState('');
  const [email2, setEmail2] = useState('');
  const [ghiChu, setGhiChu] = useState('');

  // Create-only account fields
  const [createAccount, setCreateAccount] = useState(true);
  const [isMonitorRole, setIsMonitorRole] = useState(false);
  const [isAdminRole, setIsAdminRole] = useState(false);
  const [initialPassword, setInitialPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (mode === 'EDIT' && student) {
      setMaSV(student.maSV);
      setHoLot(student.hoLot || '');
      setTen(student.ten || '');
      setHoTen(student.hoTen || '');
      setGioiTinh(student.gioiTinh || '');
      setNgaySinh(student.ngaySinh || '');
      setNoiSinh(student.noiSinh || '');
      setQuocTich(student.quocTich || '');
      setSoCMND(student.soCMND || '');
      setMaLop(student.maLop || '');
      setTrangThai(student.trangThai || 'DANG_HOC');
      setSoDienThoai(student.soDienThoai || '');
      setEmail1(student.email1 || '');
      setEmail2(student.email2 || '');
      setGhiChu(student.ghiChu || '');
    } else {
      setMaSV('');
      setHoLot('');
      setTen('');
      setHoTen('');
      setGioiTinh('Nam');
      setNgaySinh('');
      setNoiSinh('');
      setQuocTich('Việt Nam');
      setSoCMND('');
      setMaLop('');
      setTrangThai('DANG_HOC');
      setSoDienThoai('');
      setEmail1('');
      setEmail2('');
      setGhiChu('');
      setCreateAccount(true);
      setIsMonitorRole(false);
      setIsAdminRole(false);
      setInitialPassword('');
    }
  }, [isOpen, mode, student]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const computedHoTen = hoTen.trim() || `${hoLot.trim()} ${ten.trim()}`.trim();

      if (mode === 'CREATE') {
        const roles: ('sinh_vien' | 'lop_truong' | 'admin')[] = ['sinh_vien'];
        if (isMonitorRole) roles.push('lop_truong');
        if (isAdminRole) roles.push('admin');

        const res = await fetch('/api/admin/students', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            maSV,
            hoLot,
            ten,
            hoTen: computedHoTen,
            gioiTinh,
            ngaySinh,
            noiSinh,
            quocTich,
            soCMND,
            maLop,
            trangThai,
            soDienThoai,
            email1,
            email2,
            ghiChu,
            createAccount,
            roles,
            initialPassword: createAccount ? initialPassword : null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể thêm mới sinh viên');
        onSuccess(data.message || 'Đã thêm mới sinh viên thành công.', data.student?.maSV || maSV);
        onClose();
      } else if (student) {
        const res = await fetch(`/api/admin/students/${encodeURIComponent(student.maSV)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'PROFILE',
            hoLot,
            ten,
            hoTen: computedHoTen,
            gioiTinh,
            ngaySinh,
            noiSinh,
            quocTich,
            soCMND,
            maLop,
            trangThai,
            soDienThoai,
            email1,
            email2,
            ghiChu,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể cập nhật hồ sơ sinh viên');
        onSuccess(data.message || 'Đã cập nhật hồ sơ sinh viên.', student.maSV);
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Có lỗi xảy ra khi lưu dữ liệu');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'CREATE' ? <UserPlus className="w-5 h-5 text-indigo-300" /> : <Save className="w-5 h-5 text-indigo-300" />}
            <h3 className="text-sm sm:text-base font-black">
              {mode === 'CREATE'
                ? 'Thêm Mới Hồ Sơ Sinh Viên'
                : `Chỉnh Sửa Hồ Sơ: ${student?.maSV}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Mã Sinh Viên <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={maSV}
                onChange={(e) => setMaSV(e.target.value.toUpperCase())}
                disabled={mode === 'EDIT'}
                required
                placeholder="VD: B25TXCN001"
                className={`${INPUT_CLASS} font-mono uppercase disabled:opacity-60`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Lớp Quản Lý
              </label>
              <input
                type="text"
                list="admin-students-classes-datalist"
                value={maLop}
                onChange={(e) => setMaLop(e.target.value)}
                placeholder="VD: D25TXCN11-K"
                className={INPUT_CLASS}
              />
              <datalist id="admin-students-classes-datalist">
                {classes.map((c) => (
                  <option key={c.classCode} value={c.classCode} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Họ và Tên Đệm</label>
              <input
                type="text"
                value={hoLot}
                onChange={(e) => setHoLot(e.target.value)}
                placeholder="Nguyễn Văn"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên</label>
              <input
                type="text"
                value={ten}
                onChange={(e) => setTen(e.target.value)}
                placeholder="An"
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Họ Tên Đầy Đủ (tự ghép nếu để trống)
              </label>
              <input
                type="text"
                value={hoTen}
                onChange={(e) => setHoTen(e.target.value)}
                placeholder="Nguyễn Văn An"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Giới Tính</label>
              <select
                value={gioiTinh}
                onChange={(e) => setGioiTinh(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="">Chưa rõ</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Trạng Thái Học Tập
              </label>
              <select
                value={trangThai}
                onChange={(e) => setTrangThai(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="DANG_HOC">Đang học</option>
                <option value="BAO_LUU">Bảo lưu</option>
                <option value="NGHI_HOC">Nghỉ học</option>
                <option value="CHUYEN_LOP">Chuyển lớp</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Ngày Sinh</label>
              <input
                type="text"
                value={ngaySinh}
                onChange={(e) => setNgaySinh(e.target.value)}
                placeholder="DD/MM/YYYY"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Số CMND / CCCD</label>
              <input
                type="text"
                value={soCMND}
                onChange={(e) => setSoCMND(e.target.value)}
                placeholder="001200012345"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Số Điện Thoại</label>
              <input
                type="text"
                value={soDienThoai}
                onChange={(e) => setSoDienThoai(e.target.value)}
                placeholder="0912345678"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Email Chính</label>
              <input
                type="email"
                value={email1}
                onChange={(e) => setEmail1(e.target.value)}
                placeholder="sinhvien@ptit.edu.vn"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Email Phụ</label>
              <input
                type="email"
                value={email2}
                onChange={(e) => setEmail2(e.target.value)}
                placeholder="backup@gmail.com"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Nơi Sinh</label>
              <input
                type="text"
                value={noiSinh}
                onChange={(e) => setNoiSinh(e.target.value)}
                placeholder="Hà Nội"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Quốc Tịch</label>
              <input
                type="text"
                value={quocTich}
                onChange={(e) => setQuocTich(e.target.value)}
                placeholder="Việt Nam"
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Ghi Chú</label>
              <textarea
                rows={2}
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                placeholder="Ghi chú chuyển lớp, bảo lưu, liên hệ..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {mode === 'CREATE' && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3.5 flex flex-col gap-2.5">
              <label className="flex items-center gap-2 text-xs font-extrabold text-indigo-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createAccount}
                  onChange={(e) => setCreateAccount(e.target.checked)}
                  className="rounded border-indigo-300 text-indigo-600"
                />
                <span>Khởi tạo kèm tài khoản đăng nhập hệ thống</span>
              </label>

              {createAccount && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="text-[11px] font-bold text-slate-600 mb-1">Phân quyền vai trò</div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 text-slate-500">
                        <input type="checkbox" checked disabled /> Sinh viên
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isMonitorRole}
                          onChange={(e) => setIsMonitorRole(e.target.checked)}
                        />
                        Lớp trưởng
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-purple-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isAdminRole}
                          onChange={(e) => setIsAdminRole(e.target.checked)}
                        />
                        Admin
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Mật khẩu ban đầu (tùy chọn, ≥ 6 ký tự)
                    </label>
                    <input
                      type="text"
                      value={initialPassword}
                      onChange={(e) => setInitialPassword(e.target.value)}
                      placeholder="Để trống nếu chưa cấp mật khẩu"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSubmitting ? 'Đang lưu...' : mode === 'CREATE' ? 'Thêm Sinh Viên' : 'Lưu Thay Đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
