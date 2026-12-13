import React, { useState } from 'react';

interface UseAdminAlertsConfigParams {
  setSuccessMsg: (msg: string) => void;
  setErrorMsg: (msg: string) => void;
}

export function useAdminAlertsConfig({
  setSuccessMsg,
  setErrorMsg,
}: UseAdminAlertsConfigParams) {
  const [telChatId, setTelChatId] = useState('');
  const [telThreadId, setTelThreadId] = useState('');
  const [telIsEnabled, setTelIsEnabled] = useState(true);
  const [telNotifyOnNewUser, setTelNotifyOnNewUser] = useState(true);
  const [telNotifyOnExamBatchImport, setTelNotifyOnExamBatchImport] = useState(true);
  const [useCustomAdminBot, setUseCustomAdminBot] = useState(false);
  const [telAdminBotToken, setTelAdminBotToken] = useState('');
  const [isSavingAdminConfig, setIsSavingAdminConfig] = useState(false);
  const [isTestingAdminConfig, setIsTestingAdminConfig] = useState(false);
  const [adminTestResult, setAdminTestResult] = useState<any | null>(null);

  const hydrateFromAdminConfig = (telegramAdmin: any) => {
    setTelChatId(telegramAdmin.chatId || '');
    setTelThreadId(telegramAdmin.threadId || '');
    setTelIsEnabled(telegramAdmin.isEnabled !== false);
    setTelNotifyOnNewUser(telegramAdmin.notifyOnNewUser !== false);
    setTelNotifyOnExamBatchImport(telegramAdmin.notifyOnExamBatchImport !== false);
    if (telegramAdmin.botToken) {
      setUseCustomAdminBot(true);
      setTelAdminBotToken(telegramAdmin.botToken);
    }
  };

  const handleSaveAdminTelegramConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!telChatId.trim()) {
      setErrorMsg('Vui lòng nhập Chat ID nhận thông báo quản trị.');
      return;
    }
    setIsSavingAdminConfig(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/telegram-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_ADMIN_CONFIG',
          chatId: telChatId.trim(),
          threadId: telThreadId.trim() || null,
          botToken:
            useCustomAdminBot && telAdminBotToken.trim() ? telAdminBotToken.trim() : null,
          isEnabled: telIsEnabled,
          notifyOnNewUser: telNotifyOnNewUser,
          notifyOnExamBatchImport: telNotifyOnExamBatchImport,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccessMsg(
          data.message || 'Đã lưu cấu hình kênh thông báo Admin (telegram_admin) thành công!'
        );
        setTimeout(() => setSuccessMsg(''), 5000);
      } else {
        setErrorMsg(data.error || 'Lưu cấu hình thông báo Admin thất bại.');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ khi lưu cấu hình.');
    } finally {
      setIsSavingAdminConfig(false);
    }
  };

  const handleTestAdminTelegram = async () => {
    if (!telChatId.trim()) {
      setErrorMsg('Vui lòng nhập Chat ID để kiểm tra.');
      return;
    }
    setIsTestingAdminConfig(true);
    setAdminTestResult(null);
    try {
      const res = await fetch('/api/telegram-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TEST_ADMIN_TARGET',
          chatId: telChatId.trim(),
          threadId: telThreadId.trim() || null,
          botToken:
            useCustomAdminBot && telAdminBotToken.trim() ? telAdminBotToken.trim() : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAdminTestResult({
          success: true,
          message: data.message || 'Đã gửi tin nhắn kiểm tra thành công tới kênh Admin!',
        });
      } else {
        setAdminTestResult({
          success: false,
          error: data.error || 'Kiểm tra kết nối thất bại.',
        });
      }
    } catch {
      setAdminTestResult({ success: false, error: 'Lỗi kết nối máy chủ.' });
    } finally {
      setIsTestingAdminConfig(false);
    }
  };

  return {
    telChatId,
    setTelChatId,
    telThreadId,
    setTelThreadId,
    telIsEnabled,
    setTelIsEnabled,
    telNotifyOnNewUser,
    setTelNotifyOnNewUser,
    telNotifyOnExamBatchImport,
    setTelNotifyOnExamBatchImport,
    useCustomAdminBot,
    setUseCustomAdminBot,
    telAdminBotToken,
    setTelAdminBotToken,
    isSavingAdminConfig,
    isTestingAdminConfig,
    adminTestResult,
    hydrateFromAdminConfig,
    handleSaveAdminTelegramConfig,
    handleTestAdminTelegram,
  };
}
