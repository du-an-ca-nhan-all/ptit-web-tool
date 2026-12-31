'use client';

import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, GitMerge, ShieldAlert } from 'lucide-react';
import type {
  ExamBatchReimportPreview,
  ExamDiffUpdateItem,
} from '../../server/exam-batch-reimport/types';

interface BatchUpdateWarningsPanelProps {
  preview: ExamBatchReimportPreview;
  legacyMergeItems: ExamDiffUpdateItem[];
  migrateOperationalRooms: boolean;
}

export function BatchUpdateWarningsPanel({
  preview,
  legacyMergeItems,
  migrateOperationalRooms,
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
          <div className="px-3.5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-amber-900 font-bold text-xs flex-wrap">
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              Phòng thi có xác nhận phong bì / giá phòng tùy chỉnh bị đổi lịch ({preview.affectedRooms.length})
            </span>
            <span className="text-[11px] font-semibold">
              {preview.summary.autoMigratableRoomCount} tự chuyển 1-1 · {preview.summary.manualReviewRoomCount} rà soát
              thủ công
            </span>
          </div>
          <div className="p-3 bg-white text-[11px] text-slate-600 space-y-2">
            <p className="text-slate-600">
              Các phòng đổi nguyên phòng <b>1-1</b> (100% SV chuyển sang cùng 1 phòng/ca mới và phòng đích chưa có xác
              nhận) sẽ được <b>tự động chuyển xác nhận phong bì &amp; giá phòng</b> khi tùy chọn đang bật; các phòng
              tách/chuyển 1 phần hoặc trùng đích được giữ nguyên để rà soát thủ công.
            </p>
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
              {preview.affectedRooms.map((room, idx) => {
                const isAuto = room.migrationStatus === 'AUTO_MIGRATABLE';
                return (
                  <div
                    key={`${room.mapThi}-${room.ngayThi}-${room.gioThi}-${idx}`}
                    className="px-3 py-2.5 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-800">
                          Phòng {room.mapThi} ({room.ngayThi || '—'} {room.gioThi || ''})
                        </span>
                        {room.targetMapThi && (
                          <>
                            <ArrowRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                              Phòng {room.targetMapThi} ({room.targetNgayThi || '—'} {room.targetGioThi || ''})
                            </span>
                          </>
                        )}
                        <span className="text-indigo-700 font-semibold">· {room.tenMH || room.maMH || '—'}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isAuto ? (
                          migrateOperationalRooms ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Sẽ tự chuyển đổi 1-1
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                              Đủ điều kiện 1-1 (đang tắt tự chuyển)
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                            <AlertTriangle className="w-3 h-3" /> Cần xử lý thủ công
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                          {room.affectedStudentCount}/{room.totalStudentsInOldRoom} SV đổi lịch
                        </span>
                        {room.hasCustomPrice && room.customPrice !== null && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                            Giá tùy chỉnh: {room.customPrice.toLocaleString('vi-VN')}đ
                          </span>
                        )}
                        {room.hasEnvelopeConfirmation && (
                          <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">
                            Phong bì: {room.assignedClass}
                            {room.assistantStudentName ? ` · Hỗ trợ: ${room.assistantStudentName}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    {room.migrationBlockedReason && (
                      <div className="text-[11px] text-rose-700 font-semibold">
                        Lý do giữ nguyên: {room.migrationBlockedReason}
                      </div>
                    )}
                  </div>
                );
              })}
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
