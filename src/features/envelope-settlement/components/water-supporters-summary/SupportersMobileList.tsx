import React from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Phone,
  Tag,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatCurrency } from '../../../../config/pricingConfig';
import { SupportersAggregateStats, WaterSupporterItem } from './types';
import {
  computeEnvelopeBreakdownFromRooms,
  computeEnvelopeBreakdownFromSupporters,
} from './envelopeCountCalc';
import EnvelopeBreakdownBadges, { RoomEnvelopeSplitLabel } from './EnvelopeBreakdownBadges';

interface SupportersMobileListProps {
  supporters: WaterSupporterItem[];
  stats: SupportersAggregateStats;
  expandedKeys: Set<string>;
  onToggleExpand: (key: string) => void;
  totalLabel?: string;
  showEnvelopeBreakdown?: boolean;
}

export default function SupportersMobileList({
  supporters,
  stats,
  expandedKeys,
  onToggleExpand,
  totalLabel = 'Tổng cộng',
  showEnvelopeBreakdown = false,
}: SupportersMobileListProps) {
  const aggregateEnvelopes = showEnvelopeBreakdown
    ? computeEnvelopeBreakdownFromSupporters(supporters)
    : null;

  return (
    <div className="block md:hidden p-3 space-y-3">
      {supporters.map((supporter, index) => {
        const isExpanded = expandedKeys.has(supporter.key);
        const supporterEnvelopes = showEnvelopeBreakdown
          ? computeEnvelopeBreakdownFromRooms(supporter.rooms)
          : null;
        return (
          <div
            key={supporter.key}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
          >
            <div
              onClick={() => onToggleExpand(supporter.key)}
              className="p-3.5 flex flex-col gap-2.5 cursor-pointer active:bg-slate-50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-mono font-bold text-slate-400">#{index + 1}</span>
                    <span className="font-bold text-slate-900 text-sm">{supporter.fullName}</span>
                    {supporter.studentId && (
                      <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                        {supporter.studentId}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                    {supporter.className && (
                      <span>
                        Lớp: <strong className="text-slate-700">{supporter.className}</strong>
                      </span>
                    )}
                    {supporter.phoneNumber && (
                      <a
                        href={`tel:${supporter.phoneNumber}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-blue-600 font-semibold"
                      >
                        <Phone className="w-3 h-3" />
                        {supporter.phoneNumber}
                      </a>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-black text-amber-700">
                    {formatCurrency(supporter.totalAmount)}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                    {supporter.totalRooms} phòng
                  </div>
                </div>
              </div>

              {showEnvelopeBreakdown && supporterEnvelopes && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Phong bì cần đưa
                  </p>
                  <EnvelopeBreakdownBadges summary={supporterEnvelopes} />
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {supporter.assistantRoomsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                      <Users className="w-3 h-3" />
                      SV hỗ trợ ({supporter.assistantRoomsCount})
                    </span>
                  )}
                  {supporter.monitorRoomsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      <UserCheck className="w-3 h-3" />
                      LT ({supporter.monitorRoomsCount})
                    </span>
                  )}
                  {supporter.absentRoomsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-md">
                      <AlertTriangle className="w-3 h-3 text-red-600" />
                      {supporter.absentRoomsCount} ngoài phòng
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 shrink-0">
                  {isExpanded ? 'Thu gọn' : 'Chi tiết'}
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </span>
              </div>
            </div>

            {isExpanded && (
              <div className="border-t border-slate-200 bg-slate-50/70 divide-y divide-slate-200/70">
                {supporter.rooms.map((room) => (
                  <div
                    key={room.sessionId}
                    className={`p-3 flex flex-col gap-1.5 text-xs ${
                      room.roomWarning?.isAbsentFromRoom ? 'bg-red-50/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                          Phòng {room.room}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">{room.date}</span>
                        <span className="text-[11px] font-bold text-blue-600 inline-flex items-center gap-0.5">
                          <Clock className="w-3 h-3" />
                          {room.time}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="font-extrabold text-amber-800">
                          {formatCurrency(room.roomPrice)}
                        </span>
                        {showEnvelopeBreakdown && (
                          <RoomEnvelopeSplitLabel roomPrice={room.roomPrice} />
                        )}
                      </div>
                    </div>

                    <p className="font-semibold text-slate-800 leading-snug">
                      {room.subject}{' '}
                      <span className="font-mono text-[11px] text-slate-400">({room.subjectCode})</span>
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                        Lớp {room.assignedClass}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          room.role === 'ASSISTANT'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {room.role === 'ASSISTANT' ? 'SV hỗ trợ' : 'LT trực tiếp'}
                      </span>
                      {room.isCustomPrice && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-700 font-medium">
                          <Tag className="w-2.5 h-2.5" />
                          Chuẩn: {formatCurrency(room.defaultRoomPrice)}
                        </span>
                      )}
                    </div>

                    {room.roomWarning?.isAbsentFromRoom && (
                      <div className="flex items-start gap-1.5 text-[11px] font-bold text-red-700 bg-red-100/90 border border-red-300 px-2 py-1 rounded-lg">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                        <span className="min-w-0 break-words">{room.roomWarning.warningText}</span>
                      </div>
                    )}

                    {room.note && (
                      <p className="text-[10px] text-slate-500 italic">Ghi chú: {room.note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Mobile Grand Total */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold text-amber-900 uppercase">{totalLabel}</p>
            <p className="text-xs text-amber-800 font-semibold">
              {stats.totalSupporters} người • {stats.totalClaimedRooms} phòng
            </p>
          </div>
          <p className="text-base font-black text-amber-800">{formatCurrency(stats.totalAmount)}</p>
        </div>
        {showEnvelopeBreakdown && aggregateEnvelopes && (
          <div className="pt-2 border-t border-amber-200/80">
            <p className="text-[10px] font-bold text-amber-900/70 uppercase tracking-wider mb-1">
              Tổng phong bì cần đưa (đang hiển thị)
            </p>
            <EnvelopeBreakdownBadges summary={aggregateEnvelopes} />
          </div>
        )}
      </div>
    </div>
  );
}
