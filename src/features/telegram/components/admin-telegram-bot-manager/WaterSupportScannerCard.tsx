import React from 'react';
import { AlertCircle, CheckCircle2, Coffee, RefreshCw, Send } from 'lucide-react';

export type WaterReminderTypeOption = 'ALL' | '1_DAY_BEFORE' | 'SAME_DAY_MORNING' | 'BEFORE_15M';

interface WaterSupportScannerCardProps {
  waterReminderType: WaterReminderTypeOption;
  setWaterReminderType: (val: WaterReminderTypeOption) => void;
  waterReminderDate: string;
  setWaterReminderDate: (val: string) => void;
  forceAllWaterReminders: boolean;
  setForceAllWaterReminders: (val: boolean) => void;
  isTriggeringWaterReminders: boolean;
  waterReminderRunResult: any | null;
  onRunWaterReminders: () => void;
  isTestingWaterTelegram: boolean;
  waterTestResult: { success: boolean; message?: string; error?: string } | null;
  onTestWaterTelegram: () => void;
}

const TYPE_OPTIONS: { id: WaterReminderTypeOption; label: string }[] = [
  { id: 'ALL', label: 'Cả 3 mốc' },
  { id: '1_DAY_BEFORE', label: 'Trước 1 ngày' },
  { id: 'SAME_DAY_MORNING', label: 'Đầu ngày' },
  { id: 'BEFORE_15M', label: 'Trước 15 phút' },
];

export default function WaterSupportScannerCard({
  waterReminderType,
  setWaterReminderType,
  waterReminderDate,
  setWaterReminderDate,
  forceAllWaterReminders,
  setForceAllWaterReminders,
  isTriggeringWaterReminders,
  waterReminderRunResult,
  onRunWaterReminders,
  isTestingWaterTelegram,
  waterTestResult,
  onTestWaterTelegram,
}: WaterSupportScannerCardProps) {
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col gap-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-cyan-50 text-cyan-600 rounded-2xl">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-800">
              Trình Quét & Nhắc Hỗ Trợ Nước Uống Phòng Thi
            </h3>
            <p className="text-xs text-slate-500">
              Tự động gửi Telegram đến SV hỗ trợ hoặc Lớp trưởng phụ trách theo 3 mốc:{' '}
              <strong>Trước 1 ngày (07:00)</strong>, <strong>Đầu ngày thi (06:00)</strong> và{' '}
              <strong>Trước giờ thi 15 phút</strong> (chống trùng qua{' '}
              <code className="font-mono text-cyan-700">WaterSupportReminderLog</code>).
            </p>
          </div>
        </div>
      </div>

      {waterReminderRunResult && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold border flex items-start gap-3 animate-in fade-in ${
            waterReminderRunResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {waterReminderRunResult.success ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-bold text-sm">
              {waterReminderRunResult.success
                ? 'Quét nhắc hỗ trợ nước phòng thi hoàn tất!'
                : 'Lỗi khi quét nhắc hỗ trợ nước phòng thi'}
            </div>
            {waterReminderRunResult.success ? (
              <div className="font-normal text-xs mt-1 leading-relaxed opacity-90">
                • Thời gian VN: <b>{waterReminderRunResult.timestampVN}</b>
                <br />• Hôm nay: <code>{waterReminderRunResult.todayStr}</code> | Ngày mai:{' '}
                <code>{waterReminderRunResult.tomorrowStr}</code>
                <br />• Trước 1 ngày: <b>{waterReminderRunResult.reminders1DaySent}</b> lượt | Đầu
                ngày: <b>{waterReminderRunResult.remindersMorningSent}</b> lượt | Trước 15 phút:{' '}
                <b>{waterReminderRunResult.reminders15mSent}</b> phòng
                <br />• Tổng lượt phòng đã nhắc: <b>{waterReminderRunResult.totalRoomsNotified}</b>{' '}
                (Đợt thi mở:{' '}
                <code>{(waterReminderRunResult.activeBatches || []).join(', ') || 'Không có'}</code>
                )
              </div>
            ) : (
              <div className="font-normal text-xs mt-1">{waterReminderRunResult.error}</div>
            )}
          </div>
        </div>
      )}

      {waterTestResult && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border flex items-center gap-2.5 animate-in fade-in ${
            waterTestResult.success
              ? 'bg-sky-50 border-sky-200 text-sky-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {waterTestResult.success ? (
            <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{waterTestResult.success ? waterTestResult.message : waterTestResult.error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Chọn Mốc Nhắc Muốn Quét
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWaterReminderType(opt.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  waterReminderType === opt.id
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Ngày Thử Nghiệm Tùy Chọn (DD/MM/YYYY)
          </label>
          <input
            type="text"
            value={waterReminderDate}
            onChange={(e) => setWaterReminderDate(e.target.value)}
            placeholder="Ví dụ: 16/08/2026 (để trống để lấy hôm nay)"
            className="w-full bg-slate-50 border border-slate-300 rounded-2xl px-4 py-2 text-xs font-mono text-slate-800 focus:bg-white focus:ring-2 focus:ring-cyan-500 outline-none"
          />
        </div>
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer bg-slate-50 p-3 rounded-2xl border border-slate-200 hover:border-cyan-300 transition-colors">
        <input
          type="checkbox"
          checked={forceAllWaterReminders}
          onChange={(e) => setForceAllWaterReminders(e.target.checked)}
          className="w-4 h-4 text-cyan-600 rounded focus:ring-cyan-500 cursor-pointer"
        />
        <span className="text-xs font-bold text-slate-700">
          Bỏ qua kiểm tra đã gửi & khung giờ (Force All)
        </span>
      </label>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="text-xs text-slate-500 font-mono">
          API Endpoint: <code>GET /api/cron/water-support-reminders</code>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTestWaterTelegram}
            disabled={isTestingWaterTelegram || isTriggeringWaterReminders}
            className="px-4 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            title="Chỉ gửi tin nhắn mẫu về Telegram cá nhân của bạn để kiểm tra định dạng"
          >
            {isTestingWaterTelegram ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Đang gửi test...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Test gửi về Tele của tôi</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRunWaterReminders}
            disabled={isTriggeringWaterReminders || isTestingWaterTelegram}
            className="px-6 py-2.5 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md shadow-cyan-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isTriggeringWaterReminders ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Đang quét & gửi nhắc hỗ trợ nước...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Chạy Quét Nhắc Hỗ Trợ Nước Ngay</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
