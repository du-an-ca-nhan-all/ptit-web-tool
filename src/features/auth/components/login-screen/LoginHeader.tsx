'use client';

import React from 'react';
import { LogIn } from 'lucide-react';

export default function LoginHeader() {
  return (
    <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 px-4 py-5 sm:p-6 text-center text-white relative overflow-hidden">
      <div className="w-12 h-12 sm:w-14 sm:h-14 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-2.5 sm:mb-3 backdrop-blur-md border border-white/10 text-sky-400 shadow-inner">
        <LogIn className="w-6 h-6 sm:w-7 sm:h-7" />
      </div>
      <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight">
        PTIT Portal &amp; Quản Lý Thi
      </h1>
      <p className="text-slate-300 mt-0.5 sm:mt-1 text-xs">
        Đăng nhập vào hệ thống để tra cứu và quản lý
      </p>
    </div>
  );
}
