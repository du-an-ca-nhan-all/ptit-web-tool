import React from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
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

interface SupportersTableProps {
  supporters: WaterSupporterItem[];
  stats: SupportersAggregateStats;
  expandedKeys: Set<string>;
  onToggleExpand: (key: string) => void;
  amountColumnLabel?: string;
  totalLabel?: string;
  hideAssignedClasses?: boolean;
  showEnvelopeBreakdown?: boolean;
}

export default function SupportersTable({
  supporters,
  stats,
  expandedKeys,
  onToggleExpand,
  amountColumnLabel = 'Tổng tiền hỗ trợ',
  totalLabel = 'Tổng cộng',
  hideAssignedClasses = false,
  showEnvelopeBreakdown = false,
}: SupportersTableProps) {
  const aggregateEnvelopes = showEnvelopeBreakdown
    ? computeEnvelopeBreakdownFromSupporters(supporters)
    : null;
  const totalColumns = showEnvelopeBreakdown ? 7 : 6;

  return (
    <div className="hidden md:block overflow-x-auto">
      <table
        className={`w-full text-left border-collapse ${
          showEnvelopeBreakdown ? 'min-w-[980px]' : 'min-w-[820px]'
        }`}
      >
        <thead className="bg-slate-50 border-b border-slate-200 shadow-2xs">
          <tr>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-12 text-center">
              STT
            </th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
              Người nhận hỗ trợ
            </th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-44">
              {hideAssignedClasses ? 'Vai trò' : 'Lớp / Vai trò'}
            </th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-36 text-center">
              Số phòng nhận
            </th>
            {showEnvelopeBreakdown && (
              <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider min-w-[230px]">
                Phong bì cần đưa
              </th>
            )}
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-48 text-right">
              {amountColumnLabel}
            </th>
            <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider w-24 text-center">
              Chi tiết
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {supporters.map((supporter, index) => {
            const isExpanded = expandedKeys.has(supporter.key);
            const supporterEnvelopes = showEnvelopeBreakdown
              ? computeEnvelopeBreakdownFromRooms(supporter.rooms)
              : null;
            return (
              <React.Fragment key={supporter.key}>
                <tr
                  onClick={() => onToggleExpand(supporter.key)}
                  className={`cursor-pointer transition-colors ${
                    isExpanded ? 'bg-blue-50/40' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="px-4 py-3.5 text-xs text-slate-400 font-semibold text-center align-middle">
                    {index + 1}
                  </td>

                  {/* Person info */}
                  <td className="px-4 py-3.5 align-middle">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 text-sm">{supporter.fullName}</span>
                        {supporter.studentId && (
                          <span className="text-xs font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                            {supporter.studentId}
                          </span>
                        )}
                        {supporter.absentRoomsCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full"
                            title={`Có ${supporter.absentRoomsCount} phòng không nằm trong danh sách phòng thi`}
                          >
                            <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />
                            <span>{supporter.absentRoomsCount} ngoài phòng</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        {supporter.className && (
                          <span>
                            Lớp SV: <strong className="text-slate-700">{supporter.className}</strong>
                          </span>
                        )}
                        {supporter.phoneNumber && (
                          <a
                            href={`tel:${supporter.phoneNumber}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                          >
                            <Phone className="w-3 h-3" />
                            {supporter.phoneNumber}
                          </a>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Assigned Classes & Roles */}
                  <td className="px-4 py-3.5 align-middle">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap gap-1">
                        {supporter.assistantRoomsCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                            <Users className="w-3 h-3 shrink-0" />
                            SV hỗ trợ ({supporter.assistantRoomsCount})
                          </span>
                        )}
                        {supporter.monitorRoomsCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            <UserCheck className="w-3 h-3 shrink-0" />
                            LT ({supporter.monitorRoomsCount})
                          </span>
                        )}
                      </div>
                      {!hideAssignedClasses && supporter.assignedClasses.length > 0 && (
                        <span className="text-[11px] text-slate-500">
                          Phụ trách: <strong className="text-slate-700">{supporter.assignedClasses.join(', ')}</strong>
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Room count */}
                  <td className="px-4 py-3.5 text-center align-middle">
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 text-xs font-extrabold">
                      {supporter.totalRooms} phòng
                    </span>
                  </td>

                  {/* Envelope breakdown */}
                  {showEnvelopeBreakdown && supporterEnvelopes && (
                    <td className="px-4 py-3.5 align-middle">
                      <EnvelopeBreakdownBadges summary={supporterEnvelopes} />
                    </td>
                  )}

                  {/* Total Amount */}
                  <td className="px-4 py-3.5 text-right align-middle">
                    <span className="text-sm font-black text-amber-700">
                      {formatCurrency(supporter.totalAmount)}
                    </span>
                  </td>

                  {/* Expand button */}
                  <td className="px-4 py-3.5 text-center align-middle">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpand(supporter.key);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>{isExpanded ? 'Ẩn' : 'Xem'}</span>
                    </button>
                  </td>
                </tr>

                {/* Expanded Room Details */}
                {isExpanded && (
                  <tr className="bg-slate-50/70">
                    <td colSpan={totalColumns} className="px-6 py-3.5 border-t border-slate-200/70">
                      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                        <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          <span>Danh sách phòng hỗ trợ của {supporter.fullName}</span>
                          <span>
                            {supporter.totalRooms} phòng
                            {supporterEnvelopes ? ` • ${supporterEnvelopes.totalEnvelopes} phong bì` : ''} •{' '}
                            {formatCurrency(supporter.totalAmount)}
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {supporter.rooms.map((room) => (
                            <div
                              key={room.sessionId}
                              className={`px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs ${
                                room.roomWarning?.isAbsentFromRoom ? 'bg-red-50/50' : ''
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-28 shrink-0">
                                  <div className="font-semibold text-slate-800">{room.date}</div>
                                  <div className="text-[11px] text-blue-600 font-bold flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {room.time}
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-rose-600">Phòng {room.room}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="font-semibold text-slate-800 truncate">
                                      {room.subject}
                                    </span>
                                    <span className="text-[11px] text-slate-400 font-mono">
                                      ({room.subjectCode})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                    <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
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
                                    {room.roomWarning?.isAbsentFromRoom && (
                                      <span
                                        className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-100 border border-red-300 px-1.5 py-0.5 rounded"
                                        title={room.roomWarning.detailTooltip}
                                      >
                                        <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />
                                        {room.roomWarning.warningText}
                                      </span>
                                    )}
                                    {room.note && (
                                      <span className="text-[10px] text-slate-500 italic truncate max-w-xs">
                                        Ghi chú: {room.note}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="text-right shrink-0 flex flex-col items-end gap-1">
                                <div className="font-extrabold text-amber-800">
                                  {formatCurrency(room.roomPrice)}
                                </div>
                                {showEnvelopeBreakdown && (
                                  <RoomEnvelopeSplitLabel roomPrice={room.roomPrice} />
                                )}
                                {room.isCustomPrice && (
                                  <div className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 font-medium">
                                    <Tag className="w-2.5 h-2.5" />
                                    <span>Chuẩn: {formatCurrency(room.defaultRoomPrice)}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
        <tfoot className="bg-amber-50/70 border-t-2 border-amber-200">
          <tr>
            <td colSpan={3} className="px-4 py-3.5 text-xs font-extrabold text-slate-700 uppercase">
              {totalLabel} ({stats.totalSupporters} người hỗ trợ)
            </td>
            <td className="px-4 py-3.5 text-center text-xs font-extrabold text-slate-800">
              {stats.totalClaimedRooms} phòng
            </td>
            {showEnvelopeBreakdown && aggregateEnvelopes && (
              <td className="px-4 py-3.5 align-middle">
                <EnvelopeBreakdownBadges summary={aggregateEnvelopes} />
              </td>
            )}
            <td className="px-4 py-3.5 text-right text-base font-black text-amber-800">
              {formatCurrency(stats.totalAmount)}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
