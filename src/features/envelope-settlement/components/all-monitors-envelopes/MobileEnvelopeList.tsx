import React from 'react';
import { CheckCircle2, CircleDashed, Crown, Sparkles, Users, Edit3 } from 'lucide-react';
import { LoginUser } from '../../../../types';
import {
  calculateRoomPrice,
  formatCurrency,
  getPricingConfig,
  getSessionPriceOverrides,
} from '../../../../config/pricingConfig';
import { EnhancedExamSession } from './types';
import MobileResponsibilitySection from './MobileResponsibilitySection';

interface MobileEnvelopeListProps {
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

export default function MobileEnvelopeList({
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
}: MobileEnvelopeListProps) {
  const customConfig = getPricingConfig();
  const overrides = getSessionPriceOverrides();

  return (
    <div className="block md:hidden p-3 space-y-3.5">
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

        const hasAbsentWarning = Boolean(session.assigneeRoomWarning?.isAbsentFromRoom);

        return (
          <div
            key={session.id}
            className={`rounded-2xl border p-3.5 shadow-2xs flex flex-col gap-3 ${
              hasAbsentWarning
                ? 'bg-red-50/40 border-red-300 ring-1 ring-red-200'
                : 'bg-white border-slate-200'
            }`}
          >
            {/* Header: Room & Date/Time */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-mono font-bold text-slate-400">#{itemIndex}</span>
                <span className="inline-flex items-center font-bold text-rose-600 bg-rose-50 border border-rose-200/70 px-2.5 py-0.5 rounded-lg text-sm truncate">
                  Phòng {session.room}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200/60 px-2.5 py-1 rounded-lg shrink-0">
                <span>{session.date}</span>
                <span className="text-slate-400">•</span>
                <span className="text-blue-700 font-bold">{session.time}</span>
              </div>
            </div>

            {/* Subject */}
            <div>
              <h4 className="font-bold text-slate-900 text-sm leading-snug">{session.subject}</h4>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                Mã MH: <span className="font-semibold text-slate-700">{session.subjectCode}</span>
                {session.examFormat && (
                  <span className="ml-2 font-sans font-medium text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded text-[11px]">
                    {session.examFormat}
                  </span>
                )}
              </p>
            </div>

            {/* Class Student Counts */}
            <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-2.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Cơ cấu sinh viên ({session.classCounts.reduce((sum, c) => sum + c.count, 0)} SV)
                </p>
                <button
                  type="button"
                  onClick={() => onOpenRoomStudents(session)}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-lg border border-blue-200 transition-colors cursor-pointer"
                  title="Xem toàn bộ danh sách sinh viên trong phòng này"
                >
                  <Users className="w-3 h-3" />
                  <span>Xem danh sách SV</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {session.classCounts.map((c) => {
                  const cleanClassName = (c.className || '').trim().toUpperCase();
                  const isMonitorClass = monitorClasses.has(cleanClassName);
                  const isMyClass = userClass && cleanClassName === userClass.trim().toUpperCase();
                  const suggestedClassKey = !session.isClaimedManual
                    ? (session.responsibleClasses[0] || '').trim().toUpperCase()
                    : '';
                  const isSuggested = Boolean(suggestedClassKey) && cleanClassName === suggestedClassKey;
                  const baseTooltip = isMonitorClass
                    ? `Bấm để xem thông tin lớp trưởng và danh sách ${c.count} SV lớp ${c.className}`
                    : `Xem danh sách ${c.count} SV và SĐT liên hệ lớp ${c.className} (chưa có lớp trưởng)`;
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
            </div>

            {/* Pricing */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {!hideWaterFund && (
                <div>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Số cá nước</span>
                  <button
                    type="button"
                    onClick={() => onQuickEditSession(session)}
                    className="inline-flex items-center gap-1.5 font-extrabold px-2.5 py-1 rounded-lg text-xs border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-all cursor-pointer"
                  >
                    <span>{formatCurrency(roomPrice)}</span>
                    <Edit3 className="w-3 h-3 text-amber-600" />
                  </button>
                </div>
              )}
              <div className={hideWaterFund ? 'ml-auto' : ''}>
                {session.isClaimedManual ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-1 rounded-lg whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Đã nhận
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-100 border border-dashed border-slate-300 px-2 py-1 rounded-lg whitespace-nowrap">
                    <CircleDashed className="w-3.5 h-3.5 text-amber-500" />
                    Chưa nhận
                  </span>
                )}
              </div>
            </div>

            {/* RESPONSIBILITY SECTION (Mobile) */}
            <MobileResponsibilitySection
              session={session}
              loginUsers={loginUsers}
              monitorByClassMap={monitorByClassMap}
              userClass={userClass}
              loadingClaimId={loadingClaimId}
              onOpenAssignModal={onOpenAssignModal}
              onCancelClaim={onCancelClaim}
            />
          </div>
        );
      })}
    </div>
  );
}
