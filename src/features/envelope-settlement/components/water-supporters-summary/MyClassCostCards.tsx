import React from 'react';
import { Coins, Sparkles, UserCheck, Users } from 'lucide-react';
import { formatCurrency } from '../../../../config/pricingConfig';
import { ClassWaterCostBreakdown } from './types';

interface MyClassCostCardsProps {
  classNameLabel: string;
  breakdown: ClassWaterCostBreakdown;
  totalSupporters: number;
}

export default function MyClassCostCards({
  classNameLabel,
  breakdown,
  totalSupporters,
}: MyClassCostCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 shrink-0">
      {/* Tổng chi phí lớp đã nhận */}
      <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
          <Coins className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Tổng chi phí lớp {classNameLabel}
          </p>
          <p className="text-lg sm:text-xl font-black text-amber-700 leading-tight mt-0.5 truncate">
            {formatCurrency(breakdown.totalClaimedAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {breakdown.totalClaimedRooms} phòng đã nhận • {totalSupporters} người
          </p>
        </div>
      </div>

      {/* Lớp trưởng trực tiếp cầm */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
          <UserCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Lớp trưởng trực tiếp cầm
          </p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 leading-tight mt-0.5 truncate">
            {formatCurrency(breakdown.monitorTotalAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {breakdown.monitorRoomsCount} phòng trực tiếp phụ trách
          </p>
        </div>
      </div>

      {/* Thành viên lớp hỗ trợ cầm */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
          <Users className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Thành viên hỗ trợ cầm
          </p>
          <p className="text-lg sm:text-xl font-black text-indigo-700 leading-tight mt-0.5 truncate">
            {formatCurrency(breakdown.assistantTotalAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {breakdown.assistantSupportersCount} SV • {breakdown.assistantRoomsCount} phòng
          </p>
        </div>
      </div>

      {/* Phòng gợi ý chưa nhận (hoặc cảnh báo ngoài phòng) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Gợi ý lớp chưa nhận
          </p>
          <p className="text-lg sm:text-xl font-black text-slate-700 leading-tight mt-0.5 truncate">
            {breakdown.unclaimedSuggestedRoomsCount}{' '}
            <span className="text-xs font-semibold text-slate-400">phòng</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {breakdown.unclaimedSuggestedRoomsCount > 0
              ? `Dự kiến: ${formatCurrency(breakdown.unclaimedSuggestedAmount)}`
              : breakdown.totalAbsentRooms > 0
              ? `${breakdown.totalAbsentRooms} phòng ngoài phòng thi`
              : 'Đã nhận đủ phòng gợi ý'}
          </p>
        </div>
      </div>
    </div>
  );
}
