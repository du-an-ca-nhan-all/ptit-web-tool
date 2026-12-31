'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { ExamBatchItem } from '../../types/exam.types';
import {
  extractExamBatchMetadataFromCsv,
  type ExtractedExamBatchOption,
} from '../../utils/examBatchCsvMetadata';
import { BatchFormData } from './types';

interface BatchCreateEditModalProps {
  isOpen: boolean;
  editingBatch: ExamBatchItem | null;
  formData: BatchFormData;
  isSubmitting: boolean;
  onFormChange: (next: BatchFormData) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function BatchCreateEditModal({
  isOpen,
  editingBatch,
  formData,
  isSubmitting,
  onFormChange,
  onClose,
  onSubmit,
}: BatchCreateEditModalProps) {
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvOptions, setCsvOptions] = useState<ExtractedExamBatchOption[]>([]);
  const [csvFeedback, setCsvFeedback] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCsvFileName(null);
      setCsvOptions([]);
      setCsvFeedback(null);
    }
  }, [isOpen, editingBatch]);

  if (!isOpen) return null;

  const applyCsvOption = (option: ExtractedExamBatchOption) => {
    onFormChange({
      ...formData,
      code: option.code || formData.code,
      name: option.name || formData.name,
    });
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCsvFileName(file.name);
    try {
      const text = await file.text();
      const result = extractExamBatchMetadataFromCsv(text);
      setCsvOptions(result.batches);

      if (result.batches.length === 0) {
        setCsvFeedback({
          type: 'warning',
          text: 'Không tìm thấy giá trị hợp lệ ở cột MaDotThi hoặc TenDotThi trong tệp CSV này.',
        });
        return;
      }

      const first = result.batches[0];
      applyCsvOption(first);

      const missingParts: string[] = [];
      if (!first.code) missingParts.push('MaDotThi');
      if (!first.name) missingParts.push('TenDotThi');

      if (missingParts.length > 0) {
        setCsvFeedback({
          type: 'warning',
          text: `Đã đọc file "${file.name}" nhưng thiếu giá trị ${missingParts.join(' & ')} — vui lòng kiểm tra hoặc nhập bổ sung bên dưới.`,
        });
      } else if (result.batches.length > 1) {
        setCsvFeedback({
          type: 'success',
          text: `Phát hiện ${result.batches.length} mã đợt thi trong file "${file.name}". Đã điền đợt đầu tiên, bạn có thể chọn đợt khác bên dưới.`,
        });
      } else {
        setCsvFeedback({
          type: 'success',
          text: `Đã tự động đọc MaDotThi (${first.code}) & TenDotThi từ "${file.name}" (${first.rowCount} dòng). Chỉ điền thông tin đợt thi, không nạp lịch thi.`,
        });
      }
    } catch {
      setCsvOptions([]);
      setCsvFeedback({
        type: 'warning',
        text: 'Không thể đọc tệp CSV. Vui lòng kiểm tra lại định dạng tệp.',
      });
    }
  };

  const normalizedFormCode = formData.code.trim().toUpperCase();
  const isRenamingCode = Boolean(
    editingBatch && normalizedFormCode && normalizedFormCode !== editingBatch.code
  );

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6 text-white flex items-center justify-between">
          <div>
            <h3 className="text-xl font-black tracking-tight">
              {editingBatch ? 'Chỉnh Sửa Đợt Thi' : 'Tạo Đợt Thi Mới'}
            </h3>
            <p className="text-indigo-100 text-xs mt-0.5">
              Chọn file CSV để tự động đọc cột MaDotThi &amp; TenDotThi hoặc nhập trực tiếp
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-full transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={onSubmit} className="p-6 flex flex-col gap-4">
          {/* CSV Auto-Fill Dropzone (Metadata Only) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Đọc từ tệp CSV (cột MaDotThi &amp; TenDotThi)
            </label>
            <label className="border-2 border-dashed border-indigo-200 hover:border-indigo-500 bg-indigo-50/40 hover:bg-indigo-50 rounded-2xl p-4 flex items-center gap-3 cursor-pointer transition-colors">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                {csvFileName ? <FileSpreadsheet className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 truncate">
                  {csvFileName || 'Chọn tệp CSV danh sách thi để tự động điền Mã & Tên đợt thi'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Chỉ trích xuất cột <code className="font-mono font-bold">MaDotThi</code> và{' '}
                  <code className="font-mono font-bold">TenDotThi</code> — không import lịch thi tại đây
                </div>
              </div>
              <input type="file" accept=".csv" className="hidden" onChange={handleCsvFileChange} />
            </label>

            {csvFeedback && (
              <div
                className={`mt-2 p-2.5 rounded-xl border text-[11px] font-semibold flex items-start gap-2 ${
                  csvFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {csvFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span>{csvFeedback.text}</span>
              </div>
            )}

            {csvOptions.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {csvOptions.map((opt) => {
                  const isSelected =
                    opt.code === normalizedFormCode && (!opt.name || opt.name === formData.name.trim());
                  return (
                    <button
                      key={`${opt.code}-${opt.name}`}
                      type="button"
                      onClick={() => applyCsvOption(opt)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50'
                      }`}
                    >
                      {opt.code || '(Không mã)'} {opt.name ? `— ${opt.name}` : ''} ({opt.rowCount})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Batch Code */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Mã đợt thi (MaDotThi) {editingBatch && <span className="text-rose-500">*</span>}
            </label>
            <input
              type="text"
              required={Boolean(editingBatch)}
              value={formData.code}
              onChange={(e) => onFormChange({ ...formData, code: e.target.value })}
              placeholder="Ví dụ: 20252_TX (để trống khi tạo mới sẽ tự sinh từ tên)"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold uppercase text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {isRenamingCode && editingBatch && (
              <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Đổi mã đợt <code className="font-mono font-bold">{editingBatch.code}</code> →{' '}
                  <code className="font-mono font-bold">{normalizedFormCode}</code> sẽ tự động cập nhật đồng bộ{' '}
                  <code className="font-mono">batchCode</code> trên lịch thi, phòng thi, xác nhận phong bì và đăng ký
                  ôn tập.
                </span>
              </div>
            )}
          </div>

          {/* Batch Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Tên đợt thi (TenDotThi) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => onFormChange({ ...formData, name: e.target.value })}
              placeholder="Ví dụ: ĐHTX HK2 2025-2026, Đợt Thi Chính Thức Kỳ 2"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Mô tả / Ghi chú
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => onFormChange({ ...formData, description: e.target.value })}
              placeholder="Ghi chú thêm về đợt thi này..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Is Active */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveBatch"
              checked={formData.isActive}
              onChange={(e) => onFormChange({ ...formData, isActive: e.target.checked })}
              className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
            />
            <label htmlFor="isActiveBatch" className="text-xs font-bold text-slate-700 cursor-pointer">
              Đặt làm đợt thi mặc định đang diễn ra
            </label>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer shadow-md shadow-indigo-200 disabled:opacity-50"
            >
              {isSubmitting ? 'Đang lưu...' : editingBatch ? 'Lưu Thay Đổi' : 'Tạo Đợt Thi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
