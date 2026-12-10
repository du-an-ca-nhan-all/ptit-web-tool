import { prisma } from '@/src/lib/prisma';
import { resolveEffectiveBotToken, sendTelegramMessage } from '../telegramServerService';
import { getVietnamTime, normalizeDateVN } from './dateUtils';
import { escapeTelegramHtml } from './waterSupportFormatters';

export type WaterSupportAssignmentEventType = 'ASSIGNED' | 'CANCELLED';

export type WaterSupportCancelReason =
  | 'CANCELLED_CLAIM'
  | 'REASSIGNED'
  | 'SWITCHED_TO_MONITOR'
  | 'CLEARED_ALL';

export interface DispatchWaterSupportAssignmentParams {
  eventType: WaterSupportAssignmentEventType;
  assistantStudentId: string;
  assistantStudentName?: string | null;
  sessionId: string;
  batchCode?: string | null;
  room?: string | null;
  date?: string | null;
  time?: string | null;
  subjectCode?: string | null;
  subject?: string | null;
  assignedClass: string;
  actorUsername: string;
  actorName?: string | null;
  note?: string | null;
  cancelReason?: WaterSupportCancelReason;
  newAssigneeLabel?: string | null;
}

export interface DispatchWaterSupportAssignmentResult {
  sent: boolean;
  reason?: string;
  error?: string;
}

interface BuildAssignmentEventHtmlParams {
  eventType: WaterSupportAssignmentEventType;
  studentName: string;
  username: string;
  room: string;
  date: string;
  time: string;
  subjectCode: string;
  subject: string;
  assignedClass: string;
  actorName: string;
  actorPhone: string | null;
  note: string | null;
  totalStudents: number;
  isUserInRoom: boolean;
  cancelReason?: WaterSupportCancelReason;
  newAssigneeLabel?: string | null;
  nowVN: Date;
}

function getCancelReasonText(
  cancelReason?: WaterSupportCancelReason,
  newAssigneeLabel?: string | null
): string {
  switch (cancelReason) {
    case 'REASSIGNED':
      return newAssigneeLabel
        ? `Lớp trưởng đã điều chuyển phân công sang thành viên khác (${escapeTelegramHtml(newAssigneeLabel)}).`
        : 'Lớp trưởng đã điều chuyển phân công sang thành viên khác.';
    case 'SWITCHED_TO_MONITOR':
      return 'Lớp trưởng đã chuyển sang trực tiếp phụ trách phòng thi này.';
    case 'CLEARED_ALL':
      return 'Quản trị viên đã hủy toàn bộ danh sách phân công phụ trách nước uống.';
    case 'CANCELLED_CLAIM':
    default:
      return 'Lớp trưởng đã hủy xác nhận phụ trách nước uống cho phòng thi này.';
  }
}

export function buildWaterSupportAssignmentEventHtml(
  params: BuildAssignmentEventHtmlParams
): string {
  const {
    eventType,
    studentName,
    username,
    room,
    date,
    time,
    subjectCode,
    subject,
    assignedClass,
    actorName,
    actorPhone,
    note,
    totalStudents,
    isUserInRoom,
    cancelReason,
    newAssigneeLabel,
    nowVN,
  } = params;

  const studentNameSafe = escapeTelegramHtml(studentName || username);
  const usernameSafe = escapeTelegramHtml(username);
  const roomSafe = escapeTelegramHtml(room || 'Chưa rõ');
  const dateSafe = escapeTelegramHtml(date || 'Chưa rõ');
  const timeSafe = escapeTelegramHtml(time || 'Chưa rõ');
  const subjectSafe = escapeTelegramHtml(subject || subjectCode || 'Chưa rõ môn');
  const subjectCodePart = subjectCode ? ` (<code>${escapeTelegramHtml(subjectCode)}</code>)` : '';
  const classSafe = escapeTelegramHtml(assignedClass || 'Chưa rõ');
  const actorSafe = escapeTelegramHtml(actorName || 'Lớp trưởng');
  const actorPhonePart = actorPhone ? ` (<code>${escapeTelegramHtml(actorPhone)}</code>)` : '';
  const timeNow = `${nowVN.toLocaleTimeString('vi-VN')} - ${nowVN.toLocaleDateString('vi-VN')}`;

  if (eventType === 'ASSIGNED') {
    const lines = [
      `🥤 <b>[HỖ TRỢ NƯỚC PHÒNG THI] BẠN ĐƯỢC CHỈ ĐỊNH HỖ TRỢ!</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `👤 Người được chỉ định: <b>${studentNameSafe}</b> (<code>${usernameSafe}</code>)`,
      `🏷️ Vai trò: <b>SV hỗ trợ nước</b> • Lớp: <b>${classSafe}</b>`,
      `👨‍💼 Người chỉ định: <b>${actorSafe}</b>${actorPhonePart}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `🏛️ Phòng thi: <code>${roomSafe}</code>`,
      `🗓️ Ngày thi: <b>${dateSafe}</b> | ⏰ Giờ thi: <b>${timeSafe}</b>`,
      `📘 Môn thi: <b>${subjectSafe}</b>${subjectCodePart}`,
    ];

    if (totalStudents > 0) {
      lines.push(`👥 Sĩ số phòng: <b>${totalStudents} SV</b>`);
    }

    if (isUserInRoom) {
      lines.push(`⭐ <i>Bạn cũng dự thi tại phòng này</i>`);
    }

    if (note) {
      lines.push(`📝 Ghi chú: <i>${escapeTelegramHtml(note)}</i>`);
    }

    lines.push(
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `💡 <i>Hệ thống sẽ tự động nhắc lại trước 1 ngày, đầu ngày thi và trước giờ thi 15 phút. Vui lòng sắp xếp thời gian chuẩn bị nước uống đúng giờ!</i>`,
      `⏰ <i>Thông báo lúc: ${timeNow}</i>`
    );

    return lines.join('\n');
  }

  const lines = [
    `🚫 <b>[HỖ TRỢ NƯỚC PHÒNG THI] HỦY PHÂN CÔNG HỖ TRỢ!</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `👤 Thành viên: <b>${studentNameSafe}</b> (<code>${usernameSafe}</code>)`,
    `🏫 Lớp phụ trách: <b>${classSafe}</b>`,
    `👨‍💼 Người thực hiện: <b>${actorSafe}</b>${actorPhonePart}`,
    `📌 Lý do: <i>${getCancelReasonText(cancelReason, newAssigneeLabel)}</i>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🏛️ Phòng thi: <code>${roomSafe}</code>`,
    `🗓️ Ngày thi: <b>${dateSafe}</b> | ⏰ Giờ thi: <b>${timeSafe}</b>`,
    `📘 Môn thi: <b>${subjectSafe}</b>${subjectCodePart}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `ℹ️ <i>Bạn không còn phụ trách hỗ trợ nước cho ca thi này. Cảm ơn bạn!</i>`,
    `⏰ <i>Thông báo lúc: ${timeNow}</i>`,
  ];

  return lines.join('\n');
}

/**
 * Gửi thông báo Telegram tức thời tới thành viên lớp khi được Lớp trưởng chỉ định
 * hỗ trợ nước phòng thi hoặc khi phân công đó bị hủy / chuyển sang người khác.
 * Chỉ gửi nếu người được chỉ định đã cấu hình và bật thông báo Telegram.
 */
export async function dispatchWaterSupportAssignmentEvent(
  params: DispatchWaterSupportAssignmentParams
): Promise<DispatchWaterSupportAssignmentResult> {
  try {
    const targetUsername = params.assistantStudentId?.trim().toUpperCase();
    if (!targetUsername) {
      return { sent: false, reason: 'missing_target_username' };
    }

    const sub = await prisma.telegramConfig.findFirst({
      where: {
        username: { equals: targetUsername, mode: 'insensitive' },
      },
      include: {
        user: {
          include: {
            student: true,
          },
        },
      },
    });

    if (!sub || !sub.chatId?.trim()) {
      return { sent: false, reason: 'no_telegram_config' };
    }

    if (!sub.isEnabled || !sub.notifyClassActivity) {
      return { sent: false, reason: 'notifications_disabled' };
    }

    let effectiveToken: string;
    try {
      const resolved = await resolveEffectiveBotToken(sub.botToken);
      effectiveToken = resolved.token;
    } catch {
      return { sent: false, reason: 'no_bot_token' };
    }

    const sessionParts = params.sessionId.split('|');
    const room = params.room?.trim() || sessionParts[0]?.trim() || '';
    const rawDate = params.date?.trim() || sessionParts[1]?.trim() || '';
    const date = rawDate ? normalizeDateVN(rawDate) : '';
    const time = params.time?.trim() || sessionParts[2]?.trim() || '';
    const subject = params.subject?.trim() || sessionParts[3]?.trim() || '';
    const normActor = params.actorUsername?.trim().toUpperCase() || '';

    const [actorStudent, roomExams] = await Promise.all([
      normActor
        ? prisma.student
            .findFirst({
              where: { maSV: { equals: normActor, mode: 'insensitive' } },
              select: { hoTen: true, hoLot: true, ten: true, soDienThoai: true },
            })
            .catch(() => null)
        : Promise.resolve(null),
      room && (params.eventType === 'ASSIGNED' || !params.subjectCode)
        ? prisma.examRecord
            .findMany({
              where: {
                mapThi: room,
                ...(params.batchCode ? { batchCode: params.batchCode } : {}),
              },
              include: {
                student: { select: { trangThai: true } },
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    let subjectCode = params.subjectCode?.trim() || '';
    const activeStudentIds = new Set<string>();
    let isUserInRoom = false;

    for (const rec of roomExams) {
      const key = `${rec.mapThi || ''}|${rec.ngayThi || ''}|${rec.gioThi || ''}|${rec.tenMH || ''}`;
      if (key !== params.sessionId) continue;

      if (rec.student?.trangThai && rec.student.trangThai !== 'DANG_HOC') continue;

      if (!subjectCode && rec.maMH) {
        subjectCode = rec.maMH.trim();
      }

      const svId = rec.maSV.trim().toUpperCase();
      if (svId === targetUsername) {
        isUserInRoom = true;
      }
      if (!rec.isPostponed) {
        activeStudentIds.add(svId);
      }
    }

    const studentName =
      sub.user?.student?.hoTen?.trim() ||
      `${sub.user?.student?.hoLot || ''} ${sub.user?.student?.ten || ''}`.trim() ||
      params.assistantStudentName?.trim() ||
      targetUsername;

    const resolvedActorStudentName =
      actorStudent?.hoTen?.trim() ||
      `${actorStudent?.hoLot || ''} ${actorStudent?.ten || ''}`.trim();

    const providedActorName = params.actorName?.trim() || '';
    const actorName =
      (providedActorName && providedActorName.toUpperCase() !== normActor
        ? providedActorName
        : resolvedActorStudentName || providedActorName) ||
      normActor ||
      'Lớp trưởng';

    const actorPhone = actorStudent?.soDienThoai?.trim() || null;
    const nowVN = getVietnamTime();

    const messageHtml = buildWaterSupportAssignmentEventHtml({
      eventType: params.eventType,
      studentName,
      username: targetUsername,
      room,
      date,
      time,
      subjectCode,
      subject,
      assignedClass: params.assignedClass,
      actorName,
      actorPhone,
      note: params.note?.trim() || null,
      totalStudents: activeStudentIds.size,
      isUserInRoom,
      cancelReason: params.cancelReason,
      newAssigneeLabel: params.newAssigneeLabel,
      nowVN,
    });

    const sendRes = await sendTelegramMessage({
      botToken: effectiveToken,
      chatId: sub.chatId.trim(),
      text: messageHtml,
      options: {
        threadId: sub.threadId ? Number(sub.threadId) : undefined,
        parseMode: 'HTML',
        priority: 'HIGH',
      },
    });

    if (!sendRes.success) {
      console.warn(
        `[waterSupportAssignmentEvents] Send failed for ${targetUsername} (${params.eventType}):`,
        sendRes.error
      );
      return { sent: false, error: sendRes.error || 'Lỗi gửi Telegram' };
    }

    return { sent: true };
  } catch (err: any) {
    console.error('[waterSupportAssignmentEvents] Unexpected error:', err);
    return { sent: false, error: err?.message || String(err) };
  }
}
