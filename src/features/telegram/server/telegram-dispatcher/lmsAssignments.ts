import { prisma } from '@/src/lib/prisma';
import { sendTelegramMessage, resolveEffectiveBotToken } from '../telegramServerService';
import {
  scanAllLmsPendingAssignments,
  LMS_BASE_URL,
  type LmsAssignmentItem,
} from '@/src/features/external-portal/server/lmsServerService';
import { escapeTelegramHtml } from '@/src/features/external-portal/server/slinkServerService';
import { getVietnamTime, formatDateVN } from './dateUtils';

const MAX_TELEGRAM_HTML_LENGTH = 3700;

function getTodayDailyLogKey(vnNow: Date): string {
  const yyyy = vnNow.getUTCFullYear();
  const mo = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnNow.getUTCDate()).padStart(2, '0');
  return `DAILY_ASSIGNMENTS_${yyyy}-${mo}-${dd}`;
}

function formatSingleAssignmentLine(item: LmsAssignmentItem, idx: number): string {
  const icon = item.isOverdue ? '🔴' : item.dueText ? '🟠' : '📝';
  const titleHtml = `<a href="${escapeTelegramHtml(item.url)}">${escapeTelegramHtml(item.title)}</a>`;
  const courseHtml = escapeTelegramHtml(item.courseName);
  const progressNote = item.courseProgress >= 100 ? ' <i>(100%)</i>' : '';

  const lines = [`${idx}. ${icon} <b>${titleHtml}</b>`, `   📚 ${courseHtml}${progressNote}`];
  if (item.dueText) {
    lines.push(`   ⏳ Hạn chót: <b>${escapeTelegramHtml(item.dueText)}</b>`);
  }
  if (item.timeRemaining) {
    lines.push(`   ⏱️ ${escapeTelegramHtml(item.timeRemaining)}`);
  }
  if (item.attachedFiles.length > 0) {
    const fileList = item.attachedFiles.slice(0, 2).map(escapeTelegramHtml).join(', ');
    const more = item.attachedFiles.length > 2 ? ` (+${item.attachedFiles.length - 2})` : '';
    lines.push(`   📎 File đề: <i>${fileList}${more}</i>`);
  }
  return lines.join('\n');
}

function buildDailyAssignmentMessages(params: {
  studentName: string;
  username: string;
  dateStrVN: string;
  totalCoursesScanned: number;
  pendingAssignments: LmsAssignmentItem[];
}): string[] {
  const { studentName, username, dateStrVN, totalCoursesScanned, pendingAssignments } = params;
  const withDue = pendingAssignments.filter((a) => Boolean(a.dueText));
  const withoutDue = pendingAssignments.filter((a) => !a.dueText);

  const header =
    `📋 <b>NHẮC BÀI TẬP CẦN NỘP TRÊN LMS (${escapeTelegramHtml(dateStrVN)})</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 Sinh viên: <b>${escapeTelegramHtml(studentName)}</b> (<code>${escapeTelegramHtml(username)}</code>)\n` +
    `📊 Đã quét <b>${totalCoursesScanned}</b> môn · Còn <b>${pendingAssignments.length}</b> bài tập chưa nộp` +
    (withDue.length > 0 ? ` (<b>${withDue.length}</b> bài có hạn chót)` : '') +
    `\n`;

  const blocks: string[] = [];
  if (withDue.length > 0) {
    blocks.push(`\n🚨 <b>BÀI TẬP CÓ HẠN CHÓT (${withDue.length})</b>`);
    withDue.forEach((item, i) => blocks.push(formatSingleAssignmentLine(item, i + 1)));
  }
  if (withoutDue.length > 0) {
    blocks.push(`\n📌 <b>BÀI TẬP CHƯA ĐẶT HẠN CHÓT (${withoutDue.length})</b>`);
    withoutDue.forEach((item, i) => blocks.push(formatSingleAssignmentLine(item, i + 1)));
  }

  const footer =
    `\n━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `🔗 <a href="${LMS_BASE_URL}/my/courses.php">Mở danh sách môn học LMS</a>\n` +
    `⏰ <i>Nhắc nhở định kỳ hằng ngày (07:00 - 10:00)</i>`;

  const messages: string[] = [];
  let current = header;

  for (const block of blocks) {
    if (current.length + block.length + 2 > MAX_TELEGRAM_HTML_LENGTH) {
      messages.push(current);
      current = `📋 <b>BÀI TẬP LMS (tiếp theo)</b>\n${block}`;
    } else {
      current += `\n${block}`;
    }
  }

  if (current.length + footer.length > 4000) {
    messages.push(current);
    messages.push(footer.trim());
  } else {
    messages.push(current + footer);
  }

  return messages;
}

async function processLmsAssignmentsSubscriber(params: {
  sub: any;
  vnNow: Date;
  dailyKey: string;
  forceCheck?: boolean;
}): Promise<{
  checked: boolean;
  dispatched: boolean;
  totalCoursesScanned: number;
  pendingCount: number;
  error?: string;
}> {
  const { sub, vnNow, dailyKey, forceCheck } = params;

  if (!forceCheck) {
    const alreadySentToday = await prisma.lmsAnnouncementLog.findUnique({
      where: { username_announcementId: { username: sub.username, announcementId: dailyKey } },
    });
    if (alreadySentToday) {
      return { checked: false, dispatched: false, totalCoursesScanned: 0, pendingCount: 0 };
    }
  }

  const extAccount = await prisma.externalAccount.findFirst({
    where: {
      username: sub.username.toUpperCase(),
      OR: [{ systemKey: 'LMS_PTTC1' }, { systemUrl: { contains: 'lms.pttc1.edu.vn' } }],
    },
  });
  if (!extAccount || (!extAccount.extPassword && !extAccount.token)) {
    return { checked: false, dispatched: false, totalCoursesScanned: 0, pendingCount: 0 };
  }

  try {
    const scanRes = await scanAllLmsPendingAssignments({
      username: extAccount.extUsername,
      password: extAccount.extPassword,
      token: extAccount.token,
    });

    if (scanRes.newToken && scanRes.newToken !== extAccount.token) {
      await prisma.externalAccount
        .update({
          where: { id: extAccount.id },
          data: {
            token: scanRes.newToken,
            status: 'CONNECTED',
            lastSyncAt: new Date(),
          },
        })
        .catch((err) => console.warn('[lmsAssignments] Non-fatal token update error:', err));
    }

    if (scanRes.pendingAssignments.length === 0) {
      if (!forceCheck) {
        await prisma.lmsAnnouncementLog
          .upsert({
            where: { username_announcementId: { username: sub.username, announcementId: dailyKey } },
            create: {
              username: sub.username,
              announcementId: dailyKey,
              title: 'Quét bài tập LMS hằng ngày (0 bài chưa nộp)',
              publishDate: formatDateVN(vnNow),
            },
            update: { sentAt: new Date() },
          })
          .catch(() => {});
      }
      return {
        checked: true,
        dispatched: false,
        totalCoursesScanned: scanRes.totalCoursesScanned,
        pendingCount: 0,
      };
    }

    const effectiveToken = await resolveEffectiveBotToken(sub.botToken)
      .then((res) => res.token)
      .catch(() => null);
    if (!effectiveToken) {
      return {
        checked: true,
        dispatched: false,
        totalCoursesScanned: scanRes.totalCoursesScanned,
        pendingCount: scanRes.pendingAssignments.length,
      };
    }

    const studentName = sub.user?.student?.hoTen || sub.username;
    const messages = buildDailyAssignmentMessages({
      studentName,
      username: sub.username,
      dateStrVN: formatDateVN(vnNow),
      totalCoursesScanned: scanRes.totalCoursesScanned,
      pendingAssignments: scanRes.pendingAssignments,
    });

    let allSent = true;
    for (const text of messages) {
      const sendRes = await sendTelegramMessage({
        botToken: effectiveToken,
        chatId: sub.chatId,
        text,
        options: { threadId: sub.threadId ? Number(sub.threadId) : undefined },
      });
      if (!sendRes.success) {
        allSent = false;
        break;
      }
    }

    if (allSent) {
      await prisma.lmsAnnouncementLog
        .upsert({
          where: { username_announcementId: { username: sub.username, announcementId: dailyKey } },
          create: {
            username: sub.username,
            announcementId: dailyKey,
            title: `Nhắc ${scanRes.pendingAssignments.length} bài tập LMS cần nộp`,
            publishDate: formatDateVN(vnNow),
          },
          update: { sentAt: new Date() },
        })
        .catch(() => {});
    }

    return {
      checked: true,
      dispatched: allSent,
      totalCoursesScanned: scanRes.totalCoursesScanned,
      pendingCount: scanRes.pendingAssignments.length,
    };
  } catch (err: any) {
    return {
      checked: true,
      dispatched: false,
      totalCoursesScanned: 0,
      pendingCount: 0,
      error: `${sub.username}: ${err.message}`,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6.7 LMS DAILY ASSIGNMENTS: QUÉT TOÀN BỘ MÔN HỌC LMS & NHẮC BÀI TẬP CẦN NỘP HẰNG NGÀY
// ─────────────────────────────────────────────────────────────────────────────
export async function checkAndDispatchLmsDailyAssignments(options: {
  username?: string;
  forceCheck?: boolean;
} = {}) {
  try {
    const vnNow = getVietnamTime();
    const vnHour = vnNow.getUTCHours();

    // Chỉ chạy tự động trong khung giờ sáng 07:00 - 10:00 giờ VN (trừ khi forceCheck thủ công)
    if (!options.forceCheck && (vnHour < 7 || vnHour >= 10)) {
      return {
        success: true,
        skippedOutsideWindow: true,
        totalSubscribers: 0,
        totalChecked: 0,
        totalDispatched: 0,
        totalCoursesScanned: 0,
        totalPendingAssignments: 0,
      };
    }

    const dailyKey = getTodayDailyLogKey(vnNow);
    const whereCond: any = { isEnabled: true, notifyLmsAnnouncements: true };
    if (options.username) whereCond.username = options.username;

    const subscribers = await prisma.telegramConfig.findMany({
      where: whereCond,
      include: { user: { include: { student: true } } },
    });

    let totalChecked = 0;
    let totalDispatched = 0;
    let totalCoursesScanned = 0;
    let totalPendingAssignments = 0;
    const errors: string[] = [];

    for (const sub of subscribers) {
      const result = await processLmsAssignmentsSubscriber({
        sub,
        vnNow,
        dailyKey,
        forceCheck: options.forceCheck,
      });
      if (result.checked) totalChecked++;
      if (result.dispatched) totalDispatched++;
      totalCoursesScanned += result.totalCoursesScanned;
      totalPendingAssignments += result.pendingCount;
      if (result.error) errors.push(result.error);
    }

    return {
      success: true,
      totalSubscribers: subscribers.length,
      totalChecked,
      totalDispatched,
      totalCoursesScanned,
      totalPendingAssignments,
      errors: errors.slice(0, 5),
    };
  } catch (err: any) {
    console.error('checkAndDispatchLmsDailyAssignments error:', err);
    return {
      success: false,
      error: err.message || 'Lỗi khi quét bài tập cần nộp trên LMS',
    };
  }
}
