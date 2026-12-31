'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { AlertTriangle, ArrowRight, ChevronLeft, ChevronRight, GitMerge } from 'lucide-react';
import type {
  ExamBatchReimportPreview,
  ExamDiffInsertItem,
  ExamDiffUnchangedItem,
  ExamDiffUpdateItem,
  ExamScheduleFieldName,
} from '../../server/exam-batch-reimport/types';
import type { PreviewDiffTab } from './types';
import { BatchUpdateWarningsPanel } from './BatchUpdateWarningsPanel';

interface BatchUpdateDiffTableProps {
  preview: ExamBatchReimportPreview;
  activeTab: PreviewDiffTab;
  searchQuery: string;
  includeInserts: boolean;
  migrateOperationalRooms: boolean;
}

const PAGE_SIZE = 50;

const FIELD_LABELS: Record<ExamScheduleFieldName, string> = {
  ngayThi: 'Ngày thi',
  gioThi: 'Giờ thi',
  mapThi: 'Phòng / Địa điểm',
  nhomThi: 'Nhóm thi',
  soPhutThi: 'Thời lượng',
  isPostponed: 'Hoãn thi',
};

function formatValue(val: string | boolean | null | undefined, isPostponed = false): string {
  if (isPostponed) return val ? 'Hoãn thi' : 'Thi bình thường';
  const text = val === null || val === undefined ? '' : String(val).trim();
  return text || '—';
}

function matchesSearch(q: string, values: Array<string | null | undefined>): boolean {
  if (!q) return true;
  return values.some((v) => v && v.toLowerCase().includes(q));
}

function DiffCell({
  before,
  after,
  changed,
  isPostponed = false,
}: {
  before: string | boolean | null | undefined;
  after: string | boolean | null | undefined;
  changed: boolean;
  isPostponed?: boolean;
}) {
  const beforeStr = formatValue(before, isPostponed);
  const afterStr = formatValue(after, isPostponed);

  if (!changed) {
    return <span className="text-slate-600">{afterStr}</span>;
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] line-through text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded w-fit">
        {beforeStr}
      </span>
      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded w-fit">
        <ArrowRight className="w-3 h-3 text-emerald-600 shrink-0" />
        {afterStr}
      </span>
    </div>
  );
}

export function BatchUpdateDiffTable({
  preview,
  activeTab,
  searchQuery,
  includeInserts,
  migrateOperationalRooms,
}: BatchUpdateDiffTableProps) {
  const [page, setPage] = useState(1);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  useEffect(() => {
    setPage(1);
  }, [activeTab, normalizedQuery]);

  const filteredUpdates = useMemo<ExamDiffUpdateItem[]>(() => {
    return preview.updates.filter((item) =>
      matchesSearch(normalizedQuery, [
        item.maSV,
        item.hoTen,
        item.maLop,
        item.maMH,
        item.tenMH,
        item.maLopMH,
        item.before.mapThi,
        item.after.mapThi,
        item.before.ngayThi,
        item.after.ngayThi,
        item.before.gioThi,
        item.after.gioThi,
      ])
    );
  }, [preview.updates, normalizedQuery]);

  const filteredInserts = useMemo<ExamDiffInsertItem[]>(() => {
    return preview.inserts.filter((item) =>
      matchesSearch(normalizedQuery, [
        item.maSV,
        item.hoTen,
        item.maLop,
        item.maMH,
        item.tenMH,
        item.after.mapThi,
        item.after.ngayThi,
        item.after.gioThi,
      ])
    );
  }, [preview.inserts, normalizedQuery]);

  const filteredUnchanged = useMemo<ExamDiffUnchangedItem[]>(() => {
    return preview.unchanged.filter((item) =>
      matchesSearch(normalizedQuery, [
        item.maSV,
        item.hoTen,
        item.maLop,
        item.maMH,
        item.tenMH,
        item.current.mapThi,
        item.current.ngayThi,
      ])
    );
  }, [preview.unchanged, normalizedQuery]);

  const legacyMergeItems = useMemo(
    () => preview.updates.filter((u) => u.duplicateRecordIdsToMerge.length > 0),
    [preview.updates]
  );

  const renderPagination = (total: number) => {
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (totalPages <= 1) return null;
    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(total, page * PAGE_SIZE);
    return (
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
        <span>
          Hiển thị <b>{start}</b>–<b>{end}</b> / <b>{total}</b> dòng
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-bold">
            Trang {page}/{totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  if (activeTab === 'updates') {
    if (filteredUpdates.length === 0) {
      return (
        <div className="py-10 text-center text-slate-400 text-xs font-medium">
          Không có bản ghi nào cần cập nhật{normalizedQuery ? ' khớp từ khóa tìm kiếm' : ''}.
        </div>
      );
    }
    const pageRows = filteredUpdates.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return (
      <div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-bold">Sinh viên &amp; Khóa gộp</th>
                <th className="px-3 py-2.5 font-bold">Ngày thi (Trước → Sau)</th>
                <th className="px-3 py-2.5 font-bold">Giờ thi (Trước → Sau)</th>
                <th className="px-3 py-2.5 font-bold">Phòng / Địa điểm</th>
                <th className="px-3 py-2.5 font-bold">Nhóm thi / Phút</th>
                <th className="px-3 py-2.5 font-bold">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((item) => {
                const changedSet = new Set(item.changedFields);
                return (
                  <tr key={item.compositeKey} className="hover:bg-amber-50/30 align-top">
                    <td className="px-3 py-2.5 min-w-[230px]">
                      <div className="font-bold text-slate-800">
                        {item.maSV}{' '}
                        {item.hoTen && <span className="font-semibold text-slate-600">— {item.hoTen}</span>}
                      </div>
                      <div className="text-[11px] text-indigo-700 font-semibold mt-0.5">
                        {item.maMH || '—'} · {item.tenMH || '—'}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                        <span>Lớp MH: <b>{item.maLopMH || '—'}</b></span>
                        <span>HT: <b>{item.maHTThi || '—'}</b></span>
                        <span>Nhóm: <b>{item.nhomHoc || '—'}</b></span>
                        <span>Tổ: <b>{item.toThi || '—'}</b></span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {item.changedFields.map((field) => (
                          <span
                            key={field}
                            className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold"
                          >
                            Đổi {FIELD_LABELS[field]}
                          </span>
                        ))}
                        {item.duplicateRecordIdsToMerge.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                            <GitMerge className="w-3 h-3" /> Gộp {item.duplicateRecordIdsToMerge.length + 1} bản ghi trùng
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <DiffCell
                        before={item.before.ngayThi}
                        after={item.after.ngayThi}
                        changed={changedSet.has('ngayThi')}
                      />
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <DiffCell
                        before={item.before.gioThi}
                        after={item.after.gioThi}
                        changed={changedSet.has('gioThi')}
                      />
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <DiffCell
                        before={item.before.mapThi}
                        after={item.after.mapThi}
                        changed={changedSet.has('mapThi')}
                      />
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap space-y-1">
                      <div>
                        <span className="text-[10px] text-slate-400">Nhóm thi: </span>
                        <DiffCell
                          before={item.before.nhomThi}
                          after={item.after.nhomThi}
                          changed={changedSet.has('nhomThi')}
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400">Thời lượng: </span>
                        <DiffCell
                          before={item.before.soPhutThi ? `${item.before.soPhutThi}p` : null}
                          after={item.after.soPhutThi ? `${item.after.soPhutThi}p` : null}
                          changed={changedSet.has('soPhutThi')}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 min-w-[130px]">
                      <DiffCell
                        before={item.before.isPostponed}
                        after={item.after.isPostponed}
                        changed={changedSet.has('isPostponed')}
                        isPostponed
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {renderPagination(filteredUpdates.length)}
      </div>
    );
  }

  if (activeTab === 'inserts') {
    if (filteredInserts.length === 0) {
      return (
        <div className="py-10 text-center text-slate-400 text-xs font-medium">
          Không có bản ghi mới nào chưa tồn tại trong đợt thi.
        </div>
      );
    }
    const pageRows = filteredInserts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return (
      <div>
        {!includeInserts && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Bạn đang tắt tùy chọn <b>Thêm mới dòng chưa có</b> — toàn bộ {preview.inserts.length} dòng dưới đây sẽ
              được bỏ qua khi bấm Xác nhận áp dụng.
            </span>
          </div>
        )}
        <div className={`overflow-x-auto ${!includeInserts ? 'opacity-55' : ''}`}>
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-bold">Sinh viên</th>
                <th className="px-3 py-2.5 font-bold">Môn học &amp; Tổ thi</th>
                <th className="px-3 py-2.5 font-bold">Ngày thi</th>
                <th className="px-3 py-2.5 font-bold">Giờ thi</th>
                <th className="px-3 py-2.5 font-bold">Phòng / Địa điểm</th>
                <th className="px-3 py-2.5 font-bold">Nhóm / Phút</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((item) => (
                <tr key={item.compositeKey} className="hover:bg-emerald-50/30">
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                      <span>{item.maSV}</span>
                      {item.isNewStudent && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          SV mới
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.hoTen || '—'} · {item.maLop || '—'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-indigo-700">
                      {item.maMH || '—'} · {item.tenMH || '—'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      HT: {item.maHTThi || '—'} | Nhóm: {item.nhomHoc || '—'} | Tổ: {item.toThi || '—'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-700">{item.after.ngayThi || '—'}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-700">{item.after.gioThi || '—'}</td>
                  <td className="px-3 py-2.5 font-bold text-emerald-700">{item.after.mapThi || '—'}</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {item.after.nhomThi || '—'} / {item.after.soPhutThi ? `${item.after.soPhutThi}p` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {renderPagination(filteredInserts.length)}
      </div>
    );
  }

  if (activeTab === 'unchanged') {
    if (filteredUnchanged.length === 0) {
      return (
        <div className="py-10 text-center text-slate-400 text-xs font-medium">
          Không có bản ghi nào ở trạng thái giữ nguyên{normalizedQuery ? ' khớp từ khóa tìm kiếm' : ''}.
        </div>
      );
    }
    const pageRows = filteredUnchanged.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    return (
      <div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-bold">Sinh viên</th>
                <th className="px-3 py-2.5 font-bold">Môn học</th>
                <th className="px-3 py-2.5 font-bold">Ngày thi</th>
                <th className="px-3 py-2.5 font-bold">Giờ thi</th>
                <th className="px-3 py-2.5 font-bold">Phòng thi</th>
                <th className="px-3 py-2.5 font-bold">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((item) => (
                <tr key={item.compositeKey} className="hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <span className="font-bold text-slate-700">{item.maSV}</span>
                    {item.hoTen && <span className="text-slate-500"> — {item.hoTen}</span>}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {item.maMH || '—'} · {item.tenMH || '—'}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{item.current.ngayThi || '—'}</td>
                  <td className="px-3 py-2 text-slate-600">{item.current.gioThi || '—'}</td>
                  <td className="px-3 py-2 text-slate-600">{item.current.mapThi || '—'}</td>
                  <td className="px-3 py-2 text-slate-500">
                    {item.current.isPostponed ? 'Hoãn thi' : 'Thi bình thường'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {renderPagination(filteredUnchanged.length)}
      </div>
    );
  }

  return (
    <BatchUpdateWarningsPanel
      preview={preview}
      legacyMergeItems={legacyMergeItems}
      migrateOperationalRooms={migrateOperationalRooms}
    />
  );
}
