import React from 'react';
import { Mail } from 'lucide-react';
import { formatCurrency } from '../../../../config/pricingConfig';
import { EnvelopeBreakdownSummary } from './types';
import { computeRoomEnvelopeSplit } from './envelopeCountCalc';

export interface EnvelopeBreakdownBadgesProps {
  summary: EnvelopeBreakdownSummary;
  align?: 'left' | 'right';
  emptyLabel?: string;
}

export default function EnvelopeBreakdownBadges({
  summary,
  align = 'left',
  emptyLabel = '0 PB',
}: EnvelopeBreakdownBadgesProps) {
  const alignClass = align === 'right' ? 'items-end text-right' : 'items-start text-left';
  const justifyClass = align === 'right' ? 'justify-end' : 'justify-start';

  if (summary.totalEnvelopes === 0 || summary.buckets.length === 0) {
    return (
      <div className={`flex flex-col gap-1 ${alignClass}`}>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-xs font-bold">
          <Mail className="w-3 h-3 shrink-0" />
          <span>{emptyLabel}</span>
        </span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${alignClass}`}>
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-extrabold whitespace-nowrap">
        <Mail className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>{summary.totalEnvelopes} phong bì</span>
      </span>
      <div className={`flex flex-wrap gap-1 ${justifyClass}`}>
        {summary.buckets.map((bucket) => (
          <span
            key={bucket.denomination}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold whitespace-nowrap"
            title={`${bucket.count} phong bì mệnh giá ${formatCurrency(bucket.denomination)} (Tổng: ${formatCurrency(bucket.totalAmount)})`}
          >
            <span className="font-black text-amber-700">{bucket.count} PB</span>
            <span className="text-amber-400">×</span>
            <span>{formatCurrency(bucket.denomination)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function RoomEnvelopeSplitLabel({ roomPrice }: { roomPrice: number }) {
  const split = computeRoomEnvelopeSplit(roomPrice);
  if (split.length === 0) {
    return null;
  }

  return (
    <div className="inline-flex items-center gap-1 flex-wrap text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
      <Mail className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
      <span>
        {split
          .map((item) => `${item.count} PB × ${formatCurrency(item.denomination)}`)
          .join(' + ')}
      </span>
    </div>
  );
}
