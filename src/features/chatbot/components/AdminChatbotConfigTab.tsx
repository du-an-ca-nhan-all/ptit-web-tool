'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  KeyRound,
  Link2,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';

interface AdminChatbotConfigTabProps {
  onFeedback?: (type: 'success' | 'error', msg: string) => void;
}

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function AdminChatbotConfigTab({ onFeedback }: AdminChatbotConfigTabProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [localSuccess, setLocalSuccess] = useState('');
  const [localError, setLocalError] = useState('');

  const [config, setConfig] = useState<any>(null);
  const [systemTelegramBot, setSystemTelegramBot] = useState<any>(null);
  const [stats, setStats] = useState({
    activeApiKeysCount: 0,
    linkedTelegramCount: 0,
    linkedZaloCount: 0,
  });

  // Form states
  const [telegramEnabled, setTelegramEnabled] = useState(true);
  const [zaloEnabled, setZaloEnabled] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [cooldownMinutes, setCooldownMinutes] = useState(5);

  const [telegramWebhookUrl, setTelegramWebhookUrl] = useState('');
  const [zaloBotToken, setZaloBotToken] = useState('');
  const [zaloBotUrl, setZaloBotUrl] = useState('');
  const [zaloApiBaseUrl, setZaloApiBaseUrl] = useState('https://bot-api.zapps.me');
  const [zaloWebhookUrl, setZaloWebhookUrl] = useState('');
  const [webhookStatusPreview, setWebhookStatusPreview] = useState<string | null>(null);

  const notify = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setLocalSuccess(msg);
      setLocalError('');
    } else {
      setLocalError(msg);
      setLocalSuccess('');
    }
    onFeedback?.(type, msg);
  };

  const applyPayload = useCallback((data: any) => {
    if (data.config) {
      setConfig(data.config);
      setTelegramEnabled(Boolean(data.config.telegramEnabled));
      setZaloEnabled(Boolean(data.config.zaloEnabled));
      setMaintenanceMode(Boolean(data.config.maintenanceMode));
      setMaintenanceMessage(data.config.maintenanceMessage || '');
      setCooldownMinutes(Number(data.config.gradeRefreshCooldownMinutes) || 5);
      setZaloBotUrl(data.config.zaloBotUrl || '');
      setZaloApiBaseUrl(data.config.zaloApiBaseUrl || 'https://bot-api.zapps.me');

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      setTelegramWebhookUrl(
        data.config.telegramWebhookUrl || (origin ? `${origin}/api/chatbot/webhook/telegram` : '')
      );
      setZaloWebhookUrl(
        data.config.zaloWebhookUrl || (origin ? `${origin}/api/chatbot/webhook/zalo` : '')
      );
    }
    if (data.systemTelegramBot) setSystemTelegramBot(data.systemTelegramBot);
    if (data.stats) setStats(data.stats);
  }, []);

  const fetchAdminConfig = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/chatbot/admin-config', {
        cache: 'no-store',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tải cấu hình Chatbot Admin');
      applyPayload(data);
    } catch (err: any) {
      notify('error', err?.message || 'Lỗi tải cấu hình Chatbot Admin');
    } finally {
      setIsLoading(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    fetchAdminConfig();
  }, [fetchAdminConfig]);

  const postAction = async (payload: Record<string, unknown>, onDone?: (data: any) => void) => {
    setIsBusy(true);
    setWebhookStatusPreview(null);
    try {
      const res = await fetch('/api/chatbot/admin-config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Thao tác thất bại');
      applyPayload(data);
      if (data.message) notify('success', data.message);
      onDone?.(data);
    } catch (err: any) {
      notify('error', err?.message || 'Lỗi xử lý yêu cầu');
    } finally {
      setIsBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-3xl p-10 border border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-500">
        <RefreshCw className="w-7 h-7 animate-spin text-indigo-500" />
        <span className="text-xs font-semibold">Đang tải cấu hình Chatbot Telegram & Zalo...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {localSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{localSuccess}</span>
        </div>
      )}
      {localError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{localError}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">API Key đang hoạt động</div>
            <div className="text-lg font-black text-slate-900 font-mono">{stats.activeApiKeysCount}</div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Người dùng liên kết Telegram</div>
            <div className="text-lg font-black text-slate-900 font-mono">{stats.linkedTelegramCount}</div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Người dùng liên kết Zalo Bot</div>
            <div className="text-lg font-black text-slate-900 font-mono">{stats.linkedZaloCount}</div>
          </div>
        </div>
      </div>

      {/* Telegram Chatbot (Shared System Bot) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-sky-50 text-sky-600">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">
                1. Kênh Telegram Chatbot (Dùng chung Bot Hệ Thống)
              </h3>
              <p className="text-xs text-slate-500">
                {systemTelegramBot?.isConfigured
                  ? `Đang dùng chung @${systemTelegramBot.botUsername || 'SystemBot'} từ Tab 1. Thông báo tự động gửi đi vẫn hoạt động bình thường.`
                  : 'Chưa thiết lập Bot Telegram hệ thống ở Tab 1.'}
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={telegramEnabled}
              onChange={(e) => setTelegramEnabled(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Bật Telegram Chatbot</span>
          </label>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700">Telegram Webhook HTTPS URL</label>
          <input
            type="url"
            value={telegramWebhookUrl}
            onChange={(e) => setTelegramWebhookUrl(e.target.value)}
            placeholder="https://your-domain.com/api/chatbot/webhook/telegram"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
          />
          <div className="text-[11px] text-slate-500">
            Secret Header: <code>X-Telegram-Bot-Api-Secret-Token</code> (
            {config?.telegramWebhookSecretMasked || 'Tự sinh khi đăng ký Webhook'})
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy || !telegramWebhookUrl}
            onClick={() =>
              postAction({
                action: 'REGISTER_TELEGRAM_WEBHOOK',
                webhookUrl: telegramWebhookUrl,
              })
            }
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Đăng ký Webhook Telegram</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() =>
              postAction({ action: 'CHECK_TELEGRAM_WEBHOOK' }, (data) => {
                setWebhookStatusPreview(JSON.stringify(data.webhookInfo || {}, null, 2));
              })
            }
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Kiểm tra Webhook</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => postAction({ action: 'DELETE_TELEGRAM_WEBHOOK' })}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hủy Webhook</span>
          </button>
        </div>
      </div>

      {/* Zalo Bot Platform Configuration */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-blue-50 text-blue-600">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">
                2. Kênh Zalo Bot Độc Lập (Zalo Bot Platform)
              </h3>
              <p className="text-xs text-slate-500">
                {config?.hasZaloBotToken
                  ? `Đã cấu hình: ${config.zaloBotName || 'Zalo Bot'} (Token: ${config.zaloBotTokenMasked})`
                  : 'Tạo bot tại bot.zapps.me (Zalo Bot Creator) rồi dán Bot Token vào bên dưới.'}
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={zaloEnabled}
              onChange={(e) => setZaloEnabled(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Bật Zalo Bot</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Zalo Bot Token</label>
            <input
              type="password"
              value={zaloBotToken}
              onChange={(e) => setZaloBotToken(e.target.value)}
              placeholder={config?.hasZaloBotToken ? 'Nhập token mới để thay thế...' : 'Dán Zalo Bot Token...'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Link mở Zalo Bot (tùy chọn)</label>
            <input
              type="url"
              value={zaloBotUrl}
              onChange={(e) => setZaloBotUrl(e.target.value)}
              placeholder="https://zalo.me/..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Zalo Bot API Base URL</label>
            <input
              type="url"
              value={zaloApiBaseUrl}
              onChange={(e) => setZaloApiBaseUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Zalo Webhook HTTPS URL</label>
            <input
              type="url"
              value={zaloWebhookUrl}
              onChange={(e) => setZaloWebhookUrl(e.target.value)}
              placeholder="https://your-domain.com/api/chatbot/webhook/zalo"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy || !zaloBotToken.trim()}
            onClick={() =>
              postAction(
                {
                  action: 'SAVE_ZALO_BOT',
                  zaloBotToken: zaloBotToken.trim(),
                  zaloBotUrl: zaloBotUrl.trim() || null,
                  zaloApiBaseUrl,
                },
                () => setZaloBotToken('')
              )
            }
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Xác thực & Lưu Zalo Bot</span>
          </button>
          <button
            type="button"
            disabled={isBusy || !zaloWebhookUrl}
            onClick={() =>
              postAction({
                action: 'REGISTER_ZALO_WEBHOOK',
                webhookUrl: zaloWebhookUrl,
              })
            }
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Đăng ký Webhook Zalo</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() =>
              postAction({ action: 'CHECK_ZALO_WEBHOOK' }, (data) => {
                setWebhookStatusPreview(JSON.stringify(data.webhookInfo || {}, null, 2));
              })
            }
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Kiểm tra Webhook</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => postAction({ action: 'DELETE_ZALO_WEBHOOK' })}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hủy Webhook</span>
          </button>
        </div>
      </div>

      {/* Live Webhook Info Output */}
      {webhookStatusPreview && (
        <div className="bg-slate-950 text-emerald-300 rounded-2xl p-4 text-xs font-mono overflow-x-auto">
          <div className="text-slate-400 mb-1.5 font-sans font-bold">Trạng thái Webhook trực tiếp:</div>
          <pre>{webhookStatusPreview}</pre>
        </div>
      )}

      {/* General Chatbot Settings & Maintenance Mode */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-amber-50 text-amber-600">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              3. Cài Đặt Chung & Chế Độ Bảo Trì Chatbot
            </h3>
            <p className="text-xs text-slate-500">
              Kiểm soát giãn cách làm mới điểm từ cổng trường và bật/tắt chế độ bảo trì toàn cục.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">
              Giãn cách cập nhật điểm từ cổng trường (phút)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(Number(e.target.value) || 5)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
          <div className="md:col-span-2 space-y-1">
            <label className="text-xs font-bold text-slate-700">Thông báo khi bật chế độ bảo trì</label>
            <input
              type="text"
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="rounded border-amber-300"
            />
            <span>Bật chế độ bảo trì toàn hệ thống Chatbot</span>
          </label>

          <button
            type="button"
            disabled={isBusy}
            onClick={() =>
              postAction({
                action: 'SAVE_SETTINGS',
                telegramEnabled,
                zaloEnabled,
                maintenanceMode,
                maintenanceMessage,
                gradeRefreshCooldownMinutes: cooldownMinutes,
                zaloBotUrl: zaloBotUrl.trim() || null,
                zaloApiBaseUrl,
              })
            }
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu cài đặt Chatbot</span>
          </button>
        </div>
      </div>
    </div>
  );
}
