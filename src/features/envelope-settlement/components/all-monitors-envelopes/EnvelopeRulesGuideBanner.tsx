'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Crown, Sparkles } from 'lucide-react';

const GUIDE_COLLAPSED_STORAGE_KEY = 'envelope_all_rules_guide_collapsed';

export default function EnvelopeRulesGuideBanner() {
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(GUIDE_COLLAPSED_STORAGE_KEY);
      if (saved === 'true') {
        setIsCollapsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggle = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    try {
      localStorage.setItem(GUIDE_COLLAPSED_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="bg-gradient-to-br from-blue-50/80 via-indigo-50/40 to-white border border-blue-200/80 rounded-2xl shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={handleToggle}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-blue-50/60 transition-colors cursor-pointer"
        aria-expanded={!isCollapsed}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-blue-600/10 text-blue-700 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-800">
              Hướng Dẫn Quy Tắc Phân Công &amp; Bù Trừ Phòng Thi
            </h3>
            {isCollapsed && (
              <p className="text-[11px] text-slate-500 truncate">
                3 quy tắc: lớp có LT đông SV nhất hỗ trợ phòng • chia đều theo tổng SV các lớp đã có LT • bằng sĩ số thì trao đổi
              </p>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-white border border-blue-200 px-2.5 py-1 rounded-lg shrink-0">
          <span>{isCollapsed ? 'Xem hướng dẫn' : 'Thu gọn'}</span>
          {isCollapsed ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </span>
      </button>

      {!isCollapsed && (
        <div className="px-4 pb-3.5 pt-1 border-t border-blue-100/80 space-y-2.5">
          <ol className="space-y-1.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Lớp nào <strong>có lớp trưởng trong danh sách</strong> (hiển thị icon{' '}
                <Crown className="w-3.5 h-3.5 inline text-amber-500 fill-amber-400 -mt-0.5" />) và có{' '}
                <strong>nhiều thành viên dự thi nhất trong phòng</strong> sẽ thực hiện{' '}
                <strong>chuẩn bị nước uống &amp; hỗ trợ phòng thi</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Sau đó, lấy <strong>tổng tất cả thành viên của các lớp đã biết lớp trưởng</strong> trong phòng
                để <strong>chia đều</strong> số cá cho từng thành viên/lớp liên quan.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Nếu có <strong>2 lớp trở lên cùng có sĩ số lớn nhất</strong> trong 1 phòng, các lớp trưởng hãy{' '}
                <strong>trao đổi với nhau</strong> để thống nhất xác định lớp nào nhận phòng.
              </span>
            </li>
          </ol>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-blue-100/80 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Crown className="w-3 h-3 text-amber-500 fill-amber-400" />
              Lớp đã có lớp trưởng
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
              <Sparkles className="w-3 h-3 text-amber-600" />
              Gợi ý lớp đông nhất (khi chưa ai nhận)
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
              Lớp bạn
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
