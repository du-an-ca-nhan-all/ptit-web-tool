import {
  ChatbotConnectionStatus,
  DashboardData,
  ExternalAccountStatus,
  TelegramSyncStatus,
} from '../../types/dashboard.types';

export function findExternalAccounts(externalAccounts?: any[]) {
  const qldttxAccount = externalAccounts?.find(
    (a) => a.systemKey === 'QLDTTX_PTTC1' || (a.systemUrl && a.systemUrl.includes('qldttx'))
  );
  const lmsAccount = externalAccounts?.find(
    (a) => a.systemKey === 'LMS_PTTC1' || (a.systemUrl && a.systemUrl.includes('lms.pttc1.edu.vn'))
  );
  const slinkAccount = externalAccounts?.find(
    (a) => a.systemKey === 'SLINK_PTIT' || (a.systemUrl && a.systemUrl.includes('slink.ptit.edu.vn'))
  );

  return { qldttxAccount, lmsAccount, slinkAccount };
}

export function buildAccountStatuses(params: {
  qldttxAccount: any;
  lmsAccount: any;
  slinkAccount: any;
  telConfig: any;
  chatbotApiKeys?: Array<{ status?: string | null }>;
  chatbotChannelLinks?: Array<{
    platform?: string | null;
    isActive?: boolean | null;
    lastInteractionAt?: Date | string | null;
  }>;
}): {
  externalAccountStatus: ExternalAccountStatus;
  lmsAccountStatus: ExternalAccountStatus;
  slinkAccountStatus: ExternalAccountStatus;
  telegramStatus: TelegramSyncStatus;
  chatbotStatus: ChatbotConnectionStatus;
} {
  const {
    qldttxAccount,
    lmsAccount,
    slinkAccount,
    telConfig,
    chatbotApiKeys = [],
    chatbotChannelLinks = [],
  } = params;

  const externalAccountStatus: ExternalAccountStatus = {
    isConfigured: Boolean(qldttxAccount),
    isConnected: qldttxAccount?.status === 'CONNECTED',
    lastSyncAt: qldttxAccount?.lastSyncAt ? qldttxAccount.lastSyncAt.toISOString() : null,
    systemName: qldttxAccount?.systemName || 'Cổng QLDTTX (PTTC1)',
  };

  const lmsAccountStatus: ExternalAccountStatus = {
    isConfigured: Boolean(lmsAccount),
    isConnected: lmsAccount?.status === 'CONNECTED',
    lastSyncAt: lmsAccount?.lastSyncAt ? lmsAccount.lastSyncAt.toISOString() : null,
    systemName: lmsAccount?.systemName || 'Hệ thống học tập trực tuyến (LMS PTTC1)',
  };

  const slinkAccountStatus: ExternalAccountStatus = {
    isConfigured: Boolean(slinkAccount),
    isConnected: slinkAccount?.status === 'CONNECTED',
    lastSyncAt: slinkAccount?.lastSyncAt ? slinkAccount.lastSyncAt.toISOString() : null,
    systemName: slinkAccount?.systemName || 'Cổng Thông Tin PTIT S-Link',
  };

  const telegramStatus: TelegramSyncStatus = {
    isConfigured: Boolean(telConfig && telConfig.chatId),
    isEnabled: Boolean(telConfig?.isEnabled),
    chatId: telConfig?.chatId,
    botUsername: telConfig?.botUsername || null,
  };

  const activeLinks = chatbotChannelLinks.filter((l) => Boolean(l?.isActive));
  const platformSet = new Set<'TELEGRAM' | 'ZALO'>();
  let latestInteractionMs = 0;

  for (const link of activeLinks) {
    const plat = String(link.platform || '').trim().toUpperCase();
    if (plat === 'TELEGRAM' || plat === 'ZALO') {
      platformSet.add(plat);
    }
    if (link.lastInteractionAt) {
      const ts = new Date(link.lastInteractionAt).getTime();
      if (!Number.isNaN(ts) && ts > latestInteractionMs) {
        latestInteractionMs = ts;
      }
    }
  }

  const connectedPlatforms: Array<'TELEGRAM' | 'ZALO'> = [];
  if (platformSet.has('TELEGRAM')) connectedPlatforms.push('TELEGRAM');
  if (platformSet.has('ZALO')) connectedPlatforms.push('ZALO');

  const hasActiveKey = chatbotApiKeys.some(
    (k) => String(k?.status || '').trim().toUpperCase() === 'ACTIVE'
  );

  const chatbotStatus: ChatbotConnectionStatus = {
    hasActiveKey,
    isConnected: connectedPlatforms.length > 0,
    connectedPlatforms,
    telegramConnected: platformSet.has('TELEGRAM'),
    zaloConnected: platformSet.has('ZALO'),
    lastInteractionAt: latestInteractionMs > 0 ? new Date(latestInteractionMs).toISOString() : null,
  };

  return {
    externalAccountStatus,
    lmsAccountStatus,
    slinkAccountStatus,
    telegramStatus,
    chatbotStatus,
  };
}

export function mapActiveBatch(activeBatch: any): DashboardData['activeBatch'] {
  if (!activeBatch) return null;

  return {
    id: activeBatch.id,
    code: activeBatch.code,
    name: activeBatch.name,
    semester: activeBatch.semester,
    academicYear: activeBatch.academicYear,
    startDate: activeBatch.startDate,
    endDate: activeBatch.endDate,
    isActive: activeBatch.isActive,
    description: activeBatch.description,
    createdAt: activeBatch.createdAt.toISOString(),
    updatedAt: activeBatch.updatedAt.toISOString(),
  };
}
