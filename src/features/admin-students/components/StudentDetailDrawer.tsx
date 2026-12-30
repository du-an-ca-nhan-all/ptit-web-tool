'use client';

import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Globe,
  History,
  KeyRound,
  Lock,
  Pencil,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  Unlock,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { DEFAULT_PASSWORD_STATUS_LABELS, STUDENT_STATUS_LABELS } from '../constants/columns';
import { hasValidDobForDefaultPassword } from '@/src/features/external-portal/utils/defaultPasswordNormalizer';
import type { AdminStudentDetail, AdminStudentRow } from '../types/adminStudents.types';
import { StudentQldttxGradesModal } from './StudentQldttxGradesModal';

interface StudentDetailDrawerProps {
  isOpen: boolean;
  isLoading: boolean;
  detail: AdminStudentDetail | null;
  currentAdminUsername?: string | null;
  onClose: () => void;
  onEdit: (student: AdminStudentRow) => void;
  onManageAccount: (student: AdminStudentRow) => void;
  onResetPassword: (student: AdminStudentRow) => void;
  onSync: (student: AdminStudentRow) => void;
  onDelete: (student: AdminStudentRow) => void;
  onCheckDefaultPassword?: (student: AdminStudentRow) => void;
  checkingDefaultPwdMaSV?: string | null;
  onImpersonate?: (maSV: string) => void;
  onSelectStudentSchedule?: (maSV: string) => void;
}

type DrawerTab = 'PROFILE' | 'PORTALS' | 'ACADEMIC' | 'ACTIVITY';

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function InfoRow({ label, value, mono = false }: { label: string; value?: string | null; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0 text-xs">
      <span className="text-slate-500 font-medium shrink-0">{label}</span>
      <span className={`text-slate-900 font-semibold text-right break-all ${mono ? 'font-mono' : ''}`}>
        {value || '—'}
      </span>
    </div>
  );
}

export function StudentDetailDrawer({
  isOpen,
  isLoading,
  detail,
  currentAdminUsername,
  onClose,
  onEdit,
  onManageAccount,
  onResetPassword,
  onSync,
  onDelete,
  onCheckDefaultPassword,
  checkingDefaultPwdMaSV,
  onImpersonate,
  onSelectStudentSchedule,
}: StudentDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('PROFILE');
  const [showQldttxGradesModal, setShowQldttxGradesModal] = useState(false);

  useEffect(() => {
    setShowQldttxGradesModal(false);
  }, [detail?.maSV, isOpen]);

  if (!isOpen) return null;

  const isSelf =
    Boolean(currentAdminUsername && detail) &&
    currentAdminUsername!.trim().toUpperCase() === detail!.maSV.toUpperCase();
  const hasValidDob = Boolean(detail && hasValidDobForDefaultPassword(detail.ngaySinh));
  const isQldttxLinked = Boolean(detail?.defaultPasswordCheck?.isQldttxLinked);
  const canCheckDefaultPwd = Boolean(detail && !isQldttxLinked && hasValidDob);
  const isCheckingDefaultPwd = Boolean(detail && checkingDefaultPwdMaSV === detail.maSV);
  const defaultPwdBtnTitle = isQldttxLinked
    ? 'Sinh viên đã liên kết cổng QLDTTX — không cần kiểm tra mật khẩu mặc định'
    : !hasValidDob
      ? 'Sinh viên thiếu hoặc sai định dạng ngày sinh (cần dd/mm/yyyy)'
      : 'Kiểm tra lại mật khẩu mặc định QLDTTX ngay';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              Hồ Sơ Chi Tiết 360°
            </div>
            <h3 className="text-lg font-black mt-0.5">
              {detail ? detail.hoTen : 'Đang tải hồ sơ...'}
            </h3>
            {detail && (
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/30 text-indigo-100">
                  {detail.maSV}
                </span>
                <span className="text-slate-300 font-semibold">
                  {detail.maLop || 'Chưa phân lớp'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-white">
                  {STUDENT_STATUS_LABELS[detail.trangThai]?.label || detail.trangThai}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Strip */}
        {detail && !isLoading && (
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(detail)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 text-xs font-bold cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Sửa hồ sơ
            </button>
            <button
              type="button"
              onClick={() => onManageAccount(detail)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-50 text-amber-700 border border-slate-200 text-xs font-bold cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" /> Tài khoản & Quyền
            </button>
            <button
              type="button"
              onClick={() => onResetPassword(detail)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 text-xs font-bold cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" /> Mật khẩu
            </button>
            <button
              type="button"
              onClick={() => onSync(detail)}
              disabled={detail.externalAccountsDetail.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Đồng bộ cổng
            </button>
            {onImpersonate && (
              <button
                type="button"
                onClick={() => onImpersonate(detail.maSV)}
                disabled={!detail.account.exists || isSelf}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-purple-50 text-purple-700 border border-slate-200 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" /> Giả lập
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(detail)}
              disabled={isSelf}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold ml-auto disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Xóa
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="px-4 pt-2 border-b border-slate-200 flex items-center gap-1 bg-white shrink-0 overflow-x-auto">
          {(
            [
              { id: 'PROFILE', label: 'Hồ sơ & Tài khoản', icon: User },
              { id: 'PORTALS', label: 'Cổng trường & Bot', icon: Globe },
              { id: 'ACADEMIC', label: 'Học tập & Thi cử', icon: BookOpen },
              { id: 'ACTIVITY', label: 'Nhật ký gần đây', icon: History },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === id
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
          {isLoading || !detail ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
              <RefreshCw className="w-7 h-7 animate-spin text-indigo-500" />
              <span className="text-xs font-semibold">Đang tải hồ sơ 360°...</span>
            </div>
          ) : (
            <>
              {activeTab === 'PROFILE' && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                      Thông Tin Cá Nhân & Liên Hệ
                    </h4>
                    <InfoRow label="Mã sinh viên" value={detail.maSV} mono />
                    <InfoRow label="Họ và tên" value={detail.hoTen} />
                    <InfoRow label="Giới tính" value={detail.gioiTinh} />
                    <InfoRow label="Ngày sinh" value={detail.ngaySinh} mono />
                    <InfoRow label="Số CMND / CCCD" value={detail.soCMND} mono />
                    <InfoRow label="Nơi sinh" value={detail.noiSinh} />
                    <InfoRow label="Quốc tịch" value={detail.quocTich} />
                    <InfoRow label="Lớp quản lý" value={detail.maLop || 'Chưa phân lớp'} />
                    <InfoRow
                      label="Trạng thái học tập"
                      value={STUDENT_STATUS_LABELS[detail.trangThai]?.label || detail.trangThai}
                    />
                    <InfoRow label="Số điện thoại" value={detail.soDienThoai} mono />
                    <InfoRow label="Email chính" value={detail.email1} />
                    <InfoRow label="Email phụ" value={detail.email2} />
                    <InfoRow label="Ghi chú" value={detail.ghiChu} />
                    <InfoRow label="Ngày tạo / Cập nhật" value={`${fmtDate(detail.createdAt)} · ${fmtDate(detail.updatedAt)}`} />
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                        Kiểm Tra Mật Khẩu Mặc Định QLDTTX
                      </h4>
                      {onCheckDefaultPassword && (
                        <button
                          type="button"
                          onClick={() => onCheckDefaultPassword(detail)}
                          disabled={!canCheckDefaultPwd || Boolean(checkingDefaultPwdMaSV)}
                          title={defaultPwdBtnTitle}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${isCheckingDefaultPwd ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {isCheckingDefaultPwd ? 'Đang kiểm tra...' : 'Kiểm tra lại MK mặc định'}
                          </span>
                        </button>
                      )}
                    </div>
                    {(() => {
                      const dp = detail.defaultPasswordCheck || {
                        status: 'UNCHECKED' as const,
                        checkedAt: null,
                        error: null,
                      };
                      const dpInfo =
                        DEFAULT_PASSWORD_STATUS_LABELS[dp.status] ||
                        DEFAULT_PASSWORD_STATUS_LABELS.UNCHECKED;
                      return (
                        <>
                          <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 text-xs">
                            <span className="text-slate-500 font-medium">Trạng thái</span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${dpInfo.colorClass}`}
                            >
                              {dp.status === 'USING_DEFAULT' && (
                                <ShieldAlert className="w-3 h-3 shrink-0" />
                              )}
                              <span>{dpInfo.label}</span>
                            </span>
                          </div>
                          <InfoRow label="Kiểm tra gần nhất" value={fmtDate(dp.checkedAt)} />
                          {dp.error && (
                            <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                              Chi tiết: {dp.error}
                            </div>
                          )}
                          {!canCheckDefaultPwd && (
                            <div className="mt-2 text-[11px] text-slate-400 italic">
                              {defaultPwdBtnTitle}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                      {detail.account.isActive ? (
                        <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      Tài Khoản Hệ Thống
                    </h4>
                    <InfoRow
                      label="Tình trạng tài khoản"
                      value={detail.account.exists ? 'Đã khởi tạo' : 'Chưa có tài khoản'}
                    />
                    {detail.account.exists && (
                      <>
                        <InfoRow
                          label="Trạng thái hoạt động"
                          value={detail.account.isActive ? 'Đang hoạt động' : 'Đang bị khóa'}
                        />
                        <InfoRow
                          label="Mật khẩu đăng nhập"
                          value={detail.account.hasPassword ? 'Đã thiết lập' : 'Chưa thiết lập'}
                        />
                        <InfoRow label="Vai trò" value={detail.account.roles.join(', ')} mono />
                        <InfoRow label="Đăng nhập gần nhất" value={fmtDate(detail.account.lastLogin)} />
                        <InfoRow label="Ngày tạo tài khoản" value={fmtDate(detail.account.createdAt)} />
                      </>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'PORTALS' && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                      Tài Khoản Cổng Trường Liên Kết ({detail.externalAccountsDetail.length})
                    </h4>
                    {detail.externalAccountsDetail.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        Sinh viên chưa liên kết tài khoản cổng trường nào.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        {detail.externalAccountsDetail.map((ext) => (
                          <div
                            key={ext.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs flex flex-col gap-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-slate-900">{ext.systemName}</strong>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  ext.status === 'CONNECTED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : ext.status === 'ERROR'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {ext.status}
                              </span>
                            </div>
                            <div className="text-slate-600">
                              Tài khoản: <span className="font-mono font-bold">{ext.extUsername}</span> · Đồng bộ cuối:{' '}
                              <span>{fmtDate(ext.lastSyncAt)}</span>
                            </div>
                            {ext.syncMessage && (
                              <div className="text-[11px] text-slate-600 bg-white rounded-lg p-2 border border-slate-100 mt-1">
                                {ext.syncMessage}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-sky-600" /> Cấu Hình Telegram
                    </h4>
                    {!detail.telegramDetail ? (
                      <p className="text-xs text-slate-400 italic">Chưa cấu hình thông báo Telegram.</p>
                    ) : (
                      <>
                        <InfoRow
                          label="Trạng thái"
                          value={detail.telegramDetail.isEnabled ? 'Đang bật' : 'Đã tắt'}
                        />
                        <InfoRow label="Chat ID" value={detail.telegramDetail.chatId} mono />
                        <InfoRow label="Bot" value={detail.telegramDetail.botUsername || 'Bot hệ thống'} />
                        <InfoRow
                          label="Kiểm thử gần nhất"
                          value={`${detail.telegramDetail.lastTestStatus || 'Chưa test'} (${fmtDate(detail.telegramDetail.lastTestedAt)})`}
                        />
                        {detail.telegramDetail.lastTestError && (
                          <div className="mt-2 p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                            Lỗi Telegram: {detail.telegramDetail.lastTestError}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'ACADEMIC' && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-slate-200 p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="text-[11px] font-extrabold text-indigo-700 uppercase">
                          Bảng Điểm QLDTTX
                        </div>
                        {detail.gradesQldt && (
                          <button
                            type="button"
                            onClick={() => setShowQldttxGradesModal(true)}
                            className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold transition cursor-pointer"
                          >
                            Xem chi tiết
                          </button>
                        )}
                      </div>
                      {detail.gradesQldt ? (
                        <>
                          <InfoRow label="GPA Hệ 4 / Hệ 10" value={`${detail.gradesQldt.gpa4 ?? '—'} / ${detail.gradesQldt.gpa10 ?? '—'}`} />
                          <InfoRow label="Tín chỉ tích lũy" value={`${detail.gradesQldt.creditsAcc} TC`} />
                          <InfoRow label="Xếp loại" value={detail.gradesQldt.classification} />
                          <InfoRow label="Đạt / Chưa đạt" value={`${detail.gradesQldt.totalPassed} / ${detail.gradesQldt.totalFailed}`} />
                          <InfoRow label="Cập nhật" value={fmtDate(detail.gradesQldt.lastPulledAt)} />
                        </>
                      ) : (
                        <p className="text-xs text-slate-400 italic">Chưa có dữ liệu.</p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-3.5">
                      <div className="text-[11px] font-extrabold text-sky-700 uppercase mb-2">
                        Bảng Điểm S-Link
                      </div>
                      {detail.gradesSlink ? (
                        <>
                          <InfoRow label="GPA Hệ 4 / Hệ 10" value={`${detail.gradesSlink.gpa4 ?? '—'} / ${detail.gradesSlink.gpa10 ?? '—'}`} />
                          <InfoRow label="Tín chỉ tích lũy" value={`${detail.gradesSlink.creditsAcc} TC`} />
                          <InfoRow label="Khóa ngành" value={detail.gradesSlink.tenKhoaNganh} />
                          <InfoRow label="Xếp loại" value={detail.gradesSlink.classification} />
                          <InfoRow label="Cập nhật" value={fmtDate(detail.gradesSlink.lastPulledAt)} />
                        </>
                      ) : (
                        <p className="text-xs text-slate-400 italic">Chưa có dữ liệu.</p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                      LMS, Thời Khóa Biểu & Đăng Ký Môn
                    </h4>
                    <InfoRow
                      label="Tiến độ LMS"
                      value={
                        detail.academic.lmsEnrolled !== null
                          ? `${detail.academic.lmsCompleted ?? 0}/${detail.academic.lmsEnrolled} môn hoàn thành · Còn ${detail.academic.lmsDueActivities ?? 0} hoạt động`
                          : 'Chưa có dữ liệu'
                      }
                    />
                    <InfoRow
                      label="Thời khóa biểu"
                      value={
                        detail.timetableDetail
                          ? `${detail.timetableDetail.totalSubjects} môn (${detail.timetableDetail.totalEvents} buổi) — ${detail.timetableDetail.semesterName || ''}`
                          : 'Chưa có dữ liệu'
                      }
                    />
                    <InfoRow
                      label="Đăng ký môn học"
                      value={
                        detail.courseRegistrationDetail
                          ? `${detail.courseRegistrationDetail.totalCourses} môn · ${detail.courseRegistrationDetail.totalCredits} TC`
                          : 'Chưa có dữ liệu'
                      }
                    />
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        Lịch Thi Đợt Hiện Tại ({detail.examRecords.length} môn)
                      </h4>
                      {onSelectStudentSchedule && detail.examRecords.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onSelectStudentSchedule(detail.maSV)}
                          className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          Mở màn lịch thi →
                        </button>
                      )}
                    </div>
                    {detail.examRecords.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Không có môn thi trong đợt hiện tại.</p>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {detail.examRecords.map((ex) => (
                          <div
                            key={ex.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                          >
                            <div>
                              <div className="font-bold text-slate-800">
                                {ex.tenMH || ex.maMH}
                                {ex.isPostponed && (
                                  <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px]">
                                    Hoãn thi
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Phòng {ex.mapThi || '—'} · {ex.maHTThi || '—'}
                              </div>
                            </div>
                            <div className="text-right font-mono text-[11px] font-bold text-indigo-700 shrink-0">
                              <div>{ex.ngayThi || '—'}</div>
                              <div className="text-slate-500">{ex.gioThi || ''}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'ACTIVITY' && (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                    20 Nhật Ký Hoạt Động Gần Nhất
                  </h4>
                  {detail.recentActivities.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Chưa ghi nhận hoạt động nào.</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {detail.recentActivities.map((act) => (
                        <div
                          key={act.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                              {act.action}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {fmtDate(act.createdAt)}
                            </span>
                          </div>
                          <div className="text-slate-700 font-medium">{act.description}</div>
                          <div className="text-[10px] text-slate-400">
                            Thực hiện bởi: <strong>{act.username || 'SYSTEM'}</strong>
                            {act.ipAddress ? ` · IP: ${act.ipAddress}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {detail && (
        <StudentQldttxGradesModal
          isOpen={showQldttxGradesModal}
          maSV={detail.maSV}
          hoTen={detail.hoTen}
          onClose={() => setShowQldttxGradesModal(false)}
        />
      )}
    </div>
  );
}
