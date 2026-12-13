import React from 'react';
import { Sparkles } from 'lucide-react';

export default function AdminAlertsSidebar() {
  return (
    <div className="flex flex-col gap-6">
      {/* Guide Card */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col gap-3.5">
        <div className="flex items-center gap-2 text-slate-800 font-bold text-xs">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Hướng dẫn lấy Chat ID Telegram Admin:</span>
        </div>
        <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
          <li className="flex items-start gap-1.5">
            <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <span>
              Để nhận tin vào tài khoản cá nhân: Mở bot <b>@userinfobot</b> trên Telegram và lấy ID
              số của bạn.
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <span>
              Để nhận vào Group/Kênh: Mời Bot của bạn vào Group, cấp quyền <b>Admin</b>, rồi dùng{' '}
              <b>@RawDataBot</b> để lấy ID Group (dạng{' '}
              <code className="text-indigo-600 font-mono">-100...</code>).
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <span>
              Bấm nút <b>Kiểm Tra Kết Nối (Ping Test)</b> để xác nhận Bot gửi tin nhắn thành công
              trước khi lưu.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
