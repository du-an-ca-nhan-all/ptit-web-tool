import React from 'react';
import { CircleDashed, Hand } from 'lucide-react';
import { EnhancedExamSession } from './types';

interface UnclaimedResponsibilityBoxProps {
  session: EnhancedExamSession;
  userClass: string;
  loadingClaimId: string | null;
  onOpenAssignModal: (session: EnhancedExamSession, initialClass?: string) => void;
}

export default function UnclaimedResponsibilityBox({
  session,
  userClass,
  loadingClaimId,
  onOpenAssignModal,
}: UnclaimedResponsibilityBoxProps) {
  const normUserClass = userClass ? userClass.trim().toUpperCase() : '';
  const myClassInRoom = normUserClass
    ? session.classCounts.find(
        (c) => (c.className || '').trim().toUpperCase() === normUserClass
      )
    : undefined;
  const isLoading = loadingClaimId === session.id;

  return (
    <div className="flex items-center justify-between gap-2.5 bg-slate-50/80 border border-dashed border-slate-300 px-3 py-2.5 rounded-xl">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
        <CircleDashed className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>Chưa có lớp nào nhận</span>
      </span>

      <button
        type="button"
        onClick={() =>
          onOpenAssignModal(
            session,
            myClassInRoom?.className || (userClass.trim() || undefined)
          )
        }
        disabled={isLoading}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95 shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50 ${
          myClassInRoom
            ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-2xs'
            : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
        }`}
        title="Nhận chuẩn bị nước uống & hỗ trợ cho phòng thi này"
      >
        <Hand className="w-3.5 h-3.5 shrink-0" />
        <span>{isLoading ? 'Đang lưu...' : 'Nhận chuẩn bị nước'}</span>
      </button>
    </div>
  );
}
