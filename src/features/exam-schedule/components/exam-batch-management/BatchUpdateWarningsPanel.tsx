'use client';

import React from 'react';
import { AlertTriangle, GitMerge, ShieldAlert } from 'lucide-react';
import type {
  ExamBatchReimportPreview,
  ExamDiffUpdateItem,
} from '../../server/exam-batch-reimport/types';

interface BatchUpdateWarningsPanelProps {
  preview: ExamBatchReimportPreview;
  legacyMergeItems: ExamDiffUpdateItem[];
}

export function BatchUpdateWarningsPanel({
  preview,
  legacyMergeItems,
}: BatchUpdateWarningsPanelProps) {
  const hasAnyWarning =
    preview.affectedRooms.length > 0 ||
    preview.csvDuplicates.length > 0 ||
    legacyMergeItems.length > 0;

  if (!hasAnyWarning) {
    return (
      <div className="py-10 text-center text-slate-400 text-xs font-medium">
        Không phát hiện dòng trùng lặp, xung đột hoặc cảnh báo phòng thi nào.
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {preview.affectedRooms.length > 0 && (
        <div className="border border-amber-200 rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-amber-900 font-bold text-xs">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Phòng thi cũ có cấu hình giá phòng / xác nhận đi phong bì bị ảnh hưởng ({preview.affectedRooms.length})
            </span>
          </div>
          <div className="p-3 bg-white text-[11px] text-slate-600 space-y-2">
            <p className="text-amber-800">
              Hệ thống <b>không tự động xóa</b> cấu hình giá phòng và xác nhận đi phong bì cũ; vui lòng rà soát lại các
              phòng dưới đây sau khi áp dụng:
            </p>
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
              {preview.affectedRooms.map((room, idx) => (
                <div
                  key={`${room.mapThi}-${room.ngayThi}-${room.gioThi}-${idx}`}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-bold text-slate-800">Phòng {room.mapThi}</span> ·{' '}
                    <span>
                      {room.ngayThi || '—'} {room.gioThi || ''}
                    </span>{' '}
                    · <span className="text-indigo-700 font-semibold">{room.tenMH || room.maMH || '—'}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                      {room.affectedStudentCount} SV đổi lịch
                    </span>
                    {room.hasCustomPrice && room.customPrice !== null && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                        Giá tùy chỉnh: {room.customPrice.toLocaleString('vi-VN')}đ
                      </span>
                    )}
                    {room.hasEnvelopeConfirmation && (
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">
                        Đã xác nhận phong bì ({room.assignedClass})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {legacyMergeItems.length > 0 && (
        <div className="border border-rose-200 rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center gap-2 text-rose-900 font-bold text-xs">
            <GitMerge className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Bản ghi trùng lịch sử trong đợt thi sẽ được hợp nhất khi Áp dụng ({legacyMergeItems.length} khóa gộp)
            </span>
          </div>
          <div className="p-3 bg-white text-[11px] text-slate-600 divide-y divide-slate-100">
            {legacyMergeItems.map((item) => (
              <div key={item.compositeKey} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-800">{item.maSV}</span> · {item.maMH || '—'} (
                  {item.tenMH || '—'})
                </div>
                <span className="text-rose-700 font-semibold">
                  Gộp {item.duplicateRecordIdsToMerge.length + 1} bản ghi cũ → 1 bản ghi mới (Phòng{' '}
                  {item.after.mapThi || '—'}, {item.after.ngayThi || '—'} {item.after.gioThi || ''})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {preview.csvDuplicates.length > 0 && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-slate-800 font-bold text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              Dòng trùng khóa gộp ngay trong tệp CSV ({preview.summary.csvDuplicateCount} dòng dư thừa đã gộp)
            </span>
          </div>
          <div className="p-3 bg-white text-[11px] text-slate-600 divide-y divide-slate-100">
            {preview.csvDuplicates.map((dup) => (
              <div key={dup.compositeKey} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-800">{dup.maSV}</span> · {dup.maMH || '—'} (
                  {dup.tenMH || '—'})
                </div>
                <div>
                  Trùng tại các dòng CSV: <b>{dup.rowNumbers.join(', ')}</b> → Áp dụng dòng cuối{' '}
                  <b>#{dup.keptRowNumber}</b>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
