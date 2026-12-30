'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import type {
  ChatbotApiKeySummary,
  ChatbotChannelLinkSummary,
  ChatbotPublicBotsInfo,
} from '../server/types';

interface UserChatbotSettingsSectionProps {
  currentUser: {
    username: string;
    isAdmin?: boolean;
    isMonitor?: boolean;
  };
}

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Chưa có';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa có';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function UserChatbotSettingsSection({
  currentUser,
}: UserChatbotSettingsSectionProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [apiKey, setApiKey] = useState<ChatbotApiKeySummary | null>(null);
  const [channels, setChannels] = useState<ChatbotChannelLinkSummary[]>([]);
  const [bots, setBots] = useState<ChatbotPublicBotsInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(Boolean(currentUser.isAdmin));
  const [isMonitor, setIsMonitor] = useState(Boolean(currentUser.isMonitor));

  const [oneTimeRawKey, setOneTimeRawKey] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'key' | 'cmd' | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchStatus = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/chatbot/my-config', {
        cache: 'no-store',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tải cấu hình chatbot');
      setApiKey(data.apiKey || null);
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setBots(data.bots || null);
      if (typeof data.isAdmin === 'boolean') setIsAdmin(data.isAdmin);
      if (typeof data.isMonitor === 'boolean') setIsMonitor(data.isMonitor);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi tải dữ liệu chatbot cá nhân');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleCopy = (text: string, type: 'key' | 'cmd') => {
    navigator.clipboard?.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleGenerateKey = async () => {
    if (
      apiKey &&
      !window.confirm(
        'Tạo lại API key mới sẽ vô hiệu hóa ngay API key cũ và ngắt kết nối tất cả kênh Telegram/Zalo đang gắn khóa cũ. Bạn có chắc muốn tiếp tục?'
      )
    ) {
      return;
    }

    setIsBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/chatbot/my-config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'GENERATE_KEY' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tạo API key chatbot');
      setOneTimeRawKey(data.rawApiKey || null);
      setApiKey(data.apiKey || null);
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setSuccessMsg(data.message || 'Đã tạo API key chatbot thành công!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi tạo API key chatbot');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRevokeKey = async () => {
    if (
      !window.confirm(
        'Thu hồi API key sẽ ngắt ngay quyền truy cập của cả Telegram Bot và Zalo Bot. Bạn có chắc chắn muốn thu hồi?'
      )
    ) {
      return;
    }

    setIsBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/chatbot/my-config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'REVOKE_KEY' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể thu hồi API key');
      setOneTimeRawKey(null);
      setApiKey(data.apiKey || null);
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setSuccessMsg(data.message || 'Đã thu hồi API key chatbot thành công.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi thu hồi API key');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUnlinkChannel = async (platform: 'TELEGRAM' | 'ZALO') => {
    const label = platform === 'TELEGRAM' ? 'Telegram Bot' : 'Zalo Bot';
    if (!window.confirm(`Bạn có chắc muốn hủy liên kết kênh ${label}?`)) {
      return;
    }

    setIsBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/chatbot/my-config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'UNLINK_CHANNEL', platform }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hủy liên kết thất bại');
      setApiKey(data.apiKey || null);
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setSuccessMsg(data.message || `Đã hủy liên kết ${label}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi hủy liên kết kênh');
    } finally {
      setIsBusy(false);
    }
  };

  const telegramLink = channels.find((c) => c.platform === 'TELEGRAM') || null;
  const zaloLink = channels.find((c) => c.platform === 'ZALO') || null;

  if (isLoading) {
    return (
      <div className="bg-white rounded-3xl p-10 border border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-500">
        <RefreshCw className="w-7 h-7 animate-spin text-indigo-500" />
        <span className="text-xs font-semibold">Đang tải cấu hình Chatbot Telegram & Zalo...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Card */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-sky-950 rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
        <div className="absolute -right-8 -bottom-8 w-44 h-44 bg-sky-400/15 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full text-[11px] font-bold text-sky-300 mb-2">
              <Bot className="w-3.5 h-3.5" />
              <span>Chatbot Tra Cứu Nhanh (Telegram & Zalo Bot)</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              API Key Chatbot & Kênh Liên Kết Cá Nhân
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Tạo một <b>API key chatbot cá nhân</b> duy nhất để liên kết an toàn tài khoản{' '}
              <b>Telegram Bot</b> và <b>Zalo Bot</b> mà không cần nhập mật khẩu vào khung chat.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchStatus}
            disabled={isBusy}
            className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {bots?.maintenanceMode && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Chatbot toàn hệ thống hiện đang trong chế độ tạm ngưng bảo trì.</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* One-time Raw API Key Display Banner */}
      {oneTimeRawKey && (
        <div className="p-5 rounded-3xl bg-amber-50 border-2 border-amber-300 shadow-sm flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <KeyRound className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-black text-amber-950">
                Sao chép ngay API key chatbot của bạn (chỉ hiển thị 1 lần duy nhất!)
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Sau khi tải lại trang, hệ thống sẽ không thể hiển thị lại nguyên văn mã khóa này.
                Tuyệt đối không gửi mã khóa vào nhóm chat chung.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3.5 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <code className="text-xs font-mono font-bold text-slate-900 break-all select-all">
              {oneTimeRawKey}
            </code>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(oneTimeRawKey, 'key')}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedType === 'key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedType === 'key' ? 'Đã chép khóa' : 'Chép API Key'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(`/link ${oneTimeRawKey}`, 'cmd')}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedType === 'cmd' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedType === 'cmd' ? 'Đã chép lệnh' : 'Chép lệnh /link'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Personal API Key Management Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">1. API Key Chatbot Cá Nhân</h3>
              <p className="text-xs text-slate-500">
                Mỗi tài khoản duy trì tối đa 1 API key hoạt động (dùng chung cho cả Telegram và Zalo Bot).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleGenerateKey}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{apiKey ? 'Tạo lại API Key mới' : 'Tạo API Key Chatbot'}</span>
            </button>

            {apiKey && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleRevokeKey}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 disabled:opacity-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Thu hồi Key</span>
              </button>
            )}
          </div>
        </div>

        {apiKey ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">Mã khóa nhận diện</div>
              <div className="text-xs font-mono font-bold text-slate-900 mt-1 flex items-center gap-2">
                <span>{apiKey.keyPrefix}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                  Đang hoạt động
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500">Thời điểm tạo</div>
              <div className="text-xs font-bold text-slate-700 mt-1">
                {formatDateTime(apiKey.createdAt)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500">Dùng liên kết gần nhất</div>
              <div className="text-xs font-bold text-slate-700 mt-1">
                {formatDateTime(apiKey.lastUsedAt)}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600">
            Bạn chưa có API key chatbot đang hoạt động. Bấm <b>Tạo API Key Chatbot</b> ở trên để bắt đầu liên kết Telegram Bot hoặc Zalo Bot.
          </div>
        )}
      </div>

      {/* Linked Channels Grid (Telegram + Zalo) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Telegram Channel Card */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-sky-50 text-sky-600">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">Telegram Bot</h4>
                  <p className="text-[11px] text-slate-500">
                    {bots?.telegram.botUsername
                      ? `@${bots.telegram.botUsername} (Dùng chung Bot hệ thống)`
                      : 'Dùng chung Bot Telegram hệ thống'}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  telegramLink
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {telegramLink ? 'Đã liên kết' : 'Chưa liên kết'}
              </span>
            </div>

            {telegramLink ? (
              <div className="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                <div>
                  Tài khoản Telegram:{' '}
                  <b>{telegramLink.externalDisplayName || telegramLink.externalUserId}</b>
                </div>
                <div>Liên kết lúc: {formatDateTime(telegramLink.linkedAt)}</div>
                <div>Tương tác gần nhất: {formatDateTime(telegramLink.lastInteractionAt)}</div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Mở khung chat riêng (1-1) với Bot Telegram hệ thống và gửi lệnh{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono">
                  /link &lt;API_KEY&gt;
                </code>
                .
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            {bots?.telegram.botUrl && (
              <a
                href={bots.telegram.botUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở Telegram Bot</span>
              </a>
            )}
            {telegramLink && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleUnlinkChannel('TELEGRAM')}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Hủy liên kết</span>
              </button>
            )}
          </div>
        </div>

        {/* Zalo Bot Channel Card */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-blue-50 text-blue-600">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">Zalo Bot</h4>
                  <p className="text-[11px] text-slate-500">
                    {bots?.zalo.configured
                      ? bots.zalo.botName || 'Zalo Bot Platform'
                      : 'Chờ Quản trị viên kích hoạt Zalo Bot'}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  zaloLink ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {zaloLink ? 'Đã liên kết' : 'Chưa liên kết'}
              </span>
            </div>

            {zaloLink ? (
              <div className="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                <div>
                  Tài khoản Zalo: <b>{zaloLink.externalDisplayName || zaloLink.externalUserId}</b>
                </div>
                <div>Liên kết lúc: {formatDateTime(zaloLink.linkedAt)}</div>
                <div>Tương tác gần nhất: {formatDateTime(zaloLink.lastInteractionAt)}</div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Mở khung chat riêng (1-1) với Zalo Bot của hệ thống và gửi lệnh{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono">
                  /link &lt;API_KEY&gt;
                </code>
                .
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            {bots?.zalo.botUrl && (
              <a
                href={bots.zalo.botUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở Zalo Bot</span>
              </a>
            )}
            {zaloLink && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleUnlinkChannel('ZALO')}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Hủy liên kết</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Command Reference & Privacy Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-black text-slate-900">
            Danh Sách Lệnh Hỗ Trợ Theo Vai Trò & Nguyên Tắc Bảo Mật
          </h3>
        </div>

        {/* 1. Student Commands */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-indigo-800">
            👨‍🎓 Lệnh Sinh viên (dữ liệu cá nhân)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/link &lt;API_KEY&gt;</code> — Liên kết tài khoản (chỉ chat riêng 1-1)
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/info</code> (hoặc <b>1</b>) — Kiểm tra thông tin cá nhân hiện tại
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/diem</code> (hoặc <b>2</b>) / <code className="font-mono font-bold text-indigo-700">/diem 1</code> / <code className="font-mono font-bold text-indigo-700">/diem_slink</code> — Xem bảng điểm & học kỳ
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/lichthi</code> (hoặc <b>3</b>) / <code className="font-mono font-bold text-indigo-700">/lichthihientai</code> — Lịch thi sắp tới gần nhất & toàn bộ kỳ thi
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/tkb</code> (hoặc <b>4</b>) — Thời khóa biểu hôm nay, sắp tới, tuần này/tuần sau & nhắc hẹn
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/lms</code> (hoặc <b>5</b>) / <code className="font-mono font-bold text-indigo-700">/lms chuaxong</code> — Tiến độ học tập LMS & lọc môn chưa xong
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/refresh</code> • <code className="font-mono font-bold text-indigo-700">/capnhat_lichthi</code> • <code className="font-mono font-bold text-indigo-700">/capnhat_tkb</code> • <code className="font-mono font-bold text-indigo-700">/capnhat_lms</code> — Làm mới từ cổng trường/LMS
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <code className="font-mono font-bold text-indigo-700">/unlink</code> / <code className="font-mono font-bold text-indigo-700">/help</code> — Hủy liên kết hoặc xem trợ giúp
            </div>
          </div>
        </div>

        {/* 2. Class Monitor Commands (shown whenever isMonitor, even if also Admin) */}
        {isMonitor && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-extrabold text-sky-800">
              📋 Lệnh Lớp trưởng (tra cứu sinh viên trong lớp quản lý, chỉ chat 1-1)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-700">
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
                <code className="font-mono font-bold text-sky-800">/lichthisv &lt;MãSV&gt; [all]</code> — Tra cứu lịch thi SV trong lớp
              </div>
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
                <code className="font-mono font-bold text-sky-800">/tkbsv &lt;MãSV&gt; [tuannay]</code> — Tra cứu TKB SV trong lớp
              </div>
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
                <code className="font-mono font-bold text-sky-800">/lmssv &lt;MãSV&gt; [chuaxong]</code> — Tra cứu tiến độ LMS SV trong lớp
              </div>
            </div>
          </div>
        )}

        {/* 3. Admin Commands (shown whenever isAdmin, even if also Monitor) */}
        {isAdmin && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-extrabold text-amber-800">
              🛡️ Lệnh Quản trị viên / Admin (tra cứu toàn hệ thống, chỉ chat 1-1)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <code className="font-mono font-bold text-amber-800">/sv &lt;MãSV&gt;</code> — Tra cứu hồ sơ bất kỳ sinh viên nào
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <code className="font-mono font-bold text-amber-800">/diemsv &lt;MãSV&gt; [HK]</code> — Tra cứu điểm đã đồng bộ theo Mã SV
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <code className="font-mono font-bold text-amber-800">/lichthisv &lt;MãSV&gt; [all]</code> — Tra cứu lịch thi bất kỳ sinh viên nào
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <code className="font-mono font-bold text-amber-800">/tkbsv</code> / <code className="font-mono font-bold text-amber-800">/lmssv &lt;MãSV&gt;</code> — Tra cứu TKB & tiến độ LMS bất kỳ sinh viên nào
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
