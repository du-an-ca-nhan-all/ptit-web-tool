import { prisma } from '@/src/lib/prisma';
import { sendTelegramMessage, resolveEffectiveBotToken } from '../telegramServerService';
import {
  fetchLmsNotifications,
  markLmsNotificationAsRead,
  extractLmsNotificationSummary,
  resolveLmsNotificationUrl,
  LMS_BASE_URL,
  type LmsPopupNotification,
} from '@/src/features/external-portal/server/lmsServerService';
import { escapeTelegramHtml } from '@/src/features/external-portal/server/slinkServerService';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isOlderThanSevenDays(timecreatedSec?: number): boolean {
  if (!timecreatedSec || !Number.isFinite(timecreatedSec)) return false;
  return Date.now() - timecreatedSec * 1000 > SEVEN_DAYS_MS;
}

function formatLmsTimestampVN(timecreatedSec?: number, fallbackPretty?: string): string {
  if (!timecreatedSec || !Number.isFinite(timecreatedSec)) {
    return fallbackPretty || 'Gần đây';
  }
  try {
    const vnDate = new Date(timecreatedSec * 1000 + 7 * 60 * 60 * 1000);
    const hh = String(vnDate.getUTCHours()).padStart(2, '0');
    const mm = String(vnDate.getUTCMinutes()).padStart(2, '0');
    const dd = String(vnDate.getUTCDate()).padStart(2, '0');
    const mo = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = vnDate.getUTCFullYear();
    return `${hh}:${mm} - ${dd}/${mo}/${yyyy}`;
  } catch {
    return fallbackPretty || 'Gần đây';
  }
}

async function markLmsReadSafely(params: {
  cookieHeader: string;
  sesskey: string;
  notificationId: number;
}): Promise<boolean> {
  try {
    const res = await markLmsNotificationAsRead(params);
    if (!res.success) {
      console.warn(
        `[checkAndDispatchLmsAnnouncements] Đánh dấu đã đọc thông báo LMS (${params.notificationId}) thất bại:`,
        res.error
      );
    }
    return res.success;
  } catch (err: any) {
    console.warn(
      `[checkAndDispatchLmsAnnouncements] Lỗi khi đánh dấu đã đọc thông báo LMS (${params.notificationId}):`,
      err?.message
    );
    return false;
  }
}

async function processSingleLmsNotification(params: {
  sub: any;
  notif: LmsPopupNotification;
  cookieHeader: string;
  sesskey: string;
  effectiveToken: string;
  intervalHours: number;
  includeReadIfNotInDb?: boolean;
}): Promise<{ dispatched: boolean; markedRead: boolean }> {
  const { sub, notif, cookieHeader, sesskey, effectiveToken, intervalHours, includeReadIfNotInDb } = params;
  if (notif.deleted) return { dispatched: false, markedRead: false };
  if (notif.read && !includeReadIfNotInDb) return { dispatched: false, markedRead: false };

  const notifId = String(notif.id || '');
  if (!notifId) return { dispatched: false, markedRead: false };
  if (!includeReadIfNotInDb && isOlderThanSevenDays(notif.timecreated)) {
    return { dispatched: false, markedRead: false };
  }

  const key = { username: sub.username, announcementId: notifId };
  const alreadyLogged = await prisma.lmsAnnouncementLog.findUnique({
    where: { username_announcementId: key },
  });
  if (alreadyLogged) return { dispatched: false, markedRead: false };

  const studentName = sub.user?.student?.hoTen || sub.username;
  const cleanTitle = (notif.subject || notif.shortenedsubject || 'Thông báo mới từ LMS PTTC1').trim();
  const cleanSummary = extractLmsNotificationSummary(notif, 450);
  const dateDisplay = formatLmsTimestampVN(notif.timecreated, notif.timecreatedpretty);
  const targetUrl = resolveLmsNotificationUrl(notif);
  const notificationsPageUrl = `${LMS_BASE_URL}/message/output/popup/notifications.php`;
  const statusBadge = notif.read ? ' 📖 <i>(Đã đọc trên LMS)</i>' : '';
  const footerNote = notif.read
    ? `Tự động quét định kỳ: ${intervalHours} tiếng/lần · Đồng bộ từ LMS`
    : `Tự động quét định kỳ: ${intervalHours} tiếng/lần · Đã đánh dấu đã đọc`;

  const messageHtml = `🔔 <b>THÔNG BÁO TỪ CỔNG LMS (PTTC1)</b>${statusBadge}\n━━━━━━━━━━━━━━━━━━━━━━━━━\n👤 Sinh viên: <b>${escapeTelegramHtml(studentName)}</b> (<code>${escapeTelegramHtml(sub.username)}</code>)\n📌 <b>${escapeTelegramHtml(cleanTitle)}</b>\n\n${cleanSummary ? `📝 <i>${escapeTelegramHtml(cleanSummary)}</i>\n\n` : ''}🗓️ Thời gian: <b>${escapeTelegramHtml(dateDisplay)}</b>\n🔗 <a href="${escapeTelegramHtml(targetUrl)}">Xem chi tiết trên LMS</a> · <a href="${escapeTelegramHtml(notificationsPageUrl)}">Hộp thư thông báo</a>\n━━━━━━━━━━━━━━━━━━━━━━━━━\n⏰ <i>${footerNote}</i>`;

  const sendRes = await sendTelegramMessage({
    botToken: effectiveToken,
    chatId: sub.chatId,
    text: messageHtml,
    options: { threadId: sub.threadId ? Number(sub.threadId) : undefined },
  });
  if (!sendRes.success) return { dispatched: false, markedRead: false };

  await prisma.lmsAnnouncementLog.upsert({
    where: { username_announcementId: key },
    create: {
      username: sub.username,
      announcementId: notifId,
      title: cleanTitle,
      publishDate: dateDisplay,
    },
    update: { sentAt: new Date() },
  });

  const markedRead = notif.read
    ? false
    : await markLmsReadSafely({
        cookieHeader,
        sesskey,
        notificationId: notif.id,
      });
  return { dispatched: true, markedRead };
}

async function processLmsSubscriber(params: {
  sub: any;
  forceCheck?: boolean;
  includeReadIfNotInDb?: boolean;
}): Promise<{ checked: boolean; dispatched: number; markedRead: number; error?: string }> {
  const { sub, forceCheck, includeReadIfNotInDb } = params;
  const intervalHours = sub.lmsCheckInterval || 2;
  if (!forceCheck && sub.lastLmsCheckedAt) {
    const elapsedHours = (Date.now() - new Date(sub.lastLmsCheckedAt).getTime()) / (1000 * 60 * 60);
    if (elapsedHours < intervalHours) return { checked: false, dispatched: 0, markedRead: 0 };
  }

  const extAccount = await prisma.externalAccount.findFirst({
    where: {
      username: sub.username.toUpperCase(),
      OR: [{ systemKey: 'LMS_PTTC1' }, { systemUrl: { contains: 'lms.pttc1.edu.vn' } }],
    },
  });
  if (!extAccount || (!extAccount.extPassword && !extAccount.token)) {
    return { checked: false, dispatched: 0, markedRead: 0 };
  }

  try {
    const { notifications, sesskey, cookieHeader, newToken } = await fetchLmsNotifications({
      username: extAccount.extUsername,
      password: extAccount.extPassword,
      token: extAccount.token,
      limit: 20,
      offset: 0,
    });

    if (newToken && newToken !== extAccount.token) {
      await prisma.externalAccount
        .update({
          where: { id: extAccount.id },
          data: {
            token: newToken,
            status: 'CONNECTED',
            lastSyncAt: new Date(),
            syncMessage: `Đã tự động làm mới phiên LMS lúc ${new Date().toLocaleTimeString('vi-VN')}`,
          },
        })
        .catch((err) => console.warn('[lmsAnnouncements] Non-fatal token update error:', err));
    }

    const candidateNotifications = includeReadIfNotInDb
      ? notifications.filter((n) => !n.deleted)
      : notifications.filter((n) => !n.read && !n.deleted);
    if (candidateNotifications.length === 0) {
      await prisma.telegramConfig
        .update({ where: { id: sub.id }, data: { lastLmsCheckedAt: new Date() } })
        .catch((err) => console.warn('[lmsAnnouncements] Non-fatal async error:', err));
      return { checked: true, dispatched: 0, markedRead: 0 };
    }

    const effectiveToken = await resolveEffectiveBotToken(sub.botToken)
      .then((res) => res.token)
      .catch(() => null);
    if (!effectiveToken) return { checked: true, dispatched: 0, markedRead: 0 };

    let dispatched = 0;
    let markedRead = 0;
    for (const notif of candidateNotifications) {
      const res = await processSingleLmsNotification({
        sub,
        notif,
        cookieHeader,
        sesskey,
        effectiveToken,
        intervalHours,
        includeReadIfNotInDb,
      });
      if (res.dispatched) dispatched++;
      if (res.markedRead) markedRead++;
    }

    await prisma.telegramConfig
      .update({ where: { id: sub.id }, data: { lastLmsCheckedAt: new Date() } })
      .catch((err) => console.warn('[lmsAnnouncements] Non-fatal async error:', err));

    return { checked: true, dispatched, markedRead };
  } catch (err: any) {
    return { checked: true, dispatched: 0, markedRead: 0, error: `${sub.username}: ${err.message}` };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6.6 LMS PTTC1 ANNOUNCEMENTS: KIỂM TRA THÔNG BÁO MỚI TỪ CỔNG LMS
// (https://lms.pttc1.edu.vn/message/output/popup/notifications.php)
// VÀ TỰ ĐỘNG ĐÁNH DẤU LÀ ĐÃ ĐỌC SAU KHI GỬI THÀNH CÔNG VỀ TELEGRAM
// ─────────────────────────────────────────────────────────────────────────────
export async function checkAndDispatchLmsAnnouncements(options: {
  username?: string;
  forceCheck?: boolean;
  includeReadIfNotInDb?: boolean;
} = {}) {
  try {
    const whereCond: any = { isEnabled: true, notifyLmsAnnouncements: true };
    if (options.username) whereCond.username = options.username;

    const subscribers = await prisma.telegramConfig.findMany({
      where: whereCond,
      include: { user: { include: { student: true } } },
    });

    let totalChecked = 0;
    let totalAnnouncementsDispatched = 0;
    let totalMarkedRead = 0;
    const errors: string[] = [];

    for (const sub of subscribers) {
      const result = await processLmsSubscriber({
        sub,
        forceCheck: options.forceCheck,
        includeReadIfNotInDb: options.includeReadIfNotInDb,
      });
      if (result.checked) totalChecked++;
      totalAnnouncementsDispatched += result.dispatched;
      totalMarkedRead += result.markedRead;
      if (result.error) errors.push(result.error);
    }

    return {
      success: true,
      totalSubscribers: subscribers.length,
      totalChecked,
      totalAnnouncementsDispatched,
      totalMarkedRead,
      errors: errors.slice(0, 5),
    };
  } catch (err: any) {
    console.error('checkAndDispatchLmsAnnouncements error:', err);
    return {
      success: false,
      error: err.message || 'Lỗi khi kiểm tra thông báo LMS PTTC1',
    };
  }
}
