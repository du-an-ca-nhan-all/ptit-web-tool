import React, { useEffect, useState } from 'react';
import { Check, Copy, Crown, GraduationCap, Phone, Shield } from 'lucide-react';
import { LoginUser, isUserAdmin } from '../../../../types';

export interface ClassMonitorInfoBannerProps {
  className: string;
  monitors: LoginUser[];
}

export default function ClassMonitorInfoBanner({
  className,
  monitors,
}: ClassMonitorInfoBannerProps) {
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);

  useEffect(() => {
    setCopiedPhone(null);
  }, [className]);

  if (!className || className.trim().toUpperCase() === 'ALL' || monitors.length === 0) {
    return null;
  }

  const handleCopyPhone = (phone: string) => {
    if (!phone) return;
    navigator.clipboard?.writeText(phone).then(() => {
      setCopiedPhone(phone);
      setTimeout(() => {
        setCopiedPhone((prev) => (prev === phone ? null : prev));
      }, 2000);
    });
  };

  return (
    <div className="px-4 sm:px-5 py-3 bg-amber-50/70 border-b border-amber-200/80 shrink-0">
      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-amber-900 font-extrabold text-xs">
          <Crown className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
          <span>Thông tin lớp trưởng lớp {className}</span>
        </div>
        {monitors.length > 1 && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
            {monitors.length} lớp trưởng
          </span>
        )}
      </div>

      <div
        className={`grid gap-2 max-h-44 overflow-y-auto ${
          monitors.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {monitors.map((monitor) => {
          const fullName = monitor.fullName?.trim() || '';
          const hasFullName = Boolean(fullName);
          const phone = monitor.phoneNumber?.trim() || '';
          const telHref = phone ? `tel:${phone.replace(/\s+/g, '')}` : '';
          const monitorClass = monitor.lop?.trim() || className;
          const isAdminMonitor = isUserAdmin(monitor);
          const avatarInitial = (fullName || monitor.username || '?').charAt(0).toUpperCase();

          return (
            <div
              key={monitor.username}
              className="bg-white rounded-xl border border-amber-200/80 px-3 py-2.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 text-amber-800 font-black text-xs flex items-center justify-center shrink-0">
                  {avatarInitial}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-xs sm:text-sm font-extrabold truncate ${
                        hasFullName ? 'text-slate-800' : 'text-slate-400 italic font-semibold'
                      }`}
                    >
                      {hasFullName ? fullName : 'Chưa cập nhật'}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-md">
                      {monitor.username}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-1 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <GraduationCap className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{monitorClass}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                      <Shield className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>
                        {isAdminMonitor ? '👑 Quản Trị Viên & Lớp Trưởng' : '🛡️ Lớp Trưởng'}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 sm:pl-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-amber-100">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {phone ? (
                  <>
                    <a
                      href={telHref}
                      className="text-xs font-bold text-blue-700 hover:text-blue-900 hover:underline font-mono"
                      title={`Gọi cho ${fullName || monitor.username}`}
                    >
                      {phone}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyPhone(phone)}
                      className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer active:scale-95"
                      title="Sao chép số điện thoại lớp trưởng"
                    >
                      {copiedPhone === phone ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-slate-500" />
                          <span>Chép SĐT</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <span className="text-xs italic text-slate-400">Chưa cập nhật</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
