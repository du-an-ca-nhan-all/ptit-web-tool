'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  GraduationCap,
  Crown,
  RefreshCw,
  Send,
  Globe,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Smartphone,
  Bot,
  Copy,
  Check,
} from 'lucide-react';
import { LoginUser } from '../../../types';
import {
  ChatbotConnectionStatus,
  ExternalAccountStatus,
  TelegramSyncStatus,
} from '../types/dashboard.types';

interface StudentHeroBannerProps {
  user: LoginUser;
  externalAccountStatus: ExternalAccountStatus;
  lmsAccountStatus?: ExternalAccountStatus;
  slinkAccountStatus?: ExternalAccountStatus;
  telegramStatus: TelegramSyncStatus;
  chatbotStatus?: ChatbotConnectionStatus;
  activeBatchName?: string | null;
  onRefresh: () => void;
  isLoading: boolean;
  onNavigateTab: (tab: string, subTab?: string) => void;
}

interface ConnectionBadgeItem {
  key: string;
  label: string;
  statusText: string;
  isActive: boolean;
  icon: React.ReactNode;
  activeClasses: string;
  inactiveClasses: string;
  activeIconClass: string;
  inactiveIconClass: string;
  title: string;
  onClick: () => void;
}

export default function StudentHeroBanner({
  user,
  externalAccountStatus,
  lmsAccountStatus,
  slinkAccountStatus,
  telegramStatus,
  chatbotStatus,
  activeBatchName,
  onRefresh,
  isLoading,
  onNavigateTab,
}: StudentHeroBannerProps) {
  const [copiedFormat, setCopiedFormat] = useState(false);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  };

  const displayName = user.fullName || user.username;
  const formattedStudentInfo =
    user.fullName && user.fullName !== user.username
      ? `${user.username} - ${user.fullName}`
      : user.username;

  const handleCopyFormattedInfo = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(formattedStudentInfo);
        setCopiedFormat(true);
        setTimeout(() => setCopiedFormat(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy student info: ', err);
    }
  };

  const chatbotLabelText = chatbotStatus?.isConnected
    ? chatbotStatus.telegramConnected && chatbotStatus.zaloConnected
      ? 'Đã kết nối · TG & Zalo'
      : chatbotStatus.telegramConnected
      ? 'Đã kết nối · TG'
      : 'Đã kết nối · Zalo'
    : 'Chưa liên kết';

  const statusItems: ConnectionBadgeItem[] = [
    {
      key: 'qldttx',
      label: 'QLDTTX',
      statusText: externalAccountStatus.isConnected ? 'Đã kết nối' : 'Chưa liên kết',
      isActive: externalAccountStatus.isConnected,
      icon: <Globe className="w-3.5 h-3.5 shrink-0" />,
      activeClasses:
        'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25',
      inactiveClasses:
        'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20',
      activeIconClass: 'text-emerald-400',
      inactiveIconClass: 'text-amber-400',
      title: externalAccountStatus.isConnected
        ? 'Đã kết nối Cổng QLDTTX'
        : 'Chưa kết nối tài khoản QLDTTX (Bấm để liên kết)',
      onClick: () => onNavigateTab('profile', 'EXTERNAL_ACCOUNTS'),
    },
    ...(lmsAccountStatus
      ? [
          {
            key: 'lms',
            label: 'LMS',
            statusText: lmsAccountStatus.isConnected ? 'Đã kết nối' : 'Chưa liên kết',
            isActive: lmsAccountStatus.isConnected,
            icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
            activeClasses: 'bg-sky-500/15 text-sky-300 border-sky-500/30 hover:bg-sky-500/25',
            inactiveClasses:
              'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:bg-slate-700/80',
            activeIconClass: 'text-sky-400',
            inactiveIconClass: 'text-slate-400',
            title: lmsAccountStatus.isConnected
              ? 'Đã kết nối Hệ thống LMS (Moodle PTTC1)'
              : 'Chưa liên kết tài khoản LMS (Bấm để liên kết)',
            onClick: () => onNavigateTab('profile', 'LMS'),
          },
        ]
      : []),
    ...(slinkAccountStatus
      ? [
          {
            key: 'slink',
            label: 'S-Link',
            statusText: slinkAccountStatus.isConnected ? 'Đã kết nối' : 'Chưa liên kết',
            isActive: slinkAccountStatus.isConnected,
            icon: <Smartphone className="w-3.5 h-3.5 shrink-0" />,
            activeClasses:
              'bg-purple-500/15 text-purple-300 border-purple-500/30 hover:bg-purple-500/25',
            inactiveClasses:
              'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:bg-slate-700/80',
            activeIconClass: 'text-purple-400',
            inactiveIconClass: 'text-slate-400',
            title: slinkAccountStatus.isConnected
              ? 'Đã kết nối Cổng Thông Tin PTIT S-Link'
              : 'Chưa liên kết tài khoản PTIT S-Link (Bấm để liên kết)',
            onClick: () => onNavigateTab('profile', 'EXTERNAL_ACCOUNTS'),
          },
        ]
      : []),
    {
      key: 'telegram',
      label: 'Telegram',
      statusText: telegramStatus.isEnabled ? 'Đang bật' : 'Chưa bật',
      isActive: telegramStatus.isEnabled,
      icon: <Send className="w-3.5 h-3.5 shrink-0" />,
      activeClasses:
        'bg-indigo-500/15 text-indigo-300 border-indigo-500/30 hover:bg-indigo-500/25',
      inactiveClasses:
        'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:bg-slate-700/80',
      activeIconClass: 'text-indigo-400',
      inactiveIconClass: 'text-slate-400',
      title: telegramStatus.isEnabled
        ? 'Thông báo Telegram đang hoạt động'
        : 'Chưa kích hoạt Telegram (Bấm để kết nối)',
      onClick: () => onNavigateTab('profile', 'TELEGRAM'),
    },
    ...(chatbotStatus
      ? [
          {
            key: 'chatbot',
            label: 'Chatbot',
            statusText: chatbotLabelText,
            isActive: chatbotStatus.isConnected,
            icon: <Bot className="w-3.5 h-3.5 shrink-0" />,
            activeClasses: 'bg-teal-500/15 text-teal-300 border-teal-500/30 hover:bg-teal-500/25',
            inactiveClasses:
              'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:bg-slate-700/80',
            activeIconClass: 'text-teal-400',
            inactiveIconClass: 'text-slate-400',
            title: chatbotStatus.isConnected
              ? `Đã kết nối Chatbot (${chatbotStatus.connectedPlatforms
                  .map((p) => (p === 'TELEGRAM' ? 'Telegram' : 'Zalo'))
                  .join(' & ')})`
              : chatbotStatus.hasActiveKey
              ? 'Đã tạo API Key Chatbot nhưng chưa liên kết Telegram/Zalo (Bấm để kết nối)'
              : 'Chưa liên kết Chatbot Telegram / Zalo (Bấm để kết nối)',
            onClick: () => onNavigateTab('profile', 'CHATBOT'),
          },
        ]
      : []),
  ];

  const statusCount = statusItems.length;
  const statusGridClass =
    statusCount >= 5
      ? 'grid-cols-2 sm:grid-cols-6 xl:grid-cols-5'
      : statusCount === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : statusCount === 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2';

  const getStatusItemSpanClass = (idx: number): string => {
    if (statusCount >= 5) {
      if (idx < 3) return 'sm:col-span-2 xl:col-span-1';
      if (idx === 3) return 'sm:col-span-3 xl:col-span-1';
      return 'col-span-2 sm:col-span-3 xl:col-span-1';
    }
    if (statusCount === 3 && idx === 2) {
      return 'col-span-2 sm:col-span-1';
    }
    return '';
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 text-white rounded-3xl p-4 sm:p-6 lg:p-7 shadow-xl border border-slate-800/80">
      {/* Background Decorative Lighting Gradients */}
      <div className="absolute top-0 right-0 -mt-8 -mr-8 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 -mb-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 flex flex-col gap-4 sm:gap-5">
        {/* Top Row: Avatar + Greeting + Refresh Action */}
        <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row sm:items-center md:items-stretch lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-2xl border-2 border-white/20 shadow-lg overflow-hidden bg-slate-800 flex items-center justify-center">
                <img
                  src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              </div>
              {user.isAdmin ? (
                <span
                  className="absolute -bottom-1 -right-1 p-1 bg-rose-600 rounded-lg text-white shadow-md"
                  title="Quản Trị Viên"
                >
                  <Crown className="w-3.5 h-3.5" />
                </span>
              ) : user.isMonitor ? (
                <span
                  className="absolute -bottom-1 -right-1 p-1 bg-amber-500 rounded-lg text-white shadow-md"
                  title="Lớp Trưởng"
                >
                  <Crown className="w-3.5 h-3.5" />
                </span>
              ) : (
                <span
                  className="absolute -bottom-1 -right-1 p-1 bg-blue-600 rounded-lg text-white shadow-md"
                  title="Sinh Viên"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-xs font-semibold text-sky-400 flex items-center gap-1.5 font-mono">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  {getGreeting()},
                </span>
                {activeBatchName && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 truncate max-w-full sm:max-w-[260px]">
                    📌 {activeBatchName}
                  </span>
                )}
              </div>

              <h1 className="text-lg sm:text-2xl lg:text-3xl font-black tracking-tight text-white leading-snug break-words sm:truncate">
                {displayName}
              </h1>

              <div className="flex items-center gap-1.5 sm:gap-2 mt-1.5 flex-wrap text-xs text-slate-300">
                <span className="font-mono font-bold text-sky-300 bg-sky-950/60 px-2 py-0.5 rounded-md border border-sky-800/60 whitespace-nowrap">
                  {user.username}
                </span>
                <button
                  type="button"
                  onClick={handleCopyFormattedInfo}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-800/80 hover:bg-slate-700/80 active:scale-95 text-slate-200 hover:text-white border border-slate-700/80 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                  title={`Sao chép định dạng: ${formattedStudentInfo}`}
                >
                  {copiedFormat ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400 font-semibold">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-slate-400" />
                      <span className="sm:hidden">Sao chép</span>
                      <span className="hidden sm:inline">Sao chép MSV - Tên</span>
                    </>
                  )}
                </button>
                {user.lop && (
                  <>
                    <span className="hidden sm:inline text-slate-500">•</span>
                    <span className="font-semibold text-indigo-300 whitespace-nowrap">
                      Lớp: {user.lop}
                    </span>
                  </>
                )}
                {user.isAdmin && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 whitespace-nowrap">
                    Admin
                  </span>
                )}
                {user.isMonitor && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                    Lớp Trưởng
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="w-full sm:w-auto md:w-full lg:w-auto shrink-0 justify-center px-4 py-2.5 sm:py-2 bg-white/10 hover:bg-white/20 active:scale-95 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border border-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'}</span>
          </button>
        </div>

        {/* Bottom Row: Unified Symmetrical Connection Status Grid */}
        <div className="pt-3.5 sm:pt-4 border-t border-white/10">
          <div className={`grid ${statusGridClass} gap-2 sm:gap-2.5`}>
            {statusItems.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                title={item.title}
                className={`min-w-0 px-3 py-2.5 sm:py-2 rounded-xl border transition-all cursor-pointer text-left flex flex-col gap-1 active:scale-[0.98] ${
                  item.isActive ? item.activeClasses : item.inactiveClasses
                } ${getStatusItemSpanClass(idx)}`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold opacity-90 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.isActive ? (
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${item.activeIconClass}`} />
                  ) : (
                    <AlertCircle className={`w-3.5 h-3.5 shrink-0 ${item.inactiveIconClass}`} />
                  )}
                </div>
                <div className="text-xs font-extrabold truncate leading-tight">
                  {item.statusText}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
