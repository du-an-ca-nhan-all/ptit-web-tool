'use client';

import React from 'react';
import { Layers, Mail } from 'lucide-react';
import { formatCurrency } from '../../../../config/pricingConfig';
import { EnvelopeBreakdownSummary } from '../water-supporters-summary/types';

export interface MyWaterSupportEnvelopeBannerProps {
  displayedSummary: EnvelopeBreakdownSummary;
  allSummary: EnvelopeBreakdownSummary;
  displayedRoomsCount: number;
  allRoomsCount: number;
  filterContextLabel: string | null;
}

export default function MyWaterSupportEnvelopeBanner({
  displayedSummary,
  allSummary,
  displayedRoomsCount,
  allRoomsCount,
  filterContextLabel,
}: MyWaterSupportEnvelopeBannerProps) {
  if (allRoomsCount === 0) {
    return null;
  }

  const isFiltered = Boolean(filterContextLabel);
  const differsFromAll =
    isFiltered &&
    (displayedSummary.totalEnvelopes !== allSummary.totalEnvelopes ||
      displayedSummary.totalAmount !== allSummary.totalAmount);

  return (
    <div className="bg-white rounded-2xl border border-emerald-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-800 leading-tight">
                Thống kê phong bì bạn sẽ cầm
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isFiltered
                    ? 'bg-cyan-50 text-cyan-800 border-cyan-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {filterContextLabel || 'Toàn bộ đợt thi'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Quy tắc: mỗi phòng gồm <strong>2 phong bì</strong> chia đều cho 2 người (vd phòng 600.000đ = 2 PB × 300.000đ).
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-1 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-black shadow-2xs">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Tổng: {displayedSummary.totalEnvelopes} phong bì</span>
            </span>
            <span className="inline-flex items-center px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold">
              {displayedRoomsCount} phòng • {formatCurrency(displayedSummary.totalAmount)}
            </span>
          </div>
          {differsFromAll && (
            <span className="text-[11px] text-slate-500 font-medium">
              Toàn đợt ({allRoomsCount} phòng):{' '}
              <strong className="text-slate-700">
                {allSummary.totalEnvelopes} phong bì ({formatCurrency(allSummary.totalAmount)})
              </strong>
            </span>
          )}
        </div>
      </div>

      {displayedSummary.buckets.length === 0 ? (
        <p className="text-xs text-slate-500 italic">
          {isFiltered
            ? 'Không có phòng hỗ trợ có kinh phí nào khớp với bộ lọc hiện tại (0 phong bì).'
            : 'Các phòng hỗ trợ hiện tại chưa có kinh phí quy đổi phong bì (0 phong bì).'}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {displayedSummary.buckets.map((bucket) => (
            <div
              key={bucket.denomination}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-600">
                  Phong bì loại{' '}
                  <span className="text-amber-900 font-black">
                    {formatCurrency(bucket.denomination)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tổng tiền loại này:{' '}
                  <strong className="text-slate-700">{formatCurrency(bucket.totalAmount)}</strong>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs sm:text-sm font-black shrink-0 shadow-2xs">
                {bucket.count} PB
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
