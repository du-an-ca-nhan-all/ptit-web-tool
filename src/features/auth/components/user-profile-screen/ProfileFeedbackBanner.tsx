'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface ProfileFeedbackBannerProps {
  successMsg: string;
  errorMsg: string;
  onDismissSuccess: () => void;
  onDismissError: () => void;
}

export function ProfileFeedbackBanner({
  successMsg,
  errorMsg,
  onDismissSuccess,
  onDismissError,
}: ProfileFeedbackBannerProps) {
  if (!successMsg && !errorMsg) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      {successMsg && (
        <div className="flex items-start justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium shadow-xs animate-in fade-in duration-150">
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="break-words leading-relaxed">{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={onDismissSuccess}
            aria-label="Đóng thông báo thành công"
            className="p-1 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-100 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium shadow-xs animate-in fade-in duration-150"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600 shrink-0 mt-0.5" />
            <span className="break-words leading-relaxed">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Đóng thông báo lỗi"
            className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-100 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
