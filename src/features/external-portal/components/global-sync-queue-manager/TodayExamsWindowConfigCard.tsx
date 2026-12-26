'use client';

import React from 'react';
import { AlertCircle, Flame } from 'lucide-react';
import {
  DEFAULT_TODAY_EXAMS_END_TIME,
  DEFAULT_TODAY_EXAMS_START_TIME,
} from '../../utils/todayExamScanWindow';
import type { TodayExamsWindowFormItem } from './types';

interface TodayExamsWindowConfigCardProps {
  value: TodayExamsWindowFormItem;
  validationError?: string | null;
  onChange: (next: TodayExamsWindowFormItem) => void;
}

export function TodayExamsWindowConfigCard({
  value,
  validationError,
  onChange,
}: TodayExamsWindowConfigCardProps) {
  return (
    <div className="p-3 sm:p-4 bg-white border border-orange-200 rounded-xl sm:rounded-2xl space-y-2.5 sm:space-y-3 hover:border-orange-300 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold text-xs shrink-0">
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-800">
              Quét Biến Động Ca Thi Hôm Nay
            </div>
            <div className="text-[10px] text-slate-500">
              Độc lập • Quét 20–30 phút/lần cho SV có ca thi hôm nay trong khung giờ VN (UTC+7)
            </div>
          </div>
        </div>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={value.isEnabled}
            onChange={(e) => onChange({ ...value, isEnabled: e.target.checked })}
            className="w-4 h-4 accent-orange-600 rounded cursor-pointer"
          />
          <span>Bật</span>
        </label>
      </div>

      <div
        className={`flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3 pt-2 border-t border-slate-100 transition-opacity ${
          value.isEnabled ? 'opacity-100' : 'opacity-60'
        }`}
      >
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 shrink-0">Từ giờ:</label>
          <input
            type="text"
            placeholder={DEFAULT_TODAY_EXAMS_START_TIME}
            value={value.startTime}
            onChange={(e) => onChange({ ...value, startTime: e.target.value })}
            className="w-24 sm:w-28 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 text-center"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 shrink-0">Đến giờ:</label>
          <input
            type="text"
            placeholder={DEFAULT_TODAY_EXAMS_END_TIME}
            value={value.endTime}
            onChange={(e) => onChange({ ...value, endTime: e.target.value })}
            className="w-24 sm:w-28 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 text-center"
          />
        </div>

        <span className="text-[10px] sm:text-[11px] text-slate-400">
          (HH:mm, giờ VN{!value.isEnabled ? ' • đang tắt' : ''})
        </span>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-700 font-medium"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
}
