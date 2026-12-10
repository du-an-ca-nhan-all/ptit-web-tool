import React from 'react';
import { CheckCircle2, Coins, Users } from 'lucide-react';
import { formatCurrency } from '../../../../config/pricingConfig';
import { SupportersAggregateStats } from './types';

interface SupportersSummaryCardsProps {
  stats: SupportersAggregateStats;
  totalSessionsInBatch: number;
  isFilterActive: boolean;
  allSupportersCount: number;
}

export default function SupportersSummaryCards({
  stats,
  totalSessionsInBatch,
  isFilterActive,
  allSupportersCount,
}: SupportersSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 shrink-0">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
          <Users className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            {isFilterActive ? 'Người hỗ trợ (đang lọc)' : 'Tổng người hỗ trợ'}
          </p>
          <p className="text-lg sm:text-xl font-black text-slate-800 leading-tight mt-0.5">
            {stats.totalSupporters}{' '}
            <span className="text-xs font-semibold text-slate-400">
              {isFilterActive ? `/ ${allSupportersCount} người` : 'người'}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {stats.totalMonitorSupporters} LT • {stats.totalAssistantSupporters} SV hỗ trợ
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Tổng phòng đã nhận
          </p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 leading-tight mt-0.5">
            {stats.totalClaimedRooms}{' '}
            <span className="text-xs font-semibold text-slate-400">
              / {totalSessionsInBatch} phòng
            </span>
          </p>
          {stats.totalAbsentRooms > 0 && (
            <p className="text-[11px] font-semibold text-red-600 mt-0.5 truncate">
              {stats.totalAbsentRooms} phòng ngoài phòng thi
            </p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
          <Coins className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Tổng tiền hỗ trợ
          </p>
          <p className="text-lg sm:text-xl font-black text-amber-700 leading-tight mt-0.5 truncate">
            {formatCurrency(stats.totalAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            Tính trên các phòng đã nhận trong kì
          </p>
        </div>
      </div>
    </div>
  );
}
