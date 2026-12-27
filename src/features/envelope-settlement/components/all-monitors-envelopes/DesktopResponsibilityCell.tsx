import React from 'react';
import { AlertTriangle, CheckCircle2, UserCheck, Users } from 'lucide-react';
import { LoginUser, isUserMonitor } from '../../../../types';
import { EnhancedExamSession } from './types';
import UnclaimedResponsibilityBox from './UnclaimedResponsibilityBox';

interface DesktopResponsibilityCellProps {
  session: EnhancedExamSession;
  loginUsers: LoginUser[];
  monitorByClassMap?: Map<string, LoginUser>;
  userClass: string;
  loadingClaimId: string | null;
  onOpenAssignModal: (session: EnhancedExamSession, initialClass?: string) => void;
  onCancelClaim: (sessionId: string) => void;
}

export default function DesktopResponsibilityCell({
  session,
  loginUsers,
  monitorByClassMap,
  userClass,
  loadingClaimId,
  onOpenAssignModal,
  onCancelClaim,
}: DesktopResponsibilityCellProps) {
  return (
    <td className="px-4 py-4 align-top">
      <div className="flex flex-col gap-2">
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
                className={`flex flex-col gap-1.5 items-start border p-2.5 rounded-xl shadow-2xs ${
                  hasAbsentWarning
                    ? 'bg-red-50/70 border-red-300'
                    : 'bg-emerald-50/90 border-emerald-300'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap font-extrabold text-xs">
                    <span
                      className={`${hasAbsentWarning ? 'bg-red-600' : 'bg-emerald-600'} text-white p-0.5 rounded shrink-0`}
                      title={hasAbsentWarning ? roomWarning?.detailTooltip : undefined}
                    >
                      {hasAbsentWarning ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span className={`text-sm font-bold truncate ${hasAbsentWarning ? 'text-red-950' : 'text-emerald-950'}`}>
                      Lớp {cls}
                    </span>
                    {isMyClass && (
                      <span className="bg-emerald-200 text-emerald-900 text-[10px] px-1.5 py-0.2 rounded font-bold shrink-0">
                        Lớp bạn
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full uppercase tracking-tight whitespace-nowrap shrink-0">
                    Đã nhận
                  </span>
                </div>

                <div className={`flex flex-col w-full gap-1 pt-1.5 border-t ${hasAbsentWarning ? 'border-red-200' : 'border-emerald-200'}`}>
                  {session.assignmentInfo?.assistantStudentId || session.assignmentInfo?.assistantStudentName ? (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-1 rounded-lg">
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
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-white border border-emerald-200 px-2 py-1 rounded-lg">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        LT:{' '}
                        <strong>
                          {session.assignmentInfo?.claimedByName ||
                            monitorUser?.fullName ||
                            monitorUser?.username ||
                            'Lớp trưởng'}
                        </strong>
                      </span>
                    </div>
                  )}

                  {hasAbsentWarning && roomWarning && (
                    <div
                      className="flex items-start gap-1.5 w-full text-[11px] font-bold text-red-700 bg-red-100/90 border border-red-300 px-2 py-1.5 rounded-lg leading-snug"
                      title={roomWarning.detailTooltip}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <span className="min-w-0 break-words">{roomWarning.warningText}</span>
                    </div>
                  )}

                  {session.assignmentInfo?.note && (
                    <p className="text-[10px] text-slate-500 italic bg-white/70 px-2 py-0.5 rounded border border-slate-200 truncate">
                      Ghi chú: {session.assignmentInfo.note}
                    </p>
                  )}

                  <div className="flex flex-col w-full gap-1.5 mt-1 pt-1.5 border-t border-emerald-200/70">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenAssignModal(session, cls)}
                          className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                        >
                          Đổi người
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelClaim(session.id)}
                          disabled={loadingClaimId === session.id}
                          className="text-[11px] font-bold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                          title="Hủy nhận, trở về gợi ý tự động"
                        >
                          {loadingClaimId === session.id ? 'Đang hủy...' : 'Hủy nhận'}
                        </button>
                      </div>
                    </div>

                    {session.classCounts.filter((c) => c.className !== cls).length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-emerald-100/70">
                        <span className="text-[10px] text-slate-500 font-medium">Chuyển sang:</span>
                        {session.classCounts
                          .filter((c) => c.className !== cls)
                          .map((c) => (
                            <button
                              key={c.className}
                              type="button"
                              onClick={() => onOpenAssignModal(session, c.className)}
                              disabled={loadingClaimId === session.id}
                              className="text-[10px] font-bold text-blue-700 hover:text-blue-900 bg-white hover:bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded transition-colors cursor-pointer"
                              title={`Chuyển trách nhiệm sang lớp ${c.className}`}
                            >
                              {c.className}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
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
    </td>
  );
}
