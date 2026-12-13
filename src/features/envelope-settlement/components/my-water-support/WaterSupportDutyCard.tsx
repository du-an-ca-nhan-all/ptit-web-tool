'use client';

import React, { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Crown,
  MapPin,
  Phone,
  RefreshCw,
  Send,
  StickyNote,
  Tag,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../../../../config/pricingConfig';
import { getDutyTimingStatus } from '../../utils/waterSupportUtils';
import { RoomEnvelopeSplitLabel } from '../water-supporters-summary/EnvelopeBreakdownBadges';
import { WaterSupportDutyItem, WaterSupportProfile } from './types';

interface WaterSupportDutyCardProps {
  duty: WaterSupportDutyItem;
  student: WaterSupportProfile;
  onTestTelegram?: () => void;
  isTestingTelegram?: boolean;
  isAnyTesting?: boolean;
}

export function WaterSupportDutyCard({
  duty,
  student,
  onTestTelegram,
  isTestingTelegram = false,
  isAnyTesting = false,
}: WaterSupportDutyCardProps) {
  const [isStudentsOpen, setIsStudentsOpen] = useState(false);

  const timing = getDutyTimingStatus(duty.date, duty.time);
  const isAssistant = duty.supportRole === 'ASSISTANT';
  const assignedClassNorm = duty.assignedClass.trim().toUpperCase();

  const timingBadge =
    timing === 'TODAY'
      ? { label: 'Hôm nay', cls: 'bg-rose-100 text-rose-700 border-rose-200' }
      : timing === 'UPCOMING'
      ? { label: 'Sắp tới', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' }
      : timing === 'PAST'
      ? { label: 'Đã qua', cls: 'bg-slate-100 text-slate-500 border-slate-200' }
      : { label: 'Đã phân công', cls: 'bg-cyan-100 text-cyan-700 border-cyan-200' };

  return (
    <div
      className={`bg-white rounded-2xl border shadow-xs overflow-hidden transition-all ${
        timing === 'TODAY'
          ? 'border-rose-300 ring-1 ring-rose-200'
          : timing === 'PAST'
          ? 'border-slate-200 opacity-85'
          : 'border-slate-200 hover:border-cyan-300'
      }`}
    >
      {/* Top Bar: Room + Timing + Role badges */}
      <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-600 text-white font-black text-xs sm:text-sm shadow-2xs">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Phòng {duty.room || '—'}</span>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${timingBadge.cls}`}
          >
            {timingBadge.label}
          </span>

          {isAssistant ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              <UserCheck className="w-3 h-3" />
              SV hỗ trợ nước
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Crown className="w-3 h-3" />
              Lớp trưởng phụ trách
            </span>
          )}

          {duty.isUserInRoom && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              Bạn thi phòng này
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-cyan-600" />
            {duty.date || '—'}
          </span>
          <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-800">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            {duty.time || '—'}
          </span>
          {onTestTelegram && (
            <button
              type="button"
              onClick={onTestTelegram}
              disabled={isAnyTesting}
              title="Gửi tin nhắn test về Telegram cho phòng thi này"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isTestingTelegram ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Send className="w-3 h-3" />
              )}
              <span>{isTestingTelegram ? 'Đang gửi...' : 'Test Tele'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-4 sm:p-5 space-y-3.5">
        {/* Subject Info */}
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
            {duty.subject || 'Chưa có tên môn thi'}
          </h3>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
            {duty.subjectCode && (
              <span className="font-mono font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                Mã môn: {duty.subjectCode}
              </span>
            )}
            {duty.examFormat && (
              <span className="bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-md border border-blue-100">
                Hình thức: {duty.examFormat}
              </span>
            )}
            {duty.durationMinutes && (
              <span className="bg-slate-100 text-slate-600 font-medium px-2 py-0.5 rounded-md">
                {duty.durationMinutes} phút
              </span>
            )}
            <span className="bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-md border border-emerald-100">
              Lớp phụ trách: {duty.assignedClass}
            </span>
          </div>

          {typeof duty.roomPrice === 'number' && duty.roomPrice > 0 && (
            <div className="mt-2.5 px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Wallet className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="text-slate-600 font-semibold">Kinh phí phòng:</span>
                <span className="font-black text-amber-800">{formatCurrency(duty.roomPrice)}</span>
                {duty.isCustomPrice && typeof duty.defaultRoomPrice === 'number' && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-700 font-medium">
                    <Tag className="w-2.5 h-2.5" />
                    <span>Chuẩn: {formatCurrency(duty.defaultRoomPrice)}</span>
                  </span>
                )}
              </div>
              <RoomEnvelopeSplitLabel roomPrice={duty.roomPrice} />
            </div>
          )}
        </div>

        {/* Assignment Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {/* Assigned Helper Info */}
          <div className="p-3 rounded-xl bg-cyan-50/60 border border-cyan-100 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-800 flex items-center gap-1">
              <Coffee className="w-3 h-3" />
              <span>Người trực tiếp hỗ trợ</span>
            </div>
            <div className="font-bold text-slate-900">
              {isAssistant
                ? duty.assistantStudentName || student.hoTen
                : student.hoTen}{' '}
              <span className="font-mono text-slate-500 font-semibold">
                ({isAssistant ? duty.assistantStudentId || student.maSV : student.maSV})
              </span>
            </div>
            <div className="text-[11px] text-slate-600">
              Lớp: <strong className="text-slate-800">{student.maLop || duty.assignedClass}</strong>
              {student.soDienThoai && (
                <span className="ml-2 text-slate-500">• SĐT: {student.soDienThoai}</span>
              )}
            </div>
          </div>

          {/* Monitor / Requester Info */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Crown className="w-3 h-3 text-amber-500" />
              <span>Xác nhận / Yêu cầu hỗ trợ bởi</span>
            </div>
            <div className="font-bold text-slate-900">
              {duty.claimedByName}{' '}
              {duty.claimedByUsername && (
                <span className="font-mono text-slate-500 font-semibold">
                  ({duty.claimedByUsername})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
              {duty.claimedByPhone ? (
                <a
                  href={`tel:${duty.claimedByPhone}`}
                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-bold"
                >
                  <Phone className="w-3 h-3" />
                  {duty.claimedByPhone}
                </a>
              ) : (
                <span className="text-slate-400">Chưa cập nhật SĐT</span>
              )}
              {duty.claimedAt && (
                <span className="text-slate-400">
                  • Cập nhật {new Date(duty.claimedAt).toLocaleDateString('vi-VN')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Note from Monitor */}
        {duty.note && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/90 text-xs text-amber-950 flex items-start gap-2">
            <StickyNote className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-900">Ghi chú yêu cầu: </span>
              <span>{duty.note}</span>
            </div>
          </div>
        )}

        {/* Room Headcount & Class Breakdown */}
        {duty.totalStudents > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                  <Users className="w-3.5 h-3.5 text-indigo-500" />
                  Sĩ số phòng: {duty.totalStudents} SV
                </span>
                {duty.classCounts.map((cc) => (
                  <span
                    key={cc.className}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      cc.className === assignedClassNorm
                        ? 'bg-cyan-50 text-cyan-800 border-cyan-200 font-bold'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {cc.className}: {cc.count}
                  </span>
                ))}
              </div>

              {duty.roomStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsStudentsOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                >
                  <span>
                    {isStudentsOpen
                      ? 'Ẩn danh sách SV'
                      : `Xem ${duty.roomStudents.length} SV trong phòng`}
                  </span>
                  {isStudentsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            {isStudentsOpen && duty.roomStudents.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                {duty.roomStudents.map((st, idx) => {
                  const isSameClass = st.maLop === assignedClassNorm;
                  const isMe = st.maSV === student.maSV;
                  return (
                    <div
                      key={st.maSV}
                      className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                        isMe ? 'bg-amber-50/70' : isSameClass ? 'bg-white' : 'bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-mono text-slate-400 w-5 shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="font-semibold text-slate-800 truncate">
                          {st.hoTen}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">
                          ({st.maSV})
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded text-[10px] font-bold shrink-0">
                            Bạn
                          </span>
                        )}
                        {st.isPostponed && (
                          <span className="px-1.5 py-0.2 bg-rose-100 text-rose-700 rounded text-[10px] font-bold shrink-0">
                            Hoãn thi
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isSameClass
                              ? 'bg-cyan-100 text-cyan-800'
                              : 'bg-slate-200/70 text-slate-600'
                          }`}
                        >
                          {st.maLop}
                        </span>
                        {st.soDienThoai && (
                          <a
                            href={`tel:${st.soDienThoai}`}
                            className="text-[11px] font-mono text-blue-600 hover:underline hidden sm:inline"
                          >
                            {st.soDienThoai}
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
