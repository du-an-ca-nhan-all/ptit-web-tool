'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  GitMerge,
  Loader2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ExamBatchReimportPreview, PreviewDiffTab } from './types';
import { BatchUpdateDiffTable } from './BatchUpdateDiffTable';

interface BatchUpdatePreviewModalProps {
  preview: ExamBatchReimportPreview | null;
  includeInserts: boolean;
  migrateOperationalRooms: boolean;
  isApplying: boolean;
  error: string | null;
  onToggleIncludeInserts: (checked: boolean) => void;
  onToggleMigrateOperationalRooms: (checked: boolean) => void;
  onBack: () => void;
  onCancel: () => void;
  onConfirmApply: () => void;
}

export function BatchUpdatePreviewModal({
  preview,
  includeInserts,
  migrateOperationalRooms,
  isApplying,
  error,
  onToggleIncludeInserts,
  onToggleMigrateOperationalRooms,
  onBack,
  onCancel,
  onConfirmApply,
}: BatchUpdatePreviewModalProps) {
  const [activeTab, setActiveTab] = useState<PreviewDiffTab>('updates');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!preview) return;
    setSearchQuery('');
    if (preview.summary.updateCount > 0) {
      setActiveTab('updates');
    } else if (preview.summary.insertCount > 0) {
      setActiveTab('inserts');
    } else if (
      preview.summary.affectedRoomWarningCount > 0 ||
      preview.summary.csvDuplicateCount > 0 ||
      preview.summary.legacyMergeCount > 0
    ) {
      setActiveTab('warnings');
    } else {
      setActiveTab('unchanged');
    }
  }, [preview]);

  const warningCount = useMemo(() => {
    if (!preview) return 0;
    return (
      preview.affectedRooms.length +
      preview.csvDuplicates.length +
      preview.updates.filter((u) => u.duplicateRecordIdsToMerge.length > 0).length
    );
  }, [preview]);

  if (!preview) return null;

  const { summary } = preview;
  const effectiveInsertCount = includeInserts ? summary.insertCount : 0;
  const effectiveActionCount = summary.updateCount + effectiveInsertCount;

  const tabs: Array<{ key: PreviewDiffTab; label: string; count: number; activeClass: string; badgeClass: string }> = [
    {
      key: 'updates',
      label: 'Sẽ cập nhật (Trước → Sau)',
      count: summary.updateCount,
      activeClass: 'bg-amber-50 border-amber-300 text-amber-900',
      badgeClass: 'bg-amber-200/80 text-amber-900',
    },
    {
      key: 'inserts',
      label: includeInserts ? 'Sẽ thêm mới' : 'Chưa khớp (Đang bỏ qua)',
      count: summary.insertCount,
      activeClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      badgeClass: 'bg-emerald-200/80 text-emerald-900',
    },
    {
      key: 'unchanged',
      label: 'Giữ nguyên không đổi',
      count: summary.unchangedCount,
      activeClass: 'bg-slate-100 border-slate-300 text-slate-800',
      badgeClass: 'bg-slate-200 text-slate-700',
    },
    {
      key: 'warnings',
      label: 'Cảnh báo & Trùng lặp',
      count: warningCount,
      activeClass: 'bg-rose-50 border-rose-300 text-rose-900',
      badgeClass: 'bg-rose-200/80 text-rose-900',
    },
  ];

  return (
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isApplying) onCancel();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-5 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
              <Eye className="w-5 h-5" /> Xem Trước Thay Đổi Lịch Thi (Trước → Sau)
            </h3>
            <p className="text-emerald-100 text-xs mt-0.5">
              Đợt thi: <b className="text-white">{preview.batchName}</b> ({preview.batchCode}) · Tệp:{' '}
              <b className="text-white">{preview.fileName}</b> · <span className="italic">Chưa ghi dữ liệu vào hệ thống</span>
            </p>
          </div>
          <button
            type="button"
            disabled={isApplying}
            onClick={onCancel}
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-full transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Summary Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-[11px] font-bold text-amber-700 uppercase">Sẽ cập nhật</div>
              <div className="text-2xl font-black text-amber-900 mt-0.5">{summary.updateCount}</div>
              <div className="text-[11px] text-amber-700/80">Khớp khóa gộp &amp; có đổi lịch</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-700 uppercase">
                {includeInserts ? 'Sẽ thêm mới' : 'Bỏ qua chưa khớp'}
              </div>
              <div className="text-2xl font-black text-emerald-900 mt-0.5">
                {includeInserts ? summary.insertCount : 0}
                {!includeInserts && summary.insertCount > 0 && (
                  <span className="text-xs font-bold text-slate-400 ml-1.5">({summary.insertCount} bỏ qua)</span>
                )}
              </div>
              <div className="text-[11px] text-emerald-700/80">Dòng chưa tồn tại trong đợt thi</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-600 uppercase">Giữ nguyên</div>
              <div className="text-2xl font-black text-slate-800 mt-0.5">{summary.unchangedCount}</div>
              <div className="text-[11px] text-slate-500">
                Trên tổng {summary.totalValidRows} dòng CSV hợp lệ
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200">
              <div className="text-[11px] font-bold text-rose-700 uppercase">Cảnh báo &amp; Trùng</div>
              <div className="text-2xl font-black text-rose-900 mt-0.5">{warningCount}</div>
              <div className="text-[11px] text-rose-700/80">
                {summary.affectedRoomWarningCount} phòng vận hành · {summary.csvDuplicateCount} trùng file
              </div>
            </div>
          </div>

          {/* Operational Room & Legacy Merge Banners */}
          {summary.affectedRoomWarningCount > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div>
                  <b>Phòng thi có xác nhận phong bì / giá phòng tùy chỉnh bị đổi lịch ({summary.affectedRoomWarningCount} phòng):</b>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                  {summary.autoMigratableRoomCount > 0 && (
                    <span className="text-emerald-800 font-semibold">
                      • <b>{summary.autoMigratableRoomCount}</b> phòng đổi nguyên phòng 1-1 —{' '}
                      {migrateOperationalRooms
                        ? 'sẽ tự động chuyển xác nhận phong bì & giá phòng sang lịch mới'
                        : 'đang tắt tự động chuyển'}
                    </span>
                  )}
                  {summary.manualReviewRoomCount > 0 && (
                    <span className="text-rose-800 font-semibold">
                      • <b>{summary.manualReviewRoomCount}</b> phòng cần rà soát thủ công (chuyển 1 phần / tách phòng /
                      trùng phòng đích)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {summary.legacyMergeCount > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
              <GitMerge className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <b>Phát hiện bản ghi trùng lịch sử trong đợt thi này:</b> Sẽ tự động gộp <b>{summary.legacyMergeCount}</b>{' '}
                bản ghi dư thừa (bảo toàn trạng thái Hoãn thi nếu có) khi bạn bấm Xác nhận áp dụng; các đợt thi khác
                không bị ảnh hưởng.
              </div>
            </div>
          )}

          {/* Controls: Include Inserts + Auto-Migrate Rooms Toggles + Quick Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
            <div className="flex flex-col gap-2">
              <label className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInserts}
                  disabled={isApplying}
                  onChange={(e) => onToggleIncludeInserts(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span>
                  Thêm mới các dòng chưa có trong đợt thi
                  <span className="ml-1.5 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px]">
                    +{summary.insertCount} bản ghi
                  </span>
                </span>
              </label>

              {summary.autoMigratableRoomCount > 0 && (
                <label className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={migrateOperationalRooms}
                    disabled={isApplying}
                    onChange={(e) => onToggleMigrateOperationalRooms(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <span>
                    Tự động chuyển xác nhận phong bì &amp; giá phòng (đổi 1-1)
                    <span className="ml-1.5 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[11px]">
                      {summary.autoMigratableRoomCount} phòng
                    </span>
                  </span>
                </label>
              )}
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm Mã SV, tên, môn học, phòng thi, ngày..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Categorized Tabs & Paginated Diff Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
            <div className="flex items-center gap-1.5 p-2 bg-slate-50 border-b border-slate-200 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    activeTab === tab.key
                      ? tab.activeClass
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${tab.badgeClass}`}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <BatchUpdateDiffTable
              preview={preview}
              activeTab={activeTab}
              searchQuery={searchQuery}
              includeInserts={includeInserts}
              migrateOperationalRooms={migrateOperationalRooms}
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isApplying}
              onClick={onBack}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" />
              Chọn tệp khác
            </button>
            <button
              type="button"
              disabled={isApplying}
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy / Thôi
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            {effectiveActionCount === 0 && (
              <span className="text-xs font-semibold text-slate-500 text-center sm:text-right">
                Không có thay đổi nào cần áp dụng
              </span>
            )}
            <button
              type="button"
              disabled={isApplying || effectiveActionCount === 0}
              onClick={onConfirmApply}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-200 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isApplying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang Áp Dụng Thay Đổi...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Xác Nhận Áp Dụng ({summary.updateCount} cập nhật
                  {effectiveInsertCount > 0 ? `, ${effectiveInsertCount} thêm mới` : ''})
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
