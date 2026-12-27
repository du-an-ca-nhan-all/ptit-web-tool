import React from 'react';
import { AlertTriangle, Coffee, UserCheck, Users } from 'lucide-react';
import { LoginUser, isUserMonitor } from '../../../../types';
import { EnhancedExamSession } from './types';
import UnclaimedResponsibilityBox from './UnclaimedResponsibilityBox';

interface MobileResponsibilitySectionProps {
  session: EnhancedExamSession;
  loginUsers: LoginUser[];
  monitorByClassMap?: Map<string, LoginUser>;
  userClass: string;
  loadingClaimId: string | null;
  onOpenAssignModal: (session: EnhancedExamSession, initialClass?: string) => void;
  onCancelClaim: (sessionId: string) => void;
}

export default function MobileResponsibilitySection({
  session,
  loginUsers,
  monitorByClassMap,
  userClass,
  loadingClaimId,
  onOpenAssignModal,
  onCancelClaim,
}: MobileResponsibilitySectionProps) {
  return (
    <div className="flex flex-col gap-2 pt-1 border-t border-slate-100">
      {session.responsibleClasses.map((cls) => {
        const cleanCls = cls.trim().toUpperCase();
        const monitorUser = monitorByClassMap
          ? monitorByClassMap.get(cleanCls)
          : loginUsers.find(
              (u) => isUserMonitor(u) && u.lop && u.lop.trim().toUpperCase() === cleanCls
            );
        const isMyClass = userClass && cleanCls === userClass.trim().toUpperCase();

        if (session.isClaimedManual) {
          const roomWarning = session.assigneeRoomWarning;
          const hasAbsentWarning = Boolean(roomWarning?.isAbsentFromRoom);

          return (
            <div
              key={cls}
              className={`border rounded-xl p-3 flex flex-col gap-2 ${
                hasAbsentWarning
                  ? 'bg-red-50/70 border-red-300'
                  : 'bg-emerald-50/80 border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex items-center gap-1.5 min-w-0 flex-wrap font-extrabold text-xs ${
                    hasAbsentWarning ? 'text-red-900' : 'text-emerald-900'
                  }`}
                >
                  {hasAbsentWarning ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  ) : (
                    <Coffee className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span className="truncate">Lớp phụ trách: <strong className="text-sm">{cls}</strong></span>
                  {isMyClass && (
                    <span className="bg-emerald-200 text-emerald-900 text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0">Lớp bạn</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAssignModal(session, cls)}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                  >
                    Đổi người
                  </button>
                  <span className="text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={() => onCancelClaim(session.id)}
                    disabled={loadingClaimId === session.id}
                    className="text-[11px] font-bold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                    title="Hủy nhận, trả về gợi ý tự động"
                  >
                    {loadingClaimId === session.id ? '...' : 'Hủy nhận'}
                  </button>
                </div>
              </div>

              {session.assignmentInfo?.assistantStudentId || session.assignmentInfo?.assistantStudentName ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                  <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>
                    SV hỗ trợ:{' '}
                    <strong>
                      {session.assignmentInfo.assistantStudentName ||
                        session.assignmentInfo.assistantStudentId}
                    </strong>
                    {session.assignmentInfo.assistantStudentId &&
                      session.assignmentInfo.assistantStudentName !==
                        session.assignmentInfo.assistantStudentId && (
                        <> ({session.assignmentInfo.assistantStudentId})</>
                      )}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-1 rounded-lg">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>LT: <strong>{session.assignmentInfo?.claimedByName || monitorUser?.fullName || monitorUser?.username || 'Lớp trưởng'}</strong></span>
                </div>
              )}

              {hasAbsentWarning && roomWarning && (
                <div
                  className="flex items-start gap-1.5 w-full text-xs font-bold text-red-700 bg-red-100/90 border border-red-300 px-2.5 py-1.5 rounded-lg leading-snug"
                  title={roomWarning.detailTooltip}
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="min-w-0 break-words">{roomWarning.warningText}</span>
                </div>
              )}

              {session.assignmentInfo?.note && (
                <p className="text-[10px] text-slate-500 italic bg-white/80 px-2 py-0.5 rounded border border-slate-200 truncate">
                  Ghi chú: {session.assignmentInfo.note}
                </p>
              )}
            </div>
          );
        }

        return (
          <UnclaimedResponsibilityBox
            key={cls || 'unclaimed'}
            session={session}
            userClass={userClass}
            loadingClaimId={loadingClaimId}
            onOpenAssignModal={onOpenAssignModal}
          />
        );
      })}
      {!session.isClaimedManual && session.responsibleClasses.length === 0 && (
        <UnclaimedResponsibilityBox
          session={session}
          userClass={userClass}
          loadingClaimId={loadingClaimId}
          onOpenAssignModal={onOpenAssignModal}
        />
      )}
    </div>
  );
}
