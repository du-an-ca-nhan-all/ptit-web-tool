import React from 'react';
import { Crown, Users, Edit3, Tag, Clock, Sparkles } from 'lucide-react';
import { LoginUser } from '../../../../types';
import {
  calculateRoomPrice,
  getDefaultRoomPrice,
  formatCurrency,
  getPricingConfig,
  getSessionPriceOverrides,
} from '../../../../config/pricingConfig';
import { EnhancedExamSession } from './types';
import DesktopResponsibilityCell from './DesktopResponsibilityCell';

interface DesktopEnvelopeTableProps {
  paginatedSessions: EnhancedExamSession[];
  page: number;
  pageSize: number;
  monitorClasses: Set<string>;
  monitorByClassMap?: Map<string, LoginUser>;
  userClass: string;
  loginUsers: LoginUser[];
  loadingClaimId: string | null;
  onOpenRoomStudents: (session: EnhancedExamSession, classFilter?: string) => void;
  onQuickEditSession: (session: EnhancedExamSession) => void;
  onOpenAssignModal: (session: EnhancedExamSession, initialClass?: string) => void;
  onCancelClaim: (sessionId: string) => void;
  hideWaterFund?: boolean;
}

export default function DesktopEnvelopeTable({
  paginatedSessions,
  page,
  pageSize,
  monitorClasses,
  monitorByClassMap,
  userClass,
  loginUsers,
  loadingClaimId,
  onOpenRoomStudents,
  onQuickEditSession,
  onOpenAssignModal,
  onCancelClaim,
  hideWaterFund = false,
}: DesktopEnvelopeTableProps) {
  const customConfig = getPricingConfig();
  const overrides = getSessionPriceOverrides();

  return (
    <div className="hidden md:block overflow-x-auto">
      <table className={`w-full text-left border-collapse ${hideWaterFund ? 'min-w-[820px]' : 'min-w-[960px]'}`}>
        <thead className="bg-slate-50 border-b border-slate-200 shadow-2xs">
          <tr>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-12 text-center align-top">STT</th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-36 align-top">Thời gian</th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-60 align-top">Phòng & Môn</th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider min-w-[240px] align-top">Cơ cấu sinh viên</th>
            {!hideWaterFund && (
              <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-36 whitespace-nowrap align-top">
                <div className="flex items-center gap-1">
                  <span>Số cá nước</span>
                  <span className="text-[10px] text-slate-400 font-normal lowercase">(sửa)</span>
                </div>
              </th>
            )}
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-[360px] min-w-[320px] align-top">Trách nhiệm phụ trách</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {paginatedSessions.map((session, index) => {
            const itemIndex = (page - 1) * pageSize + index + 1;
            const roomPrice = calculateRoomPrice({
              subject: session.subject,
              subjectCode: session.subjectCode,
              room: session.room,
              examFormat: session.examFormat,
              sessionKey: session.id,
              customConfig,
              overrides,
            });
            const defaultRoomPrice = getDefaultRoomPrice({
              subject: session.subject,
              subjectCode: session.subjectCode,
              room: session.room,
              examFormat: session.examFormat,
              customConfig,
            });
            const isCustomPrice = roomPrice !== defaultRoomPrice;
            const hasAbsentWarning = Boolean(session.assigneeRoomWarning?.isAbsentFromRoom);

            return (
              <tr
                key={session.id}
                className={
                  hasAbsentWarning
                    ? 'bg-red-50/50 hover:bg-red-50/80 transition-colors'
                    : 'hover:bg-slate-50/80 transition-colors'
                }
              >
                <td
                  className={
                    hasAbsentWarning
                      ? 'px-4 py-4 text-xs text-red-600 font-bold text-center align-top border-l-4 border-l-red-500'
                      : 'px-4 py-4 text-xs text-slate-400 font-semibold text-center align-top'
                  }
                >
                  {itemIndex}
                </td>

                {/* Date & Time */}
                <td className="px-4 py-4 align-top">
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-800 text-xs sm:text-sm">{session.date}</span>
                    <span className="text-blue-600 font-bold text-xs mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {session.time}
                    </span>
                  </div>
                </td>

                {/* Room & Subject */}
                <td className="px-4 py-4 align-top">
                  <div className="flex flex-col">
                    <span className="font-bold text-rose-600 text-sm">Phòng {session.room}</span>
                    <span
                      className="text-slate-800 font-medium text-xs sm:text-sm mt-0.5 break-words whitespace-normal"
                      title={session.subject}
                    >
                      {session.subject}
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-slate-400 text-xs font-mono">{session.subjectCode}</span>
                      {session.examFormat && (
                        <span className="font-sans font-medium text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.2 rounded text-[10px]">
                          {session.examFormat}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenRoomStudents(session)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline mt-1.5 w-fit cursor-pointer"
                      title="Xem danh sách sinh viên trong phòng này"
                    >
                      <Users className="w-3 h-3 text-blue-500" />
                      <span>Xem DS sinh viên ({session.totalStudents || session.classCounts.reduce((sum: number, c: any) => sum + c.count, 0)})</span>
                    </button>
                  </div>
                </td>

                {/* Student class counts */}
                <td className="px-4 py-4 align-top">
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {session.classCounts.map((c) => {
                      const cleanClassName = (c.className || '').trim().toUpperCase();
                      const isMonitorClass = monitorClasses.has(cleanClassName);
                      const isMyClass = userClass && cleanClassName === userClass.trim().toUpperCase();
                      const suggestedClassKey = !session.isClaimedManual
                        ? (session.responsibleClasses[0] || '').trim().toUpperCase()
                        : '';
                      const isSuggested = Boolean(suggestedClassKey) && cleanClassName === suggestedClassKey;
                      const baseTooltip = isMonitorClass
                        ? `Bấm để xem thông tin lớp trưởng và danh sách ${c.count} sinh viên lớp ${c.className} trong phòng`
                        : `Bấm để xem danh sách ${c.count} sinh viên và SĐT liên hệ lớp ${c.className} (chưa có lớp trưởng)`;
                      return (
                        <button
                          key={c.className}
                          type="button"
                          onClick={() => onOpenRoomStudents(session, c.className)}
                          className={`text-xs px-2.5 py-1 rounded-lg font-bold border flex gap-1 items-center transition-all cursor-pointer active:scale-95 shadow-2xs ${
                            isMyClass
                              ? 'bg-blue-600 text-white hover:bg-blue-700 border-blue-600'
                              : isMonitorClass
                              ? 'bg-blue-100/90 text-blue-900 hover:bg-blue-200/80 border-blue-300'
                              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                          }`}
                          title={
                            isSuggested
                              ? `${baseTooltip} • Gợi ý nhận chuẩn bị nước (đông SV nhất)`
                              : baseTooltip
                          }
                        >
                          {isMonitorClass && (
                            <Crown
                              className={`w-3 h-3 shrink-0 ${
                                isMyClass
                                  ? 'text-amber-300 fill-amber-300'
                                  : 'text-amber-500 fill-amber-400'
                              }`}
                            />
                          )}
                          <span>{c.className}</span>
                          <span
                            className={`text-[10px] px-1 py-0.2 rounded font-extrabold ${
                              isMyClass
                                ? 'bg-blue-700 text-white'
                                : isMonitorClass
                                ? 'bg-blue-200/90 text-blue-900'
                                : 'bg-slate-200/80 text-slate-700'
                            }`}
                          >
                            {c.count}
                          </span>
                          {isMyClass && (
                            <span className="text-[9px] bg-white/20 text-white px-1 py-0.2 rounded font-semibold">
                              Lớp bạn
                            </span>
                          )}
                          {isSuggested && (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[9px] px-1 py-0.2 rounded font-extrabold ${
                                isMyClass
                                  ? 'bg-amber-400 text-amber-950'
                                  : 'bg-amber-100 text-amber-800 border border-amber-300'
                              }`}
                            >
                              <Sparkles className="w-2.5 h-2.5 shrink-0" />
                              Gợi ý
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </td>

                {/* Room Price */}
                {!hideWaterFund && (
                  <td className="px-4 py-4 align-top">
                    <div className="flex flex-col items-start gap-1">
                      <button
                        type="button"
                        onClick={() => onQuickEditSession(session)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-all cursor-pointer shadow-2xs group ${
                          isCustomPrice
                            ? 'bg-amber-100/90 text-amber-950 border-amber-300 hover:bg-amber-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                        title="Bấm để chỉnh sửa mức giá tiền cho phòng này"
                      >
                        <span>{formatCurrency(roomPrice)}</span>
                        <Edit3 className="w-3 h-3 text-amber-600 group-hover:scale-110 transition-transform" />
                      </button>
                      {isCustomPrice && (
                        <div className="flex items-center gap-1 text-[10px] text-amber-700 font-medium">
                          <Tag className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>Tùy chỉnh (Chuẩn: {formatCurrency(defaultRoomPrice)})</span>
                        </div>
                      )}
                    </div>
                  </td>
                )}

                {/* RESPONSIBILITY (Desktop Table) */}
                <DesktopResponsibilityCell
                  session={session}
                  loginUsers={loginUsers}
                  monitorByClassMap={monitorByClassMap}
                  userClass={userClass}
                  loadingClaimId={loadingClaimId}
                  onOpenAssignModal={onOpenAssignModal}
                  onCancelClaim={onCancelClaim}
                />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
